import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { Task, TaskStatus } from '../../types/margin';
import {
  formatDisplayDate,
  getTodayISO,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';
import { TaskFormModal } from '../modals/QuickActionModals';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  inputBaseClass,
  PageHeader,
} from '../ui/Primitives';

type TaskFilterTab = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';
type TaskSortBy = 'deadline' | 'priority' | 'subject' | 'recent';

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

export const TasksView: React.FC = () => {
  const { state, highlightedItem, toggleTaskCompletion, setTaskStatus, deleteTask } = useMargin();
  const [filter, setFilter] = useState<TaskFilterTab>('all');
  const [sortBy, setSortBy] = useState<TaskSortBy>('deadline');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);
  const taskRowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (highlightedItem?.kind !== 'task') return;
    const target = state.tasks.find((t) => t.id === highlightedItem.id);
    if (!target) return;
    setFilter('all');
    setSubjectFilter('all');
    setSearchQuery('');
    const raf = window.requestAnimationFrame(() => {
      taskRowRefs.current[highlightedItem.id]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [highlightedItem, state.tasks]);

  const todayISO = getTodayISO();

  const counts = useMemo(() => {
    const all = state.tasks.length;
    const today = state.tasks.filter((t) => t.status !== 'completed' && t.deadline === todayISO).length;
    const upcoming = state.tasks.filter((t) => t.status !== 'completed' && t.deadline > todayISO).length;
    const overdue = state.tasks.filter((t) => t.status !== 'completed' && t.deadline < todayISO).length;
    const completed = state.tasks.filter((t) => t.status === 'completed').length;
    return { all, today, upcoming, overdue, completed };
  }, [state.tasks, todayISO]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = state.tasks.filter((t) => {
      if (filter === 'today' && !(t.status !== 'completed' && t.deadline === todayISO)) return false;
      if (filter === 'upcoming' && !(t.status !== 'completed' && t.deadline > todayISO)) return false;
      if (filter === 'overdue' && !(t.status !== 'completed' && t.deadline < todayISO)) return false;
      if (filter === 'completed' && t.status !== 'completed') return false;
      if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;

      if (q) {
        const subjName = state.subjects.find((s) => s.id === t.subjectId)?.name.toLowerCase() ?? '';
        const match =
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          subjName.includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (a.status !== 'completed' && b.status === 'completed') return -1;
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (sortBy === 'subject') {
        const sa = state.subjects.find((s) => s.id === a.subjectId)?.name ?? '';
        const sb = state.subjects.find((s) => s.id === b.subjectId)?.name ?? '';
        return sa.localeCompare(sb);
      }
      if (sortBy === 'recent') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (a.status !== 'completed' && b.status === 'completed') return -1;
      return a.deadline.localeCompare(b.deadline);
    });
  }, [state.tasks, state.subjects, filter, subjectFilter, searchQuery, sortBy, todayISO]);

  const filterTabs: { id: TaskFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'today', label: 'Today', count: counts.today },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'overdue', label: 'Overdue', count: counts.overdue },
    { id: 'completed', label: 'Completed', count: counts.completed },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${counts.all - counts.completed} open${counts.overdue > 0 ? ` · ${counts.overdue} overdue` : ''}`}
        title="Tasks"
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </Button>
        }
      />

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div
          role="tablist"
          aria-label="Task filters"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-[var(--bg-stone)]"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 min-h-[34px] rounded border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-tabular text-[var(--text-muted)] ml-1">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative min-w-[210px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className={`${inputBaseClass} pl-8 py-1.5 text-xs`}
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className={`${inputBaseClass} py-1.5 text-xs sm:w-44`}
          >
            <option value="all">All Subjects</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSortBy)}
            aria-label="Sort tasks"
            className={`${inputBaseClass} py-1.5 text-xs sm:w-40`}
          >
            <option value="deadline">Sort: Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="subject">Sort: Subject</option>
            <option value="recent">Sort: Recently added</option>
          </select>
        </div>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          title="No matching tasks"
          description={
            state.tasks.length === 0
              ? 'Create your first academic task to organize assignments and problem sets.'
              : 'Try adjusting your filter tab, subject filter, or search query.'
          }
          actionLabel="Create Task"
          onAction={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
          {filteredTasks.map((task) => {
            const subject = state.subjects.find((s) => s.id === task.subjectId);
            const chapter = state.chapters.find((c) => c.id === task.chapterId);
            const colorInfo = subject ? SUBJECT_COLOR_MAP[subject.color] : null;
            const isOverdue = task.status !== 'completed' && task.deadline < todayISO;
            const isCompleted = task.status === 'completed';

            const isHighlighted =
              highlightedItem?.kind === 'task' && highlightedItem.id === task.id;

            return (
              <div
                key={task.id}
                ref={(el) => {
                  taskRowRefs.current[task.id] = el;
                }}
                className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  isHighlighted
                    ? 'bg-[var(--accent-sage-soft)]/60 ring-1 ring-inset ring-[var(--accent-sage)]'
                    : 'hover:bg-[var(--bg-hover)]/35'
                }`}
              >
                <div className="flex items-start gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleTaskCompletion(task.id)}
                    aria-label={isCompleted ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
                    className="-ml-2.5 -mt-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center shrink-0 cursor-pointer group"
                  >
                    <span
                      className={`w-[18px] h-[18px] rounded border flex items-center justify-center transition-colors ${
                        isCompleted
                          ? 'bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white dark:text-[#121513]'
                          : 'border-[var(--border-strong)] group-hover:border-[var(--accent-sage)]'
                      }`}
                    >
                      {isCompleted && <Check className="w-3 h-3" />}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium transition-colors ${
                        isCompleted
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                      {subject && (
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                          {colorInfo && (
                            <span className={`w-1.5 h-1.5 rounded-full ${colorInfo.dotClass}`} />
                          )}
                          <span>{subject.name}</span>
                        </span>
                      )}
                      {chapter && (
                        <>
                          <span>·</span>
                          <span>Ch. {chapter.order}</span>
                        </>
                      )}
                      <span>·</span>
                      <span
                        className={`font-mono-tabular ${
                          isOverdue ? 'text-[var(--status-danger)] font-medium' : ''
                        }`}
                      >
                        {isOverdue ? `Overdue · ${formatDisplayDate(task.deadline)}` : formatDisplayDate(task.deadline)}
                      </span>
                      <span>·</span>
                      <span
                        className={
                          task.priority === 'high' && !isCompleted
                            ? 'text-[var(--status-danger)] font-medium'
                            : ''
                        }
                      >
                        {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                  <select
                    value={task.status}
                    onChange={(e) => setTaskStatus(task.id, e.target.value as TaskStatus)}
                    aria-label={`Status for ${task.title}`}
                    className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 min-h-[36px] text-xs text-[var(--text-secondary)] focus:outline-none cursor-pointer"
                  >
                    <option value="not_started">Not started</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit ${task.title}`}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDelete(task)}
                    aria-label={`Delete ${task.title}`}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        editingTask={editingTask}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteTask(confirmDelete.id);
        }}
        title="Delete Task"
        description={`Delete "${confirmDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
      />
    </div>
  );
};
