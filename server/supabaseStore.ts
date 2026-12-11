import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createDemoWorkspace as createSeedWorkspace } from '../src/services/workspaceDefaults.ts';
import type {
  GroupActivityItem,
  StudyGroup,
  StudyGroupMember,
  UserProfile,
  WorkspaceState,
} from '../src/types/margin.ts';
import { DEMO_NO_PASSWORD_SENTINEL } from './auth.ts';
import {
  computeStudyTelemetry,
  createStarterWorkspaceForUser,
  isDemoRow,
  mergeHydratedWorkspace,
  rowToUserProfile,
} from './workspaceUtils.ts';
import type { DbUserRow } from './workspaceUtils.ts';

let cachedClient: SupabaseClient | null = null;
let bootstrapPromise: Promise<void> | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(url && key);
}

function getClient(): SupabaseClient {
  if (!cachedClient) {
    const url = process.env.SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) {
      throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.');
    }
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

function formatSupabaseError(context: string, err: { message: string; code?: string }): Error {
  const msg = err.message || 'Unknown Supabase error';
  if (/row-level security|permission denied|42501/i.test(msg) || err.code === '42501') {
    return new Error(
      `Supabase — ${context}: Access denied by Row-Level Security. Make sure SUPABASE_SERVICE_ROLE_KEY is your project's service_role secret key, not the anon/publishable key.`
    );
  }
  if (/could not find the table|does not exist|42P01|PGRST205/i.test(msg)) {
    return new Error(
      `Supabase — ${context}: Tables not found yet. Run supabase/schema.sql in your Supabase SQL Editor.`
    );
  }
  if (/invalid api key|jwt|401/i.test(msg)) {
    return new Error(
      `Supabase — ${context}: Invalid Supabase API key. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.`
    );
  }
  return new Error(`Supabase — ${context}: ${msg}`);
}

async function ensureDemoBootstrapped(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const sb = getClient();
      const { data: existingDemo, error: checkErr } = await sb
        .from('margin_users')
        .select('id')
        .eq('id', 'student-demo-1')
        .maybeSingle();

      if (checkErr) {
        throw formatSupabaseError('Supabase connection check failed', checkErr);
      }
      if (existingDemo) return;

      const nowIso = new Date().toISOString();
      const seed = createSeedWorkspace();
      const demo = seed.profile;

      const { error: userErr } = await sb.from('margin_users').upsert({
        id: demo.id,
        email: demo.email.toLowerCase(),
        password_hash: DEMO_NO_PASSWORD_SENTINEL,
        name: demo.name,
        institution: demo.institution,
        program: demo.program,
        semester: demo.semester,
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (userErr) {
        throw formatSupabaseError('Demo user seed failed', userErr);
      }

      const storedWorkspace: WorkspaceState = {
        ...seed,
        studyGroups: [],
        joinableDirectoryGroups: [],
      };
      const { error: wsErr } = await sb.from('margin_workspaces').upsert({
        user_id: demo.id,
        state_json: storedWorkspace,
        updated_at: nowIso,
      });
      if (wsErr) {
        throw formatSupabaseError('Demo workspace seed failed', wsErr);
      }

      const allSeedGroups = [...seed.studyGroups, ...seed.joinableDirectoryGroups];
      const telemetry = computeStudyTelemetry(seed);

      for (const grp of allSeedGroups) {
        const { error: grpErr } = await sb.from('margin_study_groups').upsert({
          id: grp.id,
          name: grp.name,
          description: grp.description,
          invite_code: grp.inviteCode.toUpperCase(),
          goal_type: grp.goalType,
          goal_minutes: grp.goalMinutes,
          created_by: demo.id,
          created_at: grp.createdAt,
        });
        if (grpErr) {
          throw formatSupabaseError('Demo study group seed failed', grpErr);
        }

        const memberRows = grp.members.map((member) => ({
          group_id: grp.id,
          user_id: member.isCurrentUser ? demo.id : member.id,
          display_name: member.name,
          role: member.role,
          share_status: member.shareStatus,
          share_duration: member.shareDuration,
          current_status: member.currentStatus,
          current_subject_label: member.currentSubjectLabel ?? null,
          today_studied_minutes: member.isCurrentUser
            ? telemetry.todayStudiedMinutes
            : (member.todayStudiedMinutes ?? 0),
          weekly_studied_minutes: member.isCurrentUser
            ? telemetry.weeklyStudiedMinutes
            : (member.weeklyStudiedMinutes ?? 0),
          joined_at: grp.createdAt,
          updated_at: nowIso,
        }));
        if (memberRows.length > 0) {
          const { error: memErr } = await sb
            .from('margin_study_group_members')
            .upsert(memberRows, { onConflict: 'group_id,user_id' });
          if (memErr) {
            throw formatSupabaseError('Demo group members seed failed', memErr);
          }
        }

        const activityRows = grp.recentActivity.map((act) => ({
          id: act.id,
          group_id: grp.id,
          user_id: demo.id,
          member_name: act.memberName,
          summary: act.summary,
          created_at: act.timestamp,
        }));
        if (activityRows.length > 0) {
          const { error: actErr } = await sb
            .from('margin_study_group_activity')
            .upsert(activityRows);
          if (actErr) {
            throw formatSupabaseError('Demo group activity seed failed', actErr);
          }
        }
      }
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  await bootstrapPromise;
}

interface SbStudyGroupRow {
  id: string;
  name: string;
  description: string;
  invite_code: string;
  goal_type: 'daily' | 'weekly';
  goal_minutes: number;
  created_by: string;
  created_at: string;
}

interface SbGroupMemberRow {
  group_id: string;
  user_id: string;
  display_name: string;
  role: 'admin' | 'member';
  share_status: boolean;
  share_duration: boolean;
  current_status: string;
  current_subject_label: string | null;
  today_studied_minutes: number;
  weekly_studied_minutes: number;
}

interface SbGroupActivityRow {
  id: string;
  group_id: string;
  member_name: string;
  summary: string;
  created_at: string;
}

function hydrateStudyGroup(
  groupRow: SbStudyGroupRow,
  memberRows: SbGroupMemberRow[],
  activityRows: SbGroupActivityRow[],
  viewerUserId: string
): StudyGroup {
  const members: StudyGroupMember[] = memberRows.map((m) => {
    const isCurrentUser = m.user_id === viewerUserId;
    let status: StudyGroupMember['currentStatus'] = 'Private';
    if (isCurrentUser || m.share_status) {
      if (
        m.current_status === 'Studying' ||
        m.current_status === 'On break' ||
        m.current_status === 'Offline' ||
        m.current_status === 'Private'
      ) {
        status = m.current_status;
      } else {
        status = 'Offline';
      }
    }

    return {
      id: m.user_id,
      name: m.display_name,
      role: m.role,
      isCurrentUser,
      shareStatus: m.share_status,
      shareDuration: m.share_duration,
      currentStatus: status,
      currentSubjectLabel: m.share_status ? (m.current_subject_label ?? undefined) : undefined,
      todayStudiedMinutes: m.share_duration ? m.today_studied_minutes : null,
      weeklyStudiedMinutes: m.share_duration ? m.weekly_studied_minutes : null,
    };
  });

  const recentActivity: GroupActivityItem[] = activityRows.map((a) => ({
    id: a.id,
    memberName: a.member_name,
    summary: a.summary,
    timestamp: a.created_at,
  }));

  return {
    id: groupRow.id,
    name: groupRow.name,
    description: groupRow.description,
    inviteCode: groupRow.invite_code,
    goalType: groupRow.goal_type,
    goalMinutes: groupRow.goal_minutes,
    members,
    recentActivity,
    createdAt: groupRow.created_at,
  };
}

async function fetchGroupWithRelations(
  groupRow: SbStudyGroupRow,
  viewerUserId: string
): Promise<StudyGroup> {
  const sb = getClient();
  const [membersRes, activityRes] = await Promise.all([
    sb
      .from('margin_study_group_members')
      .select(
        'group_id, user_id, display_name, role, share_status, share_duration, current_status, current_subject_label, today_studied_minutes, weekly_studied_minutes'
      )
      .eq('group_id', groupRow.id)
      .order('joined_at', { ascending: true }),
    sb
      .from('margin_study_group_activity')
      .select('id, group_id, member_name, summary, created_at')
      .eq('group_id', groupRow.id)
      .order('created_at', { ascending: false })
      .limit(15),
  ]);

  return hydrateStudyGroup(
    groupRow,
    (membersRes.data ?? []) as SbGroupMemberRow[],
    (activityRes.data ?? []) as SbGroupActivityRow[],
    viewerUserId
  );
}

export async function sbFindUserByEmail(email: string): Promise<DbUserRow | undefined> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const { data, error } = await sb
    .from('margin_users')
    .select('*')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle();
  if (error) {
    throw formatSupabaseError('User lookup failed', error);
  }
  return (data as DbUserRow | null) ?? undefined;
}

export async function sbFindUserById(userId: string): Promise<DbUserRow | undefined> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const { data, error } = await sb
    .from('margin_users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    throw formatSupabaseError('User lookup failed', error);
  }
  return (data as DbUserRow | null) ?? undefined;
}

export async function sbCreateUserAccount(input: {
  name: string;
  email: string;
  passwordHash: string;
  institution?: string;
  semester?: string;
}): Promise<DbUserRow> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const id = `stu-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const institution = (input.institution ?? '').trim() || 'University';
  const program = 'Undergraduate Studies';
  const semester = (input.semester ?? '').trim() || 'Semester 1';

  const { data: created, error } = await sb
    .from('margin_users')
    .insert({
      id,
      email: normalizedEmail,
      password_hash: input.passwordHash,
      name,
      institution,
      program,
      semester,
      is_demo: false,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select('*')
    .single();

  if (error || !created) {
    throw error
      ? formatSupabaseError('User creation failed', error)
      : new Error('Supabase — User creation failed: No record returned.');
  }

  const profile: UserProfile = rowToUserProfile(created as DbUserRow);
  const starter = createStarterWorkspaceForUser(profile);
  const { error: wsInsertErr } = await sb.from('margin_workspaces').insert({
    user_id: id,
    state_json: starter,
    updated_at: nowIso,
  });
  if (wsInsertErr) {
    throw formatSupabaseError('Starter workspace creation failed', wsInsertErr);
  }

  return created as DbUserRow;
}

export async function sbGetUserStudyGroups(viewerUserId: string): Promise<{
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const { data: myMemberships } = await sb
    .from('margin_study_group_members')
    .select('group_id')
    .eq('user_id', viewerUserId);

  const joinedIds = new Set(((myMemberships ?? []) as Array<{ group_id: string }>).map((m) => m.group_id));

  const { data: allGroupsRaw } = await sb
    .from('margin_study_groups')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(40);

  const allGroups = (allGroupsRaw ?? []) as SbStudyGroupRow[];
  const joinedRows = allGroups.filter((g) => joinedIds.has(g.id));
  const unjoinedRows = allGroups.filter((g) => !joinedIds.has(g.id)).slice(0, 10);

  const [studyGroups, directoryGroups] = await Promise.all([
    Promise.all(joinedRows.map((g) => fetchGroupWithRelations(g, viewerUserId))),
    Promise.all(unjoinedRows.map((g) => fetchGroupWithRelations(g, viewerUserId))),
  ]);

  return { studyGroups, directoryGroups };
}

export async function sbHydrateWorkspaceForUser(user: DbUserRow): Promise<{
  workspace: WorkspaceState;
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const [{ data: wsRow }, groupsRes] = await Promise.all([
    sb.from('margin_workspaces').select('state_json').eq('user_id', user.id).maybeSingle(),
    sbGetUserStudyGroups(user.id),
  ]);

  const rawJson = (wsRow as { state_json?: unknown } | null)?.state_json;
  const parsed =
    rawJson && typeof rawJson === 'object' ? (rawJson as Partial<WorkspaceState>) : {};

  const workspace = mergeHydratedWorkspace(
    user,
    parsed,
    groupsRes.studyGroups,
    groupsRes.directoryGroups
  );
  return {
    workspace,
    studyGroups: groupsRes.studyGroups,
    directoryGroups: groupsRes.directoryGroups,
  };
}

export async function sbSaveUserWorkspace(
  user: DbUserRow,
  incomingState: WorkspaceState
): Promise<WorkspaceState> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const nowIso = new Date().toISOString();

  const safeName = (incomingState.profile?.name ?? user.name).trim().slice(0, 120) || user.name;
  const safeInstitution =
    (incomingState.profile?.institution ?? user.institution).trim().slice(0, 160) ||
    user.institution;
  const safeProgram =
    (incomingState.profile?.program ?? user.program).trim().slice(0, 160) || user.program;
  const safeSemester =
    (incomingState.profile?.semester ?? user.semester).trim().slice(0, 80) || user.semester;

  const { error: userUpdateErr } = await sb
    .from('margin_users')
    .update({
      name: safeName,
      institution: safeInstitution,
      program: safeProgram,
      semester: safeSemester,
      updated_at: nowIso,
    })
    .eq('id', user.id);
  if (userUpdateErr) {
    throw formatSupabaseError('Profile update failed', userUpdateErr);
  }

  const sanitizedForBlob: WorkspaceState = {
    ...incomingState,
    profile: {
      id: user.id,
      email: user.email,
      name: safeName,
      institution: safeInstitution,
      program: safeProgram,
      semester: safeSemester,
      isDemoSignedIn: true,
    },
    studyGroups: [],
    joinableDirectoryGroups: [],
  };

  const { error: wsSaveErr } = await sb.from('margin_workspaces').upsert({
    user_id: user.id,
    state_json: sanitizedForBlob,
    updated_at: nowIso,
  });
  if (wsSaveErr) {
    throw formatSupabaseError('Workspace save failed', wsSaveErr);
  }

  const telemetry = computeStudyTelemetry(incomingState);
  const { error: memberSyncErr } = await sb
    .from('margin_study_group_members')
    .update({
      display_name: safeName,
      current_status: telemetry.currentStatus,
      current_subject_label: telemetry.currentSubjectLabel ?? null,
      today_studied_minutes: telemetry.todayStudiedMinutes,
      weekly_studied_minutes: telemetry.weeklyStudiedMinutes,
      updated_at: nowIso,
    })
    .eq('user_id', user.id);
  if (memberSyncErr) {
    throw formatSupabaseError('Study telemetry sync failed', memberSyncErr);
  }

  const updatedUser = (await sbFindUserById(user.id)) ?? user;
  return (await sbHydrateWorkspaceForUser(updatedUser)).workspace;
}

export async function sbResetUserWorkspace(user: DbUserRow): Promise<WorkspaceState> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const nowIso = new Date().toISOString();
  const profile = rowToUserProfile(user);
  const fresh = isDemoRow(user)
    ? createSeedWorkspace()
    : createStarterWorkspaceForUser(profile);

  const blob: WorkspaceState = {
    ...fresh,
    profile,
    studyGroups: [],
    joinableDirectoryGroups: [],
  };

  await sb.from('margin_workspaces').upsert({
    user_id: user.id,
    state_json: blob,
    updated_at: nowIso,
  });

  const telemetry = computeStudyTelemetry(fresh);
  await sb
    .from('margin_study_group_members')
    .update({
      current_status: telemetry.currentStatus,
      current_subject_label: telemetry.currentSubjectLabel ?? null,
      today_studied_minutes: telemetry.todayStudiedMinutes,
      weekly_studied_minutes: telemetry.weeklyStudiedMinutes,
      updated_at: nowIso,
    })
    .eq('user_id', user.id);

  return (await sbHydrateWorkspaceForUser(user)).workspace;
}

async function generateUniqueSupabaseInviteCode(): Promise<string> {
  const sb = getClient();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 8; attempt++) {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[crypto.randomInt(0, chars.length)];
    }
    const candidate = `MRG-${suffix}`;
    const { data } = await sb
      .from('margin_study_groups')
      .select('id')
      .eq('invite_code', candidate)
      .maybeSingle();
    if (!data) return candidate;
  }
  return `MRG-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export async function sbCreateSharedStudyGroup(
  user: DbUserRow,
  input: { name: string; description: string; goalType: 'daily' | 'weekly'; goalMinutes: number },
  privacyDefaults: { shareStatus: boolean; shareDuration: boolean }
): Promise<StudyGroup> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const nowIso = new Date().toISOString();
  const groupId = `grp-${crypto.randomUUID()}`;
  const inviteCode = await generateUniqueSupabaseInviteCode();
  const safeName = input.name.trim().slice(0, 80);
  const safeDesc = input.description.trim().slice(0, 240);
  const safeGoalMinutes = Math.max(15, Math.min(5000, Math.round(input.goalMinutes)));

  const hydrated = (await sbHydrateWorkspaceForUser(user)).workspace;
  const telemetry = computeStudyTelemetry(hydrated);

  const { data: createdGroup, error } = await sb
    .from('margin_study_groups')
    .insert({
      id: groupId,
      name: safeName,
      description: safeDesc,
      invite_code: inviteCode,
      goal_type: input.goalType,
      goal_minutes: safeGoalMinutes,
      created_by: user.id,
      created_at: nowIso,
    })
    .select('*')
    .single();

  if (error || !createdGroup) {
    throw error
      ? formatSupabaseError('Create study group failed', error)
      : new Error('Supabase — Create study group failed: No record returned.');
  }

  const { error: memberInsertErr } = await sb.from('margin_study_group_members').insert({
    group_id: groupId,
    user_id: user.id,
    display_name: user.name,
    role: 'admin',
    share_status: privacyDefaults.shareStatus,
    share_duration: privacyDefaults.shareDuration,
    current_status: telemetry.currentStatus,
    current_subject_label: telemetry.currentSubjectLabel ?? null,
    today_studied_minutes: telemetry.todayStudiedMinutes,
    weekly_studied_minutes: telemetry.weeklyStudiedMinutes,
    joined_at: nowIso,
    updated_at: nowIso,
  });
  if (memberInsertErr) {
    throw formatSupabaseError('Add group creator failed', memberInsertErr);
  }

  const { error: actInsertErr } = await sb.from('margin_study_group_activity').insert({
    id: `ga-${crypto.randomUUID()}`,
    group_id: groupId,
    user_id: user.id,
    member_name: user.name,
    summary: 'Created this study circle',
    created_at: nowIso,
  });
  if (actInsertErr) {
    throw formatSupabaseError('Create group activity failed', actInsertErr);
  }

  return fetchGroupWithRelations(createdGroup as SbStudyGroupRow, user.id);
}

