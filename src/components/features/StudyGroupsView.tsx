import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  LogOut,
  Plus,
  Shield,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { StudyGroup } from '../../types/margin';
import {
  formatClockTime,
  formatDurationMinutes,
  getTodayISO,
  getWeekDates,
} from '../../utils/marginUtils';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  inputBaseClass,
  Modal,
  PageHeader,
  ToggleSwitch,
} from '../ui/Primitives';

export const StudyGroupsView: React.FC = () => {
  const {
    state,
    pushToast,
    createStudyGroup,
    joinStudyGroupByCode,
    leaveStudyGroup,
    removeGroupMember,
    updateMyGroupPrivacy,
  } = useMargin();

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    state.studyGroups[0]?.id ?? ''
  );
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<'today' | 'weekly'>('today');
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState<StudyGroup | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<{
    groupId: string;
    memberId: string;
    name: string;
  } | null>(null);

  const activeGroup =
    state.studyGroups.find((g) => g.id === selectedGroupId) ?? state.studyGroups[0] ?? null;

  useEffect(() => {
    if (!activeGroup) return;
    setLeaderboardPeriod(activeGroup.goalType === 'weekly' ? 'weekly' : 'today');
  }, [activeGroup?.id, activeGroup?.goalType]);

  const { myTodayMinutes, myWeeklyMinutes } = useMemo(() => {
    const todayISO = getTodayISO();
    const weekDatesSet = new Set(getWeekDates(new Date()));
    let todaySec = 0;
    let weeklySec = 0;
    for (const ss of state.studySessions) {
      const d = ss.startedAt.slice(0, 10);
      if (d === todayISO) todaySec += ss.durationSeconds;
      if (weekDatesSet.has(d)) weeklySec += ss.durationSeconds;
    }
    return {
      myTodayMinutes: Math.round(todaySec / 60),
      myWeeklyMinutes: Math.round(weeklySec / 60),
    };
  }, [state.studySessions]);

  const copyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      pushToast(`Invitation code ${code} copied.`);
    } catch {
      pushToast(`Invitation code: ${code}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${state.studyGroups.length} ${state.studyGroups.length === 1 ? 'circle' : 'circles'}`}
        title="Study Groups"
        actions={
          <>
            <Button type="button" variant="secondary" size="sm" onClick={() => setJoinOpen(true)}>
              <UserPlus className="w-3.5 h-3.5" />
              <span>Join with Code</span>
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Create Group</span>
            </Button>
          </>
        }
      />

      {/* Privacy & Shared Sync Notice */}
      <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-stone)]/60 px-4 py-3 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <Shield className="w-4 h-4 text-[var(--accent-sage-deep)] shrink-0 mt-0.5" />
        <p>
          Shared study circles: memberships, invite codes, and circle leaderboards sync with the
          server. Personal tasks, notes, and full study histories remain strictly private unless you
          explicitly choose to share status or duration.
        </p>
      </div>

      {state.studyGroups.length === 0 ? (
        <EmptyState
          title="No study groups joined"
          description="Create a private study circle or join one with an invitation code (try demo code MRG-210G)."
          actionLabel="Join Demo Group"
          onAction={() => setJoinOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Group Selector List */}
          <aside className="lg:col-span-4 space-y-2.5">
            {state.studyGroups.map((group) => {
              const isSelected = activeGroup?.id === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setSelectedGroupId(group.id)}
                  className={`w-full text-left rounded-lg border p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--text-primary)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{group.name}</p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2">
                    {group.description}
                  </p>
                  <p className="mt-2 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {group.members.length} members · Code {group.inviteCode}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Active Group Detail */}
          {activeGroup && (
            <div className="lg:col-span-8 space-y-6">
              <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
                  <div>
                    <h2 className="font-serif-editorial text-2xl font-medium text-[var(--text-primary)]">
                      {activeGroup.name}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      {activeGroup.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyInviteCode(activeGroup.inviteCode)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-tabular text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{activeGroup.inviteCode}</span>
                    </button>
                    <Button
                      type="button"
                      variant="tertiary"
                      size="sm"
                      onClick={() => setConfirmLeave(activeGroup)}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Leave</span>
                    </Button>
                  </div>
                </div>

                {/* Shared Group Goal */}
                {(() => {
                  const sharedTotal = activeGroup.members.reduce((sum, m) => {
                    if (!m.shareDuration) return sum;
                    if (m.isCurrentUser) {
                      return (
                        sum + (activeGroup.goalType === 'daily' ? myTodayMinutes : myWeeklyMinutes)
                      );
                    }
                    return (
                      sum +
                      (activeGroup.goalType === 'daily'
                        ? m.todayStudiedMinutes ?? 0
                        : m.weeklyStudiedMinutes ?? 0)
                    );
                  }, 0);
                  const groupTarget = activeGroup.goalMinutes * activeGroup.members.length;
                  const pct =
                    groupTarget > 0 ? Math.min(100, Math.round((sharedTotal / groupTarget) * 100)) : 0;
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">
                          Shared {activeGroup.goalType === 'daily' ? 'Daily' : 'Weekly'} Goal
                        </span>
                        <span className="font-mono-tabular text-[var(--text-secondary)]">
                          {formatDurationMinutes(sharedTotal)} shared /{' '}
                          {formatDurationMinutes(groupTarget)} circle target ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-stone)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent-sage)] transition-[width] duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* My Privacy Controls in This Group (flattened hairline section) */}
                {(() => {
                  const me = activeGroup.members.find((m) => m.isCurrentUser);
                  if (!me) return null;
                  return (
                    <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Your Sharing Preferences for This Group
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[var(--text-secondary)]">
                        <label
                          htmlFor={`grp-share-status-${activeGroup.id}`}
                          className="flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <span>Share current study status</span>
                          <ToggleSwitch
                            id={`grp-share-status-${activeGroup.id}`}
                            checked={me.shareStatus}
                            onChange={(checked) =>
                              updateMyGroupPrivacy(activeGroup.id, {
                                shareStatus: checked,
                              })
                            }
                            ariaLabel="Share current study status"
                          />
                        </label>
                        <label
                          htmlFor={`grp-share-duration-${activeGroup.id}`}
                          className="flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <span>Share today&apos;s study duration</span>
                          <ToggleSwitch
                            id={`grp-share-duration-${activeGroup.id}`}
                            checked={me.shareDuration}
                            onChange={(checked) =>
                              updateMyGroupPrivacy(activeGroup.id, {
                                shareDuration: checked,
                              })
                            }
                            ariaLabel="Share today's study duration"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })()}

                {/* Members List */}
                <div>
                  <h3 className="text-xs font-medium text-[var(--text-muted)] pb-2 border-b border-[var(--border-hairline)]">
                    Members ({activeGroup.members.length})
                  </h3>
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {activeGroup.members.map((member) => {
                      const amIAdmin = activeGroup.members.some(
                        (m) => m.isCurrentUser && m.role === 'admin'
                      );
                      return (
                        <div
                          key={member.id}
                          className="py-3 flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {member.name}
                              {member.isCurrentUser ? ' (You)' : ''}
                              <span className="ml-2 text-xs font-normal text-[var(--text-muted)]">
                                {member.role === 'admin' ? 'Admin' : 'Member'}
                              </span>
                            </p>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {member.shareStatus
                                ? `${member.currentStatus}${
                                    member.currentSubjectLabel
                                      ? ` · ${member.currentSubjectLabel}`
                                      : ''
                                  }`
                                : 'Status kept private'}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                              {member.shareDuration
                                ? `${formatDurationMinutes(
                                    member.isCurrentUser
                                      ? myTodayMinutes
                                      : member.todayStudiedMinutes ?? 0
                                  )} today`
                                : 'Duration private'}
                            </span>

                            {amIAdmin && !member.isCurrentUser && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmRemove({
                                    groupId: activeGroup.id,
                                    memberId: member.id,
                                    name: member.name,
                                  })
                                }
                                aria-label={`Remove ${member.name}`}
                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Circle Leaderboard */}
              {(() => {
                const getMemberMinutes = (m: (typeof activeGroup.members)[number]): number => {
                  if (m.isCurrentUser) {
                    return leaderboardPeriod === 'today' ? myTodayMinutes : myWeeklyMinutes;
                  }
                  return leaderboardPeriod === 'today'
                    ? m.todayStudiedMinutes ?? 0
                    : m.weeklyStudiedMinutes ?? 0;
                };

                const rankedMembers = activeGroup.members
                  .filter((m) => m.shareDuration)
                  .map((m) => ({ member: m, minutes: getMemberMinutes(m) }))
                  .sort((a, b) => {
                    if (b.minutes !== a.minutes) return b.minutes - a.minutes;
                    if (a.member.isCurrentUser !== b.member.isCurrentUser) {
                      return a.member.isCurrentUser ? -1 : 1;
                    }
                    return a.member.name.localeCompare(b.member.name);
                  });

                const privateMembers = activeGroup.members.filter((m) => !m.shareDuration);
                const myEntry = activeGroup.members.find((m) => m.isCurrentUser);
                const leaderMinutes = rankedMembers[0]?.minutes ?? 0;

                return (
                  <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                      <div>
                        <h3 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
                          Circle Leaderboard
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          Ranked by shared study time · Respects member privacy
                        </p>
                      </div>

                      <div
                        role="tablist"
                        aria-label="Leaderboard timeframe"
                        className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--bg-stone)] self-start sm:self-auto"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={leaderboardPeriod === 'today'}
                          onClick={() => setLeaderboardPeriod('today')}
                          className={`px-3 py-1 min-h-[32px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                            leaderboardPeriod === 'today'
                              ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={leaderboardPeriod === 'weekly'}
                          onClick={() => setLeaderboardPeriod('weekly')}
                          className={`px-3 py-1 min-h-[32px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                            leaderboardPeriod === 'weekly'
                              ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          This Week
                        </button>
                      </div>
                    </div>

                    {rankedMembers.length === 0 ? (
                      <p className="py-4 text-xs text-[var(--text-secondary)]">
                        No members are sharing study duration in this circle yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border-hairline)]">
                        {rankedMembers.map(({ member, minutes }, idx) => {
                          const rank = idx + 1;
                          const isTop = rank === 1 && minutes > 0;
                          const barWidthPct =
                            leaderMinutes > 0
                              ? Math.max(minutes > 0 ? 6 : 0, Math.round((minutes / leaderMinutes) * 100))
                              : 0;

                          return (
                            <div
                              key={member.id}
                              className={`py-3 flex items-center gap-4 ${
                                member.isCurrentUser ? 'bg-[var(--accent-sage-soft)]/35 -mx-2 px-2 rounded-md' : ''
                              }`}
                            >
                              <span
                                className={`font-mono-tabular text-xs w-6 shrink-0 ${
                                  isTop
                                    ? 'text-[var(--accent-sage-deep)] font-semibold'
                                    : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {String(rank).padStart(2, '0')}
                              </span>

                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex items-baseline justify-between gap-3">
                                  <div className="flex items-baseline gap-2 min-w-0">
                                    <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                                      {member.name}
                                      {member.isCurrentUser ? ' (You)' : ''}
                                    </span>
                                    {member.shareStatus && member.currentStatus !== 'Private' && (
                                      <span className="text-[11px] text-[var(--text-muted)] truncate hidden sm:inline">
                                        {member.currentStatus}
                                        {member.currentSubjectLabel
                                          ? ` · ${member.currentSubjectLabel}`
                                          : ''}
                                      </span>
                                    )}
                                  </div>

                                  <span
                                    className={`font-mono-tabular text-xs shrink-0 ${
                                      isTop
                                        ? 'text-[var(--text-primary)] font-medium'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {formatDurationMinutes(minutes)}
                                  </span>
                                </div>

                                <div className="h-1.5 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-[width] duration-300 ${
                                      isTop
                                        ? 'bg-[var(--accent-sage)]'
                                        : 'bg-[var(--border-strong)]'
                                    }`}
                                    style={{ width: `${barWidthPct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {myEntry && !myEntry.shareDuration && (
                      <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <span className="text-[var(--text-secondary)]">
                          Your study hours are private ({formatDurationMinutes(leaderboardPeriod === 'today' ? myTodayMinutes : myWeeklyMinutes)} logged). Share duration to appear on the board.
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            updateMyGroupPrivacy(activeGroup.id, { shareDuration: true })
                          }
                        >
                          Share Hours
                        </Button>
                      </div>
                    )}

                    {privateMembers.some((m) => !m.isCurrentUser) && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Unranked (duration kept private):{' '}
                        {privateMembers
                          .filter((m) => !m.isCurrentUser)
                          .map((m) => m.name)
                          .join(', ')}
                      </p>
                    )}
                  </section>
                );
              })()}

              {/* Group Activity (Open-Canvas) */}
              <section className="pt-1">
                <h3 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)] pb-3 border-b border-[var(--border-hairline)]">
                  Recent Group Activity
                </h3>
                {activeGroup.recentActivity.length === 0 ? (
                  <p className="py-5 text-sm text-[var(--text-secondary)]">
                    No recent activity shared yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {activeGroup.recentActivity.map((act) => (
                      <div
                        key={act.id}
                        className="py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">
                            {act.memberName}
                          </span>{' '}
                          <span className="text-[var(--text-secondary)]">{act.summary}</span>
                        </div>
                        <span className="font-mono-tabular text-xs text-[var(--text-muted)] shrink-0">
                          {formatClockTime(act.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* Create Group Modal */}
      <CreateGroupModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={async (payload) => {
          const created = await createStudyGroup(payload);
          setSelectedGroupId(created.id);
        }}
      />

      {/* Join Group Modal */}
      <JoinGroupModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoin={(code) => joinStudyGroupByCode(code)}
      />

      <ConfirmDialog
        open={Boolean(confirmLeave)}
        onClose={() => setConfirmLeave(null)}
        onConfirm={() => {
          if (confirmLeave) leaveStudyGroup(confirmLeave.id);
        }}
        title="Leave Study Group"
        description={`Leave "${confirmLeave?.name}"? You can rejoin later with its invitation code.`}
        confirmLabel="Leave Group"
      />

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        onClose={() => setConfirmRemove(null)}
        onConfirm={() => {
          if (confirmRemove) {
            removeGroupMember(confirmRemove.groupId, confirmRemove.memberId);
          }
        }}
        title="Remove Member"
        description={`Remove ${confirmRemove?.name} from this study group?`}
        confirmLabel="Remove Member"
      />
    </div>
  );
};

const CreateGroupModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    description: string;
    goalType: 'daily' | 'weekly';
    goalMinutes: number;
  }) => Promise<void>;
}> = ({ open, onClose, onCreate }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [goalType, setGoalType] = useState<'daily' | 'weekly'>('daily');
  const [goalMinutes, setGoalMinutes] = useState(180);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!name.trim()) {
      setError('Enter a group name.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim() || 'Private peer study circle.',
        goalType,
        goalMinutes: Math.max(30, goalMinutes),
      });
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create Study Group">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="grp-name">Group Name</FieldLabel>
          <input
            id="grp-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Mid-Sem Exam Prep Circle"
            className={inputBaseClass}
          />
        </div>
        <div>
          <FieldLabel htmlFor="grp-desc">Description</FieldLabel>
          <textarea
            id="grp-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What are you working on together?"
            className={inputBaseClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="grp-goal-type">Goal Cadence</FieldLabel>
            <select
              id="grp-goal-type"
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as 'daily' | 'weekly')}
              className={inputBaseClass}
            >
              <option value="daily">Daily target</option>
              <option value="weekly">Weekly target</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="grp-goal-mins">Target per Member (min)</FieldLabel>
            <input
              id="grp-goal-mins"
              type="number"
              min={30}
              max={2400}
              step={30}
              value={goalMinutes}
              onChange={(e) => setGoalMinutes(Number(e.target.value))}
              className={`${inputBaseClass} font-mono-tabular`}
            />
          </div>
        </div>
        {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}
        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Group'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

const JoinGroupModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onJoin: (code: string) => Promise<{ ok: boolean; message: string }>;
}> = ({ open, onClose, onJoin }) => {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await onJoin(code);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setCode('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join study group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Join Study Group"
      subtitle="Enter an invitation code shared by a classmate."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="join-code">Invitation Code</FieldLabel>
          <input
            id="join-code"
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError('');
            }}
            placeholder="e.g., MRG-210G"
            className={`${inputBaseClass} font-mono-tabular uppercase`}
          />
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Demonstration group code available to test:{' '}
            <button
              type="button"
              onClick={() => setCode('MRG-210G')}
              className="font-mono-tabular underline text-[var(--text-secondary)] cursor-pointer"
            >
              MRG-210G
            </button>
          </p>
        </div>
        {error && (
          <p className="text-xs text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2 flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Joining...' : 'Join Group'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
