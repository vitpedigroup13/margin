import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  CornerDownLeft,
  LayoutDashboard,
  Maximize2,
  Medal,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { useAmbientSound } from '../../context/AmbientSoundContext';
import { useMargin } from '../../context/MarginContext';
import { daysUntilDate, formatDisplayDate, getTodayISO, SUBJECT_COLOR_MAP } from '../../utils/marginUtils';

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  dotClass?: string;
  icon?: React.ComponentType<{ className?: string }>;
  keywords?: string;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ open, onClose }) => {
  const {
    state,
    setActiveNav,
    setSelectedSubjectId,
    setQuickModal,
    resolvedTheme,
    setThemePreference,
  } = useMargin();
  const { openZenMode } = useAmbientSound();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 10);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const allItems = useMemo<CommandItem[]>(() => {
    const todayISO = getTodayISO();
    const items: CommandItem[] = [];

    // Quick Actions
    items.push(
      {
        id: 'act-timer',
        group: 'Quick Actions',
        title: 'Start Study Session',
        subtitle: 'Open the study timer',
        icon: Timer,
        keywords: 'focus pomodoro stopwatch countdown',
        onSelect: () => setActiveNav('timer'),
      },
      {
        id: 'act-zen',
        group: 'Quick Actions',
        title: 'Enter Zen Focus Mode',
        subtitle: 'Distraction-free timer & ambient soundscapes',
        icon: Maximize2,
        keywords: 'zen fullscreen ambient rain noise',
        onSelect: () => openZenMode(),
      },
      {
        id: 'act-task',
        group: 'Quick Actions',
        title: 'Create New Task',
        subtitle: 'Add an assignment or deadline',
        icon: Plus,
        keywords: 'add todo assignment',
        onSelect: () => setQuickModal({ type: 'add-task' }),
      },
      {
        id: 'act-session',
        group: 'Quick Actions',
        title: 'Schedule Timetable Block',
        subtitle: 'Time-block a study session on your calendar',
        icon: Calendar,
        keywords: 'plan calendar block',
        onSelect: () => setQuickModal({ type: 'add-session', date: todayISO }),
      },
      {
        id: 'act-subject',
        group: 'Quick Actions',
        title: 'Add New Subject',
        subtitle: 'Create a course & syllabus list',
        icon: BookOpen,
        keywords: 'course class',
        onSelect: () => setQuickModal({ type: 'add-subject' }),
      },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        title: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Change workspace appearance',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        keywords: 'theme appearance dark light',
        onSelect: () => setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark'),
      }
    );

    // Subjects
    for (const subj of state.subjects) {
      const chaps = state.chapters.filter((c) => c.subjectId === subj.id);
      const done = chaps.filter((c) => c.completed).length;
      const colorInfo = SUBJECT_COLOR_MAP[subj.color];
      items.push({
        id: `subj-${subj.id}`,
        group: 'Subjects',
        title: subj.name,
        subtitle: `${done}/${chaps.length} chapters · ${subj.description || 'Open subject'}`,
        dotClass: colorInfo?.dotClass,
        keywords: subj.description,
        onSelect: () => {
          setSelectedSubjectId(subj.id);
          setActiveNav('subjects');
        },
      });
    }

    // Tasks
    for (const task of state.tasks) {
      const subj = state.subjects.find((s) => s.id === task.subjectId);
      const statusLabel =
        task.status === 'completed'
          ? 'Completed'
          : task.deadline < todayISO
            ? 'Overdue'
            : formatDisplayDate(task.deadline);
      items.push({
        id: `task-${task.id}`,
        group: 'Tasks',
        title: task.title,
        subtitle: `${subj?.name ?? 'Task'} · ${statusLabel} · ${task.priority} priority`,
        icon: CheckSquare,
        keywords: `${task.description} ${subj?.name ?? ''}`,
        onSelect: () => setActiveNav('tasks'),
      });
    }

    // Exams
    for (const exam of state.exams) {
      const subj = state.subjects.find((s) => s.id === exam.subjectId);
      const days = daysUntilDate(exam.date);
      const whenLabel =
        days < 0 ? 'Past' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
      items.push({
        id: `exam-${exam.id}`,
        group: 'Examinations',
        title: exam.name,
        subtitle: `${subj?.name ?? 'Subject'} · ${formatDisplayDate(exam.date)} (${whenLabel})`,
        icon: Award,
        keywords: `${exam.venue ?? ''} ${exam.description} ${subj?.name ?? ''}`,
        onSelect: () => setActiveNav('exams'),
      });
    }

    // Chapters
    for (const chap of state.chapters) {
      const subj = state.subjects.find((s) => s.id === chap.subjectId);
      items.push({
        id: `chap-${chap.id}`,
        group: 'Chapters',
        title: `Ch. ${chap.order}: ${chap.title}`,
        subtitle: `${subj?.name ?? 'Subject'} · ${chap.completed ? 'Completed' : 'In syllabus'}`,
        icon: BookOpen,
        keywords: subj?.name ?? '',
        onSelect: () => {
          setSelectedSubjectId(chap.subjectId);
          setActiveNav('subjects');
        },
      });
    }

    // Timetable Sessions
    for (const block of state.timetableSessions) {
      const subj = state.subjects.find((s) => s.id === block.subjectId);
      items.push({
        id: `tt-${block.id}`,
        group: 'Timetable',
        title: block.title,
        subtitle: `${formatDisplayDate(block.date)} · ${block.startTime} (${block.durationMinutes}m)${
          subj ? ` · ${subj.name}` : ''
        }`,
        icon: Calendar,
        keywords: subj?.name ?? '',
        onSelect: () => setActiveNav('timetable'),
      });
    }

    // Study Groups
    for (const grp of state.studyGroups) {
      items.push({
        id: `grp-${grp.id}`,
        group: 'Study Groups',
        title: grp.name,
        subtitle: `${grp.members.length} members · Code ${grp.inviteCode}`,
        icon: Users,
        keywords: grp.description,
        onSelect: () => setActiveNav('groups'),
      });
    }

    // Pages
    items.push(
      {
        id: 'nav-dashboard',
        group: 'Pages',
        title: 'Dashboard',
        subtitle: 'Daily overview, goals & upcoming work',
        icon: LayoutDashboard,
        onSelect: () => setActiveNav('dashboard'),
      },
      {
        id: 'nav-subjects',
        group: 'Pages',
        title: 'Subjects',
        subtitle: 'Courses & syllabus coverage',
        icon: BookOpen,
        onSelect: () => {
          setSelectedSubjectId(null);
          setActiveNav('subjects');
        },
      },
      {
        id: 'nav-tasks',
        group: 'Pages',
        title: 'Tasks',
        subtitle: 'Assignments & priorities',
        icon: CheckSquare,
        onSelect: () => setActiveNav('tasks'),
      },
      {
        id: 'nav-timetable',
        group: 'Pages',
        title: 'Timetable',
        subtitle: 'Daily, weekly & monthly calendar',
        icon: Calendar,
        onSelect: () => setActiveNav('timetable'),
      },
      {
        id: 'nav-timer',
        group: 'Pages',
        title: 'Study Timer',
        subtitle: 'Focus sessions & ambient soundscapes',
        icon: Timer,
        onSelect: () => setActiveNav('timer'),
      },
      {
        id: 'nav-progress',
        group: 'Pages',
        title: 'Progress',
        subtitle: 'Analytics & 14-day study consistency',
        icon: BarChart3,
        onSelect: () => setActiveNav('progress'),
      },
      {
        id: 'nav-exams',
        group: 'Pages',
        title: 'Exams',
        subtitle: 'Upcoming examination countdowns',
        icon: Award,
        onSelect: () => setActiveNav('exams'),
      },
      {
        id: 'nav-groups',
        group: 'Pages',
        title: 'Study Groups',
        subtitle: 'Peer accountability circles',
        icon: Users,
        onSelect: () => setActiveNav('groups'),
      },
      {
        id: 'nav-rewards',
        group: 'Pages',
        title: 'Merits',
        subtitle: 'Scholar ranks, streaks, botanical & stamps',
        icon: Medal,
        keywords: 'rewards merits stamps ranks xp',
        onSelect: () => setActiveNav('rewards'),
      },
      {
        id: 'nav-settings',
        group: 'Pages',
        title: 'Account & Settings',
        subtitle: 'Profile, theme & timer defaults',
        icon: Settings,
        onSelect: () => setActiveNav('settings'),
      }
    );

    return items;
  }, [
    state.subjects,
    state.chapters,
    state.tasks,
    state.exams,
    state.timetableSessions,
    state.studyGroups,
    resolvedTheme,
    setActiveNav,
    setSelectedSubjectId,
    setQuickModal,
    setThemePreference,
    openZenMode,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show Quick Actions + Subjects + Pages when idle for immediate usefulness
      return allItems.filter(
        (item) => item.group === 'Quick Actions' || item.group === 'Subjects'
      );
    }

    return allItems
      .filter((item) => {
        const hay = `${item.title} ${item.subtitle ?? ''} ${item.group} ${item.keywords ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 24);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep highlighted row scrolled into view
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-cmd-idx="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const executeItem = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.onSelect();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeItem(filteredItems[activeIndex]);
    }
  };

  // Group items preserving order
  const grouped = filteredItems.reduce<{ group: string; entries: { item: CommandItem; flatIdx: number }[] }[]>(
    (acc, item, flatIdx) => {
      const existing = acc.find((g) => g.group === item.group);
      if (existing) {
        existing.entries.push({ item, flatIdx });
      } else {
        acc.push({ group: item.group, entries: [{ item, flatIdx }] });
      }
      return acc;
    },
    []
  );

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[14vh] px-4 bg-[#151C18]/40 dark:bg-black/62 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search and command palette"
        onKeyDown={handleKeyDown}
        className="animate-modal-panel surface-glass w-full max-w-xl rounded-lg border border-[var(--border-strong)] overflow-hidden"
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subjects, tasks, exams, or jump to an action..."
            aria-label="Search workspace"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[55vh] overflow-y-auto py-2">
          {filteredItems.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-1">
              <p className="text-sm text-[var(--text-primary)]">No matching items found</p>
              <p className="text-xs text-[var(--text-muted)]">
                Try searching for a subject name, task, chapter, exam, or page.
              </p>
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="py-1.5">
                <p className="px-4 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                  {section.group}
                </p>
                {section.entries.map(({ item, flatIdx }) => {
                  const Icon = item.icon;
                  const isActive = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cmd-idx={flatIdx}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => executeItem(item)}
                      className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.dotClass ? (
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotClass}`} />
                        ) : Icon ? (
                          <Icon className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        ) : null}
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.title}</p>
                          {item.subtitle && (
                            <p className="text-xs text-[var(--text-secondary)] truncate">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      {isActive && (
                        <CornerDownLeft className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Legend */}
        <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-stone)]/40 flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-muted)]">
          <span>↑↓ navigate · Enter open · Esc close</span>
          <span>{isMac ? '⌘K' : 'Ctrl+K'}</span>
        </div>
      </div>
    </div>
  );
};