export async function sbJoinSharedStudyGroupByCode(
  user: DbUserRow,
  rawCode: string,
  privacyDefaults: { shareStatus: boolean; shareDuration: boolean }
): Promise<{ ok: boolean; message: string; group?: StudyGroup }> {
  await ensureDemoBootstrapped();
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, message: 'Enter an invitation code.' };
  }

  const sb = getClient();
  const { data: groupRow } = await sb
    .from('margin_study_groups')
    .select('*')
    .eq('invite_code', code)
    .maybeSingle();

  if (!groupRow) {
    return { ok: false, message: 'No study group found with that invitation code.' };
  }

  const typedGroup = groupRow as SbStudyGroupRow;
  const { data: existingMember } = await sb
    .from('margin_study_group_members')
    .select('user_id')
    .eq('group_id', typedGroup.id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existingMember) {
    return { ok: false, message: `You are already a member of ${typedGroup.name}.` };
  }

  const nowIso = new Date().toISOString();
  const hydrated = (await sbHydrateWorkspaceForUser(user)).workspace;
  const telemetry = computeStudyTelemetry(hydrated);

  await sb.from('margin_study_group_members').insert({
    group_id: typedGroup.id,
    user_id: user.id,
    display_name: user.name,
    role: 'member',
    share_status: privacyDefaults.shareStatus,
    share_duration: privacyDefaults.shareDuration,
    current_status: telemetry.currentStatus,
    current_subject_label: telemetry.currentSubjectLabel ?? null,
    today_studied_minutes: telemetry.todayStudiedMinutes,
    weekly_studied_minutes: telemetry.weeklyStudiedMinutes,
    joined_at: nowIso,
    updated_at: nowIso,
  });

  await sb.from('margin_study_group_activity').insert({
    id: `ga-${crypto.randomUUID()}`,
    group_id: typedGroup.id,
    user_id: user.id,
    member_name: user.name,
    summary: 'Joined the study circle via invite code',
    created_at: nowIso,
  });

  return {
    ok: true,
    message: `Joined ${typedGroup.name}.`,
    group: await fetchGroupWithRelations(typedGroup, user.id),
  };
}

