import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { Chapter, Subject } from '../../types/margin';
import {
  formatDisplayDate,
  formatDurationMinutes,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';
import { SubjectFormModal, TaskFormModal } from '../modals/QuickActionModals';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  inputBaseClass,
  PageHeader,
  StatStrip,
} from '../ui/Primitives';

export const SubjectsView: React.FC = () => {
  const {
    state,
    selectedSubjectId,
    setSelectedSubjectId,
    setActiveNav,
    configureTimer,
    deleteSubject,
    addChapter,
    updateChapter,
    deleteChapter,
    toggleChapterCompleted,
    toggleTaskCompletion,
  } = useMargin();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<Subject | null>(null);
  const [confirmDeleteChapter, setConfirmDeleteChapter] = useState<Chapter | null>(null);
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editingChapterTitle, setEditingChapterTitle] = useState('');
  const [taskModalForSubject, setTaskModalForSubject] = useState<string | null>(null);

  const selectedSubject = state.subjects.find((s) => s.id === selectedSubjectId) ?? null;

  if (selectedSubject) {
    const chapters = state.chapters
      .filter((c) => c.subjectId === selectedSubject.id)
      .sort((a, b) => a.order - b.order);
    const completedChapters = chapters.filter((c) => c.completed).length;
    const pct = chapters.length > 0 ? Math.round((completedChapters / chapters.length) * 100) : 0;

    const totalStudySeconds = state.studySessions
      .filter((s) => s.subjectId === selectedSubject.id)
      .reduce((sum, s) => sum + s.durationSeconds, 0);

    const subjectTasks = state.tasks
      .filter((t) => t.subjectId === selectedSubject.id)
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    const colorInfo = SUBJECT_COLOR_MAP[selectedSubject.color];

    const handleAddChapter = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newChapterTitle.trim()) return;
      addChapter(selectedSubject.id, newChapterTitle.trim());
      setNewChapterTitle('');
    };

    const handleSaveChapterEdit = (chapterId: string) => {
      if (!editingChapterTitle.trim()) return;
      updateChapter(chapterId, { title: editingChapterTitle.trim() });
      setEditingChapterId(null);
      setEditingChapterTitle('');
    };

    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setSelectedSubjectId(null)}
            className="inline-flex items-center gap-1.5 min-h-[32px] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Subjects</span>
          </button>
          <PageHeader
            title={
              <span className="inline-flex items-center gap-3">
                <span className={`w-3 h-3 rounded-full shrink-0 ${colorInfo.dotClass}`} />
                <span>{selectedSubject.name}</span>
              </span>
            }
            description={selectedSubject.description || undefined}
            actions={
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    configureTimer({ subjectId: selectedSubject.id, chapterId: '' });
                    setActiveNav('timer');
                  }}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Study This Subject</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingSubject(selectedSubject);
                    setSubjectModalOpen(true);
                  }}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </Button>
                <Button
                  type="button"
                  variant="tertiary"
                  size="sm"
                  onClick={() => setConfirmDeleteSubject(selectedSubject)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </Button>
              </>
            }
          />
        </div>

        {/* Summary Strip */}
        <StatStrip
          columns={3}
          items={[
            {
              label: 'Syllabus Completion',
              value: `${pct}%`,
              meta: `${completedChapters} of ${chapters.length} chapters completed`,
              tone: pct === 100 && chapters.length > 0 ? 'accent' : 'default',
            },
            {
              label: 'Recorded Study Time',
              value: formatDurationMinutes(Math.round(totalStudySeconds / 60)),
              meta: `Across ${state.studySessions.filter((s) => s.subjectId === selectedSubject.id).length} sessions`,
            },
            {
              label: 'Related Tasks',
              value: subjectTasks.filter((t) => t.status !== 'completed').length,
              meta: `Pending (${subjectTasks.filter((t) => t.status === 'completed').length} completed)`,
            },
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Chapters & Topics */}
          <section className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="pb-4 border-b border-[var(--border-hairline)]">
              <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
                Chapters &amp; Syllabus Topics
              </h2>
            </div>

            <form onSubmit={handleAddChapter} className="mt-4 flex items-center gap-2">
              <input
                type="text"
                value={newChapterTitle}
                onChange={(e) => setNewChapterTitle(e.target.value)}
                placeholder="Add new chapter or topic..."
                aria-label="New chapter title"
                className={inputBaseClass}
              />
              <Button type="submit" variant="secondary" size="md">
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </Button>
            </form>

            {chapters.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  title="No chapters added yet"
                  description="Break this subject into chapters or weekly modules to track syllabus completion accurately."
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border-hairline)]">
                {chapters.map((chapter) => (
                  <div
                    key={chapter.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleChapterCompleted(chapter.id)}
                        aria-label={`Mark ${chapter.title} ${
                          chapter.completed ? 'incomplete' : 'completed'
                        }`}
                        className="-ml-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0 cursor-pointer group"
                      >
                        <span
                          className={`w-[18px] h-[18px] rounded border flex items-center justify-center transition-colors ${
                            chapter.completed
                              ? 'bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white dark:text-[#121513]'
                              : 'border-[var(--border-strong)] group-hover:border-[var(--accent-sage)]'
                          }`}
                        >
                          {chapter.completed && <Check className="w-3 h-3" />}
                        </span>
                      </button>

                      {editingChapterId === chapter.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editingChapterTitle}
                            onChange={(e) => setEditingChapterTitle(e.target.value)}
                            className={inputBaseClass}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveChapterEdit(chapter.id);
                              if (e.key === 'Escape') setEditingChapterId(null);
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => handleSaveChapterEdit(chapter.id)}
                          >
                            Save
                          </Button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <p
                            className={`text-sm truncate ${
                              chapter.completed
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            <span className="font-mono-tabular text-xs text-[var(--text-muted)] mr-2">
                              {String(chapter.order).padStart(2, '0')}
                            </span>
                            {chapter.title}
                          </p>
                        </div>
                      )}
                    </div>

                    {editingChapterId !== chapter.id && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChapterId(chapter.id);
                            setEditingChapterTitle(chapter.title);
                          }}
                          aria-label={`Edit ${chapter.title}`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteChapter(chapter)}
                          aria-label={`Delete ${chapter.title}`}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Related Tasks (Open-Canvas Rail) */}
          <div className="lg:col-span-5 space-y-6">
            <section className="pt-1">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
                  Subject Tasks
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setTaskModalForSubject(selectedSubject.id)}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </Button>
              </div>

              {subjectTasks.length === 0 ? (
                <p className="py-6 text-sm text-[var(--text-secondary)]">
                  No tasks assigned to this subject yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {subjectTasks.map((task) => (
                    <div key={task.id} className="py-3 flex items-start gap-1">
                      <button
                        type="button"
                        onClick={() => toggleTaskCompletion(task.id)}
                        aria-label={`Toggle ${task.title}`}
                        className="-ml-2 -mt-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0 cursor-pointer group"
                      >
                        <span
                          className={`w-[18px] h-[18px] rounded border flex items-center justify-center transition-colors ${
                            task.status === 'completed'
                              ? 'bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white dark:text-[#121513]'
                              : 'border-[var(--border-strong)] group-hover:border-[var(--accent-sage)]'
                          }`}
                        >
                          {task.status === 'completed' && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm ${
                            task.status === 'completed'
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] font-mono-tabular mt-0.5">
                          {formatDisplayDate(task.deadline)} · {task.priority}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        <SubjectFormModal
          open={subjectModalOpen}
          onClose={() => {
            setSubjectModalOpen(false);
            setEditingSubject(null);
          }}
          editingSubject={editingSubject}
        />

        <TaskFormModal
          open={Boolean(taskModalForSubject)}
          onClose={() => setTaskModalForSubject(null)}
          defaultSubjectId={taskModalForSubject ?? undefined}
        />

        <ConfirmDialog
          open={Boolean(confirmDeleteSubject)}
          onClose={() => setConfirmDeleteSubject(null)}
          onConfirm={() => {
            if (confirmDeleteSubject) deleteSubject(confirmDeleteSubject.id);
          }}
          title="Delete Subject"
          description={`Deleting "${confirmDeleteSubject?.name}" will also remove its chapters, linked tasks, scheduled sessions, and exam entries. Study history logs remain preserved.`}
          confirmLabel="Delete Subject"
        />

        <ConfirmDialog
          open={Boolean(confirmDeleteChapter)}
          onClose={() => setConfirmDeleteChapter(null)}
          onConfirm={() => {
            if (confirmDeleteChapter) deleteChapter(confirmDeleteChapter.id);
          }}
          title="Remove Chapter"
          description={`Remove chapter "${confirmDeleteChapter?.title}" from ${selectedSubject.name}?`}
          confirmLabel="Remove"
        />
      </div>
    );
  }

  // Subjects Index Overview
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${state.subjects.length} ${state.subjects.length === 1 ? 'course' : 'courses'} enrolled`}
        title="Subjects"
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingSubject(null);
              setSubjectModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Subject</span>
          </Button>
        }
      />

      {state.subjects.length === 0 ? (
        <EmptyState
          title="No subjects added"
          description="Add your current courses or exam subjects to organize chapters, tasks, and study sessions."
          actionLabel="Add First Subject"
          onAction={() => {
            setEditingSubject(null);
            setSubjectModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {state.subjects.map((subject) => {
            const chapters = state.chapters.filter((c) => c.subjectId === subject.id);
            const completed = chapters.filter((c) => c.completed).length;
            const pct = chapters.length > 0 ? Math.round((completed / chapters.length) * 100) : 0;
            const studyMinutes = Math.round(
              state.studySessions
                .filter((s) => s.subjectId === subject.id)
                .reduce((acc, s) => acc + s.durationSeconds, 0) / 60
            );
            const pendingTasks = state.tasks.filter(
              (t) => t.subjectId === subject.id && t.status !== 'completed'
            ).length;
            const colorInfo = SUBJECT_COLOR_MAP[subject.color];

            return (
              <article
                key={subject.id}
                className="card-interactive rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono-tabular">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${colorInfo.dotClass}`} />
                        <span>{pct}% complete</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSubjectId(subject.id)}
                        className="mt-1.5 text-left font-serif-editorial text-xl font-medium text-[var(--text-primary)] hover:underline cursor-pointer"
                      >
                        {subject.name}
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 -mr-1.5 -mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubject(subject);
                          setSubjectModalOpen(true);
                        }}
                        aria-label={`Edit ${subject.name}`}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSubject(subject)}
                        aria-label={`Delete ${subject.name}`}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {subject.description && (
                    <p className="mt-2 text-sm text-[var(--text-secondary)] line-clamp-2">
                      {subject.description}
                    </p>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${colorInfo.dotClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-3 font-mono-tabular">
                      <span>
                        {completed}/{chapters.length} chapters
                      </span>
                      <span>·</span>
                      <span>{formatDurationMinutes(studyMinutes)}</span>
                      <span>·</span>
                      <span>{pendingTasks} tasks</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedSubjectId(subject.id)}
                      className="font-medium text-[var(--accent-sage-deep)] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Open Subject
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SubjectFormModal
        open={subjectModalOpen}
        onClose={() => {
          setSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        editingSubject={editingSubject}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteSubject)}
        onClose={() => setConfirmDeleteSubject(null)}
        onConfirm={() => {
          if (confirmDeleteSubject) deleteSubject(confirmDeleteSubject.id);
        }}
        title="Delete Subject"
        description={`Deleting "${confirmDeleteSubject?.name}" removes its chapters, linked tasks, timetable sessions, and exams.`}
        confirmLabel="Delete Subject"
      />
    </div>
  );
};
