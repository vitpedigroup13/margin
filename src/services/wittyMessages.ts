export type MomentEventKind =
  | 'session_completed'
  | 'session_logged'
  | 'break_completed'
  | 'task_completed'
  | 'chapter_completed'
  | 'timetable_completed'
  | 'group_created'
  | 'group_joined'
  | 'subject_added'
  | 'exam_added'
  | 'exam_ready'
  | 'rest_pass_used';

export interface MomentContext {
  firstName: string;
  subjectName?: string;
  durationMinutes?: number;
  taskTitle?: string;
  wasOverdue?: boolean;
  priority?: 'low' | 'medium' | 'high';
  chapterTitle?: string;
  completedCount?: number;
  totalChapters?: number;
  sessionTitle?: string;
  groupName?: string;
  examName?: string;
  daysLeft?: number;
  goalMetToday?: boolean;
  hour?: number;
}

export interface EncouragingMoment {
  id: string;
  kind: MomentEventKind;
  kicker: string;
  headline: string;
  message: string;
  tone: 'sage' | 'clay' | 'oat' | 'lavender';
  actionLabel?: string;
  onAction?: () => void;
}

interface MessageTemplate {
  key: string;
  headline: string;
  message: string;
}

const STORAGE_KEY = 'margin_witty_seen_keys_v1';

let shownKeysCache: Set<string> | null = null;
let lastKeyShown: string | null = null;

function loadShownKeys(): Set<string> {
  if (shownKeysCache) return shownKeysCache;
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        shownKeysCache = new Set(parsed.filter((item): item is string => typeof item === 'string'));
        return shownKeysCache;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  shownKeysCache = new Set<string>();
  return shownKeysCache;
}

function saveShownKeys(keys: Set<string>): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(keys)));
    }
  } catch {
    // Ignore storage write errors
  }
}

export function resetWittyMessageHistory(): void {
  shownKeysCache = new Set<string>();
  lastKeyShown = null;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage clear errors
  }
}

function pickUniqueTemplate(pool: MessageTemplate[]): MessageTemplate {
  if (pool.length === 1) {
    lastKeyShown = pool[0].key;
    return pool[0];
  }

  const shown = loadShownKeys();
  let available = pool.filter((item) => !shown.has(item.key));

  // Once every message in this deck has been shown, retire only this deck's cycle
  // while still preventing the exact last-shown message from appearing back-to-back.
  if (available.length === 0) {
    for (const item of pool) {
      shown.delete(item.key);
    }
    available = pool.filter((item) => item.key !== lastKeyShown);
    if (available.length === 0) {
      available = pool;
    }
  }

  const picked = available[Math.floor(Math.random() * available.length)];
  shown.add(picked.key);
  lastKeyShown = picked.key;
  saveShownKeys(shown);
  return picked;
}