export async function sbLeaveSharedStudyGroup(user: DbUserRow, groupId: string): Promise<boolean> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const { data: membership } = await sb
    .from('margin_study_group_members')
    .select('role')
    .eq('group_id', groupId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!membership) return false;

  await sb
    .from('margin_study_group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', user.id);

  const { data: nextMembers } = await sb
    .from('margin_study_group_members')
    .select('user_id')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true })
    .limit(1);

  const nextMember = (nextMembers ?? [])[0] as { user_id: string } | undefined;
  if (!nextMember) {
    await sb.from('margin_study_groups').delete().eq('id', groupId);
    return true;
  }

  if ((membership as { role: string }).role === 'admin') {
    await sb
      .from('margin_study_group_members')
      .update({ role: 'admin' })
      .eq('group_id', groupId)
      .eq('user_id', nextMember.user_id);
  }

  await sb.from('margin_study_group_activity').insert({
    id: `ga-${crypto.randomUUID()}`,
    group_id: groupId,
    user_id: user.id,
    member_name: user.name,
    summary: 'Left the study circle',
    created_at: new Date().toISOString(),
  });

  return true;
}

export async function sbUpdateSharedGroupPrivacy(
  user: DbUserRow,
  groupId: string,
  patch: { shareStatus?: boolean; shareDuration?: boolean }
): Promise<StudyGroup | null> {
  await ensureDemoBootstrapped();
  const sb = getClient();
  const { data: existing } = await sb
    .from('margin_study_group_members')
    .select('share_status, share_duration')
    .eq('group_id', groupId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!existing) return null;
  const typedExisting = existing as { share_status: boolean; share_duration: boolean };
  const shareStatus = patch.shareStatus ?? typedExisting.share_status;
  const shareDuration = patch.shareDuration ?? typedExisting.share_duration;

  const hydrated = (await sbHydrateWorkspaceForUser(user)).workspace;
  const telemetry = computeStudyTelemetry(hydrated);
  const nowIso = new Date().toISOString();

  await sb
    .from('margin_study_group_members')
    .update({
      share_status: shareStatus,
      share_duration: shareDuration,
      current_status: telemetry.currentStatus,
      current_subject_label: telemetry.currentSubjectLabel ?? null,
      today_studied_minutes: telemetry.todayStudiedMinutes,
      weekly_studied_minutes: telemetry.weeklyStudiedMinutes,
      updated_at: nowIso,
    })
    .eq('group_id', groupId)
    .eq('user_id', user.id);

  const { data: groupRow } = await sb
    .from('margin_study_groups')
    .select('*')
    .eq('id', groupId)
    .single();
  return fetchGroupWithRelations(groupRow as SbStudyGroupRow, user.id);
}

