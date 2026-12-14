/**
 * Shaun T's INSANITY MAX:30, from BODi's official "Max Out" calendar: two
 * months, five workouts a week (Saturday's Pulse is optional, Sunday rest).
 *
 * Month 1, weeks 1–2: Cardio Challenge, Tabata Power, Sweat Intervals,
 *   Tabata Power, Friday Fight: Round 1
 * Month 1, weeks 3–4: Tabata Strength replaces Tabata Power
 * Month 2, weeks 5–8: Max Out Cardio, Max Out Power, Max Out Sweat,
 *   Max Out Strength, Friday Fight: Round 2
 *
 * Every workout records a "Max Out" time — when you first had to stop. That
 * number is the program's own progress measure, so it's what gets logged.
 *
 * Here it runs alongside Dig Deeper, so it moves by sessions done, not by the
 * calendar: the next workout is the next one in the official order, whatever
 * day it lands on. Three a week (Mon and Wed evenings, Saturday) takes the 40
 * official workouts about 13 weeks instead of 8 — the price of doing both.
 */

import type { ConditioningLog } from '../engine/types';

export interface Max30Workout {
  /** Position in the official order, 1–40. */
  number: number;
  week: number;
  title: string;
}

const MONTH1_A = ['Cardio Challenge', 'Tabata Power', 'Sweat Intervals', 'Tabata Power', 'Friday Fight: Round 1'];
const MONTH1_B = ['Cardio Challenge', 'Tabata Strength', 'Sweat Intervals', 'Tabata Strength', 'Friday Fight: Round 1'];
const MONTH2 = ['Max Out Cardio', 'Max Out Power', 'Max Out Sweat', 'Max Out Strength', 'Friday Fight: Round 2'];

export const MAX30_WORKOUTS: Max30Workout[] = Array.from({ length: 8 }, (_, w) => {
  const week = w + 1;
  const titles = week <= 2 ? MONTH1_A : week <= 4 ? MONTH1_B : MONTH2;
  return titles.map((title, i) => ({ number: w * 5 + i + 1, week, title }));
}).flat();

export const MAX30_TOTAL = MAX30_WORKOUTS.length;
/** About how long each workout runs, minutes — "half the time" of classic INSANITY. */
export const MAX30_MINUTES = 30;
export const MAX30_ID_PREFIX = 'max30:';
/** This run of MAX:30 began with the 40-day push's first Dig Deeper week. */
export const MAX30_START = '2026-12-14';

export const max30Id = (n: number) => `${MAX30_ID_PREFIX}${n}`;

/** Logged MAX:30 workouts (since the run started), oldest first. */
export function max30Logs(logs: ConditioningLog[], startedAt = 0): ConditioningLog[] {
  return logs
    .filter((l) => l.programWorkoutId?.startsWith(MAX30_ID_PREFIX) && l.startedAt >= startedAt)
    .sort((a, b) => a.startedAt - b.startedAt);
}

/** The next workout in the official order; undefined once all 40 are done. */
export function nextMax30(logs: ConditioningLog[], startedAt = 0): Max30Workout | undefined {
  const done = new Set(max30Logs(logs, startedAt).map((l) => Number(l.programWorkoutId!.slice(MAX30_ID_PREFIX.length))));
  return MAX30_WORKOUTS.find((w) => !done.has(w.number));
}

/** Latest Max Out time for each workout title, with the first one for comparison. */
export function maxOutTrends(logs: ConditioningLog[]): { title: string; first: number; latest: number; times: number }[] {
  const byTitle = new Map<string, number[]>();
  for (const l of max30Logs(logs)) {
    if (l.maxOutSec === undefined) continue;
    const w = MAX30_WORKOUTS.find((x) => max30Id(x.number) === l.programWorkoutId);
    if (!w) continue;
    byTitle.set(w.title, [...(byTitle.get(w.title) ?? []), l.maxOutSec]);
  }
  return [...byTitle.entries()].map(([title, xs]) => ({ title, first: xs[0]!, latest: xs.at(-1)!, times: xs.length }));
}

export const clockText = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
