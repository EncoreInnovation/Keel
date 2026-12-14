/**
 * The daily non-negotiables: protein, water, steps, sleep and Kegels. Five
 * chips on the Fuel card that turn purple when done. Protein and Kegels tick
 * themselves (from the food log and the Pelvic Floor session); water is tapped
 * in 16 oz at a time, steps and sleep are typed.
 */

export interface HabitDay {
  waterOz?: number;
  steps?: number;
  sleepHours?: number;
}

export const WATER_GOAL_OZ = 128;
export const WATER_STEP_OZ = 16;
export const STEPS_GOAL = 10_000;
export const SLEEP_GOAL_H = 7;

export type HabitId = 'protein' | 'water' | 'steps' | 'sleep' | 'kegels';

export interface HabitChip {
  id: HabitId;
  label: string;
  done: boolean;
}

export function habitChips(day: HabitDay, proteinEaten: number, proteinTarget: number, kegelsDone: boolean): HabitChip[] {
  const water = day.waterOz ?? 0;
  const steps = day.steps;
  return [
    { id: 'protein', label: `Protein ${Math.round(proteinEaten)}/${proteinTarget} g`, done: proteinEaten >= proteinTarget * 0.95 },
    { id: 'water', label: `Water ${water}/${WATER_GOAL_OZ} oz`, done: water >= WATER_GOAL_OZ },
    { id: 'steps', label: steps === undefined ? 'Steps' : `Steps ${(steps / 1000).toFixed(1)}k`, done: (steps ?? 0) >= STEPS_GOAL },
    { id: 'sleep', label: day.sleepHours === undefined ? 'Sleep' : `Sleep ${day.sleepHours} h`, done: (day.sleepHours ?? 0) >= SLEEP_GOAL_H },
    { id: 'kegels', label: 'Kegels', done: kegelsDone },
  ];
}

/** Water after one more tap; a tap past the goal wraps back to zero so a mis-tap can be undone. */
export function nextWater(oz: number | undefined): number {
  const n = (oz ?? 0) + WATER_STEP_OZ;
  return n > WATER_GOAL_OZ + 2 * WATER_STEP_OZ ? 0 : n;
}
