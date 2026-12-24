import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { createDemoWorkspace as createSeedWorkspace } from '../services/workspaceDefaults';
import { ApiError, marginApi, setUnauthorizedHandler } from '../services/apiClient';
import {
  AcademicResource,
  ActiveTimerState,
  Chapter,
  Exam,
  NavSection,
  SavedResourceEntry,
  StudyGroup,
  StudySessionRecord,
  Subject,
  Task,
  TaskStatus,
  ThemePreference,
  TimetableSession,
  TimerMode,
  UserPreferences,
  UserProfile,
  WorkspaceState,
} from '../types/margin';
import {
  buildEncouragingMoment,
  EncouragingMoment,
  MomentContext,
  MomentEventKind,
  resetWittyMessageHistory,
} from '../services/wittyMessages';
import { computeRewardsSnapshot, RewardsSnapshot } from '../services/rewardsEngine';
import { createId, daysUntilDate, getTodayISO, getWeekDates, UpNextItem } from '../utils/marginUtils';

export interface ToastNotice {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export type QuickModalIntent =
  | null
  | { type: 'add-task'; subjectId?: string }
  | { type: 'add-subject' }
  | { type: 'add-session'; date?: string };

export interface HighlightedItem {
  kind: 'task' | 'timetable' | 'exam';
  id: string;
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface MarginContextValue {
  authStatus: AuthStatus;
  authError: string | null;
  retryAuthSession: () => Promise<void>;
  clearAuthErrorToSignIn: () => void;
  state: WorkspaceState;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  selectedSubjectId: string | null;
  setSelectedSubjectId: (id: string | null) => void;
  highlightedItem: HighlightedItem | null;
  setHighlightedItem: (item: HighlightedItem | null) => void;
  navigateToUpNext: (item: UpNextItem) => void;
  focusUpNextItem: (item: UpNextItem) => void;
  quickModal: QuickModalIntent;
  setQuickModal: (intent: QuickModalIntent) => void;

  // Toasts & Encouraging Moments
  toasts: ToastNotice[];
  pushToast: (message: string, actionLabel?: string, onAction?: () => void) => void;
  dismissToast: (id: string) => void;
  encouragingMoment: EncouragingMoment | null;
  dismissEncouragingMoment: () => void;

  // Theme
  resolvedTheme: 'light' | 'dark';
  setThemePreference: (theme: ThemePreference, origin?: { x: number; y: number }) => void;

  // Profile, Preferences & Auth
  updateProfile: (patch: Partial<UserProfile>) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  toggleDemoSignIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithAccount: (payload: {
    name: string;
    email: string;
    password: string;
    institution?: string;
    semester?: string;
  }) => Promise<void>;
  signInAsDemo: () => Promise<void>;
  resetDemoWorkspace: () => Promise<void>;

  // Subjects & Chapters
  addSubject: (input: Omit<Subject, 'id' | 'createdAt'>) => Subject;
  updateSubject: (id: string, patch: Partial<Omit<Subject, 'id' | 'createdAt'>>) => void;
  deleteSubject: (id: string) => void;
  addChapter: (subjectId: string, title: string, notes?: string) => void;
  updateChapter: (id: string, patch: Partial<Omit<Chapter, 'id' | 'subjectId'>>) => void;
  deleteChapter: (id: string) => void;
  toggleChapterCompleted: (id: string) => void;

  // Tasks
  addTask: (input: Omit<Task, 'id' | 'createdAt' | 'completedAt'>) => void;
  updateTask: (id: string, patch: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
  deleteTask: (id: string) => void;
  toggleTaskCompletion: (id: string) => void;
  setTaskStatus: (id: string, status: TaskStatus) => void;

  // Timetable
  addTimetableSession: (input: Omit<TimetableSession, 'id'>) => void;
  updateTimetableSession: (id: string, patch: Partial<Omit<TimetableSession, 'id'>>) => void;
  deleteTimetableSession: (id: string) => void;
  toggleTimetableCompleted: (id: string) => void;

  // Study Timer (Timestamp-backed)
  timerElapsedMs: number;
  timerRemainingMs: number;
  configureTimer: (patch: Partial<Pick<ActiveTimerState, 'mode' | 'subjectId' | 'chapterId' | 'taskId' | 'targetDurationMs'>>) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopAndSaveTimer: () => void;
  resetTimer: () => void;
  startBreakPhase: () => void;
  startNextFocusPhase: () => void;
  addManualStudySession: (input: Omit<StudySessionRecord, 'id'>) => void;
  updateStudySession: (id: string, patch: Partial<Omit<StudySessionRecord, 'id'>>) => void;
  deleteStudySession: (id: string) => void;

  // Exams
  addExam: (input: Omit<Exam, 'id'>) => void;
  updateExam: (id: string, patch: Partial<Omit<Exam, 'id'>>) => void;
  deleteExam: (id: string) => void;

  // Study Groups
  refreshStudyGroups: () => Promise<void>;
  createStudyGroup: (input: {
    name: string;
    description: string;
    goalType: 'daily' | 'weekly';
    goalMinutes: number;
  }) => Promise<StudyGroup>;
  joinStudyGroupByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  leaveStudyGroup: (groupId: string) => Promise<void>;
  removeGroupMember: (groupId: string, memberId: string) => Promise<void>;
  updateMyGroupPrivacy: (groupId: string, patch: { shareStatus?: boolean; shareDuration?: boolean }) => Promise<void>;

  // Rewards
  rewardsSnapshot: RewardsSnapshot;
  applyRestPass: (dateISO: string) => void;

  // Resource Discovery
  toggleSaveResource: (resourceOrId: AcademicResource | string, subjectTag?: string) => void;
  toggleResourceCompleted: (resourceOrId: AcademicResource | string) => void;
  recordResourceOpened: (resourceOrId: AcademicResource | string) => void;
  recordResourceSearch: (query: string) => void;
  clearRecentResourceSearches: () => void;
}

const MarginContext = createContext<MarginContextValue | null>(null);

export function computeElapsedMs(timer: ActiveTimerState, nowMs: number): number {
  if (timer.status === 'idle') return 0;
  if (timer.status === 'completed') {
    if (timer.lastCompletedDurationSeconds !== null) {
      return timer.lastCompletedDurationSeconds * 1000;
    }
    return timer.mode === 'stopwatch' ? 0 : timer.targetDurationMs;
  }
  if (timer.startedAtMs === null) return 0;
  if (timer.status === 'paused' && timer.lastPausedAtMs !== null) {
    return Math.max(0, timer.lastPausedAtMs - timer.startedAtMs - timer.accumulatedPausedMs);
  }
  return Math.max(0, nowMs - timer.startedAtMs - timer.accumulatedPausedMs);
}

function getDefaultTargetMsForMode(mode: TimerMode, prefs: UserPreferences): number {
  switch (mode) {
    case 'pomodoro':
      return prefs.pomodoroFocusMinutes * 60 * 1000;
    case 'custom':
      return prefs.customFocusMinutes * 60 * 1000;
    case 'countdown':
      return 45 * 60 * 1000;
    case 'stopwatch':
    default:
      return 0;
  }
}

function createSignedOutState(): WorkspaceState {
  const seed = createSeedWorkspace();
  return {
    ...seed,
    profile: {
      ...seed.profile,
      isDemoSignedIn: false,
    },
  };
}

function buildWorkspaceSyncKey(s: WorkspaceState): string {
  return JSON.stringify({
    profile: s.profile,
    preferences: s.preferences,
    subjects: s.subjects,
    chapters: s.chapters,
    tasks: s.tasks,
    timetableSessions: s.timetableSessions,
    studySessions: s.studySessions,
    activeTimer: s.activeTimer,
    exams: s.exams,
    savedResources: s.savedResources,
    recentResourceSearches: s.recentResourceSearches,
    recentlyOpenedResourceIds: s.recentlyOpenedResourceIds,
    recentlyOpenedResources: s.recentlyOpenedResources,
    restPassDates: s.restPassDates,
    stampUnlockedAt: s.stampUnlockedAt,
  });
}

export const MarginProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [authError, setAuthError] = useState<string | null>(null);
  const [state, setState] = useState<WorkspaceState>(() => createSignedOutState());
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [highlightedItem, setHighlightedItem] = useState<HighlightedItem | null>(null);
  const [quickModal, setQuickModal] = useState<QuickModalIntent>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [encouragingMoment, setEncouragingMoment] = useState<EncouragingMoment | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const authStatusRef = useRef<AuthStatus>(authStatus);
  authStatusRef.current = authStatus;
  const didBootstrapAuthRef = useRef(false);
  const bootstrapInFlightRef = useRef(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastSyncedKeyRef = useRef<string>('');
  const syncTimeoutRef = useRef<number | null>(null);
  const syncInFlightRef = useRef<boolean>(false);
  const syncPendingRef = useRef<boolean>(false);
  const syncPromiseRef = useRef<Promise<void> | null>(null);
  const syncEpochRef = useRef<number>(0);
  const lastSyncErrorToastAtRef = useRef<number>(0);
  const dailyGoalNotifiedDateRef = useRef<string | null>(null);
  const pushToastRef = useRef<
    (message: string, actionLabel?: string, onAction?: () => void) => void
  >(() => {});

  const performWorkspaceSync = useCallback(async (forceRetry = false) => {
    const snapshot = stateRef.current;
    if (authStatusRef.current !== 'authenticated' || !snapshot.profile.isDemoSignedIn) return;
    const syncKey = buildWorkspaceSyncKey(snapshot);
    if (!forceRetry && syncKey === lastSyncedKeyRef.current) return;

    // Serialize workspace saves so overlapping PUTs cannot arrive out of order
    if (syncInFlightRef.current) {
      syncPendingRef.current = true;
      return;
    }

    const epoch = syncEpochRef.current;
    syncInFlightRef.current = true;
    let activePromise: Promise<void> | null = null;
    activePromise = (async () => {
      try {
        await marginApi.saveWorkspace(snapshot);
        if (epoch === syncEpochRef.current) {
          lastSyncedKeyRef.current = syncKey;
        }
      } catch (err) {
        if (epoch !== syncEpochRef.current) return;
        console.error('Workspace sync failed:', err);
        const now = Date.now();
        if (forceRetry || now - lastSyncErrorToastAtRef.current > 15_000) {
          lastSyncErrorToastAtRef.current = now;
          pushToastRef.current(
            'Changes could not sync to the server. Check your connection.',
            'Retry',
            () => {
              void performWorkspaceSync(true);
            }
          );
        }
      } finally {
        syncInFlightRef.current = false;
        if (syncPromiseRef.current === activePromise) {
          syncPromiseRef.current = null;
        }
        const shouldFlushPending =
          syncPendingRef.current &&
          epoch === syncEpochRef.current &&
          authStatusRef.current === 'authenticated' &&
          stateRef.current.profile.isDemoSignedIn;
        syncPendingRef.current = false;
        if (shouldFlushPending) {
          const latestKey = buildWorkspaceSyncKey(stateRef.current);
          if (latestKey !== lastSyncedKeyRef.current) {
            void performWorkspaceSync(false);
          }
        }
      }
    })();

    syncPromiseRef.current = activePromise;
    await activePromise;
  }, []);

  // Debounce-sync authenticated workspace mutations to server backend
  useEffect(() => {
    if (authStatus !== 'authenticated' || !state.profile.isDemoSignedIn) return;

    const currentKey = buildWorkspaceSyncKey(state);
    if (currentKey === lastSyncedKeyRef.current) return;

    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
    }

    syncTimeoutRef.current = window.setTimeout(() => {
      syncTimeoutRef.current = null;
      void performWorkspaceSync(false);
    }, 400);

    return () => {
      if (syncTimeoutRef.current !== null) {
        window.clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
    };
  }, [state, authStatus, performWorkspaceSync]);

  // Automatically retry unsynced workspace changes when connectivity returns
  useEffect(() => {
    const handleOnline = () => {
      if (authStatusRef.current === 'authenticated' && stateRef.current.profile.isDemoSignedIn) {
        void performWorkspaceSync(false);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [performWorkspaceSync]);

  // Listen to OS system theme changes
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    state.preferences.theme === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : state.preferences.theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', resolvedTheme === 'dark' ? '#121513' : '#F5F3EE');
    }
    const appleBarMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-status-bar-style"]'
    );
    if (appleBarMeta) {
      appleBarMeta.setAttribute(
        'content',
        resolvedTheme === 'dark' ? 'black-translucent' : 'default'
      );
    }
  }, [resolvedTheme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message: string, actionLabel?: string, onAction?: () => void) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, actionLabel, onAction }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);
  pushToastRef.current = pushToast;

