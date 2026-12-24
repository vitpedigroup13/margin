import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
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
  isSupabaseConfigured,
  sbCheckHealth,
  sbCreateSharedStudyGroup,
  sbCreateUserAccount,
  sbFindUserByEmail,
  sbFindUserById,
  sbGetUserStudyGroups,
  sbHydrateWorkspaceForUser,
  sbJoinSharedStudyGroupByCode,
  sbLeaveSharedStudyGroup,
  sbPostSharedGroupActivity,
  sbRemoveSharedGroupMember,
  sbResetUserWorkspace,
  sbSaveUserWorkspace,
  sbUpdateSharedGroupPrivacy,
} from './supabaseStore.ts';
import {
  computeStudyTelemetry,
  createStarterWorkspaceForUser,
  DuplicateEmailError,
  isDemoRow,
  mergeHydratedWorkspace,
  rowToUserProfile,
  sanitizeIncomingWorkspace,
} from './workspaceUtils.ts';
import type { DbUserRow } from './workspaceUtils.ts';

export type { DbUserRow };
export { DuplicateEmailError, rowToUserProfile };

export function getDatabaseEngine(): 'supabase' | 'sqlite' {
  return isSupabaseConfigured() ? 'supabase' : 'sqlite';
}

export function assertProductionDatabaseConfig(): void {
  if (
    process.env.NODE_ENV === 'production' &&
    !isSupabaseConfigured() &&
    process.env.ALLOW_EPHEMERAL_SQLITE !== 'true'
  ) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production to prevent ephemeral SQLite data loss. Configure Supabase environment variables (or explicitly set ALLOW_EPHEMERAL_SQLITE=true only for temporary local testing).'
    );
  }
}

