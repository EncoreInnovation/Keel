/**
 * The add-ons that go after a workout: a progressive stair-climber program,
 * a progressive jump-rope program, and the sauna.
 *
 * Lift first, cardio after. The lifting gets your freshest effort — that's
 * where muscle is kept during a fat-loss phase — and 10–25 minutes of stairs
 * or rope afterwards still burns well because you're already warm.
 *
 * The stair program is built for fat loss: most of the time sits in the
 * fat-burn zone (you can talk in short sentences), with short pushes added
 * once the steady sessions feel easy.
 *
 * Both programs progress by how a session felt, not by the calendar: "right"
 * or "too easy" unlocks the next session, "too hard" (or stopping early)
 * repeats it. A program that marches on regardless of how the last session
 * went is how a 285 lb lifter ends up with sore Achilles.
 */

import type { ConditioningLog, FinisherRating } from '../engine/types';

export type FinisherKind = 'stairs' | 'rope' | 'sauna';

export interface Segment {
  label: string;
  seconds: number;
  /** Stair-climber level for this segment. */
  level?: number;
  /** What to do, in a few words. */
  cue: string;
  /** Rest segments render dimmer and don't count as work. */
  rest?: boolean;
}

export interface FinisherSession {
  kind: FinisherKind;
  /** 1-based session number within its program. */
  number: number;
  total: number;
  title: string;
  summary: string;
  segments: Segment[];
}

export const STAIR_SESSIONS = 24;
export const ROPE_SESSIONS = 20;
export const DEFAULT_STAIR_BASE = 5;
const MIN = 60;

export function totalSeconds(s: FinisherSession): number {
  return s.segments.reduce((sum, x) => sum + x.seconds, 0);
}

/* ------------------------------------------------------------------ *
 * Stair climber
 *
 * Machines disagree about what "level 8" means, so every session is set
 * from your base level — the one where a steady pace feels about 6/10.
 * Easy is base − 2, hard is base + 3.
 * ------------------------------------------------------------------ */

export function stairSession(n: number, base = DEFAULT_STAIR_BASE): FinisherSession {
  const number = Math.min(Math.max(1, Math.round(n)), STAIR_SESSIONS);
  const easy = Math.max(1, base - 2);
  const segs: Segment[] = [];
  let summary: string;
  const warm = { label: 'Warm-up', seconds: 3 * MIN, level: easy, cue: 'Easy pace, light hands on the rails' };
  const cool = { label: 'Cool-down', seconds: 2 * MIN, level: easy, cue: 'Bring the breathing down' };

  if (number <= 8) {
    // Phase 1 — steady fat burn: 15 → 20 minutes in all.
    const total = 15 + Math.round(((number - 1) * 5) / 7);
    const steady = total - 5;
    segs.push(warm);
    segs.push({ label: 'Steady', seconds: steady * MIN, level: base, cue: 'Fat-burn pace — you can talk in short sentences. Tall chest, whole foot on the step' });
    segs.push(cool);
    summary = `${steady} min steady at level ${base}`;
  } else if (number <= 16) {
    // Phase 2 — 3 min steady / 1 min push; 3 rounds, then 4.
    const push = base + 2;
    const rounds = number <= 12 ? 3 : 4;
    segs.push(warm);
    for (let r = 1; r <= rounds; r += 1) {
      segs.push({ label: `Steady ${r}/${rounds}`, seconds: 3 * MIN, level: base, cue: 'Fat-burn pace — short sentences', rest: true });
      segs.push({ label: `Push ${r}/${rounds}`, seconds: MIN, level: push, cue: 'Push — about 8/10, no hanging on the rails' });
    }
    segs.push(cool);
    summary = `${rounds} × (3 min steady + 1 min push at level ${push})`;
  } else {
    // Phase 3 — 20 minutes of work with a 2-minute push every 6 minutes.
    const push = number <= 20 ? base + 2 : base + 3;
    segs.push(warm);
    for (let r = 1; r <= 3; r += 1) {
      segs.push({ label: `Steady ${r}/3`, seconds: 4 * MIN, level: base, cue: 'Fat-burn pace — short sentences', rest: true });
      segs.push({ label: `Push ${r}/3`, seconds: 2 * MIN, level: push, cue: 'Strong and steady — 8/10' });
    }
    segs.push({ label: 'Steady', seconds: 2 * MIN, level: base, cue: 'Settle back into the fat-burn pace', rest: true });
    segs.push(cool);
    summary = `20 min with a 2-min push (level ${push}) every 6 min`;
  }

  return { kind: 'stairs', number, total: STAIR_SESSIONS, title: `Stair climber ${number}/${STAIR_SESSIONS}`, summary, segments: segs };
}