  const maybePostGroupActivity = useCallback((activityText: string) => {
    const current = stateRef.current;
    if (authStatusRef.current !== 'authenticated') return;
    const hasSharedGroup = current.studyGroups.some((g) =>
      g.members.some((m) => m.isCurrentUser && m.shareStatus)
    );
    if (!hasSharedGroup) return;
    marginApi
      .postGroupActivity(activityText)
      .then((groupsRes) => {
        setState((prev) => ({
          ...prev,
          studyGroups: groupsRes.studyGroups,
          joinableDirectoryGroups: groupsRes.directoryGroups,
        }));
      })
      .catch(() => {
        // Activity feed update is non-blocking
      });
  }, []);

  const maybeNotifyDailyGoal = useCallback(
    (prevTodaySeconds: number, addedSeconds: number, alreadyCelebrated: boolean) => {
      const current = stateRef.current;
      const goalMinutes = current.preferences.dailyStudyGoalMinutes;
      if (goalMinutes <= 0) return;
      const todayISO = getTodayISO();
      const prevMins = Math.round(prevTodaySeconds / 60);
      const nextMins = Math.round((prevTodaySeconds + addedSeconds) / 60);
      if (
        prevMins < goalMinutes &&
        nextMins >= goalMinutes &&
        dailyGoalNotifiedDateRef.current !== todayISO
      ) {
        dailyGoalNotifiedDateRef.current = todayISO;
        if (current.preferences.notifyDailyGoal && !alreadyCelebrated) {
          pushToast(`Daily study goal reached (${goalMinutes} min).`);
        }
      }
    },
    [pushToast]
  );

