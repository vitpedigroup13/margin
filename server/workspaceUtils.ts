import { createDemoWorkspace as createSeedWorkspace } from '../src/services/workspaceDefaults.ts';
import type { UserProfile, WorkspaceState } from '../src/types/margin.ts';

export interface DbUserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  institution: string;
  program: string;
  semester: string;
  is_demo: number | boolean;
  created_at: string;
  updated_at: string;
}

export function rowToUserProfile(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    institution: row.institution,
    program: row.program,
    semester: row.semester,
    isDemoSignedIn: true,
  };
}

export function getLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMondayWeekDateKeys(referenceDate: Date = new Date()): Set<string> {
  const copy = new Date(referenceDate);
  const day = copy.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMonday);
  const set = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const dt = new Date(copy);
    dt.setDate(copy.getDate() + i);
    set.add(getLocalDateKey(dt));
  }
  return set;
}

export class DuplicateEmailError extends Error {
  constructor(message = 'An account with that email already exists.') {
    super(message);
    this.name = 'DuplicateEmailError';
  }
}

export function computeStudyTelemetry(state: WorkspaceState): {
  todayStudiedMinutes: number;
  weeklyStudiedMinutes: number;
  currentStatus: 'Studying' | 'On break' | 'Offline';
  currentSubjectLabel: string | undefined;
} {
  const now = new Date();
  const todayISO = getLocalDateKey(now);
  const weekSet = getMondayWeekDateKeys(now);

  let todaySeconds = 0;
  let weeklySeconds = 0;
  for (const session of Array.isArray(state.studySessions) ? state.studySessions : []) {
    if (!session || typeof session.startedAt !== 'string') continue;
    const secs =
      typeof session.durationSeconds === 'number' && Number.isFinite(session.durationSeconds)
        ? Math.max(0, session.durationSeconds)
        : 0;
    const dateKey = session.startedAt.slice(0, 10);
    if (dateKey === todayISO) todaySeconds += secs;
    if (weekSet.has(dateKey)) weeklySeconds += secs;
  }

  let currentStatus: 'Studying' | 'On break' | 'Offline' = 'Offline';
  if (state.activeTimer?.status === 'running') {
    currentStatus = state.activeTimer.phase === 'break' ? 'On break' : 'Studying';
  }

  const subjects = Array.isArray(state.subjects) ? state.subjects : [];
  const activeSubject = subjects.find((s) => s && s.id === state.activeTimer?.subjectId);
  return {
    todayStudiedMinutes: Math.round(todaySeconds / 60),
    weeklyStudiedMinutes: Math.round(weeklySeconds / 60),
    currentStatus,
    currentSubjectLabel:
      typeof activeSubject?.name === 'string' ? activeSubject.name.slice(0, 120) : undefined,
  };
}

export function sanitizeIncomingWorkspace(
  user: DbUserRow,
  incoming: WorkspaceState
): {
  safeProfile: {
    name: string;
    institution: string;
    program: string;
    semester: string;
  };
  blob: WorkspaceState;
} {
  const safeName =
    (typeof incoming.profile?.name === 'string' ? incoming.profile.name : user.name)
      .trim()
      .slice(0, 120) || user.name;
  const safeInstitution =
    (typeof incoming.profile?.institution === 'string'
      ? incoming.profile.institution
      : user.institution
    )
      .trim()
      .slice(0, 160) || user.institution;
  const safeProgram =
    (typeof incoming.profile?.program === 'string' ? incoming.profile.program : user.program)
      .trim()
      .slice(0, 160) || user.program;
  const safeSemester =
    (typeof incoming.profile?.semester === 'string' ? incoming.profile.semester : user.semester)
      .trim()
      .slice(0, 80) || user.semester;

  const fallback = createStarterWorkspaceForUser({
    id: user.id,
    email: user.email,
    name: safeName,
    institution: safeInstitution,
    program: safeProgram,
    semester: safeSemester,
    isDemoSignedIn: true,
  });

  const capArray = <T>(val: unknown, max: number, fb: T[]): T[] =>
    Array.isArray(val) ? (val.slice(0, max) as T[]) : fb;

  const blob: WorkspaceState = {
    version:
      typeof incoming.version === 'number' && Number.isFinite(incoming.version)
        ? incoming.version
        : fallback.version,
    profile: {
      id: user.id,
      email: user.email,
      name: safeName,
      institution: safeInstitution,
      program: safeProgram,
      semester: safeSemester,
      isDemoSignedIn: true,
    },
    preferences:
      incoming.preferences && typeof incoming.preferences === 'object'
        ? { ...fallback.preferences, ...incoming.preferences }
        : fallback.preferences,
    activeTimer:
      incoming.activeTimer && typeof incoming.activeTimer === 'object'
        ? { ...fallback.activeTimer, ...incoming.activeTimer }
        : fallback.activeTimer,
    subjects: capArray(incoming.subjects, 200, []),
    chapters: capArray(incoming.chapters, 2000, []),
    tasks: capArray(incoming.tasks, 2000, []),
    timetableSessions: capArray(incoming.timetableSessions, 2000, []),
    studySessions: capArray(incoming.studySessions, 5000, []),
    exams: capArray(incoming.exams, 500, []),
    studyGroups: [],
    joinableDirectoryGroups: [],
    savedResources: capArray(incoming.savedResources, 500, []),
    recentResourceSearches: capArray(incoming.recentResourceSearches, 50, []),
    recentlyOpenedResourceIds: capArray(incoming.recentlyOpenedResourceIds, 100, []),
    recentlyOpenedResources: capArray(incoming.recentlyOpenedResources, 100, []),
    restPassDates: capArray(incoming.restPassDates, 1000, []),
    stampUnlockedAt:
      incoming.stampUnlockedAt && typeof incoming.stampUnlockedAt === 'object'
        ? incoming.stampUnlockedAt
        : {},
  };

  return {
    safeProfile: {
      name: safeName,
      institution: safeInstitution,
      program: safeProgram,
      semester: safeSemester,
    },
    blob,
  };
}