/* ------------------------------------------------------------------ *
 * Fat-burn numbers
 *
 * Max heart rate by Tanaka (208 − 0.7 × age); the fat-burn zone is 60–70%
 * of it. Calories use METs: about 8 for a stair climber at a working pace,
 * 5 for warm-ups — kcal/min = METs × 3.5 × kg / 200. Machines and bodies
 * vary, so the app always calls this a rough estimate.
 * ------------------------------------------------------------------ */

export const DEFAULT_AGE = 41;
const LB_TO_KG = 0.45359237;

export function maxHeartRate(age = DEFAULT_AGE): number {
  return Math.round(208 - 0.7 * age);
}

export function fatBurnZone(age = DEFAULT_AGE): { low: number; high: number } {
  const max = 208 - 0.7 * age;
  return { low: Math.round(max * 0.6), high: Math.round(max * 0.7) };
}

export function kcalPerMinute(mets: number, bodyweightLb: number): number {
  return (mets * 3.5 * bodyweightLb * LB_TO_KG) / 200;
}

/** Rough calories for a stair session at this bodyweight. */
export function stairCalories(session: FinisherSession, bodyweightLb: number): number {
  const kcal = session.segments.reduce((t, seg) => {
    const mets = seg.label === 'Warm-up' || seg.label === 'Cool-down' ? 5 : seg.label.startsWith('Push') ? 9 : 8;
    return t + kcalPerMinute(mets, bodyweightLb) * (seg.seconds / 60);
  }, 0);
  return Math.round(kcal / 10) * 10;
}

/** Sunday's long steady climb: 45 minutes, 5 longer every two weeks, up to 60. */
export function sundayStairMinutes(pushDayNumber: number | undefined): number {
  if (!pushDayNumber) return 45;
  return Math.min(60, 45 + 5 * Math.floor((pushDayNumber - 1) / 14));
}

/**
 * A fixed steady session — Sunday's 40 minutes, a taper day's 15. Sits
 * outside the 24-session program: it's logged without a session number, so
 * it never moves the program on or back.
 */
export function stairSteady(minutes: number, base = DEFAULT_STAIR_BASE): FinisherSession {
  const easy = Math.max(1, base - 2);
  const steady = Math.max(1, minutes - 5);
  return {
    kind: 'stairs',
    number: 0,
    total: 0,
    title: `Stair climber — ${minutes} min steady`,
    summary: `${steady} min steady at level ${base}`,
    segments: [
      { label: 'Warm-up', seconds: 3 * MIN, level: easy, cue: 'Easy pace' },
      { label: 'Steady', seconds: steady * MIN, level: base, cue: 'A pace you can talk at — tall chest, light hands' },
      { label: 'Cool-down', seconds: 2 * MIN, level: easy, cue: 'Bring the breathing down' },
    ],
  };
}

/* ------------------------------------------------------------------ *
 * Jump rope
 *
 * At this bodyweight the limiter is the calves and Achilles, not the lungs,
 * so it starts with short bouts and long rests and grows from there.
 * ------------------------------------------------------------------ */

export const ROPE_CUES = [
  'Jump an inch or less — just enough to clear the rope.',
  'Land softly on the balls of your feet; heels never slam.',
  'Turn the rope with your wrists, elbows close to your sides.',
  'Gym floor or rubber, not concrete. Supportive shoes.',
  'Missed a jump? Reset and keep going — misses are normal for weeks.',
];

