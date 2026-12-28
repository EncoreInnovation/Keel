/**
 * The 40-day cruise push (Sun Dec 13 2026 – Thu Jan 21 2027; the ship sails
 * Jan 22): each day's work in the order it should be done, so every piece
 * sets up the next and the day ends in recovery.
 *
 * The order inside a session never changes:
 *   1. warm-up — heat, posture fix, activation for today's muscles
 *   2. the main workout (Dig Deeper, or Insanity MAX:30)
 *   3. the finisher — stairs or rope, after the lifting so the lifting gets
 *      your freshest effort
 *   4. cool-down for the muscles just trained (roll, stretch, slow breathing)
 *   5. sauna, then the shake and the pelvic floor
 *
 * The week comes from the 40-Day Cruise Shred Plan: Dig Deeper Mon–Fri
 * mornings, MAX:30 on Monday and Wednesday nights off and on Saturday,
 * mobility on Tuesday night, and Sunday as active recovery. The phases set
 * how much: one session a day in Ignition, two-a-days from Build, the most in
 * Peak, and a lighter Taper so you board looking full rather than beat up.
 */

import type { MuscleMap } from '../engine/types';
import type { TrainingFocus } from '../pillars/warmCool';
import { DD_BY_ID, daysBetween, parseYmd } from './digDeeper';
import type { Max30Workout } from './max30';
import { sundayStairMinutes } from './finishers';
import { STYLES, type AddOn } from './physique';

export const PUSH_START = '2026-12-13';
export const PUSH_END = '2027-01-21';
export const PUSH_DAYS = 40;

export type PushPhase = 'ignition' | 'build' | 'peak' | 'taper';

export const PHASES: { id: PushPhase; name: string; first: number; last: number; focus: string }[] = [
  { id: 'ignition', name: 'Ignition', first: 1, last: 7, focus: 'One session a day. Learn the routine and dial in the food — soreness is expected.' },
  { id: 'build', name: 'Build', first: 8, last: 21, focus: 'Two-a-days on nights off. Holidays: one planned treat meal a week, protein first at parties.' },
  { id: 'peak', name: 'Peak', first: 22, last: 35, focus: 'Hardest stretch: two-a-days and the longest stair sessions. Sleep 7 hours or skip the second session.' },
  { id: 'taper', name: 'Taper', first: 36, last: 40, focus: 'Lighter weights (about 20% less), same reps and steps, high water. Board full, not beat up.' },
];

export interface PushDay {
  day: number;
  phase: (typeof PHASES)[number];
}

/** Where a date falls in the push; undefined before Day 1 or after Day 40. */
export function pushDay(date: string): PushDay | undefined {
  const day = daysBetween(PUSH_START, date) + 1;
  if (day < 1 || day > PUSH_DAYS) return undefined;
  return { day, phase: PHASES.find((p) => day >= p.first && day <= p.last)! };
}

const UPPER: (keyof MuscleMap)[] = ['chest', 'upperBack', 'lats', 'shoulders', 'biceps', 'triceps', 'forearms'];
const LOWER: (keyof MuscleMap)[] = ['quads', 'glutes', 'hamstrings', 'calves', 'adductors'];

/** What a Dig Deeper workout mostly trains, from its muscle map. */
export function focusFor(workoutId: string): TrainingFocus {
  const w = DD_BY_ID.get(workoutId);
  if (!w) return 'total';
  if (w.kind === 'cardio') return 'cardio';
  const sum = (ms: (keyof MuscleMap)[]) => ms.reduce((t, m) => t + (w.muscles[m] ?? 0), 0);
  const upper = sum(UPPER);
  const lower = sum(LOWER);
  if (upper > lower * 2) return 'upper';
  if (lower > upper * 2) return 'lower';
  return 'total';
}

export type FlowAction =
  | { kind: 'pillar'; pillar: 'warmup' | 'cooldown' | 'pelvic' | 'hipflow' | 'unlock' | 'control' | 'shiftprep' | 'unwind'; focus?: TrainingFocus }
  | { kind: 'dd' }
  | { kind: 'max30' }
  | { kind: 'finisher'; finisher: 'stairs' | 'rope' | 'rower' | 'sauna'; steadyMinutes?: number }
  | { kind: 'manual' };

