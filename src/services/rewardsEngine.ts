import { WorkspaceState } from '../types/margin';
import { getTodayISO, getWeekDates } from '../utils/marginUtils';

export interface ScholarRankInfo {
  name: string;
  minXp: number;
  subtitle: string;
}

export const SCHOLAR_RANKS: ScholarRankInfo[] = [
  { name: 'Reader', minXp: 0, subtitle: 'Opening the first notebook' },
  { name: 'Apprentice', minXp: 300, subtitle: 'Building steady daily habits' },
  { name: 'Researcher', minXp: 750, subtitle: 'Sustained multi-subject focus' },
  { name: 'Fellow', minXp: 1500, subtitle: 'Deep syllabus & deadline command' },
  { name: 'Scholar', minXp: 3000, subtitle: 'Consistent academic mastery' },
  { name: 'Laureate', minXp: 6000, subtitle: 'Enduring scholarly discipline' },
];

export interface BotanicalStageInfo {
  index: number;
  shortLabel: string;
  name: string;
  thresholdLabel: string;
  desc: string;
}

export const BOTANICAL_STAGES: BotanicalStageInfo[] = [
  {
    index: 0,
    shortLabel: 'Seedling',
    name: 'Seedling',
    thresholdLabel: '0% of week',
    desc: 'Waiting for this week’s first deep study session.',
  },
  {
    index: 1,
    shortLabel: 'Sprout',
    name: 'First Sprout',
    thresholdLabel: '1–24% of week',
    desc: 'Early momentum has broken the surface.',
  },
  {
    index: 2,
    shortLabel: 'Stem',
    name: 'Leafing Stem',
    thresholdLabel: '25–54% of week',
    desc: 'Steady study blocks are taking root.',
  },
  {
    index: 3,
    shortLabel: 'Budding',
    name: 'Budding Branch',
    thresholdLabel: '55–99% of week',
    desc: 'Strong weekly cadence—almost at target.',
  },
  {
    index: 4,
    shortLabel: 'Bloom',
    name: 'Full Bloom',
    thresholdLabel: '100% weekly goal',
    desc: 'Weekly study target reached with quiet consistency.',
  },
];

export type StampMotif =
  | 'quill'
  | 'hourglass'
  | 'crescent'
  | 'sun'
  | 'target'
  | 'thread'
  | 'ribbon'
  | 'check'
  | 'calendar'
  | 'book'
  | 'compass'
  | 'prism'
  | 'bell'
  | 'folio'
  | 'circle';

export type StampDifficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyCollectionCounts {
  easy: number;
  medium: number;
  hard: number;
  total: number;
}

export interface StudyStamp {
  id: string;
  title: string;
  criteria: string;
  motif: StampMotif;
  difficulty: StampDifficulty;
  unlocked: boolean;
  earnedDateISO?: string;
  progressLabel: string;
}

export interface BotanicalGrowthState {
  stageIndex: number; // 0..4
  stageName: string;
  stageDescription: string;
  weeklyMinutes: number;
  weeklyTargetMinutes: number;
  progressPct: number;
}

export interface RewardsSnapshot {
  xp: {
    total: number;
    fromStudyMinutes: number;
    fromTasks: number;
    fromChapters: number;
    fromTimetable: number;
    fromExams: number;
    studyMinutes: number;
    completedTasks: number;
    completedChapters: number;
    completedTimetable: number;
    readyExams: number;
    currentRank: ScholarRankInfo;
    nextRank: ScholarRankInfo | null;
    xpIntoRank: number;
    xpNeededForNext: number;
    rankProgressPct: number;
  };
  streaks: {
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    availableRestPasses: number;
    usedRestPasses: number;
    daysUntilNextPass: number;
    studiedToday: boolean;
    yesterdayISO: string;
    canBridgeYesterday: boolean;
  };
  botanical: BotanicalGrowthState;
  stamps: StudyStamp[];
  unlockedStampCount: number;
  stampCollection: {
    totalsByDifficulty: {
      easy: number;
      medium: number;
      hard: number;
    };
    allTime: DifficultyCollectionCounts;
    weekly: DifficultyCollectionCounts;
    monthly: DifficultyCollectionCounts;
  };
}