export async function sbRemoveSharedGroupMember(
  actingUser: DbUserRow,
  groupId: string,
  targetMemberId: string
): Promise<{ ok: boolean; error?: string; group?: StudyGroup }> {
  await ensureDemoBootstrapped();
  if (targetMemberId === actingUser.id) {
    return { ok: false, error: 'Use Leave Circle to remove yourself from the group.' };
  }

  const sb = getClient();
  const { data: actor } = await sb
    .from('margin_study_group_members')
    .select('role')
    .eq('group_id', groupId)
    .eq('user_id', actingUser.id)
    .maybeSingle();

  if (!actor || (actor as { role: string }).role !== 'admin') {
    return { ok: false, error: 'Only group admins can remove members.' };
  }

  const { data: target } = await sb
    .from('margin_study_group_members')
    .select('display_name')
    .eq('group_id', groupId)
    .eq('user_id', targetMemberId)
    .maybeSingle();

  if (!target) {
    return { ok: false, error: 'Member not found in this group.' };
  }

  await sb
    .from('margin_study_group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', targetMemberId);

  await sb.from('margin_study_group_activity').insert({
    id: `ga-${crypto.randomUUID()}`,
    group_id: groupId,
    user_id: actingUser.id,
    member_name: actingUser.name,
    summary: `Removed ${(target as { display_name: string }).display_name} from the group`,
    created_at: new Date().toISOString(),
  });

  const { data: groupRow } = await sb
    .from('margin_study_groups')
    .select('*')
    .eq('id', groupId)
    .single();
  return { ok: true, group: await fetchGroupWithRelations(groupRow as SbStudyGroupRow, actingUser.id) };
}