export interface FlowItem {
  id: string;
  title: string;
  detail: string;
  minutes: number;
  action: FlowAction;
  /** The other machine, one tap away ("Row instead", "Stairs instead"). */
  swap?: { label: string; action: FlowAction };
}

export interface FlowInput {
  date: string;
  /** Today's Dig Deeper workout id, if one is due. */
  ddWorkoutId?: string;
  max30?: Max30Workout;
  hasStairs: boolean;
  hasSauna: boolean;
  stairNumber: number;
  stairSummary: string;
  /** Length of today's stair session, warm-up and cool-down included. */
  stairMinutes?: number;
  hasRower?: boolean;
  rowerNumber?: number;
  rowerSummary?: string;
  rowerMinutes?: number;
  ropeNumber: number;
  ropeSummary: string;
  saunaMinutes: number;
  /** Calves under 50% recovered — rope is the wrong pick today. */
  calvesTired: boolean;
  readiness?: number;
  /** The physique style's 10-minute Tue/Thu add-on (the Model's beach add-on by default). */
  addOn?: AddOn;
}

export interface DailyFlow {
  push?: PushDay;
  am: FlowItem[];
  pm: FlowItem[];
  /** What the evening is: a night off, or a bartending shift. */
  pmTitle: 'Night off' | 'Work night';
  /** One line for the top of the card: the phase's focus, or a swap for a wiped-out day. */
  note?: string;
}

const PM_NIGHTS_OFF = new Set([1, 2, 3]); // Mon, Tue, Wed
const WORK_NIGHTS = new Set([4, 5, 6]); // Thu, Fri, Sat — bartending

