import React, { useEffect, useRef, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { Exam } from '../../types/margin';
import {
  daysUntilDate,
  formatDisplayDate,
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
} from '../ui/Primitives';

export const ExamsView: React.FC = () => {
  const { state, highlightedItem, addExam, updateExam, deleteExam } = useMargin();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Exam | null>(null);
  const examRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (highlightedItem?.kind !== 'exam') return;
    const raf = window.requestAnimationFrame(() => {
      examRefs.current[highlightedItem.id]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [highlightedItem]);

  const upcomingExams = state.exams
    .filter((e) => daysUntilDate(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const pastExams = state.exams
    .filter((e) => daysUntilDate(e.date) < 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${upcomingExams.length} upcoming${pastExams.length > 0 ? ` · ${pastExams.length} completed` : ''}`}
        title="Examinations"
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingExam(null);
              setModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Examination</span>
          </Button>
        }
      />

      {/* Upcoming Examinations */}
      <section className="space-y-4">
        <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
          Upcoming Examinations ({upcomingExams.length})
        </h2>

        {upcomingExams.length === 0 ? (
          <EmptyState
            title="No upcoming examinations"
            description="Add an exam date and syllabus scope to keep preparation steady without last-minute panic."
            actionLabel="Add Examination"
            onAction={() => {
              setEditingExam(null);
              setModalOpen(true);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {upcomingExams.map((exam) => {
              const subj = state.subjects.find((s) => s.id === exam.subjectId);
              const colorInfo = subj ? SUBJECT_COLOR_MAP[subj.color] : null;
              const daysLeft = daysUntilDate(exam.date);

              const isHighlighted =
                highlightedItem?.kind === 'exam' && highlightedItem.id === exam.id;

              return (
                <article
                  key={exam.id}
                  ref={(el) => {
                    examRefs.current[exam.id] = el;
                  }}
                  className={`rounded-lg border bg-[var(--bg-surface)] p-6 space-y-4 transition-colors ${
                    isHighlighted
                      ? 'border-[var(--accent-sage-deep)] ring-1 ring-[var(--accent-sage)]'
                      : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        {colorInfo && (
                          <span className={`w-2 h-2 rounded-full ${colorInfo.dotClass}`} />
                        )}
                        <span>{subj?.name ?? 'Subject'}</span>
                      </div>
                      <h3 className="mt-1 font-serif-editorial text-lg font-medium text-[var(--text-primary)]">
                        {exam.name}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono-tabular text-sm font-medium ${
                          daysLeft <= 5
                            ? 'text-[var(--status-danger)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {daysLeft === 0
                          ? 'Today'
                          : daysLeft === 1
                            ? '1 day left'
                            : `${daysLeft} days left`}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        {formatDisplayDate(exam.date)}
                        {exam.time ? ` · ${exam.time}` : ''}
                      </p>
                    </div>
                  </div>

                  {exam.description && (
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {exam.description}
                    </p>
                  )}

                  {exam.venue && (
                    <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                      Venue: {exam.venue}
                    </p>
                  )}

                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">Preparation progress</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">
                        {exam.preparationProgress}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={exam.preparationProgress}
                      aria-label={`Preparation progress for ${exam.name}`}
                      onChange={(e) =>
                        updateExam(exam.id, { preparationProgress: Number(e.target.value) })
                      }
                      className="margin-slider"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExam(exam);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(exam)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded text-xs text-[var(--text-secondary)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Examinations */}
      {pastExams.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-secondary)]">
            Past Examinations ({pastExams.length})
          </h2>
          <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
            {pastExams.map((exam) => {
              const subj = state.subjects.find((s) => s.id === exam.subjectId);
              return (
                <div
                  key={exam.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{exam.name}</p>
                    <p className="text-xs text-[var(--text-muted)] font-mono-tabular">
                      {subj?.name ?? 'Subject'} · {formatDisplayDate(exam.date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExam(exam);
                        setModalOpen(true);
                      }}
                      className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      aria-label={`Edit ${exam.name}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(exam)}
                      className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      aria-label={`Delete ${exam.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <ExamModal
        open={modalOpen}
        editingExam={editingExam}
        onClose={() => {
          setModalOpen(false);
          setEditingExam(null);
        }}
        onSave={(payload) => {
          if (editingExam) updateExam(editingExam.id, payload);
          else addExam(payload);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteExam(confirmDelete.id);
        }}
        title="Delete Examination"
        description={`Remove "${confirmDelete?.name}" from your examination schedule?`}
        confirmLabel="Delete"
      />
    </div>
  );
};

const ExamModal: React.FC<{
  open: boolean;
  editingExam: Exam | null;
  onClose: () => void;
  onSave: (payload: Omit<Exam, 'id'>) => void;
}> = ({ open, editingExam, onClose, onSave }) => {
  const { state } = useMargin();
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState('09:30');
  const [venue, setVenue] = useState('');
  const [description, setDescription] = useState('');
  const [preparationProgress, setPreparationProgress] = useState(25);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingExam) {
      setName(editingExam.name);
      setSubjectId(editingExam.subjectId);
      setDate(editingExam.date);
      setTime(editingExam.time ?? '09:30');
      setVenue(editingExam.venue ?? '');
      setDescription(editingExam.description);
      setPreparationProgress(editingExam.preparationProgress);
    } else {
      setName('');
      setSubjectId(state.subjects[0]?.id ?? '');
      setDate(getTodayISO());
      setTime('09:30');
      setVenue('');
      setDescription('');
      setPreparationProgress(25);
    }
    setError('');
  }, [open, editingExam, state.subjects]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Examination name is required.');
      return;
    }
    if (!subjectId) {
      setError('Select a subject.');
      return;
    }
    if (!date) {
      setError('Select an exam date.');
      return;
    }
    onSave({
      name: name.trim(),
      subjectId,
      date,
      time: time || undefined,
      venue: venue.trim() || undefined,
      description: description.trim(),
      preparationProgress,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingExam ? 'Edit Examination' : 'Add Examination'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="exam-name">Examination Name</FieldLabel>
          <input
            id="exam-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., End-Semester Theory Paper"
            className={inputBaseClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="exam-subject">Subject</FieldLabel>
            <select
              id="exam-subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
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
            <FieldLabel htmlFor="exam-venue">Venue / Room (optional)</FieldLabel>
            <input
              id="exam-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g., Hall 204"
              className={inputBaseClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel htmlFor="exam-date">Date</FieldLabel>
            <input
              id="exam-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="exam-time">Time (optional)</FieldLabel>
            <input
              id="exam-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="exam-prep">Initial Prep %</FieldLabel>
            <input
              id="exam-prep"
              type="number"
              min={0}
              max={100}
              value={preparationProgress}
              onChange={(e) => setPreparationProgress(Number(e.target.value))}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="exam-desc">Syllabus Scope / Notes</FieldLabel>
          <textarea
            id="exam-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Chapters covered or permitted formula sheet rules"
            className={inputBaseClass}
          />
        </div>

        {error && (
          <p className="text-xs text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingExam ? 'Save Changes' : 'Add Examination'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
