import React, { useMemo, useState } from 'react';
import { ArrowRight, Play, ShieldCheck } from 'lucide-react';
import { useMargin } from '../../context/MarginContext';
import { SCHOLAR_RANKS, StampDifficulty, StampMotif } from '../../services/rewardsEngine';
import { formatDisplayDate, formatDurationMinutes } from '../../utils/marginUtils';
import { Button, PageHeader } from '../ui/Primitives';

type StampFilter = 'all' | 'earned' | 'locked';
type DifficultyFilter = 'all' | StampDifficulty;
type CollectionPeriod = 'weekly' | 'monthly' | 'allTime';

const DIFFICULTY_META: Record<
  StampDifficulty,
  { label: string; textClass: string; barClass: string }
> = {
  easy: {
    label: 'Easy',
    textClass: 'text-[var(--accent-sage-deep)]',
    barClass: 'bg-[var(--accent-sage)]',
  },
  medium: {
    label: 'Medium',
    textClass: 'text-[#73643B] dark:text-[#E4DAC0]',
    barClass: 'bg-[#C5B78E] dark:bg-[#D4C8A8]',
  },
  hard: {
    label: 'Hard',
    textClass: 'text-[var(--status-danger)]',
    barClass: 'bg-[var(--status-danger)]',
  },
};

const BotanicalIllustration: React.FC<{ stageIndex: number }> = ({ stageIndex }) => {
  return (
    <svg
      viewBox="0 0 240 200"
      role="img"
      aria-label={`Weekly botanical growth stage ${stageIndex + 1} of 5`}
      className="w-full max-w-[230px] h-auto mx-auto select-none"
    >
      {/* Subtle ground & soft background halo */}
      <circle
        cx="120"
        cy="92"
        r="74"
        fill="var(--accent-sage-soft)"
        opacity={stageIndex >= 4 ? 0.9 : 0.45}
      />

      {/* Clay pot */}
      <path
        d="M84 142 L156 142 L146 184 L94 184 Z"
        fill="var(--accent-clay-soft)"
        stroke="var(--accent-clay-deep)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="78"
        y="134"
        width="84"
        height="10"
        rx="2"
        fill="var(--bg-surface)"
        stroke="var(--accent-clay-deep)"
        strokeWidth="1.5"
      />

      {/* Soil curve */}
      <path
        d="M88 134 Q120 128 152 134"
        fill="none"
        stroke="var(--text-muted)"
        strokeWidth="1.2"
      />

      {/* Stage 0: Dormant seed */}
      {stageIndex === 0 && (
        <g>
          <ellipse
            cx="120"
            cy="128"
            rx="7"
            ry="4.5"
            fill="var(--accent-oat)"
            stroke="var(--text-secondary)"
            strokeWidth="1.3"
          />
          <path
            d="M120 123 Q123 117 127 115"
            fill="none"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Stage 1+: Main stem */}
      {stageIndex >= 1 && (
        <path
          d={
            stageIndex === 1
              ? 'M120 134 Q119 116 121 102'
              : stageIndex === 2
                ? 'M120 134 Q117 104 121 76'
                : 'M120 134 Q116 94 120 46'
          }
          fill="none"
          stroke="var(--accent-sage-deep)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      {/* Stage 1+: Lower sprout leaves */}
      {stageIndex >= 1 && (
        <g>
          <path
            d="M120 112 Q104 106 99 96 Q113 96 120 109"
            fill="var(--accent-sage-soft)"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M120 109 Q136 102 141 92 Q127 93 120 106"
            fill="var(--accent-sage-soft)"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Stage 2+: Mid stem leaves */}
      {stageIndex >= 2 && (
        <g>
          <path
            d="M119 88 Q97 82 90 68 Q108 69 119 84"
            fill="var(--accent-sage)"
            fillOpacity="0.35"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M120 82 Q142 74 148 61 Q130 63 120 78"
            fill="var(--accent-sage)"
            fillOpacity="0.35"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Stage 3+: Side branches & buds */}
      {stageIndex >= 3 && (
        <g>
          <path
            d="M119 64 Q102 52 94 42"
            fill="none"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M120 58 Q138 46 146 38"
            fill="none"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M118 62 Q103 58 98 48 Q111 49 118 59"
            fill="var(--accent-sage)"
            fillOpacity="0.45"
            stroke="var(--accent-sage-deep)"
            strokeWidth="1.3"
          />
          {stageIndex === 3 && (
            <>
              <ellipse
                cx="93"
                cy="39"
                rx="4.5"
                ry="6"
                transform="rotate(-25 93 39)"
                fill="var(--accent-clay)"
                stroke="var(--accent-clay-deep)"
                strokeWidth="1.3"
              />
              <ellipse
                cx="147"
                cy="35"
                rx="4.5"
                ry="6"
                transform="rotate(28 147 35)"
                fill="var(--accent-clay)"
                stroke="var(--accent-clay-deep)"
                strokeWidth="1.3"
              />
              <ellipse
                cx="120"
                cy="41"
                rx="5"
                ry="7"
                fill="var(--accent-oat)"
                stroke="var(--accent-oat-deep)"
                strokeWidth="1.3"
              />
            </>
          )}
        </g>
      )}

      {/* Stage 4: Full Bloom */}
      {stageIndex >= 4 && (
        <g>
          {/* Center blossom */}
          <g transform="translate(120, 40)">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-9"
                rx="4.5"
                ry="8"
                transform={`rotate(${deg})`}
                fill="var(--accent-clay-soft)"
                stroke="var(--accent-clay-deep)"
                strokeWidth="1.3"
              />
            ))}
            <circle
              cx="0"
              cy="0"
              r="4.5"
              fill="var(--accent-oat)"
              stroke="var(--accent-oat-deep)"
              strokeWidth="1.3"
            />
          </g>

          {/* Left blossom */}
          <g transform="translate(92, 40)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-6"
                rx="3.2"
                ry="5.5"
                transform={`rotate(${deg})`}
                fill="var(--accent-oat-soft)"
                stroke="var(--accent-oat-deep)"
                strokeWidth="1.2"
              />
            ))}
            <circle cx="0" cy="0" r="3" fill="var(--accent-clay)" />
          </g>

          {/* Right blossom */}
          <g transform="translate(148, 36)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-6"
                rx="3.2"
                ry="5.5"
                transform={`rotate(${deg})`}
                fill="var(--accent-oat-soft)"
                stroke="var(--accent-oat-deep)"
                strokeWidth="1.2"
              />
            ))}
            <circle cx="0" cy="0" r="3" fill="var(--accent-clay)" />
          </g>
        </g>
      )}
    </svg>
  );
};