function shiftISO(dateISO: string, deltaDays: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function computeRewardsSnapshot(state: WorkspaceState): RewardsSnapshot {
  const todayISO = getTodayISO();
  const yesterdayISO = shiftISO(todayISO, -1);

  // 1. Focus XP & Scholar Ranks
  const totalStudyMinutes = Math.round(
    state.studySessions.reduce((sum, s) => sum + s.durationSeconds, 0) / 60
  );
  const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
  const completedChapters = state.chapters.filter((c) => c.completed).length;
  const completedTimetable = state.timetableSessions.filter(
    (s) => s.completed && !s.isUnavailableBlock
  ).length;
  const readyExams = state.exams.filter((e) => e.preparationProgress >= 100).length;

  const fromStudyMinutes = totalStudyMinutes;
  const fromTasks = completedTasks * 25;
  const fromChapters = completedChapters * 40;
  const fromTimetable = completedTimetable * 20;
  const fromExams = readyExams * 60;
  const totalXp =
    fromStudyMinutes + fromTasks + fromChapters + fromTimetable + fromExams;

  let currentRankIdx = 0;
  for (let i = 0; i < SCHOLAR_RANKS.length; i++) {
    if (totalXp >= SCHOLAR_RANKS[i].minXp) {
      currentRankIdx = i;
    }
  }
  const currentRank = SCHOLAR_RANKS[currentRankIdx];
  const nextRank = SCHOLAR_RANKS[currentRankIdx + 1] ?? null;
  const xpIntoRank = totalXp - currentRank.minXp;
  const xpNeededForNext = nextRank ? nextRank.minXp - currentRank.minXp : 0;
  const rankProgressPct = nextRank
    ? Math.min(100, Math.round((xpIntoRank / xpNeededForNext) * 100))
    : 100;

  // 2. Streaks & Earned Rest Passes
  const activeDatesSet = new Set<string>();
  const minutesByDate: Record<string, number> = {};

  for (const ss of state.studySessions) {
    if (ss.durationSeconds <= 0) continue;
    const dateKey = ss.startedAt.slice(0, 10);
    activeDatesSet.add(dateKey);
    minutesByDate[dateKey] =
      (minutesByDate[dateKey] ?? 0) + Math.round(ss.durationSeconds / 60);
  }

  const restPassSet = new Set<string>(state.restPassDates ?? []);
  const studiedToday = activeDatesSet.has(todayISO);

  // Compute current streak (check from today if active, otherwise from yesterday)
  let currentStreak = 0;
  let cursor = studiedToday || restPassSet.has(todayISO) ? todayISO : yesterdayISO;
  let guard = 0;
  while ((activeDatesSet.has(cursor) || restPassSet.has(cursor)) && guard < 3650) {
    if (activeDatesSet.has(cursor)) {
      currentStreak += 1;
    }
    cursor = shiftISO(cursor, -1);
    guard += 1;
  }

  // Compute longest historical streak
  const allBridgedDates = Array.from(new Set([...activeDatesSet, ...restPassSet])).sort();
  let longestStreak = currentStreak;
  let run = 0;
  let prevDate: string | null = null;
  for (const d of allBridgedDates) {
    if (prevDate && shiftISO(prevDate, 1) === d) {
      if (activeDatesSet.has(d)) run += 1;
    } else {
      run = activeDatesSet.has(d) ? 1 : 0;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = d;
  }

  const totalActiveDays = activeDatesSet.size;
  const earnedPasses = Math.floor(totalActiveDays / 5);
  const usedRestPasses = restPassSet.size;
  const availableRestPasses = Math.max(0, earnedPasses - usedRestPasses);
  const daysUntilNextPass = 5 - (totalActiveDays % 5);

  // Eligible to bridge yesterday if yesterday wasn't studied/bridged, there is an available pass,
  // and day before yesterday (or earlier) was active so bridging actually rescues a streak
  const dayBeforeYesterday = shiftISO(yesterdayISO, -1);
  const canBridgeYesterday =
    !activeDatesSet.has(yesterdayISO) &&
    !restPassSet.has(yesterdayISO) &&
    availableRestPasses > 0 &&
    (activeDatesSet.has(dayBeforeYesterday) || restPassSet.has(dayBeforeYesterday));

  // 3. Weekly Botanical Growth
  const weekDates = getWeekDates(new Date());
  const weekSet = new Set(weekDates);
  const weeklyMinutes = Math.round(
    state.studySessions
      .filter((s) => weekSet.has(s.startedAt.slice(0, 10)))
      .reduce((sum, s) => sum + s.durationSeconds, 0) / 60
  );
  const weeklyTargetMinutes = Math.max(60, state.preferences.dailyStudyGoalMinutes * 5);
  const botanicalPct = Math.min(100, Math.round((weeklyMinutes / weeklyTargetMinutes) * 100));

  const stageIndex =
    weeklyMinutes === 0
      ? 0
      : botanicalPct < 25
        ? 1
        : botanicalPct < 55
          ? 2
          : botanicalPct < 100
            ? 3
            : 4;

  const currentStage = BOTANICAL_STAGES[stageIndex];
  const botanical: BotanicalGrowthState = {
    stageIndex,
    stageName: currentStage.name,
    stageDescription: currentStage.desc,
    weeklyMinutes,
    weeklyTargetMinutes,
    progressPct: botanicalPct,
  };

  // 4. Study Stamps
  const longestSessionMins = Math.round(
    state.studySessions.reduce((max, s) => Math.max(max, s.durationSeconds), 0) / 60
  );

  const hasNightOwl = state.studySessions.some((s) => {
    const h = new Date(s.startedAt).getHours();
    return h >= 22 || h < 5;
  });

  const hasEarlyBird = state.studySessions.some((s) => {
    const h = new Date(s.startedAt).getHours();
    return h >= 5 && h < 9;
  });

  const maxDayMins = Object.values(minutesByDate).reduce((m, v) => Math.max(m, v), 0);
  const dailyGoal = state.preferences.dailyStudyGoalMinutes;
  const metDailyGoalOnce = dailyGoal > 0 && maxDayMins >= dailyGoal;

  const hasCompletedFullSubject = state.subjects.some((subj) => {
    const chaps = state.chapters.filter((c) => c.subjectId === subj.id);
    return chaps.length > 0 && chaps.every((c) => c.completed);
  });

  const pomodoroCount = state.studySessions.filter((s) => s.mode === 'pomodoro').length;
  const distinctSubjectsStudied = new Set(
    state.studySessions.map((s) => s.subjectId).filter(Boolean)
  ).size;

  const storedEarnedDates = state.stampUnlockedAt ?? {};
  const sortedSessionDates = [...state.studySessions]
    .map((s) => s.startedAt.slice(0, 10))
    .sort();
  const latestSessionDate = sortedSessionDates[sortedSessionDates.length - 1] ?? todayISO;

  const inferEarnedDate = (stampId: string): string => {
    const persisted = storedEarnedDates[stampId];
    if (persisted) return persisted.slice(0, 10);

    switch (stampId) {
      case 'first-ink':
        return sortedSessionDates[0] ?? todayISO;
      case 'deep-focus': {
        const qualifying = state.studySessions
          .filter((s) => Math.round(s.durationSeconds / 60) >= 60)
          .map((s) => s.startedAt.slice(0, 10))
          .sort();
        return qualifying[0] ?? todayISO;
      }
      case 'ten-hour-ledger': {
        let runningMins = 0;
        const asc = [...state.studySessions].sort((a, b) =>
          a.startedAt.localeCompare(b.startedAt)
        );
        for (const s of asc) {
          runningMins += Math.round(s.durationSeconds / 60);
          if (runningMins >= 600) return s.startedAt.slice(0, 10);
        }
        return latestSessionDate;
      }
      case 'pomodoro-craft': {
        const pomDates = state.studySessions
          .filter((s) => s.mode === 'pomodoro')
          .map((s) => s.startedAt.slice(0, 10))
          .sort();
        return pomDates[4] ?? pomDates[pomDates.length - 1] ?? todayISO;
      }
      case 'night-owl': {
        const nightDates = state.studySessions
          .filter((s) => {
            const h = new Date(s.startedAt).getHours();
            return h >= 22 || h < 5;
          })
          .map((s) => s.startedAt.slice(0, 10))
          .sort();
        return nightDates[0] ?? todayISO;
      }
      case 'early-bird': {
        const morningDates = state.studySessions
          .filter((s) => {
            const h = new Date(s.startedAt).getHours();
            return h >= 5 && h < 9;
          })
          .map((s) => s.startedAt.slice(0, 10))
          .sort();
        return morningDates[0] ?? todayISO;
      }
      case 'goal-keeper': {
        const goalDates = Object.entries(minutesByDate)
          .filter(([, mins]) => dailyGoal > 0 && mins >= dailyGoal)
          .map(([dt]) => dt)
          .sort();
        return goalDates[0] ?? todayISO;
      }
      case 'streak-3':
      case 'streak-7':
        return latestSessionDate;
      case 'task-sweeper': {
        const doneDates = state.tasks
          .filter((t) => t.status === 'completed')
          .map((t) => (t.completedAt ?? t.createdAt).slice(0, 10))
          .sort();
        return doneDates[4] ?? doneDates[doneDates.length - 1] ?? todayISO;
      }
      case 'timekeeper': {
        const blockDates = state.timetableSessions
          .filter((s) => s.completed && !s.isUnavailableBlock)
          .map((s) => s.date)
          .sort();
        return blockDates[4] ?? blockDates[blockDates.length - 1] ?? todayISO;
      }
      case 'polymath': {
        const seenSubj = new Set<string>();
        const asc = [...state.studySessions].sort((a, b) =>
          a.startedAt.localeCompare(b.startedAt)
        );
        for (const s of asc) {
          if (s.subjectId) seenSubj.add(s.subjectId);
          if (seenSubj.size >= 3) return s.startedAt.slice(0, 10);
        }
        return latestSessionDate;
      }
      case 'study-circle': {
        const groupDates = state.studyGroups.map((g) => g.createdAt.slice(0, 10)).sort();
        return groupDates[0] ?? todayISO;
      }
      default:
        return todayISO;
    }
  };

  const rawStamps: Omit<StudyStamp, 'earnedDateISO'>[] = [
    {
      id: 'first-ink',
      title: 'First Ink',
      criteria: 'Log your first recorded study session',
      motif: 'quill',
      difficulty: 'easy',
      unlocked: state.studySessions.length >= 1,
      progressLabel: state.studySessions.length >= 1 ? 'Earned' : '0 / 1 session',
    },
    {
      id: 'deep-focus',
      title: 'Deep Focus',
      criteria: 'Complete a single session of 60 minutes or more',
      motif: 'hourglass',
      difficulty: 'medium',
      unlocked: longestSessionMins >= 60,
      progressLabel: longestSessionMins >= 60 ? 'Earned' : `${longestSessionMins} / 60m best`,
    },
    {
      id: 'ten-hour-ledger',
      title: 'Ten-Hour Ledger',
      criteria: 'Accumulate 10 hours (600m) of logged study',
      motif: 'folio',
      difficulty: 'hard',
      unlocked: totalStudyMinutes >= 600,
      progressLabel: totalStudyMinutes >= 600 ? 'Earned' : `${totalStudyMinutes} / 600m`,
    },
    {
      id: 'pomodoro-craft',
      title: 'Interval Craftsman',
      criteria: 'Complete 5 Pomodoro focus sessions',
      motif: 'bell',
      difficulty: 'medium',
      unlocked: pomodoroCount >= 5,
      progressLabel: pomodoroCount >= 5 ? 'Earned' : `${pomodoroCount} / 5 sessions`,
    },
    {
      id: 'night-owl',
      title: 'Night Owl',
      criteria: 'Study during late hours (22:00–04:59)',
      motif: 'crescent',
      difficulty: 'easy',
      unlocked: hasNightOwl,
      progressLabel: hasNightOwl ? 'Earned' : 'Not yet',
    },
    {
      id: 'early-bird',
      title: 'Early Bird',
      criteria: 'Start a session early morning (05:00–08:59)',
      motif: 'sun',
      difficulty: 'easy',
      unlocked: hasEarlyBird,
      progressLabel: hasEarlyBird ? 'Earned' : 'Not yet',
    },
    {
      id: 'goal-keeper',
      title: 'Goal Keeper',
      criteria: `Reach your ${dailyGoal}m daily target in one day`,
      motif: 'target',
      difficulty: 'easy',
      unlocked: metDailyGoalOnce,
      progressLabel: metDailyGoalOnce ? 'Earned' : `${maxDayMins} / ${dailyGoal}m peak`,
    },
    {
      id: 'streak-3',
      title: 'Three-Day Thread',
      criteria: 'Build a 3-day study streak',
      motif: 'thread',
      difficulty: 'medium',
      unlocked: longestStreak >= 3,
      progressLabel: longestStreak >= 3 ? 'Earned' : `${longestStreak} / 3 days`,
    },
    {
      id: 'streak-7',
      title: 'Seven-Day Cadence',
      criteria: 'Sustain a 7-day study streak',
      motif: 'ribbon',
      difficulty: 'hard',
      unlocked: longestStreak >= 7,
      progressLabel: longestStreak >= 7 ? 'Earned' : `${longestStreak} / 7 days`,
    },
    {
      id: 'task-sweeper',
      title: 'Task Sweeper',
      criteria: 'Complete 5 academic tasks',
      motif: 'check',
      difficulty: 'medium',
      unlocked: completedTasks >= 5,
      progressLabel: completedTasks >= 5 ? 'Earned' : `${completedTasks} / 5 tasks`,
    },
    {
      id: 'timekeeper',
      title: 'Timekeeper',
      criteria: 'Complete 5 scheduled timetable study blocks',
      motif: 'calendar',
      difficulty: 'medium',
      unlocked: completedTimetable >= 5,
      progressLabel: completedTimetable >= 5 ? 'Earned' : `${completedTimetable} / 5 blocks`,
    },
    {
      id: 'front-to-back',
      title: 'Front to Back',
      criteria: 'Finish 100% of chapters in any subject',
      motif: 'book',
      difficulty: 'hard',
      unlocked: hasCompletedFullSubject,
      progressLabel: hasCompletedFullSubject ? 'Earned' : '0 / 1 subject',
    },
    {
      id: 'polymath',
      title: 'Polymath',
      criteria: 'Log study sessions across 3 or more subjects',
      motif: 'prism',
      difficulty: 'hard',
      unlocked: distinctSubjectsStudied >= 3,
      progressLabel: distinctSubjectsStudied >= 3 ? 'Earned' : `${distinctSubjectsStudied} / 3 subjects`,
    },
    {
      id: 'exam-ready',
      title: 'Exam Vanguard',
      criteria: 'Bring an examination to 100% preparation readiness',
      motif: 'compass',
      difficulty: 'hard',
      unlocked: readyExams >= 1,
      progressLabel: readyExams >= 1 ? 'Earned' : '0 / 1 exam',
    },
    {
      id: 'study-circle',
      title: 'Study Circle',
      criteria: 'Join or create a peer study group',
      motif: 'circle',
      difficulty: 'easy',
      unlocked: state.studyGroups.length >= 1,
      progressLabel: state.studyGroups.length >= 1 ? 'Earned' : '0 / 1 group',
    },
  ];

  const stamps: StudyStamp[] = rawStamps.map((s) => ({
    ...s,
    earnedDateISO: s.unlocked ? inferEarnedDate(s.id) : undefined,
  }));

  const currentMonthPrefix = todayISO.slice(0, 7);
  const countByDifficulty = (items: StudyStamp[]): DifficultyCollectionCounts => {
    const counts: DifficultyCollectionCounts = { easy: 0, medium: 0, hard: 0, total: 0 };
    for (const s of items) {
      counts[s.difficulty] += 1;
      counts.total += 1;
    }
    return counts;
  };

  const unlockedStamps = stamps.filter((s) => s.unlocked);
  const weeklyStamps = unlockedStamps.filter(
    (s) => s.earnedDateISO && weekSet.has(s.earnedDateISO)
  );
  const monthlyStamps = unlockedStamps.filter(
    (s) => s.earnedDateISO && s.earnedDateISO.slice(0, 7) === currentMonthPrefix
  );

  const totalsByDifficulty = {
    easy: stamps.filter((s) => s.difficulty === 'easy').length,
    medium: stamps.filter((s) => s.difficulty === 'medium').length,
    hard: stamps.filter((s) => s.difficulty === 'hard').length,
  };

  return {
    xp: {
      total: totalXp,
      fromStudyMinutes,
      fromTasks,
      fromChapters,
      fromTimetable,
      fromExams,
      studyMinutes: totalStudyMinutes,
      completedTasks,
      completedChapters,
      completedTimetable,
      readyExams,
      currentRank,
      nextRank,
      xpIntoRank,
      xpNeededForNext,
      rankProgressPct,
    },
    streaks: {
      currentStreak,
      longestStreak,
      totalActiveDays,
      availableRestPasses,
      usedRestPasses,
      daysUntilNextPass,
      studiedToday,
      yesterdayISO,
      canBridgeYesterday,
    },
    botanical,
    stamps,
    unlockedStampCount: unlockedStamps.length,
    stampCollection: {
      totalsByDifficulty,
      allTime: countByDifficulty(unlockedStamps),
      weekly: countByDifficulty(weeklyStamps),
      monthly: countByDifficulty(monthlyStamps),
    },
  };
}
