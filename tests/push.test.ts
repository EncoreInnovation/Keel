import { describe, expect, it } from 'vitest';
import { dailyFlow, focusFor, pushDay, type FlowInput } from '../src/programs/push';
import { MAX30_WORKOUTS, nextMax30, max30Id } from '../src/programs/max30';
import type { ConditioningLog } from '../src/engine/types';

const base: Omit<FlowInput, 'date'> = {
  hasStairs: true,
  hasSauna: true,
  stairNumber: 3,
  stairSummary: '10 min steady at level 6',
  ropeNumber: 2,
  ropeSummary: '8 × 20 s on / 40 s off',
  saunaMinutes: 10,
  calvesTired: false,
  max30: MAX30_WORKOUTS[0],
};
const ids = (f: ReturnType<typeof dailyFlow>, part: 'am' | 'pm') => f[part].map((i) => i.id);

describe('the 40-day push calendar', () => {
  it('runs Dec 13 to Jan 21 through four phases', () => {
    expect(pushDay('2026-12-13')).toMatchObject({ day: 1, phase: { id: 'ignition' } });
    expect(pushDay('2026-12-20')!.phase.id).toBe('build');
    expect(pushDay('2027-01-03')!.phase.id).toBe('peak');
    expect(pushDay('2027-01-17')!.phase.id).toBe('taper');
    expect(pushDay('2027-01-21')!.day).toBe(40);
    expect(pushDay('2027-01-22')).toBeUndefined();
    expect(pushDay('2026-12-12')).toBeUndefined();
  });
});

describe('focus from the Dig Deeper workout', () => {
  it('reads upper, lower, total and cardio days', () => {
    expect(focusFor('dc1')).toBe('upper');
    expect(focusFor('dc2')).toBe('lower');
    expect(focusFor('dc3')).toBe('total');
    expect(focusFor('sd3')).toBe('lower');
    expect(focusFor('tb1')).toBe('upper');
    expect(focusFor('dc6')).toBe('cardio');
  });
});