const StampSealSVG: React.FC<{ motif: StampMotif; unlocked: boolean }> = ({
  motif,
  unlocked,
}) => {
  const stroke = unlocked ? 'var(--accent-sage-deep)' : 'var(--text-muted)';
  const ringBg = unlocked ? 'var(--accent-sage-soft)' : 'transparent';

  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`w-14 h-14 shrink-0 transition-transform duration-200 ${
        unlocked ? '-rotate-3' : 'opacity-45'
      }`}
    >
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={ringBg}
        stroke={stroke}
        strokeWidth="1.6"
        strokeDasharray={unlocked ? undefined : '3 3'}
      />
      <circle
        cx="32"
        cy="32"
        r="23"
        fill="none"
        stroke={stroke}
        strokeWidth="0.9"
        strokeDasharray={unlocked ? undefined : '2 3'}
      />

      {motif === 'quill' && (
        <path
          d="M22 42 L26 30 Q33 20 42 19 Q41 28 31 35 Z M20 44 L25 39"
          fill="none"
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {motif === 'hourglass' && (
        <path
          d="M23 20 H41 M23 44 H41 M25 20 Q25 30 32 32 Q39 30 39 20 M25 44 Q25 34 32 32 Q39 34 39 44"
          fill="none"
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {motif === 'crescent' && (
        <path
          d="M36 20 A12 12 0 1 0 44 38 A9.5 9.5 0 1 1 36 20 Z"
          fill="none"
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {motif === 'sun' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <circle cx="32" cy="32" r="6.5" />
          <path d="M32 19 V22 M32 42 V45 M19 32 H22 M42 32 H45 M23 23 L25 25 M39 39 L41 41 M41 23 L39 25 M25 39 L23 41" />
        </g>
      )}
      {motif === 'target' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none">
          <circle cx="32" cy="32" r="11" />
          <circle cx="32" cy="32" r="5.5" />
          <circle cx="32" cy="32" r="1.5" fill={stroke} />
        </g>
      )}
      {motif === 'thread' && (
        <path
          d="M20 38 Q26 24 32 32 T44 26"
          fill="none"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
      {motif === 'ribbon' && (
        <path
          d="M24 20 H40 V44 L32 38 L24 44 Z"
          fill="none"
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {motif === 'check' && (
        <path
          d="M22 33 L29 40 L42 25"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {motif === 'calendar' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="21" y="23" width="22" height="19" rx="2" />
          <path d="M21 29 H43 M27 20 V24 M37 20 V24 M27 34 H31 M34 34 H37" />
        </g>
      )}
      {motif === 'book' && (
        <path
          d="M21 23 Q26.5 21 32 24 Q37.5 21 43 23 V41 Q37.5 39 32 42 Q26.5 39 21 41 Z M32 24 V42"
          fill="none"
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {motif === 'compass' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
          <circle cx="32" cy="32" r="11" />
          <path d="M35.5 28.5 L33.5 33.5 L28.5 35.5 L30.5 30.5 Z" />
        </g>
      )}
      {motif === 'prism' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
          <path d="M32 20 L43 39 H21 Z" />
          <path d="M32 20 V39" />
        </g>
      )}
      {motif === 'bell' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 37 H40 L38 34 V29 A6 6 0 0 0 26 29 V34 Z" />
          <path d="M29.5 40 A2.5 2.5 0 0 0 34.5 40" />
        </g>
      )}
      {motif === 'folio' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="22" y="20" width="20" height="24" rx="2" />
          <path d="M26 27 H38 M26 32 H38 M26 37 H34" />
        </g>
      )}
      {motif === 'circle' && (
        <g stroke={stroke} strokeWidth="1.5" fill="none">
          <circle cx="27" cy="30" r="5.5" />
          <circle cx="37" cy="30" r="5.5" />
          <circle cx="32" cy="37" r="5.5" />
        </g>
      )}
    </svg>
  );
};

export const RewardsView: React.FC = () => {
  const { rewardsSnapshot, applyRestPass, setActiveNav } = useMargin();
  const [stampFilter, setStampFilter] = useState<StampFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
  const [collectionPeriod, setCollectionPeriod] = useState<CollectionPeriod>('weekly');

  const { xp, streaks, botanical, stamps, unlockedStampCount, stampCollection } = rewardsSnapshot;

  const filteredStamps = useMemo(() => {
    return stamps.filter((s) => {
      if (stampFilter === 'earned' && !s.unlocked) return false;
      if (stampFilter === 'locked' && s.unlocked) return false;
      if (difficultyFilter !== 'all' && s.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [stamps, stampFilter, difficultyFilter]);

  const activeCollection = stampCollection[collectionPeriod];

  const stageNames = ['Seedling', 'Sprout', 'Stem', 'Budding', 'Bloom'];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${xp.currentRank.name} · ${unlockedStampCount}/${stamps.length} stamps`}
        title="Merits"
        actions={
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {xp.total.toLocaleString()} XP total
          </span>
        }
      />

      {/* Top Pair: (1) Focus XP & Scholar Rank  |  (2) Study Streaks & Rest Passes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 1. Focus XP & Scholar Ranks */}
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Scholar Rank</p>
                <h2 className="mt-1 font-serif-editorial text-2xl text-[var(--text-primary)]">
                  {xp.currentRank.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {xp.currentRank.subtitle}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="font-mono-tabular text-2xl font-medium text-[var(--text-primary)]">
                  {xp.total.toLocaleString()} XP
                </p>
                <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  {xp.nextRank
                    ? `${(xp.nextRank.minXp - xp.total).toLocaleString()} XP to ${xp.nextRank.name}`
                    : 'Highest rank achieved'}
                </p>
              </div>
            </div>

            <div>
              <div className="h-2 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent-sage)] transition-[width] duration-300"
                  style={{ width: `${xp.rankProgressPct}%` }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                {SCHOLAR_RANKS.map((rank) => {
                  const reached = xp.total >= rank.minXp;
                  const isCurrent = rank.name === xp.currentRank.name;
                  return (
                    <span
                      key={rank.name}
                      className={
                        isCurrent
                          ? 'text-[var(--text-primary)] font-medium'
                          : reached
                            ? 'text-[var(--accent-sage-deep)]'
                            : 'text-[var(--text-muted)]'
                      }
                    >
                      {rank.name}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4 border-t border-[var(--border-hairline)]">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Study (1/min)</p>
              <p className="mt-0.5 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                +{xp.fromStudyMinutes.toLocaleString()} XP
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Tasks (25 ea)</p>
              <p className="mt-0.5 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                +{xp.fromTasks.toLocaleString()} XP
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Chapters (40 ea)</p>
              <p className="mt-0.5 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                +{xp.fromChapters.toLocaleString()} XP
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Blocks (20 ea)</p>
              <p className="mt-0.5 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                +{xp.fromTimetable.toLocaleString()} XP
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Exams (60 ea)</p>
              <p className="mt-0.5 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                +{xp.fromExams.toLocaleString()} XP
              </p>
            </div>
          </div>
        </section>

        {/* 2. Study Streaks & Earned Rest Passes */}
        <section className="lg:col-span-5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Current Streak</p>
                <p className="mt-1 font-mono-tabular text-3xl font-medium text-[var(--text-primary)]">
                  {streaks.currentStreak} {streaks.currentStreak === 1 ? 'day' : 'days'}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {streaks.studiedToday
                    ? 'Today’s focus session is logged.'
                    : 'Log a study session today to extend your streak.'}
                </p>
              </div>
              <div className="text-right font-mono-tabular">
                <p className="text-[11px] text-[var(--text-muted)]">Best</p>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {streaks.longestStreak}d
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-sage-deep)]" />
                  <span>Rest Passes</span>
                </span>
                <span className="font-mono-tabular text-[var(--text-primary)]">
                  {streaks.availableRestPasses} available
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Earn 1 Rest Pass for every 5 study days ({streaks.daysUntilNextPass} more{' '}
                {streaks.daysUntilNextPass === 1 ? 'day' : 'days'} until your next pass). Use a
                pass to bridge a missed day without resetting your streak.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {streaks.totalActiveDays} total study days · {streaks.usedRestPasses} passes used
            </span>

            {streaks.canBridgeYesterday ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => applyRestPass(streaks.yesterdayISO)}
              >
                Bridge {formatDisplayDate(streaks.yesterdayISO)}
              </Button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveNav('timer')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-sage-deep)] hover:underline cursor-pointer"
              >
                <span>Open Timer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>
      </div>

      {/* 3. Weekly Botanical Specimen (Separate Full-Width Visual Section) */}
      <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 py-2">
            <BotanicalIllustration stageIndex={botanical.stageIndex} />
          </div>

          <div className="md:col-span-7 space-y-5">
            <div className="pb-4 border-b border-[var(--border-hairline)]">
              <p className="text-xs text-[var(--text-muted)]">
                Weekly Study Specimen · Stage {botanical.stageIndex + 1} of 5
              </p>
              <h2 className="mt-1 font-serif-editorial text-2xl text-[var(--text-primary)]">
                {botanical.stageName}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {botanical.stageDescription}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">
                  This week&apos;s focus time (target: 5 × daily goal)
                </span>
                <span className="font-mono-tabular text-[var(--text-primary)]">
                  {formatDurationMinutes(botanical.weeklyMinutes)} /{' '}
                  {formatDurationMinutes(botanical.weeklyTargetMinutes)} ({botanical.progressPct}%)
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent-sage)] transition-[width] duration-300"
                  style={{ width: `${botanical.progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[var(--text-muted)] pt-1">
                {stageNames.map((label, idx) => (
                  <span
                    key={label}
                    className={
                      idx <= botanical.stageIndex
                        ? 'text-[var(--accent-sage-deep)] font-medium'
                        : ''
                    }
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setActiveNav('timer')}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Grow With a Focus Session</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Study Stamps Collection (Separate Ink-Seal Grid) */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
              Study Stamps
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Ink seals across Easy, Medium, and Hard tiers—tracked weekly and monthly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <div
              role="tablist"
              aria-label="Filter study stamps by status"
              className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--bg-stone)]"
            >
              {(
                [
                  { id: 'all', label: `All (${stamps.length})` },
                  { id: 'earned', label: `Earned (${unlockedStampCount})` },
                  { id: 'locked', label: `Locked (${stamps.length - unlockedStampCount})` },
                ] as { id: StampFilter; label: string }[]
              ).map((tab) => {
                const active = stampFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStampFilter(tab.id)}
                    className={`px-3 py-1.5 min-h-[32px] rounded border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              role="tablist"
              aria-label="Filter study stamps by difficulty"
              className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--bg-stone)]"
            >
              {(
                [
                  { id: 'all', label: 'All Levels' },
                  { id: 'easy', label: 'Easy' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'hard', label: 'Hard' },
                ] as { id: DifficultyFilter; label: string }[]
              ).map((lvl) => {
                const active = difficultyFilter === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDifficultyFilter(lvl.id)}
                    className={`px-2.5 py-1.5 min-h-[32px] rounded border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Weekly / Monthly Collection Breakdown by Difficulty */}
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Collected by Difficulty
              </p>
              <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                {activeCollection.total} of {stamps.length} collected{' '}
                {collectionPeriod === 'weekly'
                  ? 'this week'
                  : collectionPeriod === 'monthly'
                    ? 'this month'
                    : 'overall'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Collection period"
              className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--bg-stone)] self-start sm:self-auto"
            >
              {(
                [
                  { id: 'weekly', label: `This Week (${stampCollection.weekly.total})` },
                  { id: 'monthly', label: `This Month (${stampCollection.monthly.total})` },
                  { id: 'allTime', label: `All Time (${stampCollection.allTime.total})` },
                ] as { id: CollectionPeriod; label: string }[]
              ).map((period) => {
                const active = collectionPeriod === period.id;
                return (
                  <button
                    key={period.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCollectionPeriod(period.id)}
                    className={`px-3 py-1 min-h-[32px] rounded border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {period.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(['easy', 'medium', 'hard'] as StampDifficulty[]).map((level) => {
              const meta = DIFFICULTY_META[level];
              const collected = activeCollection[level];
              const totalInTier = stampCollection.totalsByDifficulty[level];
              const pct = totalInTier > 0 ? Math.round((collected / totalInTier) * 100) : 0;
              const isSelectedFilter = difficultyFilter === level;

              return (
                <button
                  key={level}
                  type="button"
                  onClick={() =>
                    setDifficultyFilter((prev) => (prev === level ? 'all' : level))
                  }
                  className={`text-left rounded-md border p-3.5 space-y-2 transition-colors cursor-pointer ${
                    isSelectedFilter
                      ? 'border-[var(--border-strong)] bg-[var(--bg-hover)]/45'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-hover)]/35'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`text-xs font-medium ${meta.textClass}`}>
                      {meta.label}
                    </span>
                    <span className="font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                      {collected}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        {' '}
                        / {totalInTier}
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-stone)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${meta.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {filteredStamps.length === 0 ? (
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              No stamps match the selected filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStamps.map((stamp) => {
              const diffMeta = DIFFICULTY_META[stamp.difficulty];
              return (
                <article
                  key={stamp.id}
                  className={`rounded-lg border p-5 flex items-center gap-4 transition-colors ${
                    stamp.unlocked
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/55'
                  }`}
                >
                  <StampSealSVG motif={stamp.motif} unlocked={stamp.unlocked} />

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold truncate ${
                          stamp.unlocked
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {stamp.title}
                      </h3>
                      <span
                        className={`font-mono-tabular text-[11px] shrink-0 ${
                          stamp.unlocked
                            ? 'text-[var(--accent-sage-deep)] font-medium'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {stamp.progressLabel}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {stamp.criteria}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span className={`font-medium ${diffMeta.textClass}`}>
                        {diffMeta.label}
                      </span>
                      {stamp.unlocked && stamp.earnedDateISO && (
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          {formatDisplayDate(stamp.earnedDateISO)}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