export function createStarterWorkspaceForUser(profile: UserProfile): WorkspaceState {
  const seed = createSeedWorkspace();
  return {
    ...seed,
    profile,
    studyGroups: [],
    joinableDirectoryGroups: [],
    subjects: [],
    chapters: [],
    tasks: [],
    timetableSessions: [],
    studySessions: [],
    exams: [],
    savedResources: [],
    recentResourceSearches: [],
    recentlyOpenedResourceIds: [],
    recentlyOpenedResources: [],
    restPassDates: [],
    stampUnlockedAt: {},
    activeTimer: {
      ...seed.activeTimer,
      status: 'idle',
      startedAtMs: null,
      accumulatedPausedMs: 0,
      lastPausedAtMs: null,
      subjectId: '',
      chapterId: '',
      taskId: '',
      sessionRecordedId: null,
      lastCompletedDurationSeconds: null,
    },
  };
}

export function isDemoRow(user: DbUserRow): boolean {
  return user.is_demo === 1 || user.is_demo === true;
}

export function mergeHydratedWorkspace(
  user: DbUserRow,
  parsed: Partial<WorkspaceState>,
  studyGroups: WorkspaceState['studyGroups'],
  directoryGroups: WorkspaceState['joinableDirectoryGroups']
): WorkspaceState {
  const profile = rowToUserProfile(user);
  const fallback = isDemoRow(user)
    ? createSeedWorkspace()
    : createStarterWorkspaceForUser(profile);

  return {
    ...fallback,
    ...parsed,
    profile,
    preferences: { ...fallback.preferences, ...(parsed.preferences ?? {}) },
    activeTimer: { ...fallback.activeTimer, ...(parsed.activeTimer ?? {}) },
    subjects: Array.isArray(parsed.subjects) ? parsed.subjects : fallback.subjects,
    chapters: Array.isArray(parsed.chapters) ? parsed.chapters : fallback.chapters,
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
    timetableSessions: Array.isArray(parsed.timetableSessions)
      ? parsed.timetableSessions
      : fallback.timetableSessions,
    studySessions: Array.isArray(parsed.studySessions)
      ? parsed.studySessions
      : fallback.studySessions,
    exams: Array.isArray(parsed.exams) ? parsed.exams : fallback.exams,
    studyGroups,
    joinableDirectoryGroups: directoryGroups,
    savedResources: Array.isArray(parsed.savedResources)
      ? parsed.savedResources
      : fallback.savedResources,
    recentResourceSearches: Array.isArray(parsed.recentResourceSearches)
      ? parsed.recentResourceSearches
      : fallback.recentResourceSearches,
    recentlyOpenedResourceIds: Array.isArray(parsed.recentlyOpenedResourceIds)
      ? parsed.recentlyOpenedResourceIds
      : fallback.recentlyOpenedResourceIds,
    recentlyOpenedResources: Array.isArray(parsed.recentlyOpenedResources)
      ? parsed.recentlyOpenedResources
      : fallback.recentlyOpenedResources,
    restPassDates: Array.isArray(parsed.restPassDates)
      ? parsed.restPassDates
      : fallback.restPassDates,
    stampUnlockedAt:
      parsed.stampUnlockedAt && typeof parsed.stampUnlockedAt === 'object'
        ? parsed.stampUnlockedAt
        : fallback.stampUnlockedAt,
  };
}