export function ropeSession(n: number): FinisherSession {
  const number = Math.min(Math.max(1, Math.round(n)), ROPE_SESSIONS);
  const segs: Segment[] = [];
  let summary: string;
  const bouts = (rounds: number, on: number, off: number, cue: string) => {
    for (let r = 1; r <= rounds; r += 1) {
      segs.push({ label: `Jump ${r}/${rounds}`, seconds: on, cue });
      if (r < rounds) segs.push({ label: 'Rest', seconds: off, cue: 'Shake out the calves, breathe', rest: true });
    }
  };

  segs.push({ label: 'Warm-up', seconds: MIN, cue: 'Ankle circles, then light bouncing without the rope' });
  if (number <= 5) {
    bouts(8, 20, 40, 'Basic bounce, both feet');
    summary = '8 × 20 s on / 40 s off';
  } else if (number <= 10) {
    bouts(8, 30, 30, 'Basic bounce, both feet');
    summary = '8 × 30 s on / 30 s off';
  } else if (number <= 15) {
    bouts(10, 40, 20, 'Basic bounce, or alternate feet like jogging');
    summary = '10 × 40 s on / 20 s off';
  } else {
    bouts(3, 3 * MIN, MIN, 'Steady rhythm — mix basic and alternate feet');
    summary = '3 × 3 min on / 1 min off';
  }
  segs.push({ label: 'Calf stretch', seconds: MIN, cue: 'Straight-leg calf stretch against a wall, 30 s a side', rest: true });

  return { kind: 'rope', number, total: ROPE_SESSIONS, title: `Jump rope ${number}/${ROPE_SESSIONS}`, summary, segments: segs };
}

/* ------------------------------------------------------------------ *
 * Sauna
 * ------------------------------------------------------------------ */

export const SAUNA_GUIDANCE = [
  'After training, 2–4 times a week. Start at 10 minutes and build to 15–20.',
  'Drink 16–24 oz of water around it — you can sweat out a pound or more.',
  'Skip it after alcohol, if you feel dizzy, or if you are unwell. Get out the moment you feel light-headed.',
  'On blood-pressure medicine or with a heart condition? Check with your doctor first.',
  'Regular sauna use is linked with lower cardiovascular risk in large Finnish studies (Laukkanen, JAMA Intern Med 2015).',
  'Regular heat lowers sperm production. It recovers once you cut back — about 6 months in one study (Garolla, Hum Reprod 2013). If you are trying for kids, keep it occasional.',
];

/** 10 min for the first few visits, then 15, then 20; an optional second round after a cool shower. */
export function saunaSession(visits: number, secondRound = false): FinisherSession {
  const minutes = visits < 3 ? 10 : visits < 8 ? 15 : 20;
  const segs: Segment[] = [{ label: 'Sauna', seconds: minutes * MIN, cue: 'Sit or lie back, slow nose breathing. Out early if light-headed.' }];
  if (secondRound) {
    segs.push({ label: 'Cool shower', seconds: 3 * MIN, cue: 'Cool, not icy. Drink water.', rest: true });
    segs.push({ label: 'Sauna round 2', seconds: Math.round(minutes * 0.75) * MIN, cue: 'Same again, a little shorter.' });
  }
  return {
    kind: 'sauna',
    number: visits + 1,
    total: 0,
    title: 'Sauna',
    summary: `${minutes} min${secondRound ? ' + cool shower + round 2' : ''}`,
    segments: segs,
  };
}

/* ------------------------------------------------------------------ *
 * Progression
 * ------------------------------------------------------------------ */

const KIND_FOR: Record<'stairs' | 'rope', ConditioningLog['kind']> = { stairs: 'stairs', rope: 'rope' };

/**
 * The next session to do: one past the last session that went "right" or
 * "easy", or the same one again if it was "hard". Logs without a session
 * number (a hand-logged stair session) don't move the program.
 */
export function nextSessionNumber(logs: ConditioningLog[], program: 'stairs' | 'rope'): number {
  const total = program === 'stairs' ? STAIR_SESSIONS : ROPE_SESSIONS;
  const last = logs
    .filter((l) => l.kind === KIND_FOR[program] && l.finisherSession !== undefined)
    .sort((a, b) => a.startedAt - b.startedAt)
    .at(-1);
  if (!last) return 1;
  const n = last.finisherSession!;
  return Math.min(total, last.rating === 'hard' ? n : n + 1);
}

export function saunaVisits(logs: ConditioningLog[]): number {
  return logs.filter((l) => l.kind === 'sauna').length;
}

export interface FinisherResult {
  elapsedSec: number;
  completed: boolean;
  rating?: FinisherRating;
  /** Stair session 1 only: the level that felt 6/10, which sets every later session. */
  baseLevel?: number;
}

export const RATING_LABEL: Record<FinisherRating, string> = {
  easy: 'Too easy',
  right: 'Right',
  hard: 'Too hard',
};