  const handleSessionExpired = useCallback(() => {
    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    syncEpochRef.current += 1;
    syncPendingRef.current = false;
    const wasAuthenticated = authStatusRef.current === 'authenticated';
    authStatusRef.current = 'unauthenticated';
    lastSyncedKeyRef.current = '';
    setAuthStatus('unauthenticated');
    setAuthError(null);
    setState(createSignedOutState());
    setSelectedSubjectId(null);
    setActiveNav('dashboard');
    if (wasAuthenticated) {
      pushToast('Your session expired. Please sign in again.');
    }
  }, [pushToast]);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  const bootstrapAuthSession = useCallback(async () => {
    if (bootstrapInFlightRef.current) return;
    bootstrapInFlightRef.current = true;
    authStatusRef.current = 'loading';
    setAuthStatus('loading');
    setAuthError(null);

    try {
      await marginApi.getMe();
      const hydrated = await marginApi.getWorkspace();
      syncEpochRef.current += 1;
      syncPendingRef.current = false;
      lastSyncedKeyRef.current = buildWorkspaceSyncKey(hydrated.workspace);
      setState(hydrated.workspace);
      authStatusRef.current = 'authenticated';
      setAuthStatus('authenticated');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        syncEpochRef.current += 1;
        syncPendingRef.current = false;
        lastSyncedKeyRef.current = '';
        setState(createSignedOutState());
        authStatusRef.current = 'unauthenticated';
        setAuthStatus('unauthenticated');
      } else {
        const message =
          err instanceof Error ? err.message : 'Unable to verify your session right now.';
        setAuthError(message);
        authStatusRef.current = 'error';
        setAuthStatus('error');
      }
    } finally {
      bootstrapInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (didBootstrapAuthRef.current) return;
    didBootstrapAuthRef.current = true;
    void bootstrapAuthSession();
  }, [bootstrapAuthSession]);

  const clearAuthErrorToSignIn = useCallback(() => {
    syncEpochRef.current += 1;
    syncPendingRef.current = false;
    setAuthError(null);
    lastSyncedKeyRef.current = '';
    setState(createSignedOutState());
    authStatusRef.current = 'unauthenticated';
    setAuthStatus('unauthenticated');
  }, []);

  const dismissEncouragingMoment = useCallback(() => {
    setEncouragingMoment(null);
  }, []);

  const triggerMoment = useCallback(
    (
      kind: MomentEventKind,
      ctxPatch: Omit<MomentContext, 'firstName'>,
      fallbackToast?: string,
      action?: { actionLabel: string; onAction: () => void }
    ) => {
      const current = stateRef.current;
      if (current.preferences.showEncouragingNotes === false) {
        if (fallbackToast) {
          pushToast(fallbackToast, action?.actionLabel, action?.onAction);
        }
        return;
      }
      const firstName = current.profile.name.split(' ')[0] || current.profile.name;
      const built = buildEncouragingMoment(kind, { firstName, ...ctxPatch }, action);
      setEncouragingMoment({
        ...built,
        id: createId('moment'),
      });
    },
    [pushToast]
  );

  // Reconcile timestamp-backed timer on tick, tab visibility change, or mount recovery
  const reconcileTimerCompletion = useCallback(() => {
    const currentNow = Date.now();
    setNowMs(currentNow);

    setState((prev) => {
      const t = prev.activeTimer;
      if (t.status !== 'running' || t.mode === 'stopwatch' || t.startedAtMs === null) {
        return prev;
      }
      const elapsed = computeElapsedMs(t, currentNow);
      if (elapsed < t.targetDurationMs) {
        return prev;
      }

      // Target reached (including while tab was inactive or closed)
      const exactEndMs = t.startedAtMs + t.accumulatedPausedMs + t.targetDurationMs;
      const durationSeconds = Math.round(t.targetDurationMs / 1000);

      if (t.phase === 'focus' && !t.sessionRecordedId && t.subjectId) {
        const recordId = createId('ss');
        const newRecord: StudySessionRecord = {
          id: recordId,
          subjectId: t.subjectId,
          chapterId: t.chapterId || undefined,
          taskId: t.taskId || undefined,
          mode: t.mode,
          startedAt: new Date(t.startedAtMs).toISOString(),
          endedAt: new Date(exactEndMs).toISOString(),
          durationSeconds,
          completed: true,
        };
        return {
          ...prev,
          studySessions: [newRecord, ...prev.studySessions],
          activeTimer: {
            ...t,
            status: 'completed',
            pomodoroCycleCount:
              t.mode === 'pomodoro' ? t.pomodoroCycleCount + 1 : t.pomodoroCycleCount,
            sessionRecordedId: recordId,
            lastCompletedDurationSeconds: durationSeconds,
          },
        };
      }

      return {
        ...prev,
        activeTimer: {
          ...t,
          status: 'completed',
          lastCompletedDurationSeconds: durationSeconds,
        },
      };
    });
  }, []);

