/**
 * Dig Deeper mode: loading the plan, logging a workout, logging a finisher,
 * and deciding which finishers to offer after today's workout.
 */

import { CATALOG } from '../../catalog/exercises';
import { recoveryAt } from '../engine/recovery';
import type { ConditioningLog, Exercise, Gym, Muscle, MuscleMap, ProgramSettings, UserProfile } from '../engine/types';
import type { ProgramDay } from './recommendations';
import { cheatSheet, computeDDPlan, DD_BY_ID, DEFAULT_DD_SETTINGS, parseYmd, ymd, type DDLog, type DDPlan } from '../programs/digDeeper';
import { flowDetails } from '../programs/flowDetails';
import { styleDef } from '../programs/physique';
import { dailyFlow, type DailyFlow } from '../programs/push';
import { MAX30_ID_PREFIX, MAX30_START, MAX30_WORKOUTS, max30Id, nextMax30, type Max30Workout } from '../programs/max30';
import {
  nextSessionNumber,
  ropeSession,
  rowerSession,
  saunaSession,
  saunaVisits,
  stairSession,
  totalSeconds,
  type FinisherKind,
  type FinisherResult,
} from '../programs/finishers';
import * as repo from '../storage/repository';
import { rebuildFatigue } from './sessionController';

export interface ProgramState {
  settings: ProgramSettings;
  logs: DDLog[];
  plan: DDPlan;
  /** Dig Deeper is the program and still has workouts left. */
  active: boolean;
}

export function programSettings(profile: UserProfile): ProgramSettings {
  return profile.program ?? { kind: 'dig-deeper', ...DEFAULT_DD_SETTINGS };
}

export async function loadProgram(profile: UserProfile, now: number): Promise<ProgramState> {
  const settings = programSettings(profile);
  const logs = await repo.getProgramLogs();
  const plan = computeDDPlan(settings, logs, ymd(new Date(now)));
  return { settings, logs, plan, active: settings.kind === 'dig-deeper' && !plan.complete };
}

/** What recommendations need to know about a Dig Deeper day. */
export function programDay(state: ProgramState, readiness: number | undefined): ProgramDay {
  const slot = state.plan.today;
  const muscles = slot ? DD_BY_ID.get(slot.workoutId)?.muscles ?? {} : {};
  return {
    readiness,
    // No workout due and nothing logged: a planned rest day.
    restDay: !slot && state.plan.loggedToday.length === 0 && !state.plan.complete,
    trainedToday: state.plan.loggedToday.some((l) => l.type === 'completed' || l.type === 'substitute'),
    muscles: (Object.entries(muscles) as [Muscle, number][]).filter(([, v]) => v >= 0.5).map(([m]) => m),
  };
}

export interface WorkoutLogInput {
  type: DDLog['type'];
  date: string;
  slotId?: string;
  scheduledWorkoutId?: string;
  performedWorkoutId?: string;
  durationMin?: number;
  effort?: number;
  rows?: DDLog['rows'];
  painNotes?: string;
  notes?: string;
}

/** Saves a Dig Deeper log, plus the fatigue entry for anything actually trained. */
export async function logWorkout(input: WorkoutLogInput, now: number): Promise<DDLog> {
  const entry: DDLog = { id: `dd-${now}`, createdAt: now, ...input };
  const workout = input.performedWorkoutId ? DD_BY_ID.get(input.performedWorkoutId) : undefined;
  const trained = (input.type === 'completed' || input.type === 'substitute') && workout;
  const minutes = input.durationMin ?? workout?.minutes ?? 0;
  const fatigue: ConditioningLog | undefined = trained
    ? {
        id: '',
        kind: 'dig-deeper',
        // A log made later for an earlier date still lands on that date.
        startedAt: input.date === ymd(new Date(now)) ? now - minutes * 60_000 : new Date(`${input.date}T12:00:00`).getTime(),
        durationSec: minutes * 60,
        effort: input.effort ?? 7,
        impact: 'low',
        source: 'manual',
        muscles: workout.muscles,
        programWorkoutId: workout.id,
      }
    : undefined;
  await repo.saveProgramLog(entry, fatigue);
  return entry;
}

const IMPACT: Record<FinisherKind, ConditioningLog['impact']> = { stairs: 'low', rope: 'moderate', rower: 'none', sauna: 'none' };
const EFFORT = { easy: 5, right: 7, hard: 9 } as const;

export async function logFinisher(kind: FinisherKind, sessionNumber: number, result: FinisherResult, now: number): Promise<void> {
  await repo.appendConditioningLog({
    id: `fin-${kind}-${now}`,
    kind,
    startedAt: now - result.elapsedSec * 1000,
    durationSec: result.elapsedSec,
    effort: kind === 'sauna' ? 1 : result.rating ? EFFORT[result.rating] : 7,
    impact: IMPACT[kind],
    source: 'manual',
    // Sauna visits and fixed steady sessions (number 0) sit outside the progressions.
    finisherSession: kind === 'sauna' || sessionNumber < 1 ? undefined : sessionNumber,
    rating: result.rating,
  });
}