export async function checkDatabaseHealth(): Promise<{
  status: 'ok' | 'degraded';
  database: 'supabase' | 'sqlite';
  connected: boolean;
}> {
  if (isSupabaseConfigured()) {
    const res = await sbCheckHealth();
    return {
      status: res.ok ? 'ok' : 'degraded',
      database: 'supabase',
      connected: res.ok,
    };
  }
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_EPHEMERAL_SQLITE !== 'true'
  ) {
    return { status: 'degraded', database: 'sqlite', connected: false };
  }
  try {
    getSqliteDb().prepare('SELECT 1 AS ok').get();
    return { status: 'ok', database: 'sqlite', connected: true };
  } catch {
    return { status: 'degraded', database: 'sqlite', connected: false };
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ROOT =
  path.basename(__dirname) === 'server' ? path.resolve(__dirname, '..') : __dirname;
const DATA_DIR = path.join(APP_ROOT, 'data');
const DB_PATH = path.join(DATA_DIR, 'margin.db');

let sqliteDbInstance: DatabaseSync | null = null;

export function getSqliteDb(): DatabaseSync {
  if (sqliteDbInstance) return sqliteDbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const sqlite = new DatabaseSync(DB_PATH);
  sqlite.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      institution TEXT NOT NULL,
      program TEXT NOT NULL,
      semester TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      invite_code TEXT UNIQUE NOT NULL,
      goal_type TEXT NOT NULL CHECK(goal_type IN ('daily', 'weekly')),
      goal_minutes INTEGER NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_group_members (
      group_id TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'member')),
      share_status INTEGER NOT NULL DEFAULT 1,
      share_duration INTEGER NOT NULL DEFAULT 0,
      current_status TEXT NOT NULL DEFAULT 'Offline',
      current_subject_label TEXT,
      today_studied_minutes INTEGER NOT NULL DEFAULT 0,
      weekly_studied_minutes INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS study_group_activity (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      member_name TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  sqliteDbInstance = sqlite;
  bootstrapSqliteInitialData(sqlite);
  return sqlite;
}

function bootstrapSqliteInitialData(sqlite: DatabaseSync): void {
  const countRow = sqlite.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (countRow.count > 0) return;

  const nowIso = new Date().toISOString();
  const seed = createSeedWorkspace();
  const demoProfile = seed.profile;

  sqlite
    .prepare(`
      INSERT INTO users (id, email, password_hash, name, institution, program, semester, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      demoProfile.id,
      demoProfile.email.toLowerCase(),
      DEMO_NO_PASSWORD_SENTINEL,
      demoProfile.name,
      demoProfile.institution,
      demoProfile.program,
      demoProfile.semester,
      1,
      nowIso,
      nowIso
    );

  const storedDemoWorkspace: WorkspaceState = {
    ...seed,
    studyGroups: [],
    joinableDirectoryGroups: [],
  };

  sqlite
    .prepare(`
      INSERT INTO workspaces (user_id, state_json, updated_at)
      VALUES (?, ?, ?)
    `)
    .run(demoProfile.id, JSON.stringify(storedDemoWorkspace), nowIso);

  const insertGroup = sqlite.prepare(`
    INSERT INTO study_groups (id, name, description, invite_code, goal_type, goal_minutes, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertMember = sqlite.prepare(`
    INSERT INTO study_group_members (
      group_id, user_id, display_name, role, share_status, share_duration,
      current_status, current_subject_label, today_studied_minutes, weekly_studied_minutes,
      joined_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertActivity = sqlite.prepare(`
    INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const allSeedGroups = [...seed.studyGroups, ...seed.joinableDirectoryGroups];
  const demoTelemetry = computeStudyTelemetry(seed);

  for (const grp of allSeedGroups) {
    insertGroup.run(
      grp.id,
      grp.name,
      grp.description,
      grp.inviteCode.toUpperCase(),
      grp.goalType,
      grp.goalMinutes,
      demoProfile.id,
      grp.createdAt
    );

    for (const member of grp.members) {
      const userId = member.isCurrentUser ? demoProfile.id : member.id;
      const todayMins = member.isCurrentUser
        ? demoTelemetry.todayStudiedMinutes
        : (member.todayStudiedMinutes ?? 0);
      const weeklyMins = member.isCurrentUser
        ? demoTelemetry.weeklyStudiedMinutes
        : (member.weeklyStudiedMinutes ?? 0);

      insertMember.run(
        grp.id,
        userId,
        member.name,
        member.role,
        member.shareStatus ? 1 : 0,
        member.shareDuration ? 1 : 0,
        member.currentStatus,
        member.currentSubjectLabel ?? null,
        todayMins,
        weeklyMins,
        grp.createdAt,
        nowIso
      );
    }

    for (const act of grp.recentActivity) {
      insertActivity.run(
        act.id,
        grp.id,
        demoProfile.id,
        act.memberName,
        act.summary,
        act.timestamp
      );
    }
  }
}

interface SqliteStudyGroupRow {
  id: string;
  name: string;
  description: string;
  invite_code: string;
  goal_type: 'daily' | 'weekly';
  goal_minutes: number;
  created_by: string;
  created_at: string;
}

interface SqliteGroupMemberRow {
  group_id: string;
  user_id: string;
  display_name: string;
  role: 'admin' | 'member';
  share_status: number;
  share_duration: number;
  current_status: string;
  current_subject_label: string | null;
  today_studied_minutes: number;
  weekly_studied_minutes: number;
}

interface SqliteGroupActivityRow {
  id: string;
  group_id: string;
  member_name: string;
  summary: string;
  created_at: string;
}

function buildSqliteStudyGroupDTO(
  sqlite: DatabaseSync,
  groupRow: SqliteStudyGroupRow,
  viewerUserId: string
): StudyGroup {
  const memberRows = sqlite
    .prepare(`
      SELECT group_id, user_id, display_name, role, share_status, share_duration,
             current_status, current_subject_label, today_studied_minutes, weekly_studied_minutes
      FROM study_group_members
      WHERE group_id = ?
      ORDER BY joined_at ASC
    `)
    .all(groupRow.id) as unknown as SqliteGroupMemberRow[];

  const activityRows = sqlite
    .prepare(`
      SELECT id, group_id, member_name, summary, created_at
      FROM study_group_activity
      WHERE group_id = ?
      ORDER BY created_at DESC
      LIMIT 15
    `)
    .all(groupRow.id) as unknown as SqliteGroupActivityRow[];

  const members: StudyGroupMember[] = memberRows.map((m) => {
    const isCurrentUser = m.user_id === viewerUserId;
    const shareStatus = m.share_status === 1;
    const shareDuration = m.share_duration === 1;

    let status: StudyGroupMember['currentStatus'] = 'Private';
    if (isCurrentUser || shareStatus) {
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
      shareStatus,
      shareDuration,
      currentStatus: status,
      currentSubjectLabel: shareStatus ? (m.current_subject_label ?? undefined) : undefined,
      todayStudiedMinutes: shareDuration ? m.today_studied_minutes : null,
      weeklyStudiedMinutes: shareDuration ? m.weekly_studied_minutes : null,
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

function getSqliteUserStudyGroupsSync(viewerUserId: string): {
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
} {
  const sqlite = getSqliteDb();
  const joinedRows = sqlite
    .prepare(`
      SELECT g.*
      FROM study_groups g
      INNER JOIN study_group_members m ON m.group_id = g.id
      WHERE m.user_id = ?
      ORDER BY g.created_at DESC
    `)
    .all(viewerUserId) as unknown as SqliteStudyGroupRow[];

  const unjoinedRows = sqlite
    .prepare(`
      SELECT g.*
      FROM study_groups g
      WHERE g.created_by = 'student-demo-1'
        AND NOT EXISTS (
          SELECT 1 FROM study_group_members m
          WHERE m.group_id = g.id AND m.user_id = ?
        )
      ORDER BY g.created_at DESC
      LIMIT 10
    `)
    .all(viewerUserId) as unknown as SqliteStudyGroupRow[];

  return {
    studyGroups: joinedRows.map((row) => buildSqliteStudyGroupDTO(sqlite, row, viewerUserId)),
    directoryGroups: unjoinedRows.map((row) => buildSqliteStudyGroupDTO(sqlite, row, viewerUserId)),
  };
}

function hydrateSqliteWorkspaceSync(user: DbUserRow): {
  workspace: WorkspaceState;
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
} {
  const sqlite = getSqliteDb();
  const row = sqlite
    .prepare('SELECT state_json FROM workspaces WHERE user_id = ? LIMIT 1')
    .get(user.id) as { state_json: string } | undefined;

  let parsed: Partial<WorkspaceState> = {};
  if (row?.state_json) {
    try {
      parsed = JSON.parse(row.state_json) as Partial<WorkspaceState>;
    } catch {
      parsed = {};
    }
  }

  const { studyGroups, directoryGroups } = getSqliteUserStudyGroupsSync(user.id);
  const workspace = mergeHydratedWorkspace(user, parsed, studyGroups, directoryGroups);
  return { workspace, studyGroups, directoryGroups };
}

function generateSqliteInviteCode(sqlite: DatabaseSync): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 8; attempt++) {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[crypto.randomInt(0, chars.length)];
    }
    const candidate = `MRG-${suffix}`;
    const existing = sqlite
      .prepare('SELECT id FROM study_groups WHERE invite_code = ? LIMIT 1')
      .get(candidate);
    if (!existing) return candidate;
  }
  return `MRG-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export async function findUserByEmail(email: string): Promise<DbUserRow | undefined> {
  if (isSupabaseConfigured()) return sbFindUserByEmail(email);
  return getSqliteDb()
    .prepare('SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1')
    .get(email.trim()) as DbUserRow | undefined;
}

export async function findUserById(userId: string): Promise<DbUserRow | undefined> {
  if (isSupabaseConfigured()) return sbFindUserById(userId);
  return getSqliteDb()
    .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
    .get(userId) as DbUserRow | undefined;
}

export async function createUserAccount(input: {
  name: string;
  email: string;
  passwordHash: string;
  institution?: string;
  program?: string;
  semester?: string;
}): Promise<DbUserRow> {
  if (isSupabaseConfigured()) return sbCreateUserAccount(input);

  const sqlite = getSqliteDb();
  const id = `stu-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const name = input.name.trim().slice(0, 120);
  const institution = (input.institution ?? '').trim().slice(0, 160) || 'University';
  const program = (input.program ?? '').trim().slice(0, 160) || 'Undergraduate Studies';
  const semester = (input.semester ?? '').trim().slice(0, 80) || 'Semester 1';

  try {
    sqlite
      .prepare(`
        INSERT INTO users (id, email, password_hash, name, institution, program, semester, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(id, normalizedEmail, input.passwordHash, name, institution, program, semester, nowIso, nowIso);
  } catch (err) {
    if (err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
      throw new DuplicateEmailError();
    }
    throw err;
  }

  const profile: UserProfile = {
    id,
    name,
    email: normalizedEmail,
    institution,
    program,
    semester,
    isDemoSignedIn: true,
  };
  const starter = createStarterWorkspaceForUser(profile);
  try {
    sqlite
      .prepare(`
        INSERT INTO workspaces (user_id, state_json, updated_at)
        VALUES (?, ?, ?)
      `)
      .run(id, JSON.stringify(starter), nowIso);
  } catch (err) {
    sqlite.prepare('DELETE FROM users WHERE id = ?').run(id);
    throw err;
  }

  return (await findUserById(id))!;
}

export async function hydrateWorkspaceForUser(user: DbUserRow): Promise<{
  workspace: WorkspaceState;
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}> {
  if (isSupabaseConfigured()) return sbHydrateWorkspaceForUser(user);
  return hydrateSqliteWorkspaceSync(user);
}

export async function saveUserWorkspace(
  user: DbUserRow,
  incomingState: WorkspaceState
): Promise<WorkspaceState> {
  if (isSupabaseConfigured()) return sbSaveUserWorkspace(user, incomingState);

  const sqlite = getSqliteDb();
  const nowIso = new Date().toISOString();

  const { safeProfile, blob } = sanitizeIncomingWorkspace(user, incomingState);

  sqlite
    .prepare(`
      UPDATE users
      SET name = ?, institution = ?, program = ?, semester = ?, updated_at = ?
      WHERE id = ?
    `)
    .run(
      safeProfile.name,
      safeProfile.institution,
      safeProfile.program,
      safeProfile.semester,
      nowIso,
      user.id
    );

  sqlite
    .prepare(`
      INSERT INTO workspaces (user_id, state_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at
    `)
    .run(user.id, JSON.stringify(blob), nowIso);

  const telemetry = computeStudyTelemetry(blob);
  sqlite
    .prepare(`
      UPDATE study_group_members
      SET display_name = ?,
          current_status = ?,
          current_subject_label = ?,
          today_studied_minutes = ?,
          weekly_studied_minutes = ?,
          updated_at = ?
      WHERE user_id = ?
    `)
    .run(
      safeProfile.name,
      telemetry.currentStatus,
      telemetry.currentSubjectLabel ?? null,
      telemetry.todayStudiedMinutes,
      telemetry.weeklyStudiedMinutes,
      nowIso,
      user.id
    );

  const updatedUser = (await findUserById(user.id)) ?? user;
  return hydrateSqliteWorkspaceSync(updatedUser).workspace;
}

export async function resetUserWorkspaceInDb(user: DbUserRow): Promise<WorkspaceState> {
  if (isSupabaseConfigured()) return sbResetUserWorkspace(user);

  const sqlite = getSqliteDb();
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

  sqlite
    .prepare(`
      INSERT INTO workspaces (user_id, state_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at
    `)
    .run(user.id, JSON.stringify(blob), nowIso);

  const telemetry = computeStudyTelemetry(fresh);
  sqlite
    .prepare(`
      UPDATE study_group_members
      SET current_status = ?,
          current_subject_label = ?,
          today_studied_minutes = ?,
          weekly_studied_minutes = ?,
          updated_at = ?
      WHERE user_id = ?
    `)
    .run(
      telemetry.currentStatus,
      telemetry.currentSubjectLabel ?? null,
      telemetry.todayStudiedMinutes,
      telemetry.weeklyStudiedMinutes,
      nowIso,
      user.id
    );

  return hydrateSqliteWorkspaceSync(user).workspace;
}

export async function getUserStudyGroups(viewerUserId: string): Promise<{
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}> {
  if (isSupabaseConfigured()) return sbGetUserStudyGroups(viewerUserId);
  return getSqliteUserStudyGroupsSync(viewerUserId);
}

export async function createSharedStudyGroup(
  user: DbUserRow,
  input: { name: string; description: string; goalType: 'daily' | 'weekly'; goalMinutes: number },
  privacyDefaults: { shareStatus: boolean; shareDuration: boolean }
): Promise<StudyGroup> {
  if (isSupabaseConfigured()) return sbCreateSharedStudyGroup(user, input, privacyDefaults);

  const sqlite = getSqliteDb();
  const nowIso = new Date().toISOString();
  const groupId = `grp-${crypto.randomUUID()}`;
  const inviteCode = generateSqliteInviteCode(sqlite);
  const safeName = input.name.trim().slice(0, 80);
  const safeDesc = input.description.trim().slice(0, 240);
  const safeGoalMinutes = Math.max(15, Math.min(5000, Math.round(input.goalMinutes)));

  const hydrated = hydrateSqliteWorkspaceSync(user).workspace;
  const telemetry = computeStudyTelemetry(hydrated);

  sqlite
    .prepare(`
      INSERT INTO study_groups (id, name, description, invite_code, goal_type, goal_minutes, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(groupId, safeName, safeDesc, inviteCode, input.goalType, safeGoalMinutes, user.id, nowIso);

  sqlite
    .prepare(`
      INSERT INTO study_group_members (
        group_id, user_id, display_name, role, share_status, share_duration,
        current_status, current_subject_label, today_studied_minutes, weekly_studied_minutes,
        joined_at, updated_at
      )
      VALUES (?, ?, ?, 'admin', ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      groupId,
      user.id,
      user.name,
      privacyDefaults.shareStatus ? 1 : 0,
      privacyDefaults.shareDuration ? 1 : 0,
      telemetry.currentStatus,
      telemetry.currentSubjectLabel ?? null,
      telemetry.todayStudiedMinutes,
      telemetry.weeklyStudiedMinutes,
      nowIso,
      nowIso
    );

  sqlite
    .prepare(`
      INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(`ga-${crypto.randomUUID()}`, groupId, user.id, user.name, 'Created this study circle', nowIso);

  const createdRow = sqlite
    .prepare('SELECT * FROM study_groups WHERE id = ? LIMIT 1')
    .get(groupId) as unknown as SqliteStudyGroupRow;
  return buildSqliteStudyGroupDTO(sqlite, createdRow, user.id);
}

export async function joinSharedStudyGroupByCode(
  user: DbUserRow,
  rawCode: string,
  privacyDefaults: { shareStatus: boolean; shareDuration: boolean }
): Promise<{
  ok: boolean;
  message: string;
  reason?: 'bad_request' | 'not_found' | 'conflict';
  group?: StudyGroup;
}> {
  if (isSupabaseConfigured()) return sbJoinSharedStudyGroupByCode(user, rawCode, privacyDefaults);

  const sqlite = getSqliteDb();
  const code = rawCode.trim().toUpperCase();
  if (!code || code.length > 32) {
    return { ok: false, reason: 'bad_request', message: 'Enter a valid invitation code.' };
  }

  const groupRow = sqlite
    .prepare('SELECT * FROM study_groups WHERE upper(invite_code) = ? LIMIT 1')
    .get(code) as unknown as SqliteStudyGroupRow | undefined;

  if (!groupRow) {
    return {
      ok: false,
      reason: 'not_found',
      message: 'No study group found with that invitation code.',
    };
  }

  const existingMember = sqlite
    .prepare('SELECT user_id FROM study_group_members WHERE group_id = ? AND user_id = ? LIMIT 1')
    .get(groupRow.id, user.id);
  if (existingMember) {
    return {
      ok: false,
      reason: 'conflict',
      message: `You are already a member of ${groupRow.name}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const hydrated = hydrateSqliteWorkspaceSync(user).workspace;
  const telemetry = computeStudyTelemetry(hydrated);

  sqlite
    .prepare(`
      INSERT INTO study_group_members (
        group_id, user_id, display_name, role, share_status, share_duration,
        current_status, current_subject_label, today_studied_minutes, weekly_studied_minutes,
        joined_at, updated_at
      )
      VALUES (?, ?, ?, 'member', ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      groupRow.id,
      user.id,
      user.name,
      privacyDefaults.shareStatus ? 1 : 0,
      privacyDefaults.shareDuration ? 1 : 0,
      telemetry.currentStatus,
      telemetry.currentSubjectLabel ?? null,
      telemetry.todayStudiedMinutes,
      telemetry.weeklyStudiedMinutes,
      nowIso,
      nowIso
    );

  sqlite
    .prepare(`
      INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      `ga-${crypto.randomUUID()}`,
      groupRow.id,
      user.id,
      user.name,
      'Joined the study circle via invite code',
      nowIso
    );

  return {
    ok: true,
    message: `Joined ${groupRow.name}.`,
    group: buildSqliteStudyGroupDTO(sqlite, groupRow, user.id),
  };
}

export async function leaveSharedStudyGroup(user: DbUserRow, groupId: string): Promise<boolean> {
  if (isSupabaseConfigured()) return sbLeaveSharedStudyGroup(user, groupId);

  const sqlite = getSqliteDb();
  const membership = sqlite
    .prepare('SELECT role FROM study_group_members WHERE group_id = ? AND user_id = ? LIMIT 1')
    .get(groupId, user.id) as { role: string } | undefined;
  if (!membership) return false;

  sqlite
    .prepare('DELETE FROM study_group_members WHERE group_id = ? AND user_id = ?')
    .run(groupId, user.id);

  const remaining = sqlite
    .prepare(
      'SELECT user_id FROM study_group_members WHERE group_id = ? ORDER BY joined_at ASC LIMIT 1'
    )
    .get(groupId) as { user_id: string } | undefined;

  if (!remaining) {
    sqlite.prepare('DELETE FROM study_groups WHERE id = ?').run(groupId);
    return true;
  }

  if (membership.role === 'admin') {
    sqlite
      .prepare(`UPDATE study_group_members SET role = 'admin' WHERE group_id = ? AND user_id = ?`)
      .run(groupId, remaining.user_id);
  }

  sqlite
    .prepare(`
      INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      `ga-${crypto.randomUUID()}`,
      groupId,
      user.id,
      user.name,
      'Left the study circle',
      new Date().toISOString()
    );
  return true;
}

export async function updateSharedGroupPrivacy(
  user: DbUserRow,
  groupId: string,
  patch: { shareStatus?: boolean; shareDuration?: boolean }
): Promise<StudyGroup | null> {
  if (isSupabaseConfigured()) return sbUpdateSharedGroupPrivacy(user, groupId, patch);

  const sqlite = getSqliteDb();
  const existing = sqlite
    .prepare(
      'SELECT share_status, share_duration FROM study_group_members WHERE group_id = ? AND user_id = ? LIMIT 1'
    )
    .get(groupId, user.id) as { share_status: number; share_duration: number } | undefined;
  if (!existing) return null;

  const shareStatus =
    patch.shareStatus !== undefined ? (patch.shareStatus ? 1 : 0) : existing.share_status;
  const shareDuration =
    patch.shareDuration !== undefined ? (patch.shareDuration ? 1 : 0) : existing.share_duration;

  const hydrated = hydrateSqliteWorkspaceSync(user).workspace;
  const telemetry = computeStudyTelemetry(hydrated);
  const nowIso = new Date().toISOString();

  sqlite
    .prepare(`
      UPDATE study_group_members
      SET share_status = ?,
          share_duration = ?,
          current_status = ?,
          current_subject_label = ?,
          today_studied_minutes = ?,
          weekly_studied_minutes = ?,
          updated_at = ?
      WHERE group_id = ? AND user_id = ?
    `)
    .run(
      shareStatus,
      shareDuration,
      telemetry.currentStatus,
      telemetry.currentSubjectLabel ?? null,
      telemetry.todayStudiedMinutes,
      telemetry.weeklyStudiedMinutes,
      nowIso,
      groupId,
      user.id
    );

  const groupRow = sqlite
    .prepare('SELECT * FROM study_groups WHERE id = ? LIMIT 1')
    .get(groupId) as unknown as SqliteStudyGroupRow;
  return buildSqliteStudyGroupDTO(sqlite, groupRow, user.id);
}

export async function removeSharedGroupMember(
  actingUser: DbUserRow,
  groupId: string,
  targetMemberId: string
): Promise<{
  ok: boolean;
  reason?: 'bad_request' | 'forbidden' | 'not_found';
  error?: string;
  group?: StudyGroup;
}> {
  if (isSupabaseConfigured()) return sbRemoveSharedGroupMember(actingUser, groupId, targetMemberId);

  const sqlite = getSqliteDb();
  if (targetMemberId === actingUser.id) {
    return {
      ok: false,
      reason: 'bad_request',
      error: 'Use Leave Circle to remove yourself from the group.',
    };
  }

  const actor = sqlite
    .prepare('SELECT role FROM study_group_members WHERE group_id = ? AND user_id = ? LIMIT 1')
    .get(groupId, actingUser.id) as { role: string } | undefined;
  if (!actor || actor.role !== 'admin') {
    return { ok: false, reason: 'forbidden', error: 'Only group admins can remove members.' };
  }

  const target = sqlite
    .prepare(
      'SELECT display_name FROM study_group_members WHERE group_id = ? AND user_id = ? LIMIT 1'
    )
    .get(groupId, targetMemberId) as { display_name: string } | undefined;
  if (!target) {
    return { ok: false, reason: 'not_found', error: 'Member not found in this group.' };
  }

  sqlite
    .prepare('DELETE FROM study_group_members WHERE group_id = ? AND user_id = ?')
    .run(groupId, targetMemberId);

  sqlite
    .prepare(`
      INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      `ga-${crypto.randomUUID()}`,
      groupId,
      actingUser.id,
      actingUser.name,
      `Removed ${target.display_name} from the group`,
      new Date().toISOString()
    );

  const groupRow = sqlite
    .prepare('SELECT * FROM study_groups WHERE id = ? LIMIT 1')
    .get(groupId) as unknown as SqliteStudyGroupRow;
  return { ok: true, group: buildSqliteStudyGroupDTO(sqlite, groupRow, actingUser.id) };
}

export async function postSharedGroupActivity(
  user: DbUserRow,
  summary: string,
  groupId?: string
): Promise<boolean> {
  if (isSupabaseConfigured()) return sbPostSharedGroupActivity(user, summary, groupId);

  const sqlite = getSqliteDb();
  const safeSummary = summary.trim().slice(0, 240);
  if (!safeSummary) return false;
  const nowIso = new Date().toISOString();

  if (groupId) {
    const member = sqlite
      .prepare('SELECT share_status FROM study_group_members WHERE group_id = ? AND user_id = ? LIMIT 1')
      .get(groupId, user.id) as { share_status: number } | undefined;
    if (!member) return false;

    sqlite
      .prepare(`
        INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(`ga-${crypto.randomUUID()}`, groupId, user.id, user.name, safeSummary, nowIso);
    return true;
  }

  const joined = sqlite
    .prepare('SELECT group_id, share_status FROM study_group_members WHERE user_id = ?')
    .all(user.id) as Array<{ group_id: string; share_status: number }>;
  const insert = sqlite.prepare(`
    INSERT INTO study_group_activity (id, group_id, user_id, member_name, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const row of joined) {
    if (row.share_status !== 1) continue;
    insert.run(`ga-${crypto.randomUUID()}`, row.group_id, user.id, user.name, safeSummary, nowIso);
  }
  return true;
}
