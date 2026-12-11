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
  for (const session of state.studySessions ?? []) {
    const dateKey = session.startedAt.slice(0, 10);
    if (dateKey === todayISO) todaySeconds += session.durationSeconds;
    if (weekSet.has(dateKey)) weeklySeconds += session.durationSeconds;
  }

  let currentStatus: 'Studying' | 'On break' | 'Offline' = 'Offline';
  if (state.activeTimer?.status === 'running') {
    currentStatus = state.activeTimer.phase === 'break' ? 'On break' : 'Studying';
  }

  const activeSubject = state.subjects?.find((s) => s.id === state.activeTimer?.subjectId);
  return {
    todayStudiedMinutes: Math.round(todaySeconds / 60),
    weeklyStudiedMinutes: Math.round(weeklySeconds / 60),
    currentStatus,
    currentSubjectLabel: activeSubject?.name,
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