export interface FinisherPick {
  kind: FinisherKind;
  /** Session number to do next (stairs, rope); sauna visits so far for the sauna. */
  number: number;
  /** Why it's shown, or why it's not today's best pick. */
  note?: string;
  /** A fixed steady stair session of this many minutes instead of the next program session. */
  steadyMinutes?: number;
}

/** What to offer after today's workout at this gym. */
export async function finisherPicks(gym: Gym, now: number): Promise<FinisherPick[]> {
  const [conditioning, sets] = await Promise.all([repo.getConditioningLogs(), repo.getAllSets()]);
  const catalogById = new Map((CATALOG as Exercise[]).map((e) => [e.id, e]));
  const recovery: MuscleMap = recoveryAt(rebuildFatigue(sets, conditioning, catalogById, now), now);
  const hasStairs = gym.equipment.includes('stairClimber');
  const calvesTired = recovery.calves < 0.5;

  const picks: FinisherPick[] = [];
  if (hasStairs) picks.push({ kind: 'stairs', number: nextSessionNumber(conditioning, 'stairs') });
  picks.push({
    kind: 'rope',
    number: nextSessionNumber(conditioning, 'rope'),
    note: calvesTired ? (hasStairs ? 'Calves are still tired — stairs are the better pick today.' : 'Calves are still tired — rest them today.') : undefined,
  });
  if (gym.sauna) picks.push({ kind: 'sauna', number: saunaVisits(conditioning) });
  return picks;
}

/* ------------------------------------------------------------------ *
 * Today's flow: the ordered list, and which steps are already done
 * ------------------------------------------------------------------ */

const FLOW_TICKS = (date: string) => `colossus.flow.${date}`;

/** Steps you tick by hand (the beach add-on, an incline walk, food prep), per day. */
export function readFlowTicks(date: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FLOW_TICKS(date)) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function writeFlowTick(date: string, id: string, done: boolean): Set<string> {
  const ticks = readFlowTicks(date);
  if (done) ticks.add(id);
  else ticks.delete(id);
  try {
    localStorage.setItem(FLOW_TICKS(date), JSON.stringify([...ticks]));
  } catch {
    // Private mode: ticks last until the app closes.
  }
  return ticks;
}

const CHEAT_TICKS = (date: string, slotId: string) => `colossus.cheat.${date}.${slotId}`;

/** Moves ticked off on today's cheat sheet. */
export function readCheatTicks(date: string, slotId: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHEAT_TICKS(date, slotId)) ?? '[]') as string[];
  } catch {
    return [];
  }
}

export function writeCheatTicks(date: string, slotId: string, ticks: string[]): void {
  try {
    localStorage.setItem(CHEAT_TICKS(date, slotId), JSON.stringify(ticks));
  } catch {
    // Private mode: ticks last until the app closes.
  }
}

export interface TodayFlow {
  flow: DailyFlow;
  done: Set<string>;
  max30?: Max30Workout;
  stairNumber: number;
  ropeNumber: number;
  rowerNumber: number;
  saunaVisits: number;
  /** "Details ▾" lines for each step, by item id. */
  details: Record<string, string[]>;
  /** Latest weigh-in, lb. */
  bodyweightLb?: number;
}

