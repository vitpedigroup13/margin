import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  LayoutDashboard,
  Medal,
  Menu,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAmbientSound } from '../../context/AmbientSoundContext';
import { useMargin } from '../../context/MarginContext';
import { SOUNDSCAPE_OPTIONS } from '../../services/ambientAudio';
import { NavSection } from '../../types/margin';
import {
  formatDurationSeconds,
  getUpNextItem,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';
import { CommandPaletteModal } from '../modals/CommandPaletteModal';

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'timetable', label: 'Timetable', icon: Calendar },
  { id: 'timer', label: 'Study Timer', icon: Timer },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'exams', label: 'Exams', icon: Award },
  { id: 'groups', label: 'Study Groups', icon: Users },
  { id: 'rewards', label: 'Merits', icon: Medal },
];

const MOBILE_BAR_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'timetable', label: 'Plan', icon: Calendar },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeNav,
    setActiveNav,
    setSelectedSubjectId,
    navigateToUpNext,
    focusUpNextItem,
    setQuickModal,
    resolvedTheme,
    setThemePreference,
    timerElapsedMs,
    timerRemainingMs,
    toasts,
    dismissToast,
  } = useMargin();

  const { soundscape, muted, toggleMute, zenModeOpen } = useAmbientSound();
  const activeSoundLabel =
    SOUNDSCAPE_OPTIONS.find((opt) => opt.id === soundscape)?.label ?? 'Sound';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const isMacPlatform =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  const shortcutLabel = isMacPlatform ? '⌘K' : 'Ctrl+K';

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const upNext = useMemo(() => getUpNextItem(state, now), [state, now]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (zenModeOpen) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zenModeOpen]);

  const handleNavigate = (nav: NavSection) => {
    if (nav !== 'subjects') {
      setSelectedSubjectId(null);
    }
    setActiveNav(nav);
    setMobileMenuOpen(false);
  };

  const toggleQuickTheme = () => {
    setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const timerRunning = state.activeTimer.status === 'running';
  const timerPaused = state.activeTimer.status === 'paused';
  const timerDisplayMs =
    state.activeTimer.mode === 'stopwatch' ? timerElapsedMs : timerRemainingMs;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[var(--border-hairline)] bg-[var(--bg-stone)]/65 dark:bg-[var(--bg-stone)]"
      >
        <div className="px-6 pt-7 pb-5 border-b border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-left focus-visible:outline-none cursor-pointer"
          >
            <span className="font-serif-editorial text-2xl tracking-tight text-[var(--text-primary)]">
              MARGIN
            </span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[var(--accent-sage-deep)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'timer' && (timerRunning || timerPaused) && (
                  <span className="font-mono-tabular text-[11px] text-[var(--accent-sage-deep)] shrink-0">
                    {formatDurationSeconds(Math.floor(timerDisplayMs / 1000))}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-hairline)] space-y-1">
          <button
            type="button"
            onClick={toggleQuickTheme}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {resolvedTheme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              <span>{resolvedTheme === 'dark' ? 'Light' : 'Dark'}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
              activeNav === 'settings'
                ? 'bg-[var(--bg-surface)] border border-[var(--border-hairline)]'
                : 'hover:bg-[var(--bg-hover)]/80 border border-transparent'
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-[var(--accent-sage-soft)] border border-[var(--border-hairline)] flex items-center justify-center text-xs font-medium text-[var(--text-primary)] shrink-0">
              {state.profile.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {state.profile.name}
              </p>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {state.profile.semester}
              </p>
            </div>
            <Settings className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Mobile Top Header (compact, <10% viewport height) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          MARGIN
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {(timerRunning || timerPaused) && activeNav !== 'timer' && (
            <button
              type="button"
              onClick={() => handleNavigate('timer')}
              className="px-2.5 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-[var(--accent-sage-deep)] cursor-pointer"
            >
              {formatDurationSeconds(Math.floor(timerDisplayMs / 1000))}
            </button>
          )}
          {soundscape !== 'off' && (
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? `Unmute ${activeSoundLabel}` : `Mute ${activeSoundLabel}`}
              className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4 text-[var(--accent-sage-deep)]" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open quick search"
            className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleQuickTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="p-2 rounded-md text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-14 z-40 bg-[var(--bg-canvas)] overflow-y-auto p-4 pb-24 border-t border-[var(--border-hairline)]">
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-md text-sm min-h-[44px] cursor-pointer ${
                    isActive
                      ? 'bg-[var(--bg-surface)] font-medium border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-md text-sm min-h-[44px] cursor-pointer ${
                activeNav === 'settings'
                  ? 'bg-[var(--bg-surface)] font-medium border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Account & Settings</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Contextual Header Bar */}
        <header className="hidden lg:flex items-center justify-between gap-4 px-8 h-16 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label={`Search subjects, tasks, exams, or commands (${shortcutLabel})`}
              className="w-full max-w-[260px] xl:max-w-[300px] shrink-0 h-9 px-3 rounded-md border border-[var(--border-hairline)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]/45 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] shrink-0 transition-colors" />
                <span className="text-xs text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] truncate transition-colors">
                  Search subjects, tasks, exams...
                </span>
              </span>
              <kbd className="font-mono-tabular text-[11px] leading-none px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                {shortcutLabel}
              </kbd>
            </button>

            {upNext && (
              <div className="min-w-0 flex items-center h-9 rounded-md border border-[var(--border-hairline)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden transition-colors">
                <button
                  type="button"
                  onClick={() => navigateToUpNext(upNext)}
                  title={`${upNext.statusLabel}: ${upNext.title}${upNext.subjectName ? ` (${upNext.subjectName})` : ''} · Click to open`}
                  className="min-w-0 h-full px-3 flex items-center gap-2 text-left hover:bg-[var(--bg-hover)]/45 transition-colors cursor-pointer group"
                >
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                      upNext.isUrgent
                        ? 'text-[#9F624D] dark:text-[#D9A796]'
                        : 'text-[var(--accent-sage-deep)]'
                    }`}
                  >
                    {upNext.statusLabel}
                  </span>
                  {upNext.subjectColor && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${SUBJECT_COLOR_MAP[upNext.subjectColor].dotClass}`}
                    />
                  )}
                  <span className="text-xs font-medium text-[var(--text-primary)] truncate max-w-[130px] xl:max-w-[200px]">
                    {upNext.title}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                    {upNext.timingLabel}
                  </span>
                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 transition-colors" />
                </button>
                <button
                  type="button"
                  onClick={() => focusUpNextItem(upNext)}
                  title={`Start study timer for ${upNext.title}`}
                  aria-label={`Start study timer for ${upNext.title}`}
                  className="h-full px-2.5 border-l border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--accent-sage-deep)] hover:bg-[var(--bg-hover)]/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {soundscape !== 'off' && (
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? `Unmute ${activeSoundLabel}` : `Mute ${activeSoundLabel}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[var(--accent-sage-deep)]" />
                )}
                <span>{muted ? `${activeSoundLabel} muted` : activeSoundLabel}</span>
              </button>
            )}
            {(timerRunning || timerPaused) && activeNav !== 'timer' && (
              <button
                type="button"
                onClick={() => handleNavigate('timer')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-[var(--accent-sage-deep)]" />
                <span className="font-mono-tabular">
                  {formatDurationSeconds(Math.floor(timerDisplayMs / 1000))}
                </span>
                <span className="text-[var(--text-muted)]">
                  {timerPaused ? 'Paused' : 'Active'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setQuickModal({ type: 'add-task' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#303A35] text-[#F5F3EE] hover:bg-[#3F4B45] dark:bg-[#849E92] dark:text-[#121513] dark:hover:bg-[#99B2A6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-12">
          {upNext && (
            <div className="lg:hidden mb-5 flex items-center h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <button
                type="button"
                onClick={() => navigateToUpNext(upNext)}
                className="min-w-0 flex-1 h-full px-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-hover)]/45 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                      upNext.isUrgent
                        ? 'text-[#9F624D] dark:text-[#D9A796]'
                        : 'text-[var(--accent-sage-deep)]'
                    }`}
                  >
                    {upNext.statusLabel}
                  </span>
                  {upNext.subjectColor && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${SUBJECT_COLOR_MAP[upNext.subjectColor].dotClass}`}
                    />
                  )}
                  <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {upNext.title}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                    {upNext.timingLabel}
                  </span>
                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => focusUpNextItem(upNext)}
                aria-label={`Start study timer for ${upNext.title}`}
                className="h-full px-3 border-l border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--accent-sage-deep)] hover:bg-[var(--bg-hover)]/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Play className="w-3 h-3" />
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 h-15 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm"
      >
        {MOBILE_BAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] cursor-pointer ${
                isActive
                  ? 'text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-[44px] cursor-pointer ${
            !MOBILE_BAR_ITEMS.some((i) => i.id === activeNav)
              ? 'text-[var(--text-primary)] font-medium'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Actionable & Dismissible Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-primary)] shadow-sm"
            >
              <span className="text-xs sm:text-sm">{toast.message}</span>
              <div className="flex items-center gap-2 shrink-0">
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                    className="text-xs font-medium text-[var(--accent-sage-deep)] hover:underline cursor-pointer"
                  >
                    {toast.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
};
