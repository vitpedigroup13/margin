import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { TimetableSession } from '../../types/margin';
import {
  findTimetableConflicts,
  formatDisplayDate,
  getMonthGridDates,
  getTodayISO,
  getWeekDates,
  minutesToTime,
  SUBJECT_COLOR_MAP,
  timeToMinutes,
} from '../../utils/marginUtils';
import { TimetableSessionModal } from '../modals/QuickActionModals';
import { Button, ConfirmDialog, EmptyState } from '../ui/Primitives';

type TimetableViewMode = 'daily' | 'weekly' | 'monthly';

const START_HOUR = 7;
const END_HOUR = 22;
const HOUR_HEIGHT_PX = 58;

export const TimetableView: React.FC = () => {
  const { state, highlightedItem, toggleTimetableCompleted, deleteTimetableSession } = useMargin();
  const [viewMode, setViewMode] = useState<TimetableViewMode>('weekly');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TimetableSession | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TimetableSession | null>(null);
  const sessionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (highlightedItem?.kind !== 'timetable') return;
    const target = state.timetableSessions.find((s) => s.id === highlightedItem.id);
    if (!target) return;
    setSelectedDate(target.date);
    const raf = window.requestAnimationFrame(() => {
      sessionRefs.current[highlightedItem.id]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [highlightedItem, state.timetableSessions]);

  const todayISO = getTodayISO();

  const anchorDateObj = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDate]);

  const weekDates = useMemo(() => getWeekDates(anchorDateObj), [anchorDateObj]);
  const monthGridCells = useMemo(() => getMonthGridDates(anchorDateObj), [anchorDateObj]);

  const shiftDate = (days: number) => {
    const d = new Date(anchorDateObj);
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${dd}`);
  };

  const shiftMonth = (deltaMonths: number) => {
    const targetYear = anchorDateObj.getFullYear();
    const targetMonth = anchorDateObj.getMonth() + deltaMonths;
    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const clampedDay = Math.min(anchorDateObj.getDate(), daysInTargetMonth);
    const d = new Date(targetYear, targetMonth, clampedDay);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${dd}`);
  };

  const monthHeaderLabel = anchorDateObj.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Detect all existing conflicts across visible sessions
  const conflictingIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of state.timetableSessions) {
      const overlaps = findTimetableConflicts(state.timetableSessions, s);
      if (overlaps.length > 0) ids.add(s.id);
    }
    return ids;
  }, [state.timetableSessions]);

  // Current time indicator position
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;
  const nowOffsetPx = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;

  const dailySessions = useMemo(
    () =>
      state.timetableSessions
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [state.timetableSessions, selectedDate]
  );

  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => START_HOUR + idx);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
        <h1 className="font-serif-editorial text-3xl text-[var(--text-primary)]">
          Timetable
        </h1>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            setEditingSession(null);
            setModalOpen(true);
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Session</span>
        </Button>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-md bg-[var(--bg-stone)]">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                viewMode === 'weekly'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Monthly
            </button>
          </div>

          <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedDate(todayISO)}>
            Today
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              viewMode === 'monthly'
                ? shiftMonth(-1)
                : shiftDate(viewMode === 'weekly' ? -7 : -1)
            }
            aria-label={
              viewMode === 'monthly'
                ? 'Previous month'
                : viewMode === 'weekly'
                  ? 'Previous week'
                  : 'Previous day'
            }
            className="p-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono-tabular text-xs sm:text-sm px-2 text-[var(--text-primary)] min-w-[175px] text-center">
            {viewMode === 'monthly'
              ? monthHeaderLabel
              : viewMode === 'weekly'
                ? `${formatDisplayDate(weekDates[0])} – ${formatDisplayDate(weekDates[6])}`
                : formatDisplayDate(selectedDate)}
          </span>
          <button
            type="button"
            onClick={() =>
              viewMode === 'monthly'
                ? shiftMonth(1)
                : shiftDate(viewMode === 'weekly' ? 7 : 1)
            }
            aria-label={
              viewMode === 'monthly'
                ? 'Next month'
                : viewMode === 'weekly'
                  ? 'Next week'
                  : 'Next day'
            }
            className="p-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {conflictingIds.size > 0 && (
        <div className="flex items-center gap-2.5 rounded-md border border-[#D5A18E] bg-[#D5A18E]/15 dark:border-[#C58F7C]/50 dark:bg-[#C58F7C]/15 px-4 py-2.5 text-xs text-[var(--text-primary)]">
          <AlertTriangle className="w-4 h-4 text-[#9F624D] dark:text-[#D9A796] shrink-0" />
          <span>
            {conflictingIds.size} scheduled {conflictingIds.size === 1 ? 'block overlaps' : 'blocks overlap'} with another session or unavailable block. Edit a highlighted item to resolve.
          </span>
        </div>
      )}

      {/* Daily View */}
      {viewMode === 'daily' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 overflow-x-auto">
            <div className="relative min-w-[460px]" style={{ height: hours.length * HOUR_HEIGHT_PX }}>
              {hours.map((hour, i) => (
                <div
                  key={hour}
                  className="absolute inset-x-0 flex items-start border-t border-[var(--border-hairline)]"
                  style={{ top: i * HOUR_HEIGHT_PX, height: HOUR_HEIGHT_PX }}
                >
                  <span className="w-14 pr-3 -mt-2 font-mono-tabular text-[11px] text-[var(--text-muted)] text-right shrink-0">
                    {String(hour).padStart(2, '0')}:00
                  </span>
                  <div className="flex-1 h-full" />
                </div>
              ))}

              {/* Current Time Line */}
              {selectedDate === todayISO && showNowLine && (
                <div
                  className="absolute left-14 right-0 z-20 flex items-center pointer-events-none"
                  style={{ top: nowOffsetPx }}
                >
                  <span className="w-2 h-2 rounded-full bg-[#9F624D] dark:bg-[#D9A796] -ml-1" />
                  <div className="flex-1 h-px bg-[#9F624D] dark:bg-[#D9A796]" />
                </div>
              )}

              {/* Positioned Blocks */}
              {dailySessions.map((session) => {
                const startMins = timeToMinutes(session.startTime);
                const topPx = Math.max(0, ((startMins - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX);
                const heightPx = Math.max(36, (session.durationMinutes / 60) * HOUR_HEIGHT_PX - 4);
                const subj = state.subjects.find((s) => s.id === session.subjectId);
                const colorInfo = subj ? SUBJECT_COLOR_MAP[subj.color] : null;
                const hasConflict = conflictingIds.has(session.id);
                const isHighlighted =
                  highlightedItem?.kind === 'timetable' && highlightedItem.id === session.id;

                return (
                  <div
                    key={session.id}
                    ref={(el) => {
                      sessionRefs.current[session.id] = el;
                    }}
                    style={{ top: topPx + 2, height: heightPx }}
                    className={`absolute left-16 right-2 rounded-md border px-3 py-1.5 flex items-start justify-between gap-2 overflow-hidden transition-shadow ${
                      session.isUnavailableBlock
                        ? 'bg-[var(--bg-stone)] border-[var(--border-strong)] text-[var(--text-secondary)]'
                        : colorInfo
                          ? `${colorInfo.bgClass} ${colorInfo.borderClass}`
                          : 'bg-[var(--bg-stone)] border-[var(--border-hairline)]'
                    } ${
                      isHighlighted
                        ? 'ring-2 ring-[var(--accent-sage-deep)]'
                        : hasConflict
                          ? 'ring-1 ring-[#9F624D] dark:ring-[#D9A796]'
                          : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {hasConflict ? 'Conflict · ' : ''}
                        {session.title}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)] truncate">
                        {session.startTime}–{minutesToTime(startMins + session.durationMinutes)}
                        {subj ? ` · ${subj.name}` : ' · Unavailable'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSession(session);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit ${session.title}`}
                        className="p-1 rounded hover:bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(session)}
                        aria-label={`Delete ${session.title}`}
                        className="p-1 rounded hover:bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="lg:col-span-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Blocks on {formatDisplayDate(selectedDate)}
            </h2>
            {dailySessions.length === 0 ? (
              <EmptyState
                title="Clear day"
                description="No study sessions or unavailable blocks scheduled for this day."
                actionLabel="Schedule Block"
                onAction={() => {
                  setEditingSession(null);
                  setModalOpen(true);
                }}
              />
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {dailySessions.map((session) => {
                  const subj = state.subjects.find((s) => s.id === session.subjectId);
                  return (
                    <div key={session.id} className="py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {session.title}
                        </p>
                        {!session.isUnavailableBlock && (
                          <button
                            type="button"
                            onClick={() => toggleTimetableCompleted(session.id)}
                            className={`p-1 rounded border text-xs cursor-pointer ${
                              session.completed
                                ? 'bg-[#8B9B83] border-[#8B9B83] text-white dark:bg-[#849E92] dark:text-[#121513]'
                                : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                            }`}
                            aria-label="Toggle completed"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                        {session.startTime} · {session.durationMinutes}m
                        {subj ? ` · ${subj.name}` : ' · Unavailable'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      ) : viewMode === 'weekly' ? (
        /* Weekly View */
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <div className="min-w-[820px] grid grid-cols-7 divide-x divide-[var(--border-hairline)]">
            {weekDates.map((dateStr) => {
              const daySessions = state.timetableSessions
                .filter((s) => s.date === dateStr)
                .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
              const isToday = dateStr === todayISO;
              const isSelected = dateStr === selectedDate;
              const [y, m, d] = dateStr.split('-').map(Number);
              const dateObj = new Date(y, m - 1, d);
              const weekdayLabel = dateObj.toLocaleDateString('en-US', { weekday: 'short' });

              return (
                <div key={dateStr} className="min-h-[380px] flex flex-col">
                  <button
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    className={`px-3 py-3 text-left border-b border-[var(--border-hairline)] transition-colors cursor-pointer ${
                      isToday
                        ? 'bg-[var(--accent-sage-soft)]'
                        : isSelected
                          ? 'bg-[var(--bg-hover)]/60'
                          : 'hover:bg-[var(--bg-hover)]/40'
                    }`}
                  >
                    <p className="text-[11px] text-[var(--text-muted)]">{weekdayLabel}</p>
                    <p className="font-mono-tabular text-sm font-medium text-[var(--text-primary)] mt-0.5">
                      {String(d).padStart(2, '0')}
                      {isToday && (
                        <span className="ml-1.5 text-[11px] font-sans text-[var(--accent-sage-deep)]">
                          Today
                        </span>
                      )}
                    </p>
                  </button>

                  <div className="p-2.5 space-y-2 flex-1">
                    {daySessions.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-muted)] py-4 text-center">
                        No sessions
                      </p>
                    ) : (
                      daySessions.map((session) => {
                        const subj = state.subjects.find((s) => s.id === session.subjectId);
                        const colorInfo = subj ? SUBJECT_COLOR_MAP[subj.color] : null;
                        const hasConflict = conflictingIds.has(session.id);
                        const isHighlighted =
                          highlightedItem?.kind === 'timetable' && highlightedItem.id === session.id;

                        return (
                          <div
                            key={session.id}
                            ref={(el) => {
                              sessionRefs.current[session.id] = el;
                            }}
                            className={`rounded-md border p-2.5 space-y-1.5 transition-shadow ${
                              session.isUnavailableBlock
                                ? 'bg-[var(--bg-stone)]/80 border-[var(--border-strong)]'
                                : colorInfo
                                  ? `${colorInfo.bgClass} ${colorInfo.borderClass}`
                                  : 'bg-[var(--bg-stone)] border-[var(--border-hairline)]'
                            } ${
                              isHighlighted
                                ? 'ring-2 ring-[var(--accent-sage-deep)]'
                                : hasConflict
                                  ? 'ring-1 ring-[#9F624D] dark:ring-[#D9A796]'
                                  : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                                {session.startTime} · {session.durationMinutes}m
                              </span>
                              <div className="flex items-center gap-0.5">
                                {!session.isUnavailableBlock && (
                                  <button
                                    type="button"
                                    onClick={() => toggleTimetableCompleted(session.id)}
                                    aria-label={`Mark ${session.title} completed`}
                                    className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                                  >
                                    <Check
                                      className={`w-3 h-3 ${
                                        session.completed ? 'text-[var(--accent-sage-deep)]' : ''
                                      }`}
                                    />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSession(session);
                                    setModalOpen(true);
                                  }}
                                  aria-label={`Edit ${session.title}`}
                                  className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            <p
                              className={`text-xs font-medium leading-snug ${
                                session.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {session.title}
                            </p>

                            <p className="text-[11px] text-[var(--text-secondary)] truncate">
                              {session.isUnavailableBlock
                                ? 'Unavailable'
                                : subj?.name || 'Study'}
                            </p>

                            {hasConflict && (
                              <p className="text-[10px] font-medium text-[#9F624D] dark:text-[#D9A796]">
                                Overlaps another block
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Monthly View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
            <div className="min-w-[640px]">
              {/* Weekday Headers (Mon-Sun) */}
              <div className="grid grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-stone)]/40">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((dayLabel) => (
                  <div
                    key={dayLabel}
                    className="px-3 py-2.5 text-[11px] font-medium text-[var(--text-muted)] text-left"
                  >
                    {dayLabel}
                  </div>
                ))}
              </div>

              {/* Calendar Grid Cells */}
              <div className="grid grid-cols-7">
                {monthGridCells.map((cell, idx) => {
                  const daySessions = state.timetableSessions
                    .filter((s) => s.date === cell.dateISO)
                    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
                  const isToday = cell.dateISO === todayISO;
                  const isSelected = cell.dateISO === selectedDate;
                  const isLastRow = idx >= monthGridCells.length - 7;
                  const isRightCol = (idx + 1) % 7 === 0;

                  return (
                    <button
                      key={cell.dateISO}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateISO)}
                      className={`min-h-[104px] p-2 text-left align-top flex flex-col gap-1.5 transition-colors cursor-pointer ${
                        !isLastRow ? 'border-b border-[var(--border-hairline)]' : ''
                      } ${!isRightCol ? 'border-r border-[var(--border-hairline)]' : ''} ${
                        !cell.inCurrentMonth
                          ? 'bg-[var(--bg-canvas)]/55 text-[var(--text-muted)]'
                          : isSelected
                            ? 'bg-[var(--bg-hover)]/75'
                            : 'hover:bg-[var(--bg-hover)]/40'
                      } ${isSelected ? 'ring-1 ring-inset ring-[var(--accent-sage)]' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`font-mono-tabular text-xs font-medium px-1.5 py-0.5 rounded ${
                            isToday
                              ? 'bg-[#8B9B83] text-white dark:bg-[#849E92] dark:text-[#121513]'
                              : cell.inCurrentMonth
                                ? 'text-[var(--text-primary)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {String(cell.day).padStart(2, '0')}
                        </span>
                        {daySessions.length > 0 && (
                          <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                            {daySessions.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 w-full min-w-0">
                        {daySessions.slice(0, 2).map((session) => {
                          const subj = state.subjects.find((s) => s.id === session.subjectId);
                          const colorInfo = subj ? SUBJECT_COLOR_MAP[subj.color] : null;
                          const hasConflict = conflictingIds.has(session.id);

                          return (
                            <div
                              key={session.id}
                              className={`rounded px-1.5 py-0.5 border text-[11px] truncate ${
                                session.isUnavailableBlock
                                  ? 'bg-[var(--bg-stone)] border-[var(--border-strong)] text-[var(--text-secondary)]'
                                  : colorInfo
                                    ? `${colorInfo.bgClass} ${colorInfo.borderClass} text-[var(--text-primary)]`
                                    : 'bg-[var(--bg-stone)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                              } ${hasConflict ? 'ring-1 ring-[#9F624D] dark:ring-[#D9A796]' : ''} ${
                                session.completed ? 'line-through opacity-70' : ''
                              }`}
                            >
                              <span className="font-mono-tabular text-[10px] mr-1">
                                {session.startTime}
                              </span>
                              <span>{session.title}</span>
                            </div>
                          );
                        })}
                        {daySessions.length > 2 && (
                          <p className="font-mono-tabular text-[10px] text-[var(--text-muted)] px-1">
                            +{daySessions.length - 2} more
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Blocks on {formatDisplayDate(selectedDate)}
              </h2>
              <button
                type="button"
                onClick={() => setViewMode('daily')}
                className="text-xs font-medium text-[var(--accent-sage-deep)] hover:underline cursor-pointer shrink-0"
              >
                Open Day
              </button>
            </div>

            {dailySessions.length === 0 ? (
              <EmptyState
                title="Clear day"
                description="No study sessions or unavailable blocks scheduled for this day."
                actionLabel="Schedule Block"
                onAction={() => {
                  setEditingSession(null);
                  setModalOpen(true);
                }}
              />
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {dailySessions.map((session) => {
                  const subj = state.subjects.find((s) => s.id === session.subjectId);
                  const hasConflict = conflictingIds.has(session.id);
                  const isHighlighted =
                    highlightedItem?.kind === 'timetable' && highlightedItem.id === session.id;

                  return (
                    <div
                      key={session.id}
                      ref={(el) => {
                        sessionRefs.current[session.id] = el;
                      }}
                      className={`py-3 space-y-1.5 transition-colors ${
                        isHighlighted ? 'px-2.5 -mx-2.5 rounded-md bg-[var(--accent-sage-soft)]/55' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-sm font-medium ${
                            session.completed
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {hasConflict ? 'Conflict · ' : ''}
                          {session.title}
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          {!session.isUnavailableBlock && (
                            <button
                              type="button"
                              onClick={() => toggleTimetableCompleted(session.id)}
                              className={`p-1 rounded border text-xs cursor-pointer ${
                                session.completed
                                  ? 'bg-[#8B9B83] border-[#8B9B83] text-white dark:bg-[#849E92] dark:text-[#121513]'
                                  : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                              }`}
                              aria-label="Toggle completed"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSession(session);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${session.title}`}
                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(session)}
                            aria-label={`Delete ${session.title}`}
                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                        {session.startTime} · {session.durationMinutes}m
                        {subj ? ` · ${subj.name}` : ' · Unavailable'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      <TimetableSessionModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingSession(null);
        }}
        editingSession={editingSession}
        defaultDate={selectedDate}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteTimetableSession(confirmDelete.id);
        }}
        title="Remove Timetable Block"
        description={`Remove "${confirmDelete?.title}" from ${
          confirmDelete ? formatDisplayDate(confirmDelete.date) : ''
        }?`}
        confirmLabel="Remove"
      />
    </div>
  );
};
