import React, { useMemo } from 'react';
import { useMargin } from '../../context/MarginContext';
import {
  addDaysISO,
  formatDisplayDate,
  formatDurationMinutes,
  formatLocalDateISO,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';

export const ProgressView: React.FC = () => {
  const { state } = useMargin();

  const totalChapters = state.chapters.length;
  const completedChapters = state.chapters.filter((c) => c.completed).length;
  const remainingChapters = totalChapters - completedChapters;
  const chapterPct = totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;

  const totalTasks = state.tasks.length;
  const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = state.tasks.filter((t) => t.status === 'in_progress').length;
  const notStartedTasks = state.tasks.filter((t) => t.status === 'not_started').length;

  const totalStudyMinutes = Math.round(
    state.studySessions.reduce((sum, s) => sum + s.durationSeconds, 0) / 60
  );

  // 7-day Planned (from Timetable) vs Actual (from Study Sessions)
  const sevenDaySeries = useMemo(() => {
    const today = new Date();
    const rows: {
      date: string;
      label: string;
      plannedHours: number;
      actualHours: number;
      actualMinutes: number;
    }[] = [];

    for (let offset = -6; offset <= 0; offset++) {
      const dateStr = addDaysISO(today, offset);
      const dObj = new Date(today);
      dObj.setDate(today.getDate() + offset);
      const label = dObj.toLocaleDateString('en-US', { weekday: 'short' });

      const plannedMins = state.timetableSessions
        .filter((s) => s.date === dateStr && !s.isUnavailableBlock)
        .reduce((sum, s) => sum + s.durationMinutes, 0);

      const actualSecs = state.studySessions
        .filter((s) => s.startedAt.slice(0, 10) === dateStr)
        .reduce((sum, s) => sum + s.durationSeconds, 0);

      rows.push({
        date: dateStr,
        label,
        plannedHours: Number((plannedMins / 60).toFixed(2)),
        actualHours: Number((actualSecs / 3600).toFixed(2)),
        actualMinutes: Math.round(actualSecs / 60),
      });
    }
    return rows;
  }, [state.timetableSessions, state.studySessions]);

  const maxChartHours = useMemo(() => {
    const peak = Math.max(
      2,
      ...sevenDaySeries.map((r) => Math.max(r.plannedHours, r.actualHours))
    );
    return Math.ceil(peak);
  }, [sevenDaySeries]);

  // 14-day study consistency strip
  const consistencyDays = useMemo(() => {
    const today = new Date();
    const arr: { date: string; minutes: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = formatLocalDateISO(d);
      const mins = Math.round(
        state.studySessions
          .filter((s) => s.startedAt.slice(0, 10) === dateStr)
          .reduce((sum, s) => sum + s.durationSeconds, 0) / 60
      );
      arr.push({ date: dateStr, minutes: mins });
    }
    return arr;
  }, [state.studySessions]);

  const activeDaysLast14 = consistencyDays.filter((d) => d.minutes > 0).length;

  // Recent combined academic activity
  const recentActivity = useMemo(() => {
    const items: { id: string; date: string; kind: string; text: string; meta: string }[] = [];

    for (const ss of state.studySessions.slice(0, 5)) {
      const subj = state.subjects.find((s) => s.id === ss.subjectId);
      items.push({
        id: ss.id,
        date: ss.startedAt,
        kind: 'Study session',
        text: subj?.name ?? 'Study',
        meta: `${formatDurationMinutes(Math.round(ss.durationSeconds / 60))} · ${ss.mode}`,
      });
    }

    for (const t of state.tasks.filter((t) => t.status === 'completed' && t.completedAt).slice(0, 4)) {
      const subj = state.subjects.find((s) => s.id === t.subjectId);
      items.push({
        id: t.id,
        date: t.completedAt!,
        kind: 'Task completed',
        text: t.title,
        meta: subj?.name ?? 'Task',
      });
    }

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  }, [state.studySessions, state.tasks, state.subjects]);

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[var(--border-hairline)]">
        <h1 className="font-serif-editorial text-3xl text-[var(--text-primary)]">
          Progress
        </h1>
      </div>

      {/* Top Two-Pillar Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Syllabus Completion</p>
          <p className="mt-1 font-mono-tabular text-2xl font-medium text-[var(--text-primary)]">
            {chapterPct}%
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
            {completedChapters} done · {remainingChapters} remaining
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Tasks Completed</p>
          <p className="mt-1 font-mono-tabular text-2xl font-medium text-[var(--text-primary)]">
            {completedTasks} / {totalTasks}
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
            {inProgressTasks} in progress · {notStartedTasks} not started
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Time Invested</p>
          <p className="mt-1 font-mono-tabular text-2xl font-medium text-[var(--text-primary)]">
            {formatDurationMinutes(totalStudyMinutes)}
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
            Across {state.studySessions.length} recorded sessions
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">14-Day Consistency</p>
          <p className="mt-1 font-mono-tabular text-2xl font-medium text-[var(--text-primary)]">
            {activeDaysLast14} / 14 days
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Days with recorded focus time
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Planned vs Actual Weekly Trend */}
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Planned vs. Actual Study Time (Last 7 Days)
            </h2>
            <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#D9CDAA] dark:bg-[#D9CDAA]/70" />
                <span>Planned</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#8B9B83] dark:bg-[#849E92]" />
                <span>Actual</span>
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-end gap-3 h-52 pt-4">
              {/* Y Axis */}
              <div className="h-full flex flex-col justify-between text-right pr-2 font-mono-tabular text-[11px] text-[var(--text-muted)] pb-6">
                <span>{maxChartHours}h</span>
                <span>{(maxChartHours / 2).toFixed(1)}h</span>
                <span>0h</span>
              </div>

              {/* Bars */}
              <div className="flex-1 h-full grid grid-cols-7 gap-2 sm:gap-3 items-end">
                {sevenDaySeries.map((day) => {
                  const plannedPct = Math.min(100, (day.plannedHours / maxChartHours) * 100);
                  const actualPct = Math.min(100, (day.actualHours / maxChartHours) * 100);

                  return (
                    <div key={day.date} className="h-full flex flex-col justify-end items-center">
                      <div className="w-full flex-1 flex items-end justify-center gap-1 border-b border-[var(--border-hairline)] pb-1">
                        <div
                          title={`Planned: ${day.plannedHours}h`}
                          className="w-3 sm:w-4 rounded-t-sm bg-[#D9CDAA] dark:bg-[#D9CDAA]/65 transition-all"
                          style={{ height: `${Math.max(day.plannedHours > 0 ? 4 : 0, plannedPct)}%` }}
                        />
                        <div
                          title={`Actual: ${day.actualHours}h (${day.actualMinutes}m)`}
                          className="w-3 sm:w-4 rounded-t-sm bg-[#8B9B83] dark:bg-[#849E92] transition-all"
                          style={{ height: `${Math.max(day.actualHours > 0 ? 4 : 0, actualPct)}%` }}
                        />
                      </div>
                      <span className="mt-2 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 14-Day Consistency & Task Status Breakdown */}
        <section className="lg:col-span-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Study Consistency (14 Days)
            </h2>
            <div className="mt-4 grid grid-cols-7 gap-2">
              {consistencyDays.map((day) => {
                const level =
                  day.minutes === 0
                    ? 'bg-[var(--bg-stone)]'
                    : day.minutes < 45
                      ? 'bg-[#8B9B83]/35 dark:bg-[#849E92]/30'
                      : day.minutes < 120
                        ? 'bg-[#8B9B83]/70 dark:bg-[#849E92]/60'
                        : 'bg-[#5C6D55] dark:bg-[#849E92]';
                return (
                  <div key={day.date} className="space-y-1 text-center">
                    <div
                      title={`${formatDisplayDate(day.date)}: ${formatDurationMinutes(day.minutes)}`}
                      className={`h-8 rounded ${level} border border-[var(--border-hairline)]`}
                    />
                    <span className="block font-mono-tabular text-[10px] text-[var(--text-muted)]">
                      {day.date.slice(8)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Task Status Distribution
            </h3>
            {[
              { label: 'Completed', count: completedTasks, color: 'bg-[#8B9B83] dark:bg-[#849E92]' },
              { label: 'In progress', count: inProgressTasks, color: 'bg-[#D9CDAA]' },
              { label: 'Not started', count: notStartedTasks, color: 'bg-[#B9B6C8] dark:bg-[#A8A6B9]' },
            ].map((row) => {
              const pct = totalTasks > 0 ? Math.round((row.count / totalTasks) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">{row.label}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-stone)] overflow-hidden">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Subject-by-Subject Matrix + Recent Academic Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 overflow-x-auto">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-4 border-b border-[var(--border-hairline)]">
            Subject Activity vs. Syllabus Coverage
          </h2>

          {state.subjects.length === 0 ? (
            <p className="py-6 text-sm text-[var(--text-secondary)]">No subjects configured yet.</p>
          ) : (
            <table className="w-full text-left border-collapse mt-2">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                  <th className="py-2.5 font-medium">Subject</th>
                  <th className="py-2.5 font-medium text-right">Chapters</th>
                  <th className="py-2.5 font-medium text-right">Syllabus</th>
                  <th className="py-2.5 font-medium text-right">Study Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                {state.subjects.map((subj) => {
                  const chapters = state.chapters.filter((c) => c.subjectId === subj.id);
                  const done = chapters.filter((c) => c.completed).length;
                  const pct = chapters.length > 0 ? Math.round((done / chapters.length) * 100) : 0;
                  const mins = Math.round(
                    state.studySessions
                      .filter((s) => s.subjectId === subj.id)
                      .reduce((sum, s) => sum + s.durationSeconds, 0) / 60
                  );
                  const colorInfo = SUBJECT_COLOR_MAP[subj.color];

                  return (
                    <tr key={subj.id}>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                          <span className={`w-2 h-2 rounded-full ${colorInfo.dotClass}`} />
                          <span>{subj.name}</span>
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {done}/{chapters.length}
                      </td>
                      <td className="py-3 text-right font-mono-tabular text-xs text-[var(--text-primary)]">
                        {pct}%
                      </td>
                      <td className="py-3 text-right font-mono-tabular text-xs text-[var(--text-primary)]">
                        {formatDurationMinutes(mins)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className="lg:col-span-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pb-4 border-b border-[var(--border-hairline)]">
            Recent Academic Activity
          </h2>
          {recentActivity.length === 0 ? (
            <p className="py-6 text-sm text-[var(--text-secondary)]">No recent activity yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {recentActivity.map((item) => (
                <div key={item.id} className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>{item.kind}</span>
                    <span className="font-mono-tabular">
                      {formatDisplayDate(item.date.slice(0, 10))}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
                    {item.text}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">{item.meta}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