  // Notify when timer transitions to completed automatically
  const prevTimerStatusRef = React.useRef(state.activeTimer.status);
  useEffect(() => {
    const prevStatus = prevTimerStatusRef.current;
    const currStatus = state.activeTimer.status;
    if (prevStatus === 'running' && currStatus === 'completed') {
      const t = state.activeTimer;
      if (t.phase === 'focus') {
        const subj = state.subjects.find((s) => s.id === t.subjectId)?.name;
        const durationSeconds = t.lastCompletedDurationSeconds ?? Math.round(t.targetDurationMs / 1000);
        const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));
        const todayISO = getTodayISO();
        const todaySecs = state.studySessions
          .filter((s) => s.startedAt.slice(0, 10) === todayISO)
          .reduce((sum, s) => sum + s.durationSeconds, 0);
        const prevTodaySecs = Math.max(0, todaySecs - durationSeconds);
        const todayMins = Math.round(todaySecs / 60);
        const goalMetToday =
          state.preferences.dailyStudyGoalMinutes > 0 &&
          todayMins >= state.preferences.dailyStudyGoalMinutes;

        const celebratedWithMoment =
          Boolean(state.preferences.notifySessionComplete) &&
          state.preferences.showEncouragingNotes !== false;

        if (state.preferences.notifySessionComplete) {
          triggerMoment(
            'session_completed',
            { subjectName: subj, durationMinutes, goalMetToday },
            'Study session completed and recorded.'
          );
        }

        maybeNotifyDailyGoal(prevTodaySecs, durationSeconds, celebratedWithMoment && goalMetToday);

        const activityText = subj
          ? `Completed a ${durationMinutes}-minute focus session on ${subj}`
          : `Completed a ${durationMinutes}-minute focus session`;
        maybePostGroupActivity(activityText);
      } else if (state.preferences.notifySessionComplete) {
        triggerMoment('break_completed', {}, 'Break interval completed.');
      }
    }
    prevTimerStatusRef.current = currStatus;
  }, [
    state.activeTimer,
    state.subjects,
    state.studySessions,
    state.preferences.notifySessionComplete,
    state.preferences.showEncouragingNotes,
    state.preferences.dailyStudyGoalMinutes,
    triggerMoment,
    maybeNotifyDailyGoal,
    maybePostGroupActivity,
  ]);

  // Run reconciliation on mount + interval when running + visibilitychange
  useEffect(() => {
    reconcileTimerCompletion();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        reconcileTimerCompletion();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [reconcileTimerCompletion]);

  useEffect(() => {
    if (state.activeTimer.status !== 'running') return;
    const interval = window.setInterval(() => {
      reconcileTimerCompletion();
    }, 250);
    return () => window.clearInterval(interval);
  }, [state.activeTimer.status, reconcileTimerCompletion]);

  const timerElapsedMs = useMemo(
    () => computeElapsedMs(state.activeTimer, nowMs),
    [state.activeTimer, nowMs]
  );

  const timerRemainingMs = useMemo(() => {
    if (state.activeTimer.mode === 'stopwatch') return 0;
    return Math.max(0, state.activeTimer.targetDurationMs - timerElapsedMs);
  }, [state.activeTimer.mode, state.activeTimer.targetDurationMs, timerElapsedMs]);

  const setThemePreference = useCallback(
    (theme: ThemePreference, origin?: { x: number; y: number }) => {
      const nextResolved: 'light' | 'dark' =
        theme === 'system'
          ? typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : theme;

      const applyTheme = () => {
        const root = document.documentElement;
        if (nextResolved === 'dark') {
          root.classList.add('dark');
        } else {
          root.classList.remove('dark');
        }
        setState((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, theme },
        }));
      };

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const startViewTransition =
        typeof document !== 'undefined'
          ? (
              document as Document & {
                startViewTransition?: (cb: () => void) => { ready: Promise<void> };
              }
            ).startViewTransition
          : undefined;

      if (!startViewTransition || prefersReduced || nextResolved === resolvedTheme) {
        applyTheme();
        return;
      }

      const x = origin?.x ?? window.innerWidth - 48;
      const y = origin?.y ?? 32;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      try {
        const transition = startViewTransition.call(document, () => {
          flushSync(applyTheme);
        });
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 500,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // Animation aborted or unsupported — theme is already applied
          });
      } catch {
        applyTheme();
      }
    },
    [resolvedTheme]
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      pushToast('Profile details updated.');
    },
    [pushToast]
  );

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setState((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
      pushToast('Preferences saved.');
    },
    [pushToast]
  );

  const applyAuthenticatedSession = useCallback(
    (workspace: WorkspaceState, message: string) => {
      syncEpochRef.current += 1;
      syncPendingRef.current = false;
      lastSyncedKeyRef.current = buildWorkspaceSyncKey(workspace);
      setState(workspace);
      authStatusRef.current = 'authenticated';
      setAuthStatus('authenticated');
      setAuthError(null);
      setSelectedSubjectId(null);
      setActiveNav('dashboard');
      pushToast(message);
    },
    [pushToast]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await marginApi.login({ email, password });
      applyAuthenticatedSession(res.workspace, `Signed in as ${res.user.name}.`);
    },
    [applyAuthenticatedSession]
  );

  const registerWithAccount = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      institution?: string;
      semester?: string;
    }) => {
      const res = await marginApi.register(payload);
      resetWittyMessageHistory();
      applyAuthenticatedSession(res.workspace, `Welcome to MARGIN, ${res.user.name}.`);
    },
    [applyAuthenticatedSession]
  );

  const signInAsDemo = useCallback(async () => {
    const res = await marginApi.loginDemo();
    applyAuthenticatedSession(res.workspace, 'Signed in to the demonstration workspace.');
  }, [applyAuthenticatedSession]);

  const toggleDemoSignIn = useCallback(async () => {
    if (authStatusRef.current === 'authenticated' && stateRef.current.profile.isDemoSignedIn) {
      if (syncTimeoutRef.current !== null) {
        window.clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
      try {
        if (syncPromiseRef.current) {
          await syncPromiseRef.current;
        }
        const finalKey = buildWorkspaceSyncKey(stateRef.current);
        if (finalKey !== lastSyncedKeyRef.current) {
          await marginApi.saveWorkspace(stateRef.current);
          lastSyncedKeyRef.current = finalKey;
        }
      } catch {
        // Proceed with sign out even if final flush fails
      }
      try {
        await marginApi.logout();
      } catch {
        // Ensure local sign-out completes cleanly even on network failure
      }
      syncEpochRef.current += 1;
      syncPendingRef.current = false;
      authStatusRef.current = 'unauthenticated';
      setAuthStatus('unauthenticated');
      setAuthError(null);
      lastSyncedKeyRef.current = '';
      setState(createSignedOutState());
      setSelectedSubjectId(null);
      setActiveNav('dashboard');
      pushToast('Signed out.');
      return;
    }

    await signInAsDemo();
  }, [pushToast, signInAsDemo]);

  const resetDemoWorkspace = useCallback(async () => {
    if (authStatusRef.current !== 'authenticated') return;
    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    try {
      syncEpochRef.current += 1;
      syncPendingRef.current = false;
      if (syncPromiseRef.current) {
        await syncPromiseRef.current;
      }
      const fresh = await marginApi.resetWorkspace();
      resetWittyMessageHistory();
      lastSyncedKeyRef.current = buildWorkspaceSyncKey(fresh);
      dailyGoalNotifiedDateRef.current = null;
      setState(fresh);
      setSelectedSubjectId(null);
      pushToast('Workspace restored.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to reset workspace right now.');
    }
  }, [pushToast]);

  // Subjects & Chapters
  const addSubject = useCallback(
    (input: Omit<Subject, 'id' | 'createdAt'>): Subject => {
      const created: Subject = {
        ...input,
        id: createId('subj'),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        subjects: [...prev.subjects, created],
      }));
      triggerMoment('subject_added', { subjectName: created.name }, `Added subject "${created.name}".`);
      return created;
    },
    [triggerMoment]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Omit<Subject, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      pushToast('Subject updated.');
    },
    [pushToast]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
        chapters: prev.chapters.filter((c) => c.subjectId !== id),
        tasks: prev.tasks.filter((t) => t.subjectId !== id),
        timetableSessions: prev.timetableSessions.filter((tt) => tt.subjectId !== id),
        exams: prev.exams.filter((e) => e.subjectId !== id),
      }));
      if (selectedSubjectId === id) setSelectedSubjectId(null);
      pushToast('Subject deleted.');
    },
    [selectedSubjectId, pushToast]
  );

  const addChapter = useCallback(
    (subjectId: string, title: string, notes?: string) => {
      setState((prev) => {
        const subjectChapters = prev.chapters.filter((c) => c.subjectId === subjectId);
        const nextOrder =
          subjectChapters.length > 0
            ? Math.max(...subjectChapters.map((c) => c.order)) + 1
            : 1;
        const chapter: Chapter = {
          id: createId('ch'),
          subjectId,
          title,
          order: nextOrder,
          completed: false,
          notes,
        };
        return { ...prev, chapters: [...prev.chapters, chapter] };
      });
      pushToast('Chapter added.');
    },
    [pushToast]
  );

  const updateChapter = useCallback(
    (id: string, patch: Partial<Omit<Chapter, 'id' | 'subjectId'>>) => {
      setState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    []
  );

  const deleteChapter = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        chapters: prev.chapters.filter((c) => c.id !== id),
        tasks: prev.tasks.map((t) => (t.chapterId === id ? { ...t, chapterId: undefined } : t)),
      }));
      pushToast('Chapter removed.');
    },
    [pushToast]
  );

  const toggleChapterCompleted = useCallback(
    (id: string) => {
      const current = stateRef.current;
      const target = current.chapters.find((c) => c.id === id);
      const willComplete = target ? !target.completed : false;

      setState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((c) =>
          c.id === id ? { ...c, completed: !c.completed } : c
        ),
      }));

      if (target && willComplete) {
        const subject = current.subjects.find((s) => s.id === target.subjectId);
        const subjectChapters = current.chapters.filter((c) => c.subjectId === target.subjectId);
        const completedCount =
          subjectChapters.filter((c) => c.completed).length + 1;
        triggerMoment('chapter_completed', {
          chapterTitle: target.title,
          subjectName: subject?.name,
          completedCount,
          totalChapters: subjectChapters.length,
        });
      }
    },
    [triggerMoment]
  );

  // Tasks
  const addTask = useCallback(
    (input: Omit<Task, 'id' | 'createdAt' | 'completedAt'>) => {
      const task: Task = {
        ...input,
        id: createId('task'),
        createdAt: new Date().toISOString(),
        completedAt: input.status === 'completed' ? new Date().toISOString() : undefined,
      };
      setState((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
      }));
      pushToast(`Task "${task.title}" created.`);
    },
    [pushToast]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextStatus = patch.status ?? t.status;
          return {
            ...t,
            ...patch,
            completedAt:
              nextStatus === 'completed'
                ? t.completedAt ?? new Date().toISOString()
                : undefined,
          };
        }),
      }));
      pushToast('Task updated.');
    },
    [pushToast]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      pushToast('Task deleted.');
    },
    [pushToast]
  );

  const toggleTaskCompletion = useCallback(
    (id: string) => {
      const current = stateRef.current;
      const target = current.tasks.find((t) => t.id === id);
      if (!target) return;
      const wasCompleted = target.status === 'completed';

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                status: wasCompleted ? 'not_started' : 'completed',
                completedAt: wasCompleted ? undefined : new Date().toISOString(),
              }
            : t
        ),
      }));

      if (!wasCompleted) {
        const subj = current.subjects.find((s) => s.id === target.subjectId)?.name;
        const todayISO = getTodayISO();
        triggerMoment(
          'task_completed',
          {
            taskTitle: target.title,
            subjectName: subj,
            wasOverdue: target.deadline < todayISO,
            priority: target.priority,
          },
          `Completed "${target.title}".`,
          {
            actionLabel: 'Undo',
            onAction: () => {
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) =>
                  t.id === id ? { ...t, status: 'not_started', completedAt: undefined } : t
                ),
              }));
            },
          }
        );
      }
    },
    [triggerMoment]
  );

  const setTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      const current = stateRef.current;
      const target = current.tasks.find((t) => t.id === id);
      const becameCompleted = target && target.status !== 'completed' && status === 'completed';

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                status,
                completedAt: status === 'completed' ? new Date().toISOString() : undefined,
              }
            : t
        ),
      }));

      if (becameCompleted && target) {
        const subj = current.subjects.find((s) => s.id === target.subjectId)?.name;
        triggerMoment('task_completed', {
          taskTitle: target.title,
          subjectName: subj,
          wasOverdue: target.deadline < getTodayISO(),
          priority: target.priority,
        });
      }
    },
    [triggerMoment]
  );

  // Timetable
  const addTimetableSession = useCallback(
    (input: Omit<TimetableSession, 'id'>) => {
      const created: TimetableSession = { ...input, id: createId('tt') };
      setState((prev) => ({
        ...prev,
        timetableSessions: [...prev.timetableSessions, created],
      }));
      pushToast(
        created.isUnavailableBlock ? 'Unavailable block added.' : 'Study session scheduled.'
      );
    },
    [pushToast]
  );

  const updateTimetableSession = useCallback(
    (id: string, patch: Partial<Omit<TimetableSession, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        timetableSessions: prev.timetableSessions.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
      pushToast('Schedule updated.');
    },
    [pushToast]
  );

  const deleteTimetableSession = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        timetableSessions: prev.timetableSessions.filter((s) => s.id !== id),
      }));
      pushToast('Schedule item removed.');
    },
    [pushToast]
  );

  const toggleTimetableCompleted = useCallback(
    (id: string) => {
      const current = stateRef.current;
      const target = current.timetableSessions.find((s) => s.id === id);
      const willComplete = target ? !target.completed && !target.isUnavailableBlock : false;

      setState((prev) => ({
        ...prev,
        timetableSessions: prev.timetableSessions.map((s) =>
          s.id === id ? { ...s, completed: !s.completed } : s
        ),
      }));

      if (target && willComplete) {
        const subj = current.subjects.find((s) => s.id === target.subjectId)?.name;
        triggerMoment('timetable_completed', {
          sessionTitle: target.title,
          subjectName: subj,
        });
      }
    },
    [triggerMoment]
  );

  // Timer Actions
  const configureTimer = useCallback(
    (
      patch: Partial<
        Pick<ActiveTimerState, 'mode' | 'subjectId' | 'chapterId' | 'taskId' | 'targetDurationMs'>
      >
    ) => {
      setState((prev) => {
        const nextMode = patch.mode ?? prev.activeTimer.mode;
        const modeChanged = patch.mode && patch.mode !== prev.activeTimer.mode;
        if (modeChanged && prev.activeTimer.status === 'running') {
          return prev;
        }
        const nextTarget =
          patch.targetDurationMs !== undefined
            ? patch.targetDurationMs
            : modeChanged
              ? getDefaultTargetMsForMode(nextMode, prev.preferences)
              : prev.activeTimer.targetDurationMs;

        return {
          ...prev,
          activeTimer: {
            ...prev.activeTimer,
            ...patch,
            phase: modeChanged ? 'focus' : prev.activeTimer.phase,
            status: modeChanged ? 'idle' : prev.activeTimer.status,
            startedAtMs: modeChanged ? null : prev.activeTimer.startedAtMs,
            accumulatedPausedMs: modeChanged ? 0 : prev.activeTimer.accumulatedPausedMs,
            lastPausedAtMs: modeChanged ? null : prev.activeTimer.lastPausedAtMs,
            sessionRecordedId: modeChanged ? null : prev.activeTimer.sessionRecordedId,
            lastCompletedDurationSeconds: modeChanged
              ? null
              : prev.activeTimer.lastCompletedDurationSeconds,
            targetDurationMs: nextTarget,
          },
        };
      });
    },
    []
  );

  const startTimer = useCallback(() => {
    const startNow = Date.now();
    setNowMs(startNow);
    setState((prev) => {
      const t = prev.activeTimer;
      if (t.status === 'running') return prev;
      const defaultSubjectId = t.subjectId || prev.subjects[0]?.id || '';
      return {
        ...prev,
        activeTimer: {
          ...t,
          subjectId: defaultSubjectId,
          status: 'running',
          startedAtMs: startNow,
          accumulatedPausedMs: 0,
          lastPausedAtMs: null,
          sessionRecordedId: null,
          lastCompletedDurationSeconds: null,
        },
      };
    });
  }, []);

  const pauseTimer = useCallback(() => {
    const pauseNow = Date.now();
    setNowMs(pauseNow);
    setState((prev) => {
      if (prev.activeTimer.status !== 'running') return prev;
      return {
        ...prev,
        activeTimer: {
          ...prev.activeTimer,
          status: 'paused',
          lastPausedAtMs: pauseNow,
        },
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    const resumeNow = Date.now();
    setNowMs(resumeNow);
    setState((prev) => {
      const t = prev.activeTimer;
      if (t.status !== 'paused' || t.lastPausedAtMs === null) return prev;
      const extraPaused = Math.max(0, resumeNow - t.lastPausedAtMs);
      return {
        ...prev,
        activeTimer: {
          ...t,
          status: 'running',
          accumulatedPausedMs: t.accumulatedPausedMs + extraPaused,
          lastPausedAtMs: null,
        },
      };
    });
  }, []);

  const stopAndSaveTimer = useCallback(() => {
    const stopNow = Date.now();
    setNowMs(stopNow);

    const current = stateRef.current;
    const t = current.activeTimer;
    if (t.status === 'idle' || t.status === 'completed' || t.startedAtMs === null) {
      return;
    }
    const elapsedMs = computeElapsedMs(t, stopNow);
    const durationSeconds = Math.max(1, Math.round(elapsedMs / 1000));
    const shouldSaveFocus = t.phase === 'focus' && !t.sessionRecordedId && Boolean(t.subjectId);

    setState((prev) => {
      const pt = prev.activeTimer;
      if (pt.status === 'idle' || pt.status === 'completed' || pt.startedAtMs === null) {
        return prev;
      }

      if (pt.phase === 'focus' && !pt.sessionRecordedId && pt.subjectId) {
        const recordId = createId('ss');
        const newRecord: StudySessionRecord = {
          id: recordId,
          subjectId: pt.subjectId,
          chapterId: pt.chapterId || undefined,
          taskId: pt.taskId || undefined,
          mode: pt.mode,
          startedAt: new Date(pt.startedAtMs).toISOString(),
          endedAt: new Date(stopNow).toISOString(),
          durationSeconds,
          completed: true,
        };
        return {
          ...prev,
          studySessions: [newRecord, ...prev.studySessions],
          activeTimer: {
            ...pt,
            status: 'completed',
            lastPausedAtMs: null,
            sessionRecordedId: recordId,
            lastCompletedDurationSeconds: durationSeconds,
          },
        };
      }

      return {
        ...prev,
        activeTimer: {
          ...pt,
          status: 'completed',
          lastPausedAtMs: null,
          lastCompletedDurationSeconds: durationSeconds,
        },
      };
    });

    if (shouldSaveFocus) {
      const subj = current.subjects.find((s) => s.id === t.subjectId)?.name;
      const todayISO = getTodayISO();
      const prevTodaySecs = current.studySessions
        .filter((s) => s.startedAt.slice(0, 10) === todayISO)
        .reduce((sum, s) => sum + s.durationSeconds, 0);
      const totalTodayMins = Math.round((prevTodaySecs + durationSeconds) / 60);
      const goalMetToday =
        current.preferences.dailyStudyGoalMinutes > 0 &&
        totalTodayMins >= current.preferences.dailyStudyGoalMinutes;

      const mins = Math.max(1, Math.round(durationSeconds / 60));
      const celebratedWithMoment = current.preferences.showEncouragingNotes !== false;
      triggerMoment(
        'session_completed',
        {
          subjectName: subj,
          durationMinutes: mins,
          goalMetToday,
        },
        'Study session saved to history.'
      );
      maybeNotifyDailyGoal(prevTodaySecs, durationSeconds, celebratedWithMoment && goalMetToday);

      const activityText = subj
        ? `Completed a ${mins}-minute focus session on ${subj}`
        : `Completed a ${mins}-minute focus session`;
      maybePostGroupActivity(activityText);
    }
  }, [triggerMoment, maybeNotifyDailyGoal, maybePostGroupActivity]);

  const resetTimer = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeTimer: {
        ...prev.activeTimer,
        phase: 'focus',
        status: 'idle',
        startedAtMs: null,
        accumulatedPausedMs: 0,
        lastPausedAtMs: null,
        sessionRecordedId: null,
        lastCompletedDurationSeconds: null,
        targetDurationMs:
          prev.activeTimer.mode === 'pomodoro'
            ? prev.preferences.pomodoroFocusMinutes * 60 * 1000
            : prev.activeTimer.mode === 'custom'
              ? prev.preferences.customFocusMinutes * 60 * 1000
              : prev.activeTimer.targetDurationMs,
      },
    }));
  }, []);

  const startBreakPhase = useCallback(() => {
    const startNow = Date.now();
    setNowMs(startNow);
    setState((prev) => {
      const t = prev.activeTimer;
      const isLong = t.mode === 'pomodoro' && t.pomodoroCycleCount > 0 && t.pomodoroCycleCount % 4 === 0;
      const breakMinutes =
        t.mode === 'custom'
          ? prev.preferences.customBreakMinutes
          : isLong
            ? prev.preferences.pomodoroLongBreakMinutes
            : prev.preferences.pomodoroShortBreakMinutes;
      return {
        ...prev,
        activeTimer: {
          ...t,
          phase: 'break',
          status: 'running',
          startedAtMs: startNow,
          accumulatedPausedMs: 0,
          lastPausedAtMs: null,
          targetDurationMs: breakMinutes * 60 * 1000,
          sessionRecordedId: null,
          lastCompletedDurationSeconds: null,
        },
      };
    });
  }, []);

  const startNextFocusPhase = useCallback(() => {
    const startNow = Date.now();
    setNowMs(startNow);
    setState((prev) => {
      const t = prev.activeTimer;
      const focusMinutes =
        t.mode === 'custom'
          ? prev.preferences.customFocusMinutes
          : prev.preferences.pomodoroFocusMinutes;
      return {
        ...prev,
        activeTimer: {
          ...t,
          phase: 'focus',
          status: 'running',
          startedAtMs: startNow,
          accumulatedPausedMs: 0,
          lastPausedAtMs: null,
          targetDurationMs:
            t.mode === 'countdown' || t.mode === 'stopwatch'
              ? t.targetDurationMs
              : focusMinutes * 60 * 1000,
          sessionRecordedId: null,
          lastCompletedDurationSeconds: null,
        },
      };
    });
  }, []);

  const addManualStudySession = useCallback(
    (input: Omit<StudySessionRecord, 'id'>) => {
      const current = stateRef.current;
      const rec: StudySessionRecord = { ...input, id: createId('ss') };
      const subj = current.subjects.find((s) => s.id === input.subjectId)?.name;
      const todayISO = getTodayISO();
      const isToday = input.startedAt.slice(0, 10) === todayISO;
      const prevTodaySecs = isToday
        ? current.studySessions
            .filter((s) => s.startedAt.slice(0, 10) === todayISO)
            .reduce((sum, s) => sum + s.durationSeconds, 0)
        : 0;

      setState((prev) => ({
        ...prev,
        studySessions: [rec, ...prev.studySessions],
      }));
      const mins = Math.max(1, Math.round(input.durationSeconds / 60));
      triggerMoment(
        'session_logged',
        {
          subjectName: subj,
          durationMinutes: mins,
        },
        'Study session logged.'
      );
      if (isToday) {
        maybeNotifyDailyGoal(prevTodaySecs, input.durationSeconds, false);
        const activityText = subj
          ? `Logged a ${mins}-minute study session on ${subj}`
          : `Logged a ${mins}-minute study session`;
        maybePostGroupActivity(activityText);
      }
    },
    [triggerMoment, maybeNotifyDailyGoal, maybePostGroupActivity]
  );

  const updateStudySession = useCallback(
    (id: string, patch: Partial<Omit<StudySessionRecord, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        studySessions: prev.studySessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      pushToast('Session record updated.');
    },
    [pushToast]
  );

  const deleteStudySession = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        studySessions: prev.studySessions.filter((s) => s.id !== id),
      }));
      pushToast('Session record deleted.');
    },
    [pushToast]
  );

  // Exams
  const addExam = useCallback(
    (input: Omit<Exam, 'id'>) => {
      const exam: Exam = { ...input, id: createId('exam') };
      setState((prev) => ({ ...prev, exams: [...prev.exams, exam] }));
      triggerMoment(
        'exam_added',
        {
          examName: exam.name,
          daysLeft: daysUntilDate(exam.date),
        },
        `Examination "${exam.name}" added.`
      );
    },
    [triggerMoment]
  );

  const updateExam = useCallback(
    (id: string, patch: Partial<Omit<Exam, 'id'>>) => {
      const existing = stateRef.current.exams.find((e) => e.id === id);
      const hit100 =
        existing &&
        existing.preparationProgress < 100 &&
        patch.preparationProgress === 100;

      setState((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));

      if (hit100 && existing) {
        triggerMoment(
          'exam_ready',
          { examName: patch.name ?? existing.name },
          'Examination updated.'
        );
      } else {
        pushToast('Examination updated.');
      }
    },
    [pushToast, triggerMoment]
  );

  const deleteExam = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
      }));
      pushToast('Examination removed.');
    },
    [pushToast]
  );

  // Study Groups (Server-backed SQLite shared circles)
  const refreshStudyGroups = useCallback(async () => {
    if (authStatusRef.current !== 'authenticated') return;
    try {
      const groupsRes = await marginApi.getGroups();
      setState((prev) => ({
        ...prev,
        studyGroups: groupsRes.studyGroups,
        joinableDirectoryGroups: groupsRes.directoryGroups,
      }));
    } catch {
      // Silent refresh guard
    }
  }, []);

  useEffect(() => {
    if (
      activeNav === 'groups' &&
      authStatus === 'authenticated' &&
      state.profile.isDemoSignedIn
    ) {
      refreshStudyGroups();
    }
  }, [activeNav, authStatus, state.profile.isDemoSignedIn, refreshStudyGroups]);

  const createStudyGroup = useCallback(
    async (input: {
      name: string;
      description: string;
      goalType: 'daily' | 'weekly';
      goalMinutes: number;
    }): Promise<StudyGroup> => {
      const res = await marginApi.createGroup({
        ...input,
        shareStatus: stateRef.current.preferences.defaultShareGroupStatus,
        shareDuration: stateRef.current.preferences.defaultShareGroupDuration,
      });
      setState((prev) => ({
        ...prev,
        studyGroups: res.studyGroups,
        joinableDirectoryGroups: res.directoryGroups,
      }));
      triggerMoment(
        'group_created',
        { groupName: res.group.name },
        `Study group "${res.group.name}" created.`
      );
      return res.group;
    },
    [triggerMoment]
  );

  const joinStudyGroupByCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message: string }> => {
      const res = await marginApi.joinGroup({
        inviteCode: rawCode,
        shareStatus: stateRef.current.preferences.defaultShareGroupStatus,
        shareDuration: stateRef.current.preferences.defaultShareGroupDuration,
      });
      if (!res.ok || !res.group) {
        return { ok: false, message: res.message };
      }
      setState((prev) => ({
        ...prev,
        studyGroups: res.studyGroups ?? prev.studyGroups,
        joinableDirectoryGroups: res.directoryGroups ?? prev.joinableDirectoryGroups,
      }));
      triggerMoment(
        'group_joined',
        { groupName: res.group.name },
        `Joined "${res.group.name}".`
      );
      return { ok: true, message: res.message };
    },
    [triggerMoment]
  );

  const leaveStudyGroup = useCallback(
    async (groupId: string) => {
      try {
        const res = await marginApi.leaveGroup(groupId);
        setState((prev) => ({
          ...prev,
          studyGroups: res.studyGroups,
          joinableDirectoryGroups: res.directoryGroups,
        }));
        pushToast('Left study group.');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Unable to leave study group.');
      }
    },
    [pushToast]
  );

  const removeGroupMember = useCallback(
    async (groupId: string, memberId: string) => {
      try {
        const res = await marginApi.removeGroupMember(groupId, memberId);
        setState((prev) => ({
          ...prev,
          studyGroups: res.studyGroups,
          joinableDirectoryGroups: res.directoryGroups,
        }));
        pushToast('Member removed.');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Unable to remove member.');
      }
    },
    [pushToast]
  );

  const updateMyGroupPrivacy = useCallback(
    async (groupId: string, patch: { shareStatus?: boolean; shareDuration?: boolean }) => {
      const todayISO = getTodayISO();
      const weekDatesSet = new Set(getWeekDates(new Date()));
      setState((prev) => {
        const todaySeconds = prev.studySessions
          .filter((s) => s.startedAt.slice(0, 10) === todayISO)
          .reduce((acc, s) => acc + s.durationSeconds, 0);
        const todayMins = Math.round(todaySeconds / 60);

        const weeklySeconds = prev.studySessions
          .filter((s) => weekDatesSet.has(s.startedAt.slice(0, 10)))
          .reduce((acc, s) => acc + s.durationSeconds, 0);
        const weeklyMins = Math.round(weeklySeconds / 60);

        return {
          ...prev,
          studyGroups: prev.studyGroups.map((g) => {
            if (g.id !== groupId) return g;
            return {
              ...g,
              members: g.members.map((m) => {
                if (!m.isCurrentUser) return m;
                const nextShareStatus = patch.shareStatus ?? m.shareStatus;
                const nextShareDuration = patch.shareDuration ?? m.shareDuration;
                return {
                  ...m,
                  shareStatus: nextShareStatus,
                  shareDuration: nextShareDuration,
                  currentStatus: nextShareStatus
                    ? prev.activeTimer.status === 'running'
                      ? 'Studying'
                      : 'Offline'
                    : 'Private',
                  todayStudiedMinutes: nextShareDuration ? todayMins : null,
                  weeklyStudiedMinutes: nextShareDuration ? weeklyMins : null,
                };
              }),
            };
          }),
        };
      });

      if (authStatusRef.current === 'authenticated') {
        try {
          const res = await marginApi.updateGroupPrivacy(groupId, patch);
          setState((prev) => ({
            ...prev,
            studyGroups: res.studyGroups,
            joinableDirectoryGroups: res.directoryGroups,
          }));
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Failed to update privacy.');
          void refreshStudyGroups();
        }
      }
    },
    [pushToast, refreshStudyGroups]
  );

  // Resource Discovery
  const toggleSaveResource = useCallback(
    (resourceOrId: AcademicResource | string, subjectTag?: string) => {
      const resourceId = typeof resourceOrId === 'string' ? resourceOrId : resourceOrId.id;
      const resourceObj = typeof resourceOrId === 'string' ? undefined : resourceOrId;

      let savedNow = false;
      setState((prev) => {
        const exists = prev.savedResources.some((r) => r.resourceId === resourceId);
        if (exists) {
          savedNow = false;
          return {
            ...prev,
            savedResources: prev.savedResources.filter((r) => r.resourceId !== resourceId),
          };
        }
        savedNow = true;
        const entry: SavedResourceEntry = {
          resourceId,
          savedAt: new Date().toISOString(),
          completed: false,
          subjectTag: subjectTag ?? resourceObj?.subject,
          resource: resourceObj,
        };
        return {
          ...prev,
          savedResources: [entry, ...prev.savedResources],
        };
      });
      pushToast(savedNow ? 'Resource saved to personal library.' : 'Removed from saved library.');
    },
    [pushToast]
  );

  const toggleResourceCompleted = useCallback((resourceOrId: AcademicResource | string) => {
    const resourceId = typeof resourceOrId === 'string' ? resourceOrId : resourceOrId.id;
    const resourceObj = typeof resourceOrId === 'string' ? undefined : resourceOrId;

    setState((prev) => {
      const exists = prev.savedResources.some((r) => r.resourceId === resourceId);
      if (!exists) {
        return {
          ...prev,
          savedResources: [
            {
              resourceId,
              savedAt: new Date().toISOString(),
              completed: true,
              subjectTag: resourceObj?.subject,
              resource: resourceObj,
            },
            ...prev.savedResources,
          ],
        };
      }
      return {
        ...prev,
        savedResources: prev.savedResources.map((r) =>
          r.resourceId === resourceId
            ? { ...r, completed: !r.completed, resource: r.resource ?? resourceObj }
            : r
        ),
      };
    });
  }, []);

  const recordResourceOpened = useCallback((resourceOrId: AcademicResource | string) => {
    const resourceId = typeof resourceOrId === 'string' ? resourceOrId : resourceOrId.id;
    const resourceObj = typeof resourceOrId === 'string' ? undefined : resourceOrId;

    setState((prev) => {
      const existingRecent = prev.recentlyOpenedResources ?? [];
      const resolvedObj =
        resourceObj ??
        existingRecent.find((r) => r.id === resourceId) ??
        prev.savedResources.find((r) => r.resourceId === resourceId)?.resource;

      return {
        ...prev,
        recentlyOpenedResourceIds: [
          resourceId,
          ...prev.recentlyOpenedResourceIds.filter((id) => id !== resourceId),
        ].slice(0, 8),
        recentlyOpenedResources: resolvedObj
          ? [resolvedObj, ...existingRecent.filter((r) => r.id !== resourceId)].slice(0, 8)
          : existingRecent,
        savedResources: prev.savedResources.map((r) =>
          r.resourceId === resourceId
            ? {
                ...r,
                lastOpenedAt: new Date().toISOString(),
                resource: r.resource ?? resolvedObj,
              }
            : r
        ),
      };
    });
  }, []);

  const recordResourceSearch = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      recentResourceSearches: [
        trimmed,
        ...prev.recentResourceSearches.filter(
          (item) => item.toLowerCase() !== trimmed.toLowerCase()
        ),
      ].slice(0, 6),
    }));
  }, []);

  const rewardsSnapshot = useMemo(() => computeRewardsSnapshot(state), [state]);

  // Notify cleanly when a new Study Stamp unlocks during active use (never on initial mount)
  // and persist earned dates for weekly/monthly merit counts
  const unlockedStampIdsRef = React.useRef<Set<string> | null>(null);
  useEffect(() => {
    const existingDates = stateRef.current.stampUnlockedAt ?? {};
    const unlockedNow = rewardsSnapshot.stamps.filter((s) => s.unlocked);
    const missingDates: Record<string, string> = {};
    let hasMissing = false;
    for (const s of unlockedNow) {
      if (!existingDates[s.id]) {
        missingDates[s.id] = s.earnedDateISO ?? getTodayISO();
        hasMissing = true;
      }
    }

    const currentIds = new Set(unlockedNow.map((s) => s.id));
    const isInitialMount = unlockedStampIdsRef.current === null;
    const newlyUnlocked = isInitialMount
      ? []
      : unlockedNow.filter((s) => !unlockedStampIdsRef.current!.has(s.id));

    unlockedStampIdsRef.current = currentIds;

    if (hasMissing) {
      setState((prev) => ({
        ...prev,
        stampUnlockedAt: {
          ...(prev.stampUnlockedAt ?? {}),
          ...missingDates,
        },
      }));
    }

    if (newlyUnlocked.length > 0) {
      const titles = newlyUnlocked.map((s) => s.title).join(', ');
      pushToast(
        `Study Stamp unlocked: ${titles}`,
        'View Merits',
        () => setActiveNav('rewards')
      );
    }
  }, [rewardsSnapshot.stamps, pushToast]);

  const applyRestPass = useCallback(
    (dateISO: string) => {
      const current = stateRef.current;
      const snap = computeRewardsSnapshot(current);
      if (snap.streaks.availableRestPasses <= 0) {
        pushToast('No Rest Passes available yet—earn one every 5 study days.');
        return;
      }
      const existing = current.restPassDates ?? [];
      if (existing.includes(dateISO)) return;

      setState((prev) => ({
        ...prev,
        restPassDates: [...(prev.restPassDates ?? []), dateISO],
      }));
      triggerMoment('rest_pass_used', {}, 'Rest Pass applied—your study streak is preserved.');
    },
    [pushToast, triggerMoment]
  );

  const clearRecentResourceSearches = useCallback(() => {
    setState((prev) => ({ ...prev, recentResourceSearches: [] }));
  }, []);

  useEffect(() => {
    if (!highlightedItem) return;
    const timeout = window.setTimeout(() => {
      setHighlightedItem(null);
    }, 4200);
    return () => window.clearTimeout(timeout);
  }, [highlightedItem]);

  const navigateToUpNext = useCallback((item: UpNextItem) => {
    setHighlightedItem({ kind: item.kind, id: item.id });
    if (item.kind === 'task') {
      setActiveNav('tasks');
    } else if (item.kind === 'timetable') {
      setActiveNav('timetable');
    } else {
      setActiveNav('exams');
    }
  }, []);

  const focusUpNextItem = useCallback(
    (item: UpNextItem) => {
      configureTimer({
        subjectId: item.subjectId ?? stateRef.current.activeTimer.subjectId,
        taskId: item.kind === 'task' ? item.id : undefined,
      });
      setActiveNav('timer');
    },
    [configureTimer]
  );

  const value: MarginContextValue = {
    authStatus,
    authError,
    retryAuthSession: bootstrapAuthSession,
    clearAuthErrorToSignIn,
    state,
    activeNav,
    setActiveNav,
    selectedSubjectId,
    setSelectedSubjectId,
    highlightedItem,
    setHighlightedItem,
    navigateToUpNext,
    focusUpNextItem,
    quickModal,
    setQuickModal,
    toasts,
    pushToast,
    dismissToast,
    encouragingMoment,
    dismissEncouragingMoment,
    resolvedTheme,
    setThemePreference,
    updateProfile,
    updatePreferences,
    toggleDemoSignIn,
    signInWithEmail,
    registerWithAccount,
    signInAsDemo,
    resetDemoWorkspace,
    addSubject,
    updateSubject,
    deleteSubject,
    addChapter,
    updateChapter,
    deleteChapter,
    toggleChapterCompleted,
    addTask,
    updateTask,
    deleteTask,
    toggleTaskCompletion,
    setTaskStatus,
    addTimetableSession,
    updateTimetableSession,
    deleteTimetableSession,
    toggleTimetableCompleted,
    timerElapsedMs,
    timerRemainingMs,
    configureTimer,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopAndSaveTimer,
    resetTimer,
    startBreakPhase,
    startNextFocusPhase,
    addManualStudySession,
    updateStudySession,
    deleteStudySession,
    addExam,
    updateExam,
    deleteExam,
    refreshStudyGroups,
    createStudyGroup,
    joinStudyGroupByCode,
    leaveStudyGroup,
    removeGroupMember,
    updateMyGroupPrivacy,
    rewardsSnapshot,
    applyRestPass,
    toggleSaveResource,
    toggleResourceCompleted,
    recordResourceOpened,
    recordResourceSearch,
    clearRecentResourceSearches,
  };

  return <MarginContext.Provider value={value}>{children}</MarginContext.Provider>;
};

export function useMargin(): MarginContextValue {
  const ctx = useContext(MarginContext);
  if (!ctx) throw new Error('useMargin must be used within MarginProvider');
  return ctx;
}
