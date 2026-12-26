/**
 * The "Details ▾" under each step of Today's order: everything you'd want to
 * know standing in the gym — every move with its time and cue, every stair
 * segment with its level, the fat-burn heart-rate zone and a rough calorie
 * count for your current weight.
 *
 * Pure: the guided sessions and programs are the source, so the details can
 * never drift from what the player actually runs.
 */

import { PILLAR_SESSIONS } from '../pillars/library';
import type { PillarSession } from '../pillars/types';
import { cooldownSession, warmupSession } from '../pillars/warmCool';
import {
  DEFAULT_AGE,
  DEFAULT_STAIR_BASE,
  ROPE_CUES,
  fatBurnZone,
  ropeSession,
  saunaSession,
  stairCalories,
  stairSession,
  stairSteady,
  type FinisherSession,
} from './finishers';
import { STYLES, type AddOn } from './physique';
import type { FlowItem } from './push';

export interface DetailContext {
  /** Latest weigh-in, lb — for the calorie estimate. */
  bodyweightLb?: number;
  age?: number;
  stairBase?: number;
  stairNumber: number;
  ropeNumber: number;
  saunaVisits: number;
  /** Taper week: Dig Deeper about 20% lighter. */
  taper?: boolean;
  /** The physique style's Tue/Thu add-on. */
  addOn?: AddOn;
}

export function clock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m === 0) return `${s} s`;
  return s ? `${m}:${String(s).padStart(2, '0')}` : `${m} min`;
}

function sessionLines(session: PillarSession): string[] {
  const lines = [session.purpose];
  for (const step of session.steps) {
    if (step.type === 'move') lines.push(`${step.title} · ${clock(step.seconds)} — ${step.cue}`);
    else lines.push(`${step.protocol.name} breathing · ${step.cycles} breaths`);
  }
  return lines;
}

function segmentLines(session: FinisherSession): string[] {
  return session.segments.map((seg) => `${seg.label} · ${clock(seg.seconds)}${seg.level !== undefined ? ` · level ${seg.level}` : ''} — ${seg.cue}`);
}

/** His stack (Dec 26): creatine, dextrose, Kind energy and Mojo patches. */
export const STACK_SHAKE = [
  'Shake first: protein within an hour of training.',
  'Creatine: one scoop (5 g) every day, rest days too. It adds 1–3 lb of water in the first 2–3 weeks — water in the muscle, not fat. Judge by the waist.',
  'Dextrose: 20–30 g in this shake on Dig Deeper and MAX:30 days only, never between meals. 80–120 kcal — log it, it counts in carbs.',
  'Mojo patch: check the label for yohimbine. If it’s in there, don’t wear it with the energy patch or before stairs or MAX:30 — it pushes heart rate and blood pressure up.',
];

export const STACK_PATCH =
  'Energy patch: on 30–60 min before training, no coffee or pre-workout on top. Off 8 hours before sleep — on Kings nights, no new patch after about 6 pm. Off before the sauna.';

const STAIR_FORM = [
  'Hands light on the rails — hanging on or leaning cuts the burn by a lot.',
  'Whole foot on each step, tall chest, eyes forward.',
  '16 oz of water before; sip during the longer climbs.',
];

function stairLines(session: FinisherSession, ctx: DetailContext): string[] {
  const zone = fatBurnZone(ctx.age ?? DEFAULT_AGE);
  const lines = [
    ...segmentLines(session),
    `Fat-burn zone: ${zone.low}–${zone.high} bpm. No monitor? You can talk in short sentences, not sing.`,
  ];
  if (ctx.bodyweightLb) lines.push(`About ${stairCalories(session, ctx.bodyweightLb)} kcal at ${Math.round(ctx.bodyweightLb)} lb — a rough estimate; machines overcount.`);
  return [...lines, ...STAIR_FORM];
}

/** The detail lines for one step of Today's order. */
export function flowDetails(item: FlowItem, ctx: DetailContext): string[] {
  const base = ctx.stairBase ?? DEFAULT_STAIR_BASE;
  const a = item.action;

  if (a.kind === 'pillar') {
    const session =
      a.pillar === 'warmup' ? warmupSession(a.focus ?? 'total') : a.pillar === 'cooldown' ? cooldownSession(a.focus ?? 'total') : PILLAR_SESSIONS[a.pillar];
    const lines = sessionLines(session);
    if (item.id === 'pelvic') lines.unshift(...STACK_SHAKE);
    if (a.pillar === 'warmup') lines.push(STACK_PATCH);
    return lines;
  }

  if (a.kind === 'finisher') {
    if (a.finisher === 'stairs') {
      const session = a.steadyMinutes ? stairSteady(a.steadyMinutes, base) : stairSession(ctx.stairNumber, base);
      return stairLines(session, ctx);
    }
    if (a.finisher === 'rope') return [...segmentLines(ropeSession(ctx.ropeNumber)), ...ROPE_CUES];
    return [
      ...segmentLines(saunaSession(ctx.saunaVisits)),
      'Drink 16–24 oz of water after — more if you sweated through the workout.',
      'Out early if you feel dizzy, light-headed or sick. Never after drinking.',
      'Sit on a towel, lower bench if it feels too hot.',
    ];
  }

  if (a.kind === 'dd') {
    return [
      'Weight: a load where the last 2 reps of each set are hard but clean. Can do 3+ more? Go up next time.',
      'Tempo: control the lowering for about 2 seconds, then drive up. Full range beats heavier.',
      'Rest: follow the video. Pause it for 15 more seconds if your form is slipping.',
      'First move of the day: one easy ramp-up set at about half weight before the real sets.',
      ...(ctx.taper ? ['Taper week: about 20% lighter than last time, same reps. Leave the gym feeling better than you walked in.'] : []),
      'Log the top weight for each move afterwards — that is how a new best gets spotted.',
      'Short on time? The matching No Excuses workout (under 25 min) counts.',
    ];
  }

  if (a.kind === 'max30') {
    return [
      'Go all out from the start. The moment you first have to stop is your Max Out — note the time.',
      'Then keep going at whatever pace you can hold to the end of the video.',
      'Lower impact: step instead of jumping on any move; keep the pace, drop the height.',
      'Water: sip between rounds, 16 oz after.',
      'Shoes with grip, and clear about 6 × 6 ft of floor.',
    ];
  }

  // Steps with nothing to run: the details are the how-to.
  switch (item.id) {
    case 'beach':
      return (ctx.addOn ?? STYLES.model.addOn).lines;
    case 'walk':
      return [
        'Treadmill at a steep incline, a pace you can talk at — hands off the rails.',
        'About 45 minutes, then 10 minutes of abs: dead bugs, side planks, reverse crunches.',
        'The fat-burn pace: you can talk in short sentences.',
      ];
    case 'prep':
      return [
        'Rotisserie chicken: shred and portion into containers.',
        'Rice cups, pre-cut veggies, and shake ingredients by the door.',
        'Plan the Kings snack and the after-shift meal so the late night is already decided.',
      ];
    default:
      return item.detail ? [item.detail] : [];
  }
}
