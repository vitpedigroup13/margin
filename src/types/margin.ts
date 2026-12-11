export type NavSection =
  | 'dashboard'
  | 'subjects'
  | 'tasks'
  | 'timetable'
  | 'timer'
  | 'progress'
  | 'exams'
  | 'groups'
  | 'rewards'
  | 'settings';

export type SubjectColorKey = 'sage' | 'clay' | 'oat' | 'lavender' | 'ink';

export type ThemePreference = 'light' | 'dark' | 'system';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'not_started' | 'in_progress' | 'completed';

export type TimerMode = 'stopwatch' | 'countdown' | 'pomodoro' | 'custom';
export type TimerPhase = 'focus' | 'break';
export type TimerRunStatus = 'idle' | 'running' | 'paused' | 'completed';

export type ResourceCategory =
  | 'YouTube video lectures'
  | 'YouTube playlists'
  | 'Educational platforms and courses'
  | 'PDF notes and study material'
  | 'Reference books and documentation'
  | 'Practice questions'
  | 'Question banks'
  | 'Previous examination papers'
  | 'Interactive simulations'
  | 'Quick revision material';

export type ResourceDifficulty = 'Introductory' | 'Intermediate' | 'Advanced';
export type ResourceDurationBucket = 'short' | 'medium' | 'long';
export type ResourceSortBy = 'popularity' | 'reviews' | 'relevance';

export type EducationLevel =
  | 'all'
  | 'Grade 1'
  | 'Grade 2'
  | 'Grade 3'
  | 'Grade 4'
  | 'Grade 5'
  | 'Grade 6'
  | 'Grade 7'
  | 'Grade 8'
  | 'Grade 9'
  | 'Grade 10'
  | 'Grade 11'
  | 'Grade 12'
  | 'Undergraduate (UG)'
  | 'Postgraduate (PG)'
  | 'Doctoral / PhD';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  institution: string;
  program: string;
  semester: string;
  isDemoSignedIn: boolean;
}

export interface UserPreferences {
  theme: ThemePreference;
  dailyStudyGoalMinutes: number;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  customFocusMinutes: number;
  customBreakMinutes: number;
  notifySessionComplete: boolean;
  notifyDailyGoal: boolean;
  notifyExamReminders: boolean;
  showEncouragingNotes?: boolean;
  defaultShareGroupStatus: boolean;
  defaultShareGroupDuration: boolean;
}

export interface Subject {
  id: string;
  name: string;
  description: string;
  color: SubjectColorKey;
  createdAt: string;
}

export interface Chapter {
  id: string;
  subjectId: string;
  title: string;
  order: number;
  completed: boolean;
  notes?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  subjectId: string;
  chapterId?: string;
  deadline: string; // YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  createdAt: string;
  completedAt?: string;
}

export interface TimetableSession {
  id: string;
  title: string;
  subjectId?: string;
  chapterId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMinutes: number;
  completed: boolean;
  isUnavailableBlock: boolean;
  notes?: string;
}

export interface StudySessionRecord {
  id: string;
  subjectId: string;
  chapterId?: string;
  taskId?: string;
  mode: TimerMode;
  startedAt: string; // ISO timestamp
  endedAt: string; // ISO timestamp
  durationSeconds: number;
  completed: boolean;
  notes?: string;
}

export interface ActiveTimerState {
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerRunStatus;
  startedAtMs: number | null;
  accumulatedPausedMs: number;
  lastPausedAtMs: number | null;
  targetDurationMs: number;
  pomodoroCycleCount: number;
  subjectId: string;
  chapterId: string;
  taskId: string;
  sessionRecordedId: string | null;
  lastCompletedDurationSeconds: number | null;
}

export interface Exam {
  id: string;
  name: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  time?: string;
  venue?: string;
  description: string;
  preparationProgress: number; // 0-100
}

export interface StudyGroupMember {
  id: string;
  name: string;
  role: 'admin' | 'member';
  isCurrentUser: boolean;
  shareStatus: boolean;
  shareDuration: boolean;
  currentStatus: 'Studying' | 'On break' | 'Offline' | 'Private';
  currentSubjectLabel?: string;
  todayStudiedMinutes: number | null;
  weeklyStudiedMinutes: number | null;
}

export interface GroupActivityItem {
  id: string;
  memberName: string;
  summary: string;
  timestamp: string;
}

export interface StudyGroup {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  goalType: 'daily' | 'weekly';
  goalMinutes: number;
  members: StudyGroupMember[];
  recentActivity: GroupActivityItem[];
  createdAt: string;
}

export interface AcademicResource {
  id: string;
  title: string;
  category: ResourceCategory | string;
  provider: string;
  url: string;
  description: string;
  subject: string;
  topic: string;
  language: string;
  difficulty: ResourceDifficulty;
  level?: string;
  sourceKind?: 'youtube' | 'web' | 'pdf' | 'test';
  popularitySignal?: string;
  popularityScore?: number;
  durationMinutes?: number;
  durationLabel?: string;
}

export interface SavedResourceEntry {
  resourceId: string;
  savedAt: string;
  completed: boolean;
  lastOpenedAt?: string;
  subjectTag?: string;
  resource?: AcademicResource;
}

export interface WorkspaceState {
  version: number;
  profile: UserProfile;
  preferences: UserPreferences;
  subjects: Subject[];
  chapters: Chapter[];
  tasks: Task[];
  timetableSessions: TimetableSession[];
  studySessions: StudySessionRecord[];
  activeTimer: ActiveTimerState;
  exams: Exam[];
  studyGroups: StudyGroup[];
  joinableDirectoryGroups: StudyGroup[];
  savedResources: SavedResourceEntry[];
  recentResourceSearches: string[];
  recentlyOpenedResourceIds: string[];
  recentlyOpenedResources?: AcademicResource[];
  restPassDates?: string[];
  stampUnlockedAt?: Record<string, string>;
}