export function dailyFlow(input: FlowInput): DailyFlow {
  const push = pushDay(input.date);
  const dow = parseYmd(input.date).getDay();
  const phase = push?.phase.id;
  const taper = phase === 'taper';
  const am: FlowItem[] = [];
  const pm: FlowItem[] = [];

  const ROW: FlowAction = { kind: 'finisher', finisher: 'rower' };
  const STAIRS: FlowAction = { kind: 'finisher', finisher: 'stairs' };
  const rowing = (id: string, why: string): FlowItem => ({
    id,
    title: `Rowing ${input.rowerNumber ?? 1}/16 · fat burn`,
    detail: `${input.rowerSummary ?? 'Learn the stroke'}. ${why}`,
    minutes: input.rowerMinutes ?? 25,
    action: ROW,
    swap: input.hasStairs ? { label: 'Stairs instead', action: STAIRS } : undefined,
  });

  const finisher = (minutes?: number, focus?: TrainingFocus): FlowItem => {
    // Coordinated with the lift: legs are spent after a lower-body day, so row; otherwise climb.
    if (input.hasRower && !taper && !minutes && focus === 'lower') {
      return rowing('rower', 'Lower-body day: rowing spreads the work to your back and arms, no stepping.');
    }
    if (input.hasStairs && (taper || minutes)) {
      const m = minutes ?? 15;
      return {
        id: 'stairs-steady',
        title: `Stair climber — ${m} min fat burn`,
        detail: 'Steady, a pace you can talk at in short sentences. Burns fat without adding fatigue.',
        minutes: m,
        action: { kind: 'finisher', finisher: 'stairs', steadyMinutes: m },
      };
    }
    if (input.hasStairs) {
      return {
        id: 'stairs',
        title: `Stair climber ${input.stairNumber}/24 · fat burn`,
        detail: `${input.stairSummary}. After the lifting, so the lifting gets your best.`,
        minutes: input.stairMinutes ?? 15,
        action: STAIRS,
        swap: input.hasRower ? { label: 'Row instead', action: ROW } : undefined,
      };
    }
    return {
      id: 'rope',
      title: `Jump rope ${input.ropeNumber}/20`,
      detail: input.calvesTired ? 'Calves are still tired — swap for a 15-minute brisk walk today.' : input.ropeSummary,
      minutes: 10,
      action: input.calvesTired ? { kind: 'manual' } : { kind: 'finisher', finisher: 'rope' },
    };
  };

  const close = (focus: TrainingFocus, into: FlowItem[], withSauna = true) => {
    into.push({
      id: `cooldown-${into === am ? 'am' : 'pm'}`,
      title: 'Cool-down',
      detail: `Roll and stretch the ${focus === 'cardio' ? 'legs and hips' : focus === 'upper' ? 'chest, back and arms' : focus === 'lower' ? 'legs and hips' : 'whole body'}, then slow breathing. This is the recovery.`,
      minutes: 9,
      action: { kind: 'pillar', pillar: 'cooldown', focus },
    });
    if (withSauna && input.hasSauna) {
      into.push({
        id: `sauna-${into === am ? 'am' : 'pm'}`,
        title: `Sauna — ${input.saunaMinutes} min`,
        detail: 'Then 16–24 oz of water. Skip it if you feel dizzy.',
        minutes: input.saunaMinutes,
        action: { kind: 'finisher', finisher: 'sauna' },
      });
    }
  };

  const max30Item = (when: string): FlowItem | undefined =>
    input.max30
      ? {
          id: 'max30',
          title: `MAX:30 — ${input.max30.title}`,
          detail: `Workout ${input.max30.number} of 40 · ${when}. Note the time you first have to stop — your Max Out.`,
          minutes: 30,
          action: { kind: 'max30' },
        }
      : undefined;

  if (input.ddWorkoutId) {
    // A Dig Deeper day.
    const focus = focusFor(input.ddWorkoutId);
    const w = DD_BY_ID.get(input.ddWorkoutId)!;
    am.push({ id: 'warmup', title: 'Warm-up', detail: 'Jump-rope heat, posture fix, then activation for today’s muscles.', minutes: 12, action: { kind: 'pillar', pillar: 'warmup', focus } });
    am.push({
      id: 'dd',
      title: `Dig Deeper — ${w.title}`,
      detail: taper ? `About ${w.minutes} min. Taper: about 20% lighter, same reps.` : `About ${w.minutes} min. Videos and logging are on the card below.`,
      minutes: w.minutes,
      action: { kind: 'dd' },
    });
    if (dow === 2 || dow === 4) {
      const addOn = input.addOn ?? STYLES.model.addOn;
      am.push({
        id: 'beach',
        title: addOn.title,
        detail: addOn.summary,
        minutes: 10,
        action: { kind: 'manual' },
      });
    }
    // Thursday trades the finisher for a longer stretch (the beach add-on already ran long).
    if (dow !== 4) am.push(finisher(undefined, focus));
    close(focus, am);
  } else if (dow === 6) {
    // Saturday: MAX:30, or the incline walk if it's a taper day or no workouts are left.
    const m = taper ? undefined : max30Item('Saturday morning');
    am.push({ id: 'warmup', title: 'Warm-up', detail: 'Heat and activation for a cardio day.', minutes: 12, action: { kind: 'pillar', pillar: 'warmup', focus: 'cardio' } });
    if (m) am.push(m);
    am.push({
      id: 'walk',
      title: m ? 'Or: 45-min incline walk + abs' : '45-min incline walk + abs',
      detail: m ? 'If legs are trashed or sleep was short, do this instead of MAX:30.' : 'Treadmill incline, a pace you can talk at, then 10 min of abs.',
      minutes: 55,
      action: { kind: 'manual' },
    });
    close('cardio', am);
  } else if (dow === 0) {
    // Sunday: active recovery.
    const long = sundayStairMinutes(push?.day);
    am.push(
      input.hasStairs
        ? finisher(long)
        : { id: 'walk', title: `${long}-min brisk walk`, detail: 'Steady, a pace you can talk at — active recovery, not a workout.', minutes: 40, action: { kind: 'manual' } },
    );
    am.push({ id: 'hipflow', title: 'Hip Flow', detail: 'Hips, lower back and core mobility.', minutes: 11, action: { kind: 'pillar', pillar: 'hipflow' } });
    am.push({ id: 'unlock', title: 'Unlock', detail: 'Joint circles and openers — the rest of the 20-minute mobility block.', minutes: 7, action: { kind: 'pillar', pillar: 'unlock' } });
    if (input.hasSauna) am.push({ id: 'sauna-am', title: `Sauna — ${input.saunaMinutes} min`, detail: 'Then water.', minutes: input.saunaMinutes, action: { kind: 'finisher', finisher: 'sauna' } });
    pm.push({ id: 'prep', title: 'Prep the week’s food', detail: 'Rotisserie chicken, rice cups, veggies, shake ingredients by the door.', minutes: 30, action: { kind: 'manual' } });
  }

  // Every training day ends the morning with the shake and the pelvic floor.
  if (am.length && dow !== 0) {
    am.push({ id: 'pelvic', title: 'Shake + creatine, then Pelvic Floor', detail: 'Protein within the hour; Kegel holds while you drink it.', minutes: 7, action: { kind: 'pillar', pillar: 'pelvic' } });
  }

  // Bartending nights: a short prep before the shift and an unwind after it,
  // every phase — standing all night is where the aches come from.
  const workNight = WORK_NIGHTS.has(dow) && push?.day !== PUSH_DAYS;
  if (workNight) {
    pm.push({ id: 'shiftprep', title: 'Before your shift — Shift Prep', detail: 'Calves and glutes on, hips open, so the standing doesn’t land on your lower back.', minutes: 5, action: { kind: 'pillar', pillar: 'shiftprep' } });
    pm.push({ id: 'unwind', title: 'After your shift — Unwind', detail: 'Roller or massage gun on the feet, calves and hips, legs up the wall, then breathe down for sleep.', minutes: 10, action: { kind: 'pillar', pillar: 'unwind' } });
  }

  // Taper nights off: no MAX:30 — Control and Hip Flow keep you loose and in control for the trip.
  if (taper && PM_NIGHTS_OFF.has(dow) && push?.day !== PUSH_DAYS) {
    pm.push({ id: 'control-pm', title: 'Control', detail: 'Trip-ready: breathing and pelvic-floor control.', minutes: 6, action: { kind: 'pillar', pillar: 'control' } });
    pm.push({ id: 'hipflow-pm', title: 'Hip Flow', detail: 'Loose, smooth hips and a quiet lower back.', minutes: 11, action: { kind: 'pillar', pillar: 'hipflow' } });
  }

  // Evening sessions: nights off only, from the Build phase, never in the taper.
  const twoADays = phase === 'build' || phase === 'peak' || !push;
  if (twoADays && !taper && PM_NIGHTS_OFF.has(dow)) {
    if (dow === 1 || dow === 3) {
      const m = max30Item('evening');
      if (m) {
        pm.push(m);
        close('cardio', pm, false);
      }
    } else if (dow === 2) {
      // The night uses whichever machine the morning didn't.
      if (input.hasRower && !am.some((i) => i.id === 'rower')) {
        pm.push(rowing('row-pm', 'Tuesday night: the machine the morning didn’t use.'));
      } else if (input.hasStairs) {
        pm.push({
          id: 'stairs-pm',
          title: 'Stair climber — 30 min fat burn',
          detail: 'Tuesday night: one long steady climb at the talk-in-short-sentences pace. No pushes.',
          minutes: 30,
          action: { kind: 'finisher', finisher: 'stairs', steadyMinutes: 30 },
        });
      }
      pm.push({ id: 'hipflow-pm', title: 'Hip Flow', detail: 'The 20-minute mobility block, part 1.', minutes: 11, action: { kind: 'pillar', pillar: 'hipflow' } });
      pm.push({ id: 'control-pm', title: 'Control', detail: 'Breathing and pelvic-floor control — part 2.', minutes: 6, action: { kind: 'pillar', pillar: 'control' } });
    }
  }

  let note = push ? `Day ${push.day} of 40 · ${push.phase.name}. ${push.phase.focus}` : undefined;
  if (input.readiness !== undefined && input.readiness <= 2 && am.length) {
    note = 'Wiped out today: swap the morning session for a 30–45 min incline walk and get to bed early. Back to full speed tomorrow.';
  }
  if (taper && push?.day !== PUSH_DAYS && !(input.readiness !== undefined && input.readiness <= 2)) {
    note += ' Look-sharp week: a gallon of water every day (no cutting), sodium steady — no new or salty restaurant food — 8 hours of sleep, light on alcohol, Pelvic Floor and Control every day.';
    if (push?.day === PUSH_DAYS - 1) note += ' You fly tomorrow: add about 50 g of carbs today (rice, oats) for fuller muscles.';
  }
  if (push?.day === PUSH_DAYS) {
    note = 'Day 40 — travel day. 10-minute pump before you leave: 3 rounds of push-ups, curls and lateral raises. Then pack. On the trip: a couple of drinks, not a lot; 5 minutes of Pelvic Floor a day; slow breathing when you need control.';
  }
  return { push, am, pm, pmTitle: workNight ? 'Work night' : 'Night off', note };
}