describe('each day in order', () => {
  it('a Dig Deeper morning: warm-up, workout, finisher, cool-down, sauna, shake + pelvic floor', () => {
    const f = dailyFlow({ ...base, date: '2026-12-14', ddWorkoutId: 'dc1' });
    expect(ids(f, 'am')).toEqual(['warmup', 'dd', 'stairs', 'cooldown-am', 'sauna-am', 'pelvic']);
    expect(f.am[0]!.action).toEqual({ kind: 'pillar', pillar: 'warmup', focus: 'upper' });
    expect(f.am[3]!.action).toEqual({ kind: 'pillar', pillar: 'cooldown', focus: 'upper' });
  });

  it('one session a day in Ignition, MAX:30 on Monday and Wednesday nights from Build', () => {
    expect(dailyFlow({ ...base, date: '2026-12-14', ddWorkoutId: 'dc1' }).pm).toEqual([]);
    const mon = dailyFlow({ ...base, date: '2026-12-21', ddWorkoutId: 'dc1' });
    expect(ids(mon, 'pm')).toEqual(['max30', 'cooldown-pm']);
    expect(mon.pm[0]!.title).toBe('MAX:30 — Cardio Challenge');
    const tue = dailyFlow({ ...base, date: '2026-12-22', ddWorkoutId: 'dc2' });
    expect(ids(tue, 'pm')).toEqual(['stairs-pm', 'hipflow-pm', 'control-pm']);
    expect(tue.pm[0]!.action).toEqual({ kind: 'finisher', finisher: 'stairs', steadyMinutes: 30 });
    // Thursday is a bartending night: the shift routines, not a workout.
    const thu = dailyFlow({ ...base, date: '2026-12-24', ddWorkoutId: 'dc4' });
    expect(thu.pmTitle).toBe('Work night');
    expect(ids(thu, 'pm')).toEqual(['shiftprep', 'unwind']);
  });

  it('adds the beach add-on Tuesday and Thursday, and Thursday skips the finisher', () => {
    expect(ids(dailyFlow({ ...base, date: '2026-12-15', ddWorkoutId: 'dc2' }), 'am')).toContain('beach');
    const thu = ids(dailyFlow({ ...base, date: '2026-12-17', ddWorkoutId: 'dc4' }), 'am');
    expect(thu).toContain('beach');
    expect(thu).not.toContain('stairs');
  });

  it('uses rope where there is no stair climber, and a walk when the calves are tired', () => {
    const home = dailyFlow({ ...base, hasStairs: false, hasSauna: false, date: '2026-12-14', ddWorkoutId: 'dc1' });
    expect(ids(home, 'am')).toEqual(['warmup', 'dd', 'rope', 'cooldown-am', 'pelvic']);
    const tired = dailyFlow({ ...base, hasStairs: false, calvesTired: true, date: '2026-12-14', ddWorkoutId: 'dc1' });
    expect(tired.am.find((i) => i.id === 'rope')!.action).toEqual({ kind: 'manual' });
  });

  it('Saturday is MAX:30 or an incline walk; Sunday is active recovery', () => {
    expect(ids(dailyFlow({ ...base, date: '2026-12-19' }), 'am')).toEqual(['warmup', 'max30', 'walk', 'cooldown-am', 'sauna-am', 'pelvic']);
    const sun = dailyFlow({ ...base, date: '2026-12-20' });
    expect(ids(sun, 'am')).toEqual(['stairs-steady', 'hipflow', 'unlock', 'sauna-am']);
    expect(sun.am[0]!.action).toEqual({ kind: 'finisher', finisher: 'stairs', steadyMinutes: 45 });
    // Two weeks in, Sunday's climb is 5 minutes longer.
    expect(dailyFlow({ ...base, date: '2026-12-27' }).am[0]!.minutes).toBe(50);
  });

  it('tapers: no MAX:30, steady stairs, lighter Dig Deeper', () => {
    const mon = dailyFlow({ ...base, date: '2027-01-18', ddWorkoutId: 'sd1' });
    expect(ids(mon, 'pm')).toEqual(['control-pm', 'hipflow-pm']);
    expect(mon.note).toContain('Look-sharp week');
    expect(dailyFlow({ ...base, date: '2027-01-20', ddWorkoutId: 'sd2' }).note).toContain('50 g of carbs');
    expect(dailyFlow({ ...base, date: '2027-01-21' }).note).toContain('10-minute pump');
    expect(ids(mon, 'am')).toContain('stairs-steady');
    expect(mon.am.find((i) => i.id === 'dd')!.detail).toContain('20% lighter');
  });

  it('puts Shift Prep and Unwind on every bartending night, Ignition included', () => {
    for (const date of ['2026-12-17', '2026-12-18', '2026-12-19', '2027-01-08']) {
      expect(ids(dailyFlow({ ...base, date }), 'pm')).toEqual(['shiftprep', 'unwind']);
    }
    // Not on nights off, and not on the travel day.
    expect(ids(dailyFlow({ ...base, date: '2026-12-15', ddWorkoutId: 'dc2' }), 'pm')).not.toContain('shiftprep');
    expect(ids(dailyFlow({ ...base, date: '2027-01-21' }), 'pm')).not.toContain('shiftprep');
  });

  it('swaps a wiped-out morning for an incline walk', () => {
    expect(dailyFlow({ ...base, date: '2026-12-21', ddWorkoutId: 'dc1', readiness: 1 }).note).toContain('incline walk');
  });
});

describe('INSANITY MAX:30 order', () => {
  it('follows the official calendar', () => {
    expect(MAX30_WORKOUTS).toHaveLength(40);
    expect(MAX30_WORKOUTS.slice(0, 5).map((w) => w.title)).toEqual(['Cardio Challenge', 'Tabata Power', 'Sweat Intervals', 'Tabata Power', 'Friday Fight: Round 1']);
    expect(MAX30_WORKOUTS[11]!.title).toBe('Tabata Strength');
    expect(MAX30_WORKOUTS[20]!.title).toBe('Max Out Cardio');
    expect(MAX30_WORKOUTS[39]!.title).toBe('Friday Fight: Round 2');
  });

  it('moves on by workouts done, not by the calendar', () => {
    const done = (n: number, at: number): ConditioningLog => ({ id: `m${n}`, kind: 'insanity', startedAt: at, durationSec: 1800, effort: 8, impact: 'high', source: 'manual', programWorkoutId: max30Id(n), maxOutSec: 600 });
    expect(nextMax30([])!.title).toBe('Cardio Challenge');
    expect(nextMax30([done(1, 10), done(2, 20)])!.number).toBe(3);
    // Only the current run counts.
    expect(nextMax30([done(1, 10)], 50)!.number).toBe(1);
  });
});
