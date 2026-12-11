import {
  SubjectColorKey,
  TaskPriority,
  TimetableSession,
  WorkspaceState,
} from '../types/margin';

export function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(date: Date, days: number): string {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return formatLocalDateISO(copy);
}

export function getTodayISO(): string {
  return formatLocalDateISO(new Date());
}

export function formatDisplayDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongToday(): { dayLine: string; dateLine: string } {
  const now = new Date();
  return {
    dayLine: now.toLocaleDateString('en-US', { weekday: 'long' }),
    dateLine: now.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}

export function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatClockTime(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function daysUntilDate(targetDateISO: string): number {
  const todayParts = getTodayISO().split('-').map(Number);
  const targetParts = targetDateISO.split('-').map(Number);
  const todayUtc = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  const targetUtc = Date.UTC(targetParts[0], targetParts[1] - 1, targetParts[2]);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function findTimetableConflicts(
  sessions: TimetableSession[],
  candidate: { id?: string; date: string; startTime: string; durationMinutes: number }
): TimetableSession[] {
  const candStart = timeToMinutes(candidate.startTime);
  const candEnd = candStart + candidate.durationMinutes;

  return sessions.filter((s) => {
    if (candidate.id && s.id === candidate.id) return false;
    if (s.date !== candidate.date) return false;
    const sStart = timeToMinutes(s.startTime);
    const sEnd = sStart + s.durationMinutes;
    return candStart < sEnd && candEnd > sStart;
  });
}

export function getWeekDates(anchorDate: Date): string[] {
  const copy = new Date(anchorDate);
  const day = copy.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + mondayOffset);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(copy);
    d.setDate(copy.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${dd}`);
  }
  return dates;
}

export interface MonthGridCell {
  dateISO: string;
  day: number;
  inCurrentMonth: boolean;
}

export function getMonthGridDates(anchorDate: Date): MonthGridCell[] {
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);

  const startDay = firstOfMonth.getDay();
  const mondayOffset = startDay === 0 ? -6 : 1 - startDay;
  const gridStart = new Date(year, month, 1 + mondayOffset);

  const totalDaysInView = Math.ceil((Math.abs(mondayOffset) + lastOfMonth.getDate()) / 7) * 7;
  const cells: MonthGridCell[] = [];

  for (let i = 0; i < totalDaysInView; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    cells.push({
      dateISO: `${y}-${m}-${dd}`,
      day: d.getDate(),
      inCurrentMonth: d.getMonth() === month,
    });
  }

  return cells;
}

export const SUBJECT_COLOR_MAP: Record<
  SubjectColorKey,
  {
    label: string;
    swatchHex: string;
    darkSwatchHex: string;
    bgClass: string;
    dotClass: string;
    borderClass: string;
    textClass: string;
  }
> = {
  sage: {
    label: 'Sage',
    swatchHex: '#8B9B83',
    darkSwatchHex: '#849E92',
    bgClass: 'bg-[#8B9B83]/15 dark:bg-[#849E92]/16',
    dotClass: 'bg-[#8B9B83] dark:bg-[#849E92]',
    borderClass: 'border-[#8B9B83]/40 dark:border-[#849E92]/40',
    textClass: 'text-[#4E5E47] dark:text-[#9CB6AA]',
  },
  clay: {
    label: 'Clay',
    swatchHex: '#D5A18E',
    darkSwatchHex: '#C48E7A',
    bgClass: 'bg-[#D5A18E]/18 dark:bg-[#C48E7A]/16',
    dotClass: 'bg-[#D5A18E] dark:bg-[#C48E7A]',
    borderClass: 'border-[#D5A18E]/45 dark:border-[#C48E7A]/40',
    textClass: 'text-[#8D5441] dark:text-[#DAA795]',
  },
  oat: {
    label: 'Oat',
    swatchHex: '#D9CDAA',
    darkSwatchHex: '#D4C8A8',
    bgClass: 'bg-[#D9CDAA]/32 dark:bg-[#D4C8A8]/14',
    dotClass: 'bg-[#BBAE84] dark:bg-[#D4C8A8]',
    borderClass: 'border-[#C5B78E]/50 dark:border-[#D4C8A8]/35',
    textClass: 'text-[#73643B] dark:text-[#E4DAC0]',
  },
  lavender: {
    label: 'Lavender Grey',
    swatchHex: '#B9B6C8',
    darkSwatchHex: '#A8A6B9',
    bgClass: 'bg-[#B9B6C8]/24 dark:bg-[#A8A6B9]/16',
    dotClass: 'bg-[#9E9AB2] dark:bg-[#A8A6B9]',
    borderClass: 'border-[#B9B6C8]/55 dark:border-[#A8A6B9]/40',
    textClass: 'text-[#5A566E] dark:text-[#C4C2D3]',
  },
  ink: {
    label: 'Forest Ink',
    swatchHex: '#303A35',
    darkSwatchHex: '#9AA19C',
    bgClass: 'bg-[#303A35]/10 dark:bg-[#9AA19C]/14',
    dotClass: 'bg-[#303A35] dark:bg-[#9AA19C]',
    borderClass: 'border-[#303A35]/28 dark:border-[#9AA19C]/35',
    textClass: 'text-[#303A35] dark:text-[#EAE9E3]',
  },
};

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface UpNextItem {
  kind: 'task' | 'timetable' | 'exam';
  id: string;
  title: string;
  statusLabel: string;
  timingLabel: string;
  isUrgent: boolean;
  subjectId?: string;
  subjectName?: string;
  subjectColor?: SubjectColorKey;
  targetDate?: string;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function getUpNextItem(state: WorkspaceState, now: Date = new Date()): UpNextItem | null {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayISO = `${y}-${m}-${d}`;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const subjectById = new Map(state.subjects.map((s) => [s.id, s]));

  // Remaining study blocks scheduled for today
  const todaysRemainingBlocks = state.timetableSessions
    .filter((s) => !s.isUnavailableBlock && !s.completed && s.date === todayISO)
    .map((s) => {
      const startMins = timeToMinutes(s.startTime);
      const endMins = startMins + s.durationMinutes;
      return { session: s, startMins, endMins };
    })
    .filter((item) => item.endMins > nowMinutes)
    .sort((a, b) => a.startMins - b.startMins);

  const imminentBlock = todaysRemainingBlocks.find(
    (item) => item.startMins <= nowMinutes + 45
  );

  // 1. Timetable block happening right now or starting within 45 minutes
  if (imminentBlock) {
    const { session, startMins, endMins } = imminentBlock;
    const subj = session.subjectId ? subjectById.get(session.subjectId) : undefined;
    const inProgress = nowMinutes >= startMins && nowMinutes < endMins;
    const minsUntil = Math.max(1, startMins - nowMinutes);
    return {
      kind: 'timetable',
      id: session.id,
      title: session.title,
      statusLabel: inProgress ? 'In session' : 'Up next',
      timingLabel: inProgress
        ? `${session.startTime}–${minutesToTime(endMins)}`
        : `In ${minsUntil}m`,
      isUrgent: true,
      subjectId: session.subjectId,
      subjectName: subj?.name,
      subjectColor: subj?.color,
      targetDate: session.date,
    };
  }

  // Open tasks sorted by urgency (deadline ascending, high priority, in_progress first)
  const openTasks = [...state.tasks]
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => {
      const deadlineCmp = a.deadline.localeCompare(b.deadline);
      if (deadlineCmp !== 0) return deadlineCmp;
      const prioCmp = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      if (prioCmp !== 0) return prioCmp;
      if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
      if (a.status !== 'in_progress' && b.status === 'in_progress') return 1;
      return a.createdAt.localeCompare(b.createdAt);
    });

  const urgentTask = openTasks.find((t) => t.deadline <= todayISO);

  // 2. Overdue or due-today open task
  if (urgentTask) {
    const subj = subjectById.get(urgentTask.subjectId);
    const delta = daysUntilDate(urgentTask.deadline);
    return {
      kind: 'task',
      id: urgentTask.id,
      title: urgentTask.title,
      statusLabel: delta < 0 ? 'Overdue' : 'Due today',
      timingLabel: delta < 0 ? `${Math.abs(delta)}d late` : 'Today',
      isUrgent: true,
      subjectId: urgentTask.subjectId,
      subjectName: subj?.name,
      subjectColor: subj?.color,
    };
  }

  // 3. Any remaining study block later today
  if (todaysRemainingBlocks.length > 0) {
    const { session } = todaysRemainingBlocks[0];
    const subj = session.subjectId ? subjectById.get(session.subjectId) : undefined;
    return {
      kind: 'timetable',
      id: session.id,
      title: session.title,
      statusLabel: 'Next block',
      timingLabel: session.startTime,
      isUrgent: false,
      subjectId: session.subjectId,
      subjectName: subj?.name,
      subjectColor: subj?.color,
      targetDate: session.date,
    };
  }

  // 4. Nearest upcoming open task
  if (openTasks.length > 0) {
    const nextTask = openTasks[0];
    const subj = subjectById.get(nextTask.subjectId);
    const delta = daysUntilDate(nextTask.deadline);
    return {
      kind: 'task',
      id: nextTask.id,
      title: nextTask.title,
      statusLabel: 'Up next',
      timingLabel: delta === 1 ? 'Tomorrow' : formatDisplayDate(nextTask.deadline),
      isUrgent: false,
      subjectId: nextTask.subjectId,
      subjectName: subj?.name,
      subjectColor: subj?.color,
    };
  }

  // 5. Nearest upcoming examination
  const nextExam = [...state.exams]
    .filter((e) => daysUntilDate(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  if (nextExam) {
    const subj = subjectById.get(nextExam.subjectId);
    const delta = daysUntilDate(nextExam.date);
    return {
      kind: 'exam',
      id: nextExam.id,
      title: nextExam.name,
      statusLabel: 'Next exam',
      timingLabel: delta === 0 ? 'Today' : delta === 1 ? 'Tomorrow' : `In ${delta}d`,
      isUrgent: delta <= 3,
      subjectId: nextExam.subjectId,
      subjectName: subj?.name,
      subjectColor: subj?.color,
    };
  }

  return null;
}
