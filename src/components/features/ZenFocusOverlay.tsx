import React, { useEffect, useState } from 'react';
import {
  Coffee,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { useAmbientSound } from '../../context/AmbientSoundContext';
import { useMargin } from '../../context/MarginContext';
import { formatDurationSeconds, SUBJECT_COLOR_MAP } from '../../utils/marginUtils';
import { Button } from '../ui/Primitives';
import { AmbientSoundBar } from './AmbientSoundBar';

export const ZenFocusOverlay: React.FC = () => {
  const {
    state,
    resolvedTheme,
    setThemePreference,
    timerElapsedMs,
    timerRemainingMs,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopAndSaveTimer,
    resetTimer,
    startBreakPhase,
    startNextFocusPhase,
  } = useMargin();

  const {
    zenModeOpen,
    closeZenMode,
    toggleMute,
    sessionIntention,
    setSessionIntention,
  } = useAmbientSound();

  const [isFullscreen, setIsFullscreen] = useState(false);

  const timer = state.activeTimer;
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isIdle = timer.status === 'idle';
  const isCompleted = timer.status === 'completed';

  const activeSubject = state.subjects.find((s) => s.id === timer.subjectId);
  const activeChapter = state.chapters.find((c) => c.id === timer.chapterId);
  const activeTask = state.tasks.find((t) => t.id === timer.taskId);
  const activeColor = activeSubject ? SUBJECT_COLOR_MAP[activeSubject.color] : null;

  const primaryDisplaySeconds =
    timer.mode === 'stopwatch'
      ? Math.floor(timerElapsedMs / 1000)
      : isIdle
        ? Math.round(timer.targetDurationMs / 1000)
        : Math.ceil(timerRemainingMs / 1000);

  const progressRatio =
    timer.mode === 'stopwatch' || timer.targetDurationMs <= 0
      ? 0
      : isIdle
        ? 0
        : isCompleted
          ? 1
          : Math.min(1, Math.max(0, timerElapsedMs / timer.targetDurationMs));

  // Track fullscreen changes cleanly
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Exit browser fullscreen if Zen Mode closes while fullscreen is active
  useEffect(() => {
    if (!zenModeOpen && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, [zenModeOpen]);

  // Keyboard shortcuts inside Zen Mode
  useEffect(() => {
    if (!zenModeOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        closeZenMode();
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isIdle && state.subjects.length > 0) {
          startTimer();
        } else if (isRunning) {
          pauseTimer();
        } else if (isPaused) {
          resumeTimer();
        }
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    zenModeOpen,
    closeZenMode,
    isIdle,
    isRunning,
    isPaused,
    state.subjects.length,
    startTimer,
    pauseTimer,
    resumeTimer,
    toggleMute,
  ]);

  if (!zenModeOpen) return null;

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Gracefully ignore when embedded iframe blocks native fullscreen
    }
  };

  // Ring geometry for non-stopwatch timed intervals
  const ringRadius = 136;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  const phaseLabel = isRunning
    ? timer.phase === 'break'
      ? 'Break interval'
      : 'Deep focus'
    : isPaused
      ? 'Paused'
      : isCompleted
        ? timer.phase === 'break'
          ? 'Break completed'
          : 'Session saved'
        : 'Ready for focus';

  const defaultIntentionPlaceholder = activeTask
    ? activeTask.title
    : activeChapter
      ? `Ch. ${activeChapter.order}: ${activeChapter.title}`
      : 'Set a brief intention for this block...';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zen focus timer"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto"
    >
      {/* Subtle calming ambient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transition-opacity duration-700"
        style={{
          background:
            timer.phase === 'break'
              ? 'radial-gradient(circle at 50% 42%, rgba(213, 161, 142, 0.14), transparent 60%)'
              : 'radial-gradient(circle at 50% 42%, rgba(139, 155, 131, 0.15), transparent 60%)',
        }}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-sm">
          {activeColor && (
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${activeColor.dotClass}`} />
          )}
          <span className="font-medium text-[var(--text-primary)] truncate">
            {activeSubject?.name ?? 'Study Session'}
          </span>
          {activeChapter && (
            <>
              <span aria-hidden="true" className="text-[var(--text-muted)]">
                ·
              </span>
              <span className="text-[var(--text-secondary)] truncate hidden sm:inline">
                Ch. {activeChapter.order}: {activeChapter.title}
              </span>
            </>
          )}
          {activeTask && (
            <>
              <span aria-hidden="true" className="text-[var(--text-muted)]">
                ·
              </span>
              <span className="text-[var(--text-secondary)] truncate hidden md:inline">
                {activeTask.title}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="p-2 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {typeof document !== 'undefined' && document.fullscreenEnabled && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="p-2 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={closeZenMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit Zen</span>
          </button>
        </div>
      </header>

      {/* Center Focal Timer */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-8 text-center">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <span>{phaseLabel}</span>
          {timer.mode === 'pomodoro' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[var(--text-muted)]">
                Cycle {timer.pomodoroCycleCount + 1}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="capitalize text-[var(--text-muted)]">{timer.mode}</span>
        </div>

        {/* Dial / Readout */}
        <div className="relative mt-6 flex items-center justify-center">
          {timer.mode !== 'stopwatch' && (
            <svg
              aria-hidden="true"
              className="w-[296px] h-[296px] sm:w-[328px] sm:h-[328px] -rotate-90"
              viewBox="0 0 300 300"
            >
              <circle
                cx="150"
                cy="150"
                r={ringRadius}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="3"
              />
              <circle
                cx="150"
                cy="150"
                r={ringRadius}
                fill="none"
                stroke={
                  timer.phase === 'break'
                    ? 'var(--accent-clay)'
                    : 'var(--accent-sage)'
                }
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>
          )}

          <div
            className={
              timer.mode !== 'stopwatch'
                ? 'absolute inset-0 flex flex-col items-center justify-center px-6'
                : 'py-8'
            }
          >
            <div className="font-mono-tabular text-6xl sm:text-7xl tracking-tight text-[var(--text-primary)] select-none">
              {formatDurationSeconds(primaryDisplaySeconds)}
            </div>
            {timer.mode !== 'stopwatch' && (
              <p className="mt-2 font-mono-tabular text-xs text-[var(--text-muted)]">
                Elapsed {formatDurationSeconds(Math.floor(timerElapsedMs / 1000))}
              </p>
            )}
          </div>
        </div>

        {/* Editable Session Intention */}
        <div className="mt-6 w-full max-w-md">
          <input
            type="text"
            value={sessionIntention}
            onChange={(e) => setSessionIntention(e.target.value)}
            placeholder={defaultIntentionPlaceholder}
            aria-label="Current session intention"
            className="w-full text-center bg-transparent border-b border-transparent focus:border-[var(--border-strong)] py-1.5 px-2 text-sm text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] focus:text-[var(--text-primary)] focus:outline-none transition-colors"
          />
        </div>

        {/* Primary Transport Controls */}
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
      </main>

      {/* Bottom Ambient Soundscape Controls + Shortcut Legend */}
      <footer className="relative z-10 px-4 sm:px-8 pb-5 pt-2 space-y-2.5">
        <AmbientSoundBar variant="zen" />
        <p className="text-center font-mono-tabular text-[11px] text-[var(--text-muted)]">
          Space play or pause · M mute sound · Esc exit Zen Mode
        </p>
      </footer>
    </div>
  );
};