export async function loadFlow(state: ProgramState, gym: Gym, profile: UserProfile, readiness: number | undefined, now: number): Promise<TodayFlow> {
  const [conditioning, sets, pillars, metrics] = await Promise.all([repo.getConditioningLogs(), repo.getAllSets(), repo.getPillarLogs(), repo.getBodyMetrics()]);
  const bodyweightLb = [...metrics].sort((x, y) => y.at - x.at).find((m) => m.weight !== undefined)?.weight ?? profile.bodyweight;
  const catalogById = new Map((CATALOG as Exercise[]).map((e) => [e.id, e]));
  const recovery = recoveryAt(rebuildFatigue(sets, conditioning, catalogById, now), now);
  const date = ymd(new Date(now));
  const date0 = ymd(new Date(now));
  // A MAX:30 workout logged today keeps its own name on today's list; otherwise the next one.
  const loggedToday = conditioning.find((c) => c.programWorkoutId?.startsWith(MAX30_ID_PREFIX) && ymd(new Date(c.startedAt)) === date0);
  const max30 = loggedToday
    ? MAX30_WORKOUTS[Number(loggedToday.programWorkoutId!.slice(MAX30_ID_PREFIX.length)) - 1]
    : nextMax30(conditioning, parseYmd(MAX30_START).getTime());
  const stairNumber = nextSessionNumber(conditioning, 'stairs');
  const ropeNumber = nextSessionNumber(conditioning, 'rope');
  const rowerNumber = nextSessionNumber(conditioning, 'rower');
  const visits = saunaVisits(conditioning);
  const base = profile.stairBaseLevel;

  const flow = dailyFlow({
    date,
    ddWorkoutId: state.plan.today?.workoutId ?? state.plan.loggedToday.find((l) => l.slotId)?.scheduledWorkoutId,
    max30,
    hasStairs: gym.equipment.includes('stairClimber'),
    hasSauna: Boolean(gym.sauna),
    stairNumber,
    stairSummary: stairSession(stairNumber, base).summary,
    stairMinutes: Math.round(totalSeconds(stairSession(stairNumber, base)) / 60),
    hasRower: gym.equipment.includes('rower'),
    rowerNumber,
    rowerSummary: rowerSession(rowerNumber).summary,
    rowerMinutes: Math.round(totalSeconds(rowerSession(rowerNumber)) / 60),
    ropeNumber,
    ropeSummary: ropeSession(ropeNumber).summary,
    saunaMinutes: Math.round(totalSeconds(saunaSession(visits)) / 60),
    calvesTired: recovery.calves < 0.5,
    readiness,
    addOn: styleDef(profile.physiqueStyle).addOn,
  });

  // What's already done today, from the logs.
  const today = (t: number) => ymd(new Date(t)) === date;
  const condToday = conditioning.filter((c) => today(c.startedAt));
  const pillarCount = (kind: string) => pillars.filter((p) => p.kind === kind && p.completedAt && today(p.completedAt)).length;
  const has = (kind: string) => condToday.some((c) => c.kind === kind);
  const done = readFlowTicks(date);
  const mark = (id: string, ok: boolean) => ok && done.add(id);
  mark('warmup', pillarCount('warmup') > 0);
  mark('dd', state.plan.loggedToday.some((l) => l.type === 'completed' || l.type === 'substitute'));
  // Stairs and rowing stand in for each other ("Row instead"), so they count together.
  const machineToday = condToday.filter((c) => c.kind === 'stairs' || c.kind === 'rower').length;
  const amMachine = flow.am.some((i) => i.id.startsWith('stairs') || i.id === 'rower');
  mark('stairs', machineToday > 0);
  mark('stairs-steady', machineToday > 0);
  mark('rower', machineToday > 0);
  // The night's session counts once the morning's is logged too.
  mark('stairs-pm', machineToday > (amMachine ? 1 : 0));
  mark('row-pm', machineToday > (amMachine ? 1 : 0));
  mark('rope', has('rope'));
  mark('cooldown-am', pillarCount('cooldown') > 0);
  mark('cooldown-pm', pillarCount('cooldown') > 1);
  mark('sauna-am', has('sauna'));
  mark('pelvic', pillarCount('pelvic') > 0);
  mark('max30', condToday.some((c) => c.programWorkoutId?.startsWith(MAX30_ID_PREFIX)));
  mark('hipflow', pillarCount('hipflow') > 0);
  mark('hipflow-pm', pillarCount('hipflow') > 0);
  mark('unlock', pillarCount('unlock') > 0);
  mark('control-pm', pillarCount('control') > 0);
  mark('shiftprep', pillarCount('shiftprep') > 0);
  mark('unwind', pillarCount('unwind') > 0);

  const ddToday = state.plan.today?.workoutId ?? state.plan.loggedToday.find((l) => l.slotId)?.performedWorkoutId;
  const ctx = { cheatSheet: ddToday ? cheatSheet(ddToday, state.logs) : undefined, bodyweightLb, stairBase: base, stairNumber, ropeNumber, rowerNumber, saunaVisits: visits, taper: flow.push?.phase.id === 'taper', addOn: styleDef(profile.physiqueStyle).addOn };
  const details = Object.fromEntries([...flow.am, ...flow.pm].map((item) => [item.id, flowDetails(item, ctx)]));

  return { flow, done, max30, stairNumber, ropeNumber, rowerNumber, saunaVisits: visits, details, bodyweightLb };
}

/** Saves a MAX:30 workout: its Max Out time, and the fatigue of a plyometric session. */
export async function logMax30(workout: Max30Workout, minutes: number, maxOutSec: number | undefined, effort: number, now: number): Promise<void> {
  await repo.appendConditioningLog({
    id: `max30-${workout.number}-${now}`,
    kind: 'insanity',
    startedAt: now - minutes * 60_000,
    durationSec: minutes * 60,
    effort,
    impact: 'high',
    source: 'manual',
    programWorkoutId: max30Id(workout.number),
    maxOutSec,
  });
}