export async function sbPostSharedGroupActivity(
  user: DbUserRow,
  summary: string,
  groupId?: string
): Promise<boolean> {
  await ensureDemoBootstrapped();
  const safeSummary = summary.trim().slice(0, 240);
  if (!safeSummary) return false;

  const sb = getClient();
  const nowIso = new Date().toISOString();

  if (groupId) {
    const { data: member } = await sb
      .from('margin_study_group_members')
      .select('share_status')
      .eq('group_id', groupId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!member) return false;

    await sb.from('margin_study_group_activity').insert({
      id: `ga-${crypto.randomUUID()}`,
      group_id: groupId,
      user_id: user.id,
      member_name: user.name,
      summary: safeSummary,
      created_at: nowIso,
    });
    return true;
  }

  const { data: joined } = await sb
    .from('margin_study_group_members')
    .select('group_id, share_status')
    .eq('user_id', user.id);

  const rows = ((joined ?? []) as Array<{ group_id: string; share_status: boolean }>)
    .filter((r) => r.share_status)
    .map((r) => ({
      id: `ga-${crypto.randomUUID()}`,
      group_id: r.group_id,
      user_id: user.id,
      member_name: user.name,
      summary: safeSummary,
      created_at: nowIso,
    }));

  if (rows.length > 0) {
    await sb.from('margin_study_group_activity').insert(rows);
  }
  return true;
}
