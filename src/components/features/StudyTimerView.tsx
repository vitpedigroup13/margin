import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coffee,
  Edit3,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import { useAmbientSound } from '../../context/AmbientSoundContext';
import { useMargin } from '../../context/MarginContext';
import { StudySessionRecord, TimerMode } from '../../types/margin';
import {
  formatClockTime,
  formatDisplayDate,
  formatDurationMinutes,
  formatDurationSeconds,
  getTodayISO,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  inputBaseClass,
  Modal,
  PageHeader,
  StatStrip,
} from '../ui/Primitives';
import { AmbientSoundBar } from './AmbientSoundBar';

const MODE_LABELS: { id: TimerMode; label: string; hint: string }[] = [
  { id: 'pomodoro', label: 'Pomodoro', hint: 'Structured focus & break intervals' },
  { id: 'countdown', label: 'Countdown', hint: 'Single timed block' },
  { id: 'stopwatch', label: 'Stopwatch', hint: 'Open-ended count-up' },
  { id: 'custom', label: 'Custom', hint: 'Your custom study & break cadence' },
];

export const StudyTimerView: React.FC = () => {
  const {
    state,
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
    updatePreferences,
    addManualStudySession,
    updateStudySession,
    deleteStudySession,
  } = useMargin();

  const { openZenMode } = useAmbientSound();

  const timer = state.activeTimer;
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isIdle = timer.status === 'idle';
  const isCompleted = timer.status === 'completed';

  const [countdownMinutes, setCountdownMinutes] = useState<number>(
    Math.max(5, Math.round(timer.targetDurationMs / 60000) || 45)
  );
  const [goalInputMinutes, setGoalInputMinutes] = useState<number>(
    state.preferences.dailyStudyGoalMinutes
  );

  const [editingSession, setEditingSession] = useState<StudySessionRecord | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState<StudySessionRecord | null>(null);

  useEffect(() => {
    setGoalInputMinutes(state.preferences.dailyStudyGoalMinutes);
  }, [state.preferences.dailyStudyGoalMinutes]);

  const subjectChapters = useMemo(
    () =>
      state.chapters
        .filter((c) => c.subjectId === timer.subjectId)
        .sort((a, b) => a.order - b.order),
    [state.chapters, timer.subjectId]
  );

  const subjectTasks = useMemo(
    () =>
      state.tasks.filter(
        (t) => t.subjectId === timer.subjectId && t.status !== 'completed'
      ),
    [state.tasks, timer.subjectId]
  );

  const activeSubject = state.subjects.find((s) => s.id === timer.subjectId);
  const activeColor = activeSubject ? SUBJECT_COLOR_MAP[activeSubject.color] : null;

  // Displayed clock value
  const primaryDisplaySeconds =
    timer.mode === 'stopwatch'
      ? Math.floor(timerElapsedMs / 1000)
      : isIdle
        ? Math.round(timer.targetDurationMs / 1000)
        : Math.ceil(timerRemainingMs / 1000);

  const progressRatio = useMemo(() => {
    if (timer.mode === 'stopwatch' || timer.targetDurationMs <= 0) return 0;
    if (isIdle) return 0;
    if (isCompleted) return 1;
    return Math.min(1, Math.max(0, timerElapsedMs / timer.targetDurationMs));
  }, [timer.mode, timer.targetDurationMs, timerElapsedMs, isIdle, isCompleted]);

  // Statistics
  const stats = useMemo(() => {
    const now = new Date();
    const todayISO = getTodayISO();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekAgoISO = `${weekAgo.getFullYear()}-${String(weekAgo.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(weekAgo.getDate()).padStart(2, '0')}`;

    const monthPrefix = todayISO.slice(0, 7);

    let totalSecs = 0;
    let dailySecs = 0;
    let weeklySecs = 0;
    let monthlySecs = 0;
    let longestSecs = 0;
    const distinctDays = new Set<string>();
    const bySubject: Record<string, number> = {};

    for (const s of state.studySessions) {
      totalSecs += s.durationSeconds;
      const d = s.startedAt.slice(0, 10);
      distinctDays.add(d);
      if (d === todayISO) dailySecs += s.durationSeconds;
      if (d >= weekAgoISO && d <= todayISO) weeklySecs += s.durationSeconds;
      if (d.startsWith(monthPrefix)) monthlySecs += s.durationSeconds;
      if (s.durationSeconds > longestSecs) longestSecs = s.durationSeconds;
      bySubject[s.subjectId] = (bySubject[s.subjectId] ?? 0) + s.durationSeconds;
    }

    const activeTodayExtraSecs =
      timer.phase === 'focus' && (isRunning || isPaused) ? Math.floor(timerElapsedMs / 1000) : 0;

    const effectiveDailyMins = Math.round((dailySecs + activeTodayExtraSecs) / 60);
    const goalMins = state.preferences.dailyStudyGoalMinutes;
    const goalPct = goalMins > 0 ? Math.min(100, Math.round((effectiveDailyMins / goalMins) * 100)) : 0;
    const avgDailyMins =
      distinctDays.size > 0 ? Math.round(totalSecs / 60 / distinctDays.size) : 0;

    return {
      totalMins: Math.round(totalSecs / 60),
      dailyMins: effectiveDailyMins,
      weeklyMins: Math.round(weeklySecs / 60),
      monthlyMins: Math.round(monthlySecs / 60),
      longestMins: Math.round(longestSecs / 60),
      avgDailyMins,
      completedCount: state.studySessions.length,
      goalPct,
      bySubject,
    };
  }, [state.studySessions, state.preferences.dailyStudyGoalMinutes, timer.phase, isRunning, isPaused, timerElapsedMs]);

  const handleModeSelect = (mode: TimerMode) => {
    if (isRunning || isPaused) return;
    if (mode === 'countdown') {
      configureTimer({ mode, targetDurationMs: countdownMinutes * 60 * 1000 });
    } else {
      configureTimer({ mode });
    }
  };

  const statusText = isRunning
    ? timer.phase === 'break'
      ? 'Break interval active'
      : 'Focus session active'
    : isPaused
      ? 'Session paused'
      : isCompleted
        ? timer.phase === 'break'
          ? 'Break completed'
          : 'Session completed & saved'
        : 'Ready';

  const dialRadius = 116;
  const dialCircumference = 2 * Math.PI * dialRadius;
  const dialTicks = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Study Timer"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="daily-goal-input" className="text-xs text-[var(--text-secondary)]">
                Daily Goal (min)
              </label>
              <input
                id="daily-goal-input"
                type="number"
                min={15}
                max={720}
                step={15}
                value={goalInputMinutes}
                onChange={(e) => setGoalInputMinutes(Number(e.target.value))}
                onBlur={() => {
                  if (goalInputMinutes >= 15 && goalInputMinutes <= 720) {
                    updatePreferences({ dailyStudyGoalMinutes: goalInputMinutes });
                  }
                }}
                className="w-20 min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
              />
            </div>

            <Button type="button" variant="secondary" size="sm" onClick={openZenMode}>
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Zen Mode</span>
            </Button>
          </div>
        }
      />

      {/* Primary Focus Instrument */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:p-10">
        {/* Mode Selector */}
        <div className="flex flex-col items-center gap-3">
          <div
            role="tablist"
            aria-label="Timer modes"
            className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-md bg-[var(--bg-stone)]"
          >
            {MODE_LABELS.map((m) => {
              const active = timer.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={isRunning || isPaused}
                  onClick={() => handleModeSelect(m.id)}
                  className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          {(isRunning || isPaused) && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Pause and stop or reset the current session to switch timer modes.
            </p>
          )}
        </div>

        {/* Center Precision Chronometer Dial */}
        <div className="mt-8 mb-8 flex flex-col items-center text-center">
          <div className="relative w-64 h-64 sm:w-[19rem] sm:h-[19rem] flex items-center justify-center">
            <svg
              viewBox="0 0 280 280"
              className="absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              {/* 60 subtle minute graduation ticks */}
              {dialTicks.map((tick) => {
                const isMajor = tick % 5 === 0;
                return (
                  <line
                    key={tick}
                    x1="140"
                    y1={isMajor ? 6 : 10}
                    x2="140"
                    y2={isMajor ? 16 : 15}
                    stroke={isMajor ? 'var(--border-strong)' : 'var(--border-hairline)'}
                    strokeWidth={isMajor ? 1.5 : 1}
                    transform={`rotate(${tick * 6} 140 140)`}
                  />
                );
              })}

              {/* Outer hairline bezel */}
              <circle
                cx="140"
                cy="140"
                r={dialRadius}
                fill="none"
                stroke="var(--bg-stone)"
                strokeWidth="3"
              />

              {/* Subtle inner instrument ring */}
              <circle
                cx="140"
                cy="140"
                r="102"
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />

              {/* Progress arc */}
              {timer.mode !== 'stopwatch' && (
                <circle
                  cx="140"
                  cy="140"
                  r={dialRadius}
                  fill="none"
                  stroke={
                    timer.phase === 'break'
                      ? 'var(--accent-clay)'
                      : 'var(--accent-sage)'
                  }
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={dialCircumference}
                  strokeDashoffset={dialCircumference * (1 - progressRatio)}
                  transform="rotate(-90 140 140)"
                  className="transition-[stroke-dashoffset] duration-250 ease-linear"
                />
              )}
            </svg>

            <div className="relative z-10 flex flex-col items-center px-6">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                {activeColor && <span className={`w-1.5 h-1.5 rounded-full ${activeColor.dotClass}`} />}
                <span>{statusText}</span>
              </div>

              <div
                aria-live="off"
                className="mt-2 font-mono-tabular text-4xl sm:text-[3.1rem] tracking-[-0.03em] text-[var(--text-primary)] select-none leading-none"
              >
                {formatDurationSeconds(primaryDisplaySeconds)}
              </div>

              <div className="mt-2.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                {timer.mode === 'stopwatch'
                  ? isRunning || isPaused
                    ? `Started ${timer.startedAtMs ? formatClockTime(new Date(timer.startedAtMs).toISOString()) : ''}`
                    : 'Count-up mode'
                  : timer.mode === 'pomodoro'
                    ? `Cycle ${timer.pomodoroCycleCount + 1} · ${Math.round(progressRatio * 100)}%`
                    : `${formatDurationSeconds(Math.floor(timerElapsedMs / 1000))} / ${formatDurationSeconds(Math.round(timer.targetDurationMs / 1000))}`}
              </div>
            </div>
          </div>

          {/* Custom / Countdown Interval Picker when Idle */}
          {isIdle && timer.mode === 'countdown' && (
            <div className="mt-5 flex items-center gap-2">
              {[15, 25, 45, 60, 90].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setCountdownMinutes(mins);
                    configureTimer({ targetDurationMs: mins * 60 * 1000 });
                  }}
                  className={`px-2.5 py-1 rounded border font-mono-tabular text-xs cursor-pointer ${
                    Math.round(timer.targetDurationMs / 60000) === mins
                      ? 'border-[var(--text-primary)] bg-[var(--bg-hover)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/60'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          )}

          {isIdle && timer.mode === 'custom' && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--text-secondary)]">
              <label className="flex items-center gap-2">
                <span>Focus (min)</span>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={state.preferences.customFocusMinutes}
                  onChange={(e) => {
                    const val = Math.max(5, Math.min(180, Number(e.target.value) || 5));
                    updatePreferences({ customFocusMinutes: val });
                    configureTimer({ targetDurationMs: val * 60 * 1000 });
                  }}
                  className="w-16 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>Break (min)</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={state.preferences.customBreakMinutes}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(60, Number(e.target.value) || 5));
                    updatePreferences({ customBreakMinutes: val });
                  }}
                  className="w-16 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          )}

          {/* Completed Session Notice (Flattened hairline band) */}
          {isCompleted && (
            <div className="mt-6 w-full max-w-md border-y border-[var(--accent-sage)]/45 py-3 text-left flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-sage-deep)] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-medium text-[var(--text-primary)]">
                  {timer.phase === 'break'
                    ? 'Break interval finished'
                    : `Recorded ${formatDurationSeconds(
                        timer.lastCompletedDurationSeconds ?? 0
                      )} for ${activeSubject?.name ?? 'Study'}`}
                </p>
                <p className="mt-0.5 text-[var(--text-secondary)]">
                  {timer.phase === 'focus'
                    ? 'Saved once to your session history. Take a break or begin another focus block.'
                    : 'Ready to resume focused study when you are.'}
                </p>
              </div>
            </div>
          )}

          {/* Primary Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {isIdle && (
              <Button
                type="button"
                variant="primary"
                onClick={startTimer}
                disabled={state.subjects.length === 0}
              >
                <Play className="w-4 h-4" />
                <span>Start Focus</span>
              </Button>
            )}

            {isRunning && (
              <>
                <Button type="button" variant="secondary" onClick={pauseTimer}>
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </Button>
                <Button type="button" variant="primary" onClick={stopAndSaveTimer}>
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop &amp; Save</span>
                </Button>
                <Button type="button" variant="tertiary" onClick={resetTimer}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </Button>
              </>
            )}

            {isPaused && (
              <>
                <Button type="button" variant="primary" onClick={resumeTimer}>
                  <Play className="w-4 h-4" />
                  <span>Resume</span>
                </Button>
                <Button type="button" variant="secondary" onClick={stopAndSaveTimer}>
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop &amp; Save</span>
                </Button>
                <Button type="button" variant="tertiary" onClick={resetTimer}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </Button>
              </>
            )}

            {isCompleted && (
              <>
                {timer.phase === 'focus' &&
                  (timer.mode === 'pomodoro' || timer.mode === 'custom') && (
                    <Button type="button" variant="secondary" onClick={startBreakPhase}>
                      <Coffee className="w-4 h-4" />
                      <span>Start Break</span>
                    </Button>
                  )}
                <Button type="button" variant="primary" onClick={startNextFocusPhase}>
                  <Play className="w-4 h-4" />
                  <span>New Focus Session</span>
                </Button>
                <Button type="button" variant="tertiary" onClick={resetTimer}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Session Context Selectors (Subject, Chapter, Task) */}
        <div className="pt-6 border-t border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <FieldLabel htmlFor="timer-subject">Subject</FieldLabel>
            <select
              id="timer-subject"
              value={timer.subjectId}
              disabled={isRunning || isPaused}
              onChange={(e) =>
                configureTimer({ subjectId: e.target.value, chapterId: '', taskId: '' })
              }
              className={`${inputBaseClass} disabled:opacity-60`}
            >
              {state.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="timer-chapter">Chapter (optional)</FieldLabel>
            <select
              id="timer-chapter"
              value={timer.chapterId}
              disabled={isRunning || isPaused}
              onChange={(e) => configureTimer({ chapterId: e.target.value })}
              className={`${inputBaseClass} disabled:opacity-60`}
            >
              <option value="">General study</option>
              {subjectChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Ch. {c.order}: {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="timer-task">Associated Task (optional)</FieldLabel>
            <select
              id="timer-task"
              value={timer.taskId}
              disabled={isRunning || isPaused}
              onChange={(e) => configureTimer({ taskId: e.target.value })}
              className={`${inputBaseClass} disabled:opacity-60`}
            >
              <option value="">No specific task</option>
              {subjectTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ambient Soundscape Controls */}
        <div className="mt-6">
          <AmbientSoundBar variant="inline" />
        </div>
      </section>

      {/* Statistics Hairline Strip */}
      <StatStrip
        columns={4}
        items={[
          {
            label: `Today (${stats.goalPct}% of goal)`,
            value: formatDurationMinutes(stats.dailyMins),
            tone: stats.goalPct >= 100 ? 'accent' : 'default',
          },
          { label: 'This Week', value: formatDurationMinutes(stats.weeklyMins) },
          { label: 'This Month', value: formatDurationMinutes(stats.monthlyMins) },
          { label: 'Total Recorded', value: formatDurationMinutes(stats.totalMins) },
        ]}
      />

      {/* Breakdown & Session History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-4 space-y-5">
          <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)] pb-3 border-b border-[var(--border-strong)]/60">
            Timer Metrics &amp; Subject Split
          </h2>

          <div className="grid grid-cols-2 gap-4 py-3 border-y border-[var(--border-hairline)]">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Sessions Logged</p>
              <p className="mt-1 font-mono-tabular text-lg font-medium">
                {stats.completedCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Longest Session</p>
              <p className="mt-1 font-mono-tabular text-lg font-medium">
                {formatDurationMinutes(stats.longestMins)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Daily Average</p>
              <p className="mt-1 font-mono-tabular text-lg font-medium">
                {formatDurationMinutes(stats.avgDailyMins)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-muted)]">Daily Goal</p>
              <p className="mt-1 font-mono-tabular text-lg font-medium">
                {formatDurationMinutes(state.preferences.dailyStudyGoalMinutes)}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {state.subjects.map((subj) => {
              const mins = Math.round((stats.bySubject[subj.id] ?? 0) / 60);
              const pct = stats.totalMins > 0 ? Math.round((mins / stats.totalMins) * 100) : 0;
              const colorInfo = SUBJECT_COLOR_MAP[subj.color];
              return (
                <div key={subj.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[var(--text-primary)] truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${colorInfo.dotClass}`} />
                      <span className="truncate">{subj.name}</span>
                    </span>
                    <span className="font-mono-tabular text-[var(--text-muted)] shrink-0">
                      {formatDurationMinutes(mins)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-stone)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${colorInfo.dotClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
            <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
              Session History
            </h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setManualModalOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Past Session</span>
            </Button>
          </div>

          {state.studySessions.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No study sessions recorded"
                description="Start the timer above or log an earlier session manually."
              />
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {state.studySessions.map((session) => {
                const subj = state.subjects.find((s) => s.id === session.subjectId);
                const chap = state.chapters.find((c) => c.id === session.chapterId);
                const colorInfo = subj ? SUBJECT_COLOR_MAP[subj.color] : null;
                return (
                  <div
                    key={session.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {colorInfo && (
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${colorInfo.dotClass}`}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {subj?.name ?? 'Study Session'}
                          {chap ? ` · Ch. ${chap.order}: ${chap.title}` : ''}
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-muted)]">
                          {formatDisplayDate(session.startedAt.slice(0, 10))} ·{' '}
                          {formatClockTime(session.startedAt)}–{formatClockTime(session.endedAt)}{' '}
                          · {session.mode}
                        </p>
                        {session.notes && (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {session.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                        {formatDurationSeconds(session.durationSeconds)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingSession(session)}
                          aria-label="Edit session record"
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSession(session)}
                          aria-label="Delete session record"
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Edit / Manual Session Modal */}
      <SessionRecordModal
        open={Boolean(editingSession) || manualModalOpen}
        editingSession={editingSession}
        onClose={() => {
          setEditingSession(null);
          setManualModalOpen(false);
        }}
        onSave={(payload) => {
          if (editingSession) {
            updateStudySession(editingSession.id, payload);
          } else {
            addManualStudySession(payload);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteSession)}
        onClose={() => setConfirmDeleteSession(null)}
        onConfirm={() => {
          if (confirmDeleteSession) deleteStudySession(confirmDeleteSession.id);
        }}
        title="Delete Session Record"
        description="Remove this logged study session from your history and statistics?"
        confirmLabel="Delete Session"
      />
    </div>
  );
};

const SessionRecordModal: React.FC<{
  open: boolean;
  editingSession: StudySessionRecord | null;
  onClose: () => void;
  onSave: (payload: Omit<StudySessionRecord, 'id'>) => void;
}> = ({ open, editingSession, onClose, onSave }) => {
  const { state } = useMargin();
  const [subjectId, setSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [chapterId, setChapterId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(getTodayISO());

  useEffect(() => {
    if (!open) return;
    if (editingSession) {
      setSubjectId(editingSession.subjectId);
      setChapterId(editingSession.chapterId ?? '');
      setDurationMinutes(Math.max(1, Math.round(editingSession.durationSeconds / 60)));
      setMode(editingSession.mode);
      setNotes(editingSession.notes ?? '');
      setDate(editingSession.startedAt.slice(0, 10));
    } else {
      setSubjectId(state.subjects[0]?.id ?? '');
      setChapterId('');
      setDurationMinutes(45);
      setMode('stopwatch');
      setNotes('');
      setDate(getTodayISO());
    }
  }, [open, editingSession, state.subjects]);

  const chapters = state.chapters
    .filter((c) => c.subjectId === subjectId)
    .sort((a, b) => a.order - b.order);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(720, Number(durationMinutes) || 1));
    const baseStart = editingSession
      ? new Date(editingSession.startedAt)
      : new Date(`${date}T10:00:00`);
    const endDate = new Date(baseStart.getTime() + mins * 60 * 1000);

    onSave({
      subjectId,
      chapterId: chapterId || undefined,
      mode,
      startedAt: baseStart.toISOString(),
      endedAt: endDate.toISOString(),
      durationSeconds: mins * 60,
      completed: true,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSession ? 'Edit Recorded Session' : 'Log Past Study Session'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="rec-subject">Subject</FieldLabel>
            <select
              id="rec-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setChapterId('');
              }}
              className={inputBaseClass}
            >
              {state.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="rec-chapter">Chapter</FieldLabel>
            <select
              id="rec-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={inputBaseClass}
            >
              <option value="">General</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Ch. {c.order}: {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {!editingSession && (
            <div>
              <FieldLabel htmlFor="rec-date">Date</FieldLabel>
              <input
                id="rec-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputBaseClass} font-mono-tabular`}
              />
            </div>
          )}
          <div>
            <FieldLabel htmlFor="rec-duration">Duration (min)</FieldLabel>
            <input
              id="rec-duration"
              type="number"
              min={1}
              max={720}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rec-mode">Mode</FieldLabel>
            <select
              id="rec-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as TimerMode)}
              className={inputBaseClass}
            >
              <option value="pomodoro">Pomodoro</option>
              <option value="countdown">Countdown</option>
              <option value="stopwatch">Stopwatch</option>
              <option value="custom">Custom</option>
            </select>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="rec-notes">Session Notes (optional)</FieldLabel>
          <input
            id="rec-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Topics reviewed or solved"
            className={inputBaseClass}
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingSession ? 'Save Changes' : 'Log Session'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
