import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Check,
  Play,
  Plus,
} from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import {
  daysUntilDate,
  formatClockTime,
  formatDisplayDate,
  formatDurationMinutes,
  formatLongToday,
  getTodayISO,
  minutesToTime,
  SUBJECT_COLOR_MAP,
  timeToMinutes,
} from '../../utils/marginUtils';
import { AnimatedNumber, Button } from '../ui/Primitives';

function getGreetingPrefix(now: Date): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

export const DashboardView: React.FC = () => {
  const {
    state,
    setActiveNav,
    setSelectedSubjectId,
    setQuickModal,
    toggleTaskCompletion,
    toggleTimetableCompleted,
    timerElapsedMs,
    configureTimer,
    rewardsSnapshot,
  } = useMargin();

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const todayISO = getTodayISO();
  const { dayLine, dateLine } = formatLongToday();
  const firstName = state.profile.name.split(' ')[0] || state.profile.name;

  // Today's actual study time (recorded today + running focus elapsed today)
  const recordedTodaySeconds = state.studySessions
    .filter((s) => s.startedAt.slice(0, 10) === todayISO)
    .reduce((sum, s) => sum + s.durationSeconds, 0);

  const activeFocusSecondsToday =
    state.activeTimer.phase === 'focus' &&
    (state.activeTimer.status === 'running' || state.activeTimer.status === 'paused')
      ? Math.floor(timerElapsedMs / 1000)
      : 0;

  const completedTodayMinutes = Math.round((recordedTodaySeconds + activeFocusSecondsToday) / 60);
  const goalMinutes = state.preferences.dailyStudyGoalMinutes;
  const remainingMinutes = Math.max(0, goalMinutes - completedTodayMinutes);
  const goalPercent = goalMinutes > 0 ? Math.min(100, Math.round((completedTodayMinutes / goalMinutes) * 100)) : 0;

  // Today's timetable
  const todaysSchedule = state.timetableSessions
    .filter((s) => s.date === todayISO)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  // Tasks breakdown
  const openTasks = state.tasks.filter((t) => t.status !== 'completed');
  const overdueTasks = openTasks
    .filter((t) => t.deadline < todayISO)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const pendingTodayOrUpcoming = openTasks
    .filter((t) => t.deadline >= todayISO)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));

  // Upcoming exams
  const upcomingExams = state.exams
    .filter((e) => daysUntilDate(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  // Recent study sessions
  const recentSessions = state.studySessions.slice(0, 4);

  // Contextual line
  const contextualLine =
    overdueTasks.length > 0
      ? `${overdueTasks.length} overdue ${overdueTasks.length === 1 ? 'task needs' : 'tasks need'} attention, and ${todaysSchedule.filter((s) => !s.isUnavailableBlock).length} study blocks are scheduled today.`
      : `${todaysSchedule.filter((s) => !s.isUnavailableBlock).length} study sessions planned for today across ${state.subjects.length} active subjects.`;

  const startTimerForSubject = (subjectId: string) => {
    configureTimer({ subjectId });
    setActiveNav('timer');
  };

  const ringRadius = 25;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringTicks = Array.from({ length: 12 }, (_, i) => i * 30);

  return (
    <div className="space-y-8">
      {/* Editorial Greeting & Quick Actions */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-6 border-b border-[var(--border-hairline)]">
        <div className="max-w-2xl">
          <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {dayLine} · {dateLine}
          </p>
          <h1 className="mt-2 font-serif-editorial text-3xl sm:text-[2.5rem] tracking-[-0.02em] text-[var(--text-primary)] leading-[1.12]">
            {getGreetingPrefix(now)}, {firstName}.
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            {contextualLine}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setActiveNav('timer')}
          >
            <Play className="w-3.5 h-3.5" />
            <span>Start Study Session</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setQuickModal({ type: 'add-task' })}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setQuickModal({ type: 'add-session', date: todayISO })}
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Schedule</span>
          </Button>
          <Button
            type="button"
            variant="tertiary"
            size="sm"
            onClick={() => setQuickModal({ type: 'add-subject' })}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Add Subject</span>
          </Button>
        </div>
      </section>

      {/* Unified Goal & Rhythm Top Band (Focal Instrument) */}
      <section
        className="animate-stagger-in rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
        style={{ animationDelay: '30ms' }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Dial & Goal Label */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="relative w-16 h-16 shrink-0">
              <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
                {ringTicks.map((deg) => (
                  <line
                    key={deg}
                    x1="32"
                    y1="2"
                    x2="32"
                    y2="5"
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                    transform={`rotate(${deg} 32 32)`}
                  />
                ))}
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--bg-stone)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent-sage)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - goalPercent / 100)}
                  transform="rotate(-90 32 32)"
                  className="transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-mono-tabular text-xs font-medium text-[var(--text-primary)]">
                <AnimatedNumber value={goalPercent} formatter={(v) => `${v}%`} />
              </span>
            </div>

            <div>
              <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                Today&apos;s Study Goal
              </h2>
              <p className="font-mono-tabular text-xs text-[var(--text-muted)] mt-0.5">
                {goalPercent >= 100 ? 'Target reached' : `${goalPercent}% complete`}
              </p>
            </div>
          </div>

          {/* Hairline-divided metrics */}
          <dl className="flex-1 grid grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-[var(--border-hairline)] lg:max-w-xl">
            <div className="sm:px-5 lg:first:pl-0">
              <dt className="text-xs text-[var(--text-muted)]">Completed</dt>
              <dd className="mt-1 font-mono-tabular text-xl sm:text-2xl text-[var(--text-primary)]">
                <AnimatedNumber value={completedTodayMinutes} formatter={formatDurationMinutes} />
              </dd>
            </div>
            <div className="sm:px-5">
              <dt className="text-xs text-[var(--text-muted)]">Daily Goal</dt>
              <dd className="mt-1 font-mono-tabular text-xl sm:text-2xl text-[var(--text-secondary)]">
                <AnimatedNumber value={goalMinutes} formatter={formatDurationMinutes} />
              </dd>
            </div>
            <div className="sm:px-5 lg:last:pr-0">
              <dt className="text-xs text-[var(--text-muted)]">Remaining</dt>
              <dd className="mt-1 font-mono-tabular text-xl sm:text-2xl text-[var(--accent-sage-deep)]">
                {remainingMinutes === 0 ? (
                  'Goal met'
                ) : (
                  <AnimatedNumber value={remainingMinutes} formatter={formatDurationMinutes} />
                )}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] space-y-3">
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent-sage)] transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ width: `${goalPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-mono-tabular">
              {rewardsSnapshot.streaks.currentStreak}d streak ·{' '}
              {rewardsSnapshot.xp.currentRank.name} ({rewardsSnapshot.xp.total.toLocaleString()} XP)
            </span>
            <button
              type="button"
              onClick={() => setActiveNav('rewards')}
              className="inline-flex items-center gap-1 font-medium text-[var(--accent-sage-deep)] hover:underline underline-offset-4 cursor-pointer shrink-0"
            >
              <span>Merits</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </section>

      {/* Primary Two-Column Asymmetric Folio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Dominant Column (7/12): Interactive Schedule & Tasks Panels */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Scheduled Study Timeline */}
          <section
            className="animate-stagger-in rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
            style={{ animationDelay: '80ms' }}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
              <div className="flex items-baseline gap-3">
                <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                  Today&apos;s Schedule
                </h2>
                <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  {todaysSchedule.length} {todaysSchedule.length === 1 ? 'block' : 'blocks'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('timetable')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-sage-deep)] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Open Timetable</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {todaysSchedule.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[var(--text-secondary)]">
                  No blocks scheduled for today yet.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => setQuickModal({ type: 'add-session', date: todayISO })}
                >
                  Schedule Today&apos;s First Block
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {todaysSchedule.map((item) => {
                  const subject = state.subjects.find((s) => s.id === item.subjectId);
                  const endClock = minutesToTime(
                    timeToMinutes(item.startTime) + item.durationMinutes
                  );
                  const colorInfo = subject ? SUBJECT_COLOR_MAP[subject.color] : null;

                  return (
                    <div
                      key={item.id}
                      className="py-3.5 flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-24 shrink-0 pt-0.5">
                          <p className="font-mono-tabular text-xs text-[var(--text-primary)]">
                            {item.startTime}–{endClock}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {item.durationMinutes}m
                          </p>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {colorInfo && (
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${colorInfo.dotClass}`}
                              />
                            )}
                            <p
                              className={`text-sm font-medium truncate ${
                                item.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : item.isUnavailableBlock
                                    ? 'text-[var(--text-secondary)]'
                                    : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {item.title}
                            </p>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {item.isUnavailableBlock
                              ? 'Unavailable block'
                              : subject
                                ? `${subject.name}${item.completed ? ' · Completed' : ' · Planned'}`
                                : 'Study session'}
                          </p>
                        </div>
                      </div>

                      {!item.isUnavailableBlock && (
                        <button
                          type="button"
                          onClick={() => toggleTimetableCompleted(item.id)}
                          aria-label={
                            item.completed ? 'Mark session planned' : 'Mark session completed'
                          }
                          className={`min-h-[36px] px-3 py-1 rounded-md text-xs border transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                            item.completed
                              ? 'border-[var(--accent-sage)] bg-[var(--accent-sage-soft)] text-[var(--accent-sage-deep)]'
                              : 'border-[var(--border-strong)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {item.completed ? 'Done' : 'Mark Done'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Task Overview */}
          <section
            className="animate-stagger-in rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
            style={{ animationDelay: '130ms' }}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
              <div className="flex items-baseline gap-3">
                <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                  Tasks Overview
                </h2>
                <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  {openTasks.length} pending
                  {overdueTasks.length > 0 ? ` · ${overdueTasks.length} overdue` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-sage-deep)] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>All Tasks</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {openTasks.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[var(--text-secondary)]">
                  All tasks are completed.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => setQuickModal({ type: 'add-task' })}
                >
                  Create New Task
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {[...overdueTasks, ...pendingTodayOrUpcoming].slice(0, 5).map((task) => {
                  const subj = state.subjects.find((s) => s.id === task.subjectId);
                  const isOverdue = task.deadline < todayISO;
                  return (
                    <div
                      key={task.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleTaskCompletion(task.id)}
                          aria-label={`Mark "${task.title}" as completed`}
                          className="-ml-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)]/60 shrink-0 cursor-pointer group"
                        >
                          <span className="w-[18px] h-[18px] rounded border border-[var(--border-strong)] group-hover:border-[var(--accent-sage)] flex items-center justify-center transition-colors">
                            {task.status === 'completed' && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                        <div className="min-w-0 py-1">
                          <p className="text-sm text-[var(--text-primary)] truncate">
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {subj?.name ?? 'General'} ·{' '}
                            <span
                              className={
                                isOverdue
                                  ? 'text-[var(--status-danger)] font-medium'
                                  : ''
                              }
                            >
                              {isOverdue
                                ? `Overdue (${formatDisplayDate(task.deadline)})`
                                : task.deadline === todayISO
                                  ? 'Due today'
                                  : formatDisplayDate(task.deadline)}
                            </span>{' '}
                            · {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}{' '}
                            priority
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Open-Canvas Hairline Rail (5/12): Directly on paper/botanical canvas */}
        <div className="lg:col-span-5 space-y-8 lg:pl-2">
          {/* Upcoming Examinations */}
          <section className="animate-stagger-in" style={{ animationDelay: '100ms' }}>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-strong)]/60">
              <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                Upcoming Examinations
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('exams')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-sage-deep)] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Manage</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingExams.length === 0 ? (
              <p className="py-5 text-sm text-[var(--text-secondary)]">
                No upcoming examinations scheduled.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {state.preferences.notifyExamReminders &&
                  upcomingExams.some((e) => daysUntilDate(e.date) <= 5) && (
                    <div className="py-2.5 text-xs text-[var(--status-danger)] font-medium">
                      {upcomingExams.filter((e) => daysUntilDate(e.date) <= 5).length === 1
                        ? '1 examination is within 5 days.'
                        : `${upcomingExams.filter((e) => daysUntilDate(e.date) <= 5).length} examinations are within 5 days.`}
                    </div>
                  )}
                {upcomingExams.map((exam) => {
                  const subj = state.subjects.find((s) => s.id === exam.subjectId);
                  const daysLeft = daysUntilDate(exam.date);
                  const highlightSoon = state.preferences.notifyExamReminders && daysLeft <= 5;
                  return (
                    <div key={exam.id} className="py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {exam.name}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {subj?.name ?? 'Subject'} · {formatDisplayDate(exam.date)}
                          </p>
                        </div>
                        <span
                          className={`font-mono-tabular text-xs shrink-0 ${
                            highlightSoon
                              ? 'text-[var(--status-danger)] font-medium'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {daysLeft === 0
                            ? 'Today'
                            : daysLeft === 1
                              ? '1 day'
                              : `${daysLeft} days`}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1 rounded-full bg-[var(--bg-stone)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent-sage)]"
                            style={{ width: `${exam.preparationProgress}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          {exam.preparationProgress}% prep
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Subject Syllabus Progress */}
          <section className="animate-stagger-in" style={{ animationDelay: '150ms' }}>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-strong)]/60">
              <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                Syllabus Progress
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('subjects')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-sage-deep)] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Subjects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {state.subjects.length === 0 ? (
              <p className="py-5 text-sm text-[var(--text-secondary)]">
                Add your first subject to track chapter coverage.
              </p>
            ) : (
              <div className="pt-4 space-y-4">
                {state.subjects.map((subject) => {
                  const chapters = state.chapters.filter((c) => c.subjectId === subject.id);
                  const completedCount = chapters.filter((c) => c.completed).length;
                  const pct =
                    chapters.length > 0
                      ? Math.round((completedCount / chapters.length) * 100)
                      : 0;
                  const colorInfo = SUBJECT_COLOR_MAP[subject.color];

                  return (
                    <div key={subject.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSubjectId(subject.id);
                            setActiveNav('subjects');
                          }}
                          className="flex items-center gap-2 text-left text-sm text-[var(--text-primary)] hover:underline underline-offset-4 min-w-0 cursor-pointer"
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${colorInfo.dotClass}`}
                          />
                          <span className="truncate">{subject.name}</span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                            {completedCount}/{chapters.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => startTimerForSubject(subject.id)}
                            aria-label={`Start timer for ${subject.name}`}
                            className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${colorInfo.dotClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Study Activity */}
          <section className="animate-stagger-in" style={{ animationDelay: '200ms' }}>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-strong)]/60">
              <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                Recent Study Activity
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('progress')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-sage-deep)] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Analytics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentSessions.length === 0 ? (
              <p className="py-5 text-sm text-[var(--text-secondary)]">
                No study sessions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {recentSessions.map((session) => {
                  const subj = state.subjects.find((s) => s.id === session.subjectId);
                  const datePart = session.startedAt.slice(0, 10);
                  return (
                    <div
                      key={session.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-[var(--text-primary)] truncate">
                          {subj?.name ?? 'Study Session'}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
                          {formatDisplayDate(datePart)} · {formatClockTime(session.startedAt)} ·{' '}
                          {session.mode}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-xs font-medium text-[var(--text-primary)] shrink-0">
                        {formatDurationMinutes(Math.round(session.durationSeconds / 60))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