export function buildEncouragingMoment(
  kind: MomentEventKind,
  ctx: MomentContext,
  action?: { actionLabel: string; onAction: () => void }
): Omit<EncouragingMoment, 'id'> {
  const name = ctx.firstName.trim() || 'friend';
  const subj = ctx.subjectName?.trim() || 'your studies';
  const mins = Math.max(1, Math.round(ctx.durationMinutes ?? 25));
  const hour = ctx.hour ?? new Date().getHours();
  const isLateNight = hour >= 22 || hour < 5;
  const isEarlyMorning = hour >= 5 && hour < 9;

  switch (kind) {
    case 'session_completed': {
      const pool: MessageTemplate[] = [];

      if (ctx.goalMetToday) {
        pool.push(
          {
            key: 'sess_goal_1',
            headline: `Daily target cleared, ${name}.`,
            message: `That ${mins}m block on ${subj} just pushed you past today's goal. Anything else today is pure bonus credit.`,
          },
          {
            key: 'sess_goal_2',
            headline: `Quota met, conscience clear.`,
            message: `Those ${mins} minutes on ${subj} tipped today over the finish line. Close the notebook guilt-free whenever you want.`,
          }
        );
      }

      if (isLateNight) {
        pool.push(
          {
            key: 'sess_night_1',
            headline: `Late-night scholar shift.`,
            message: `${mins} minutes of ${subj} while half the world is doomscrolling. Drink some water and call that a win, ${name}.`,
          },
          {
            key: 'sess_night_2',
            headline: `Midnight oil, well spent.`,
            message: `${mins}m on ${subj} logged after hours. Your future self walking into the exam room sends their thanks.`,
          },
          {
            key: 'sess_night_3',
            headline: `Quiet hours pay interest.`,
            message: `Wrapping up ${mins} minutes of ${subj} this late takes real grit, ${name}. Now go get actual sleep.`,
          }
        );
      } else if (isEarlyMorning) {
        pool.push(
          {
            key: 'sess_am_1',
            headline: `Ahead of the alarm clock.`,
            message: `${mins}m of ${subj} done before the day has properly started. Quietly formidable, ${name}.`,
          },
          {
            key: 'sess_am_2',
            headline: `First-hour advantage.`,
            message: `Knocking out ${mins}m of ${subj} this early leaves the rest of the day feeling strangely generous.`,
          },
          {
            key: 'sess_am_3',
            headline: `Before the coffee even cooled.`,
            message: `${mins} minutes of ${subj} already banked, ${name}. Most people are still negotiating with snooze.`,
          }
        );
      }

      if (mins >= 45) {
        pool.push(
          {
            key: 'sess_deep_1',
            headline: `Serious deep-work stamina.`,
            message: `${mins} unbroken minutes on ${subj}. Attention spans like that are rarer than an empty library desk.`,
          },
          {
            key: 'sess_deep_2',
            headline: `Locked in and delivered.`,
            message: `${mins} minutes of ${subj} in the bank. Unclench your jaw and stretch your shoulders, ${name}.`,
          },
          {
            key: 'sess_deep_3',
            headline: `Long-haul focus.`,
            message: `Sitting through ${mins} straight minutes of ${subj} is no joke. That's where real comprehension actually settles in.`,
          }
        );
      } else if (mins < 20) {
        pool.push(
          {
            key: 'sess_short_1',
            headline: `Small sprint, real traction.`,
            message: `${mins} minutes of ${subj} still beats zero minutes by a mile. Momentum loves a starter spark.`,
          },
          {
            key: 'sess_short_2',
            headline: `Quick win on the board.`,
            message: `Even a ${mins}-minute brush with ${subj} keeps the mental gears oiled, ${name}.`,
          }
        );
      }

      pool.push(
        {
          key: 'sess_gen_1',
          headline: `One solid brick laid.`,
          message: `${mins}m of ${subj} saved to your record. Not flashy—just the exact steadiness that makes finals look routine.`,
        },
        {
          key: 'sess_gen_2',
          headline: `Focus: maintained.`,
          message: `You showed up for ${mins} minutes of ${subj}, ${name}. Showing up on ordinary days is 80% of the syllabus battle.`,
        },
        {
          key: 'sess_gen_3',
          headline: `Quietly compounding.`,
          message: `${mins} minutes on ${subj} officially wrapped. Somewhere, a future version of you just exhaled.`,
        },
        {
          key: 'sess_gen_4',
          headline: `Clocked out cleanly.`,
          message: `Another ${mins}m of ${subj} in the books. No drama, no panic—just steady mileage.`,
        },
        {
          key: 'sess_gen_5',
          headline: `Margin well spent.`,
          message: `That was ${mins} honest minutes with ${subj}, ${name}. Hard to argue with a ledger like yours.`,
        }
      );

      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Session Complete',
        headline: picked.headline,
        message: picked.message,
        tone: 'sage',
      };
    }

    case 'session_logged': {
      const pool: MessageTemplate[] = [
        {
          key: 'log_1',
          headline: `Off-the-clock effort counts too.`,
          message: `Logged ${mins}m of ${subj}, ${name}. Paper notebooks and library corners deserve full credit.`,
        },
        {
          key: 'log_2',
          headline: `Paper trail of progress.`,
          message: `Added ${mins}m on ${subj}. Looking back at a full week of these is going to feel absurdly satisfying.`,
        },
        {
          key: 'log_3',
          headline: `Analog hours, digitized.`,
          message: `${mins} minutes of ${subj} safely recorded—no study effort left behind on loose scratch paper.`,
        },
        {
          key: 'log_4',
          headline: `Every minute accounted for.`,
          message: `Credited ${mins}m to ${subj}, ${name}. Honest tracking beats guessing how much you studied by a landslide.`,
        },
        {
          key: 'log_5',
          headline: `Archive updated.`,
          message: `That ${mins}-minute ${subj} session is now stitched into your study history where it belongs.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Activity Logged',
        headline: picked.headline,
        message: picked.message,
        tone: 'sage',
      };
    }

    case 'break_completed': {
      const pool: MessageTemplate[] = [
        {
          key: 'brk_1',
          headline: `Break bell.`,
          message: `Eyes rested, ${name}? Whenever you're ready, the next block is waiting—zero rush.`,
        },
        {
          key: 'brk_2',
          headline: `Rest is part of the rep.`,
          message: `Interval complete. Take one slow breath, grab a sip of water, and ease back in.`,
        },
        {
          key: 'brk_3',
          headline: `Intermission over.`,
          message: `Back from the breather, ${name}. Short pauses are what keep hour three as sharp as hour one.`,
        },
        {
          key: 'brk_4',
          headline: `Reset complete.`,
          message: `Hope you stepped away from the screen for a minute. Ready when you are for the next round.`,
        },
        {
          key: 'brk_5',
          headline: `Gentle nudge back to the desk.`,
          message: `Break time wrapped cleanly. Let's pick up right where you left the bookmark.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Break Complete',
        headline: picked.headline,
        message: picked.message,
        tone: 'clay',
      };
    }

    case 'task_completed': {
      const title = ctx.taskTitle?.trim() || 'That task';
      const pool: MessageTemplate[] = [];

      if (ctx.wasOverdue) {
        pool.push(
          {
            key: 'tsk_over_1',
            headline: `Evicted from the overdue list.`,
            message: `"${title}" tried to outlast its deadline, ${name}. Consider that chapter firmly closed.`,
          },
          {
            key: 'tsk_over_2',
            headline: `Better done than haunting you.`,
            message: `Clearing overdue "${title}" just lifted three invisible pounds off your shoulders.`,
          },
          {
            key: 'tsk_over_3',
            headline: `Late? Maybe. Finished? Definitely.`,
            message: `"${title}" is off the ledger, ${name}. Nothing beats slaying a lingering deadline.`,
          }
        );
      }

      if (ctx.priority === 'high') {
        pool.push(
          {
            key: 'tsk_high_1',
            headline: `Heavy hitter down.`,
            message: `Crossing off high-priority "${title}" for ${subj} is basically clearing a boss stage.`,
          },
          {
            key: 'tsk_high_2',
            headline: `Top priority, handled.`,
            message: `"${title}" is off the desk, ${name}. Everything else on today's list just got noticeably lighter.`,
          },
          {
            key: 'tsk_high_3',
            headline: `Main quest complete.`,
            message: `Knockout work on "${title}". Tackling the hard item first makes the rest of the afternoon look easy.`,
          }
        );
      }

      pool.push(
        {
          key: 'tsk_gen_1',
          headline: `One less open browser tab in your head.`,
          message: `"${title}" is officially checked off. That quiet click never gets old.`,
        },
        {
          key: 'tsk_gen_2',
          headline: `Clean strike-through.`,
          message: `Done with "${title}" in ${subj}, ${name}. Your to-do list just exhaled.`,
        },
        {
          key: 'tsk_gen_3',
          headline: `Checkmark diplomacy.`,
          message: `"${title}" won't be nagging you tonight. Pocket that small hit of calm.`,
        },
        {
          key: 'tsk_gen_4',
          headline: `Cleared from the desk.`,
          message: `Another loose end tied up with "${title}". Progress rarely announces itself louder than a checkmark.`,
        },
        {
          key: 'tsk_gen_5',
          headline: `Scratch one more.`,
          message: `"${title}" is wrapped, ${name}. Keep chipping away like this and nothing piles up.`,
        }
      );

      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Task Cleared',
        headline: picked.headline,
        message: picked.message,
        tone: 'sage',
        ...(action ?? {}),
      };
    }

    case 'chapter_completed': {
      const ch = ctx.chapterTitle?.trim() || 'That chapter';
      const done = ctx.completedCount ?? 1;
      const total = ctx.totalChapters ?? 1;
      const allDone = total > 0 && done >= total;

      const pool: MessageTemplate[] = allDone
        ? [
            {
              key: 'ch_all_1',
              headline: `100% syllabus coverage.`,
              message: `You just wrapped the final chapter of ${subj}, ${name}. Take a proper bow—that's rare air.`,
            },
            {
              key: 'ch_all_2',
              headline: `${subj}: cover to cover.`,
              message: `Every chapter checked off, finishing with "${ch}". Revision week just turned into a victory lap.`,
            },
            {
              key: 'ch_all_3',
              headline: `Full course mastered.`,
              message: `Zero unchecked chapters left in ${subj}, ${name}. That kind of thoroughness shows up on exam day.`,
            },
          ]
        : [
            {
              key: 'ch_1',
              headline: `Another chapter folded.`,
              message: `"${ch}" is done—${done} of ${total} chapters complete in ${subj}, ${name}.`,
            },
            {
              key: 'ch_2',
              headline: `Turning the page.`,
              message: `"${ch}" checked off (${done}/${total}). The syllabus mountain is visibly shrinking.`,
            },
            {
              key: 'ch_3',
              headline: `Solid syllabus dent.`,
              message: `Finished "${ch}" in ${subj}. Keep stacking chapters like this and finals week will feel unusually calm.`,
            },
            {
              key: 'ch_4',
              headline: `Bookmark moved forward.`,
              message: `Crossed off "${ch}" (${done}/${total} in ${subj}). Quiet consistency beats last-minute cramming every single time.`,
            },
            {
              key: 'ch_5',
              headline: `Section mastered.`,
              message: `"${ch}" is behind you now, ${name}. One clean step closer to owning the whole ${subj} syllabus.`,
            },
          ];

      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: allDone ? 'Syllabus Finished' : 'Chapter Complete',
        headline: picked.headline,
        message: picked.message,
        tone: 'oat',
      };
    }

    case 'timetable_completed': {
      const block = ctx.sessionTitle?.trim() || 'Study block';
      const pool: MessageTemplate[] = [
        {
          key: 'tt_1',
          headline: `Schedule promise kept.`,
          message: `You planned "${block}" and you actually followed through, ${name}. Past-you is nodding approvingly.`,
        },
        {
          key: 'tt_2',
          headline: `Right on cue.`,
          message: `"${block}" checked off the timetable. Turning calendar blocks into real work is a quiet superpower.`,
        },
        {
          key: 'tt_3',
          headline: `Time-block honored.`,
          message: `Most people admire their color-coded timetable and ignore it. You actually finished "${block}".`,
        },
        {
          key: 'tt_4',
          headline: `Calendar to reality.`,
          message: `"${block}" wrapped as planned, ${name}. Your schedule actually means something around here.`,
        },
        {
          key: 'tt_5',
          headline: `Block closed cleanly.`,
          message: `Finished "${block}" right off your planner. That's how busy weeks stop feeling chaotic.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Timetable Block Done',
        headline: picked.headline,
        message: picked.message,
        tone: 'sage',
      };
    }

    case 'group_created': {
      const grp = ctx.groupName?.trim() || 'your new circle';
      const pool: MessageTemplate[] = [
        {
          key: 'grp_c_1',
          headline: `Study circle open for business.`,
          message: `"${grp}" is live, ${name}. Share the invite code before your friends claim they never got the text.`,
        },
        {
          key: 'grp_c_2',
          headline: `Table reserved for focus.`,
          message: `Created "${grp}". Hard subjects feel noticeably lighter when someone else is grinding beside you.`,
        },
        {
          key: 'grp_c_3',
          headline: `Quiet company, activated.`,
          message: `"${grp}" is ready for check-ins. No noisy group chat—just steady proof that everyone showed up.`,
        },
        {
          key: 'grp_c_4',
          headline: `Accountability desk built.`,
          message: `Set up "${grp}", ${name}. Send the code out and let gentle peer pressure do its best work.`,
        },
        {
          key: 'grp_c_5',
          headline: `New study syndicate.`,
          message: `"${grp}" has a home now. Here's to shared goals and suspiciously productive afternoons.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Study Circle Created',
        headline: picked.headline,
        message: picked.message,
        tone: 'lavender',
      };
    }

    case 'group_joined': {
      const grp = ctx.groupName?.trim() || 'the circle';
      const pool: MessageTemplate[] = [
        {
          key: 'grp_j_1',
          headline: `Seat at the study table.`,
          message: `Welcome to "${grp}", ${name}. Quiet peer accountability works better than ten morning alarms.`,
        },
        {
          key: 'grp_j_2',
          headline: `You're in the circle.`,
          message: `Joined "${grp}". Time to turn shared weekly targets into real logged hours.`,
        },
        {
          key: 'grp_j_3',
          headline: `Library energy, online.`,
          message: `Pulled up a chair in "${grp}", ${name}. Nothing keeps you honest like knowing your friends can see the streak.`,
        },
        {
          key: 'grp_j_4',
          headline: `In good company.`,
          message: `Connected to "${grp}". Fewer solo spirals, more steady sessions together.`,
        },
        {
          key: 'grp_j_5',
          headline: `Roster updated.`,
          message: `You're officially part of "${grp}". Let the quiet competition begin.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Joined Study Group',
        headline: picked.headline,
        message: picked.message,
        tone: 'lavender',
      };
    }

    case 'subject_added': {
      const pool: MessageTemplate[] = [
        {
          key: 'subj_1',
          headline: `Fresh notebook energy.`,
          message: `${subj} has a clean home now, ${name}. Drop in a few chapters to give the semester shape.`,
        },
        {
          key: 'subj_2',
          headline: `New course on the desk.`,
          message: `${subj} is officially tracked. Everything feels less intimidating once it has a color and a checklist.`,
        },
        {
          key: 'subj_3',
          headline: `Tab labeled, desk cleared.`,
          message: `Added ${subj} to your lineup. Half the stress of a new class vanishes the moment you organize it.`,
        },
        {
          key: 'subj_4',
          headline: `Blank page, sharp pencil.`,
          message: `${subj} is ready for chapters, tasks, and focus logs, ${name}. Start small—even one chapter counts.`,
        },
        {
          key: 'subj_5',
          headline: `Syllabus scaffolding ready.`,
          message: `Welcome ${subj} to the roster. Future-you before midterms is already grateful you set this up early.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Subject Added',
        headline: picked.headline,
        message: picked.message,
        tone: 'oat',
      };
    }

    case 'exam_added': {
      const exam = ctx.examName?.trim() || 'Examination';
      const days = ctx.daysLeft ?? 0;
      const daysCopy =
        days <= 0
          ? 'Happening right now—deep breaths and steady pace.'
          : days === 1
            ? 'Tomorrow—keep revision calm and high-yield.'
            : `${days} days to turn pressure into steady preparation.`;

      const pool: MessageTemplate[] = [
        {
          key: 'ex_add_1',
          headline: `${exam} is on the radar.`,
          message: `${daysCopy} Naming the date takes half the mystery out of it, ${name}.`,
        },
        {
          key: 'ex_add_2',
          headline: `Target pinned to the calendar.`,
          message: `${exam} logged. ${daysCopy} No sneaking up on you this semester.`,
        },
        {
          key: 'ex_add_3',
          headline: `Countdown officially started.`,
          message: `Added ${exam} to your exam shelf, ${name}. ${daysCopy}`,
        },
        {
          key: 'ex_add_4',
          headline: `Marked in ink.`,
          message: `${exam} is scheduled. Having the date in front of you makes pacing the chapters ten times easier.`,
        },
        {
          key: 'ex_add_5',
          headline: `On the horizon, under control.`,
          message: `${exam} saved. ${daysCopy}`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Exam Scheduled',
        headline: picked.headline,
        message: picked.message,
        tone: 'clay',
      };
    }

    case 'exam_ready': {
      const exam = ctx.examName?.trim() || 'Your exam';
      const pool: MessageTemplate[] = [
        {
          key: 'ex_rdy_1',
          headline: `Prepared to the brim, ${name}.`,
          message: `${exam} is sitting at 100% prep. Trust the hours you've put in—and get real sleep.`,
        },
        {
          key: 'ex_rdy_2',
          headline: `Full readiness reached.`,
          message: `You dragged ${exam} all the way to 100%. At this point, calm confidence does the rest.`,
        },
        {
          key: 'ex_rdy_3',
          headline: `Nothing left to cram.`,
          message: `${exam} marked 100% prepared, ${name}. Walk in knowing you actually put the reps in.`,
        },
        {
          key: 'ex_rdy_4',
          headline: `Quietly bulletproof.`,
          message: `${exam} is fully prepped. Close the notes tonight and let your brain consolidate everything.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Exam Readiness 100%',
        headline: picked.headline,
        message: picked.message,
        tone: 'sage',
      };
    }

    case 'rest_pass_used': {
      const pool: MessageTemplate[] = [
        {
          key: 'rp_1',
          headline: `Streak gracefully bridged.`,
          message: `Rest Pass applied, ${name}. Real scholars take days off without throwing away weeks of momentum.`,
        },
        {
          key: 'rp_2',
          headline: `Breathing room, earned.`,
          message: `Used a Rest Pass to protect your streak. Burnout never helped anyone pass a midterm.`,
        },
        {
          key: 'rp_3',
          headline: `Pause honored, chain unbroken.`,
          message: `Your streak stays intact, ${name}. That's exactly what you earned those passes for.`,
        },
        {
          key: 'rp_4',
          headline: `Mercy built into the system.`,
          message: `Rest Pass stamped. Take the breather you needed and come back fresh tomorrow.`,
        },
      ];
      const picked = pickUniqueTemplate(pool);
      return {
        kind,
        kicker: 'Rest Pass Applied',
        headline: picked.headline,
        message: picked.message,
        tone: 'oat',
      };
    }
  }
}
