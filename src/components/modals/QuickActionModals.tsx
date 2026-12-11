import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import {
  Subject,
  SubjectColorKey,
  Task,
  TaskPriority,
  TaskStatus,
  TimetableSession,
} from '../../types/margin';
import {
  findTimetableConflicts,
  getTodayISO,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';
import { Button, FieldLabel, inputBaseClass, Modal } from '../ui/Primitives';

/* ------------------ TASK MODAL ------------------ */
export const TaskFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingTask?: Task | null;
  defaultSubjectId?: string;
}> = ({ open, onClose, editingTask, defaultSubjectId }) => {
  const { state, addTask, updateTask } = useMargin();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [deadline, setDeadline] = useState(getTodayISO());
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('not_started');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setSubjectId(editingTask.subjectId);
      setChapterId(editingTask.chapterId ?? '');
      setDeadline(editingTask.deadline);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
    } else {
      setTitle('');
      setDescription('');
      setSubjectId(defaultSubjectId || state.subjects[0]?.id || '');
      setChapterId('');
      setDeadline(getTodayISO());
      setPriority('medium');
      setStatus('not_started');
    }
    setError('');
  }, [open, editingTask, defaultSubjectId, state.subjects]);

  const subjectChapters = state.chapters
    .filter((c) => c.subjectId === subjectId)
    .sort((a, b) => a.order - b.order);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    if (!subjectId) {
      setError('Please select or create a subject first.');
      return;
    }
    if (!deadline) {
      setError('Please choose a deadline date.');
      return;
    }

    if (editingTask) {
      updateTask(editingTask.id, {
        title: title.trim(),
        description: description.trim(),
        subjectId,
        chapterId: chapterId || undefined,
        deadline,
        priority,
        status,
      });
    } else {
      addTask({
        title: title.trim(),
        description: description.trim(),
        subjectId,
        chapterId: chapterId || undefined,
        deadline,
        priority,
        status,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit Task' : 'New Academic Task'}
      subtitle="Link work to a subject and deadline so nothing slips."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="task-title">Task Title</FieldLabel>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Solve Laplace Transform problem set 3"
            className={inputBaseClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="task-subject">Subject</FieldLabel>
            <select
              id="task-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setChapterId('');
              }}
              className={inputBaseClass}
            >
              {state.subjects.length === 0 ? (
                <option value="">No subjects available</option>
              ) : (
                state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="task-chapter">Chapter (optional)</FieldLabel>
            <select
              id="task-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={inputBaseClass}
            >
              <option value="">General / No specific chapter</option>
              {subjectChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Ch. {c.order}: {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel htmlFor="task-deadline">Deadline</FieldLabel>
            <input
              id="task-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>

          <div>
            <FieldLabel htmlFor="task-priority">Priority</FieldLabel>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className={inputBaseClass}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="task-status">Status</FieldLabel>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className={inputBaseClass}
            >
              <option value="not_started">Not started</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="task-desc">Notes / Scope (optional)</FieldLabel>
          <textarea
            id="task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Specific textbook pages, theorem proofs, or submission format"
            className={inputBaseClass}
          />
        </div>

        {error && (
          <p className="text-xs text-[#9F624D] dark:text-[#D9A796]" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/* ------------------ SUBJECT MODAL ------------------ */
export const SubjectFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingSubject?: Subject | null;
}> = ({ open, onClose, editingSubject }) => {
  const { addSubject, updateSubject } = useMargin();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<SubjectColorKey>('sage');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSubject) {
      setName(editingSubject.name);
      setDescription(editingSubject.description);
      setColor(editingSubject.color);
    } else {
      setName('');
      setDescription('');
      setColor('sage');
    }
    setError('');
  }, [open, editingSubject]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Subject name is required.');
      return;
    }
    if (editingSubject) {
      updateSubject(editingSubject.id, {
        name: name.trim(),
        description: description.trim(),
        color,
      });
    } else {
      addSubject({
        name: name.trim(),
        description: description.trim(),
        color,
      });
    }
    onClose();
  };

  const colorKeys: SubjectColorKey[] = ['sage', 'clay', 'oat', 'lavender', 'ink'];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSubject ? 'Edit Subject' : 'Add Subject'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="subj-name">Subject Name</FieldLabel>
          <input
            id="subj-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Linear Algebra"
            className={inputBaseClass}
          />
        </div>

        <div>
          <FieldLabel htmlFor="subj-desc">Short Description (optional)</FieldLabel>
          <textarea
            id="subj-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Core topics or semester focus"
            className={inputBaseClass}
          />
        </div>

        <div>
          <FieldLabel>Subject Colour</FieldLabel>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {colorKeys.map((k) => {
              const info = SUBJECT_COLOR_MAP[k];
              const selected = color === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setColor(k)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--text-primary)] bg-[var(--bg-hover)] font-medium'
                      : 'border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]/60'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${info.dotClass}`} />
                  <span className="truncate">{info.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#9F624D] dark:text-[#D9A796]" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingSubject ? 'Save Subject' : 'Create Subject'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/* ------------------ TIMETABLE SESSION MODAL ------------------ */
export const TimetableSessionModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingSession?: TimetableSession | null;
  defaultDate?: string;
}> = ({ open, onClose, editingSession, defaultDate }) => {
  const { state, addTimetableSession, updateTimetableSession } = useMargin();
  const [title, setTitle] = useState('');
  const [isUnavailableBlock, setIsUnavailableBlock] = useState(false);
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [date, setDate] = useState(defaultDate || getTodayISO());
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSession) {
      setTitle(editingSession.title);
      setIsUnavailableBlock(editingSession.isUnavailableBlock);
      setSubjectId(editingSession.subjectId ?? state.subjects[0]?.id ?? '');
      setChapterId(editingSession.chapterId ?? '');
      setDate(editingSession.date);
      setStartTime(editingSession.startTime);
      setDurationMinutes(editingSession.durationMinutes);
      setNotes(editingSession.notes ?? '');
    } else {
      setTitle('');
      setIsUnavailableBlock(false);
      setSubjectId(state.subjects[0]?.id ?? '');
      setChapterId('');
      setDate(defaultDate || getTodayISO());
      setStartTime('10:00');
      setDurationMinutes(60);
      setNotes('');
    }
    setError('');
  }, [open, editingSession, defaultDate, state.subjects]);

  const subjectChapters = state.chapters
    .filter((c) => c.subjectId === subjectId)
    .sort((a, b) => a.order - b.order);

  const conflicts = findTimetableConflicts(state.timetableSessions, {
    id: editingSession?.id,
    date,
    startTime,
    durationMinutes: Number(durationMinutes) || 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a session title or block label.');
      return;
    }
    if (!date || !startTime) {
      setError('Date and start time are required.');
      return;
    }
    if (durationMinutes < 15 || durationMinutes > 480) {
      setError('Duration must be between 15 and 480 minutes.');
      return;
    }
    if (!isUnavailableBlock && !subjectId) {
      setError('Select a subject for this study session.');
      return;
    }

    const payload: Omit<TimetableSession, 'id'> = {
      title: title.trim(),
      isUnavailableBlock,
      subjectId: isUnavailableBlock ? undefined : subjectId,
      chapterId: isUnavailableBlock ? undefined : chapterId || undefined,
      date,
      startTime,
      durationMinutes: Number(durationMinutes),
      completed: editingSession ? editingSession.completed : false,
      notes: notes.trim() || undefined,
    };

    if (editingSession) {
      updateTimetableSession(editingSession.id, payload);
    } else {
      addTimetableSession(payload);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSession ? 'Edit Timetable Block' : 'Schedule Study Session'}
      subtitle="Plan focused blocks or mark unavailable university hours."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-2 p-1 rounded-md bg-[var(--bg-stone)]">
          <button
            type="button"
            onClick={() => setIsUnavailableBlock(false)}
            className={`flex-1 py-1.5 px-3 rounded text-xs font-medium transition-colors cursor-pointer ${
              !isUnavailableBlock
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Study Session
          </button>
          <button
            type="button"
            onClick={() => setIsUnavailableBlock(true)}
            className={`flex-1 py-1.5 px-3 rounded text-xs font-medium transition-colors cursor-pointer ${
              isUnavailableBlock
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Unavailable Block
          </button>
        </div>

        <div>
          <FieldLabel htmlFor="tt-title">
            {isUnavailableBlock ? 'Block Label' : 'Session Focus Title'}
          </FieldLabel>
          <input
            id="tt-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              isUnavailableBlock
                ? 'e.g., University Lecture or Lab'
                : 'e.g., Laplace Transform Problem Drill'
            }
            className={inputBaseClass}
          />
        </div>

        {!isUnavailableBlock && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="tt-subject">Subject</FieldLabel>
              <select
                id="tt-subject"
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
              <FieldLabel htmlFor="tt-chapter">Chapter (optional)</FieldLabel>
              <select
                id="tt-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className={inputBaseClass}
              >
                <option value="">General review</option>
                {subjectChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Ch. {c.order}: {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel htmlFor="tt-date">Date</FieldLabel>
            <input
              id="tt-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="tt-start">Start Time</FieldLabel>
            <input
              id="tt-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="tt-dur">Duration (min)</FieldLabel>
            <input
              id="tt-dur"
              type="number"
              min={15}
              max={480}
              step={15}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
        </div>

        {conflicts.length > 0 && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-md border border-[#D5A18E] bg-[#D5A18E]/15 dark:border-[#C58F7C]/60 dark:bg-[#C58F7C]/15 px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
          >
            <AlertTriangle className="w-4 h-4 text-[#9F624D] dark:text-[#D9A796] shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Schedule conflict detected</p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Overlaps with{' '}
                {conflicts
                  .map((c) => `"${c.title}" (${c.startTime}, ${c.durationMinutes}m)`)
                  .join(', ')}
                . You can adjust the time or save anyway if intentional.
              </p>
            </div>
          </div>
        )}

        <div>
          <FieldLabel htmlFor="tt-notes">Notes (optional)</FieldLabel>
          <input
            id="tt-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Room, textbook reference, or goal"
            className={inputBaseClass}
          />
        </div>

        {error && (
          <p className="text-xs text-[#9F624D] dark:text-[#D9A796]" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingSession ? 'Save Changes' : 'Add to Timetable'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export const GlobalQuickModals: React.FC = () => {
  const { quickModal, setQuickModal } = useMargin();

  return (
    <>
      <TaskFormModal
        open={quickModal?.type === 'add-task'}
        onClose={() => setQuickModal(null)}
        defaultSubjectId={quickModal?.type === 'add-task' ? quickModal.subjectId : undefined}
      />
      <SubjectFormModal
        open={quickModal?.type === 'add-subject'}
        onClose={() => setQuickModal(null)}
      />
      <TimetableSessionModal
        open={quickModal?.type === 'add-session'}
        onClose={() => setQuickModal(null)}
        defaultDate={quickModal?.type === 'add-session' ? quickModal.date : undefined}
      />
    </>
  );
};
