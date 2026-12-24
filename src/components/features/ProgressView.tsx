import React, { useMemo } from 'react';
import { useMargin } from '../../context/MarginContext';
import {
  addDaysISO,
  formatDisplayDate,
  formatDurationMinutes,
  formatLocalDateISO,
  SUBJECT_COLOR_MAP,
} from '../../utils/marginUtils';
import { PageHeader, StatStrip } from '../ui/Primitives';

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
      <PageHeader
        title="Progress"
        description="Planned study blocks measured against recorded focus time, chapter coverage, and task completion."
      />

      {/* Unified Summary Strip */}
      <StatStrip
        columns={4}
        items={[
          {
            label: 'Syllabus Completion',
            value: `${chapterPct}%`,
            meta: `${completedChapters} done · ${remainingChapters} remaining`,
          },
          {
            label: 'Tasks Completed',
            value: `${completedTasks} / ${totalTasks}`,
            meta: `${inProgressTasks} in progress · ${notStartedTasks} not started`,
          },
          {
            label: 'Time Invested',
            value: formatDurationMinutes(totalStudyMinutes),
            meta: `Across ${state.studySessions.length} recorded sessions`,
          },
          {
            label: '14-Day Consistency',
            value: `${activeDaysLast14} / 14`,
            meta: 'Days with recorded focus time',
            tone: activeDaysLast14 >= 10 ? 'accent' : 'default',
          },
        ]}
      />

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Planned vs Actual Weekly Trend */}
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
            <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
              Planned vs. Actual Study Time
            </h2>
            <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-oat)]" />
                <span>Planned</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-sage)]" />
                <span>Actual</span>
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-stretch gap-3 h-56 pt-4">
              {/* Y Axis */}
              <div className="h-full flex flex-col justify-between text-right pr-2 font-mono-tabular text-[11px] text-[var(--text-muted)] pb-7 shrink-0">
                <span>{maxChartHours}h</span>
                <span>{(maxChartHours / 2).toFixed(1)}h</span>
                <span>0h</span>
              </div>

              {/* Plot Area with Dashed Horizontal Guides */}
              <div className="relative flex-1 flex flex-col">
                <div className="relative flex-1 border-b border-[var(--border-strong)]/40">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-[var(--border-hairline)]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--border-hairline)]"
                  />

                  <div className="relative z-10 h-full grid grid-cols-7 gap-2 sm:gap-3 items-end">
                    {sevenDaySeries.map((day) => {
                      const plannedPct = Math.min(100, (day.plannedHours / maxChartHours) * 100);
                      const actualPct = Math.min(100, (day.actualHours / maxChartHours) * 100);

                      return (
                        <div
                          key={day.date}
                          className="group relative h-full flex items-end justify-center gap-1 sm:gap-1.5"
                        >
                          {/* Hover value callout */}
                          <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--text-primary)] shadow-[var(--shadow-ambient-sm)] z-20">
                            {day.plannedHours.toFixed(1)}p / {day.actualHours.toFixed(1)}a
                          </div>

                          <div
                            title={`Planned: ${day.plannedHours}h`}
                            className="w-3 sm:w-4 h-full flex items-end"
                          >
                            <div
                              className="w-full h-full rounded-t-sm bg-[var(--accent-oat)] origin-bottom transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-95"
                              style={{
                                transform: `scaleY(${day.plannedHours > 0 ? Math.max(0.03, plannedPct / 100) : 0})`,
                              }}
                            />
                          </div>
                          <div
                            title={`Actual: ${day.actualHours}h (${day.actualMinutes}m)`}
                            className="w-3 sm:w-4 h-full flex items-end"
                          >
                            <div
                              className="w-full h-full rounded-t-sm bg-[var(--accent-sage)] origin-bottom transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:brightness-95"
                              style={{
                                transform: `scaleY(${day.actualHours > 0 ? Math.max(0.03, actualPct / 100) : 0})`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* X Axis Labels */}
                <div className="grid grid-cols-7 gap-2 sm:gap-3 pt-2.5">
                  {sevenDaySeries.map((day) => (
                    <span
                      key={day.date}
                      className="text-center font-mono-tabular text-[11px] text-[var(--text-secondary)]"
                    >
                      {day.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 14-Day Consistency & Task Status Distribution (Open-canvas rail) */}
        <section className="lg:col-span-5 space-y-7">
          <div>
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-strong)]/60">
              <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)]">
                Study Consistency
              </h2>
              <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                Last 14 days
              </span>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-2">
              {consistencyDays.map((day) => {
                const level =
                  day.minutes === 0
                    ? 'bg-[var(--bg-stone)]'
                    : day.minutes < 45
                      ? 'bg-[var(--accent-sage)]/30'
                      : day.minutes < 120
                        ? 'bg-[var(--accent-sage)]/65'
                        : 'bg-[var(--accent-sage-deep)] dark:bg-[var(--accent-sage)]';
                return (
                  <div key={day.date} className="space-y-1 text-center">
                    <div
                      title={`${formatDisplayDate(day.date)}: ${formatDurationMinutes(day.minutes)}`}
                      className={`h-9 rounded ${level} border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors`}
                    />
                    <span className="block font-mono-tabular text-[10px] text-[var(--text-muted)]">
                      {day.date.slice(8)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-[var(--text-muted)]">
              <span>Less</span>
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--bg-stone)] border border-[var(--border-hairline)]" />
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-sage)]/30 border border-[var(--border-hairline)]" />
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-sage)]/65 border border-[var(--border-hairline)]" />
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-sage-deep)] dark:bg-[var(--accent-sage)]" />
              <span>More</span>
            </div>
          </div>

          <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3.5">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Task Status Distribution
            </h3>
            {[
              { label: 'Completed', count: completedTasks, color: 'bg-[var(--accent-sage)]' },
              { label: 'In progress', count: inProgressTasks, color: 'bg-[var(--accent-oat)]' },
              { label: 'Not started', count: notStartedTasks, color: 'bg-[var(--accent-lavender)]' },
            ].map((row) => {
              const pct = totalTasks > 0 ? Math.round((row.count / totalTasks) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 overflow-x-auto">
          <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)] pb-4 border-b border-[var(--border-hairline)]">
            Subject Activity vs. Syllabus Coverage
          </h2>

          {state.subjects.length === 0 ? (
            <p className="py-6 text-sm text-[var(--text-secondary)]">No subjects configured yet.</p>
          ) : (
            <table className="w-full text-left border-collapse mt-2 min-w-[420px]">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                  <th className="py-2.5 font-medium">Subject</th>
                  <th className="py-2.5 font-medium text-right">Chapters</th>
                  <th className="py-2.5 font-medium text-right w-36">Syllabus</th>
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
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <div className="hidden sm:block w-16 h-1 rounded-full bg-[var(--bg-stone)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${colorInfo.dotClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular text-xs text-[var(--text-primary)] w-9 text-right">
                            {pct}%
                          </span>
                        </div>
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

        <section className="lg:col-span-5">
          <h2 className="font-serif-editorial text-xl tracking-tight text-[var(--text-primary)] pb-3 border-b border-[var(--border-strong)]/60">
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
