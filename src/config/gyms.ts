/**
 * The two places training actually happens.
 *
 * These are seeded defaults, not fixed truth — Settings edits them and the
 * edits persist. They live here rather than inline in Setup so the engine
 * tests, the setup flow, and the settings editor all reason about the same
 * inventory instead of three drifting copies.
 *
 * The plate counts matter more than they look. `pairsPerPlate` is PAIRS, not
 * individual plates: 2×25 lb plates is one pair, and 6×10 lb plates is three
 * pairs. Getting that wrong would silently double every barbell prescription.
 */

import type { Gym, UserProfile } from '../engine/types';
import { DEFAULT_DD_SETTINGS } from '../programs/digDeeper';

/** Dates the countdown strip shows besides Q4, birthday and the seasons. */
export const DEFAULT_EVENTS = [{ label: 'Miami trip', date: '2027-01-21' }];

/** 2×25 and 6×10 — one pair of 25s, three pairs of 10s. Shared across both bars. */
const HOME_PLATES = { plates: [25, 10], pairsPerPlate: [1, 3] };

export const HOME_GYM: Gym = {
  id: 'home',
  name: 'Home',
  dumbbells: [10, 20, 30],
  dumbbellsPaired: true,
  barbell: { barWeight: 45, ...HOME_PLATES },
  ezBar: { barWeight: 25, ...HOME_PLATES },
  kettlebells: [],
  equipment: [
    'bodyweight',
    'dumbbell',
    'barbell',
    'ezBar',
    'band',
    'suspension',
    'pullupBar',
    'abRoller',
    'punchingBag',
    'mat',
    'wall',
    'chair',
  ],
};

export const APARTMENT_GYM: Gym = {
  id: 'apartment',
  name: 'Apartment gym',
  // From photos of the actual room: a fixed rack topping out at 50, a dual
  // adjustable functional trainer (cables, rope and straight-bar attachments,
  // pull-up bar on top), adjustable bench, seated leg press, TRX straps,
  // kettlebells (4, 6, 12 and 16 kg), 10–18 lb slam balls, battle ropes. No barbell, plates, rack,
  // or dedicated pulldown/row/leg-curl stations — the cable trainer covers
  // those patterns. Cardio (treadmills, ellipticals, bike) is logged as
  // conditioning, not prescribed here.
  dumbbells: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50],
  dumbbellsPaired: true,
  kettlebells: [8.8, 13.2, 26.4, 35.2],
  medicineBalls: [10, 12, 14, 16, 18],
  equipment: [
    'bodyweight',
    'dumbbell',
    'kettlebell',
    'cable',
    'legPress',
    'bench',
    'pullupBar',
    'suspension',
    'medicineBall',
    'battleRopes',
    'mat',
    'wall',
    'chair',
  ],
};

/**
 * A standard Fitness Connection floor. Publicly confirmed for both clubs: a
 * functional training rig with Olympic bars and bumper plates, heavy bags, a
 * turf area with tire flips, battle ropes and plyo boxes, and a full cardio
 * theater (treadmills, ellipticals, bikes, stair climbers).
 *
 * The rest is the typical big-box layout, NOT confirmed per club — dumbbell
 * range, kettlebell sizes, machine line-up, Smith machine. Verify in person and
 * correct in Settings; a prescription for kit that isn't there is the one
 * failure this inventory exists to prevent. No sled until one is confirmed.
 * A bench or plyo box stands in wherever the catalog asks for a chair.
 */
const FC_STANDARD: Omit<Gym, 'id' | 'name'> = {
  dumbbells: Array.from({ length: 20 }, (_, i) => (i + 1) * 5), // 5–100
  dumbbellsPaired: true,
  barbell: { barWeight: 45, plates: [45, 35, 25, 10, 5, 2.5], pairsPerPlate: [4, 2, 2, 2, 2, 2] },
  ezBar: { barWeight: 25, plates: [25, 10, 5, 2.5], pairsPerPlate: [2, 2, 2, 2] },
  kettlebells: [15, 20, 25, 30, 35, 40, 45, 53, 62, 70],
  equipment: [
    'bodyweight',
    'dumbbell',
    'barbell',
    'ezBar',
    'kettlebell',
    'cable',
    'legPress',
    'bench',
    'pullupBar',
    'squatRack',
    'smithMachine',
    'machine',
    'plyoBox',
    'medicineBall',
    'battleRopes',
    'punchingBag',
    'mat',
    'wall',
    'chair',
    'stairClimber',
    'rower',
  ],
};

/** Fitness Connection North Hills, Raleigh — the home club. Has a sauna. */
export const FC_NORTH_HILLS_GYM: Gym = { id: 'fc-north-hills', name: 'FC North Hills', ...FC_STANDARD, sauna: true };

/** Fitness Connection RTP, 4700 Emperor Blvd, Durham — the one near RDU. */
export const FC_RTP_GYM: Gym = { id: 'fc-rtp', name: 'FC RTP', ...FC_STANDARD };

/**
 * Planet Fitness, Glenwood Ave, Raleigh — where training started on Dec 21.
 * A standard Planet Fitness floor, NOT confirmed for this club: dumbbells to
 * 75, benches, a Smith machine, cables, selectorized machines, pull-up
 * handles (assisted pull-up machine or cable crossover) and StairMasters; no barbells, no squat rack, no kettlebells and no sauna.
 * Correct it in Settings once you've walked the floor.
 */
export const PF_GLENWOOD_GYM: Gym = {
  id: 'pf-glenwood',
  name: 'PF Glenwood',
  dumbbells: Array.from({ length: 15 }, (_, i) => (i + 1) * 5), // 5–75
  dumbbellsPaired: true,
  kettlebells: [],
  equipment: ['bodyweight', 'dumbbell', 'bench', 'cable', 'smithMachine', 'machine', 'legPress', 'pullupBar', 'mat', 'wall', 'chair', 'stairClimber', 'rower'],
};

export const DEFAULT_GYMS: Gym[] = [HOME_GYM, APARTMENT_GYM, PF_GLENWOOD_GYM, FC_NORTH_HILLS_GYM, FC_RTP_GYM];

/** What the apartment kettlebells were guessed as before the real ones were counted. */
const OLD_APARTMENT_KETTLEBELLS = [25, 35, 45];

/** The Miami trip goal: about 1% of bodyweight a week from the Dec 14 weigh-in. */
export const TRIP_GOAL = { date: new Date(2027, 0, 21, 23, 59, 59, 999).getTime(), weight: 278, bodyFatPct: 21 };
/** The push goal he chose on Dec 26: 270 lb and 20% by the trip — aggressive on purpose. */
export const PUSH_GOAL = { date: TRIP_GOAL.date, weight: 270, bodyFatPct: 20 };
/** After the cruise: 15% body fat while keeping the Dec 14 lean mass (226.8 lb ÷ 0.85). */
export const LEAN_GOAL = { weight: 267, bodyFatPct: 15 };

function goalsUntouched(p: UserProfile): boolean {
  const dateDefault = p.goalDate === undefined || new Date(p.goalDate).getMonth() === 11 && new Date(p.goalDate).getDate() === 31;
  return dateDefault && (p.goalWeight === undefined || p.goalWeight === 250) && (p.goalBodyFatPct === undefined || p.goalBodyFatPct === 15);
}

/** Bumped whenever `upgradeGyms` learns a new one-time change. */
export const INVENTORY_REV = 7;

/**
 * Bring a saved profile up to date with what's been learned since it was set
 * up. Setup copies the defaults into the profile, so a corrected default never
 * reaches an existing install on its own.
 *
 * Each step runs once (tracked by `inventoryRev`), so anything changed in
 * Settings afterwards stays changed — remove the stair climber from a gym and
 * the next launch won't put it back. Returns the same object when nothing
 * changes, so callers can skip the save.
 */
export function upgradeGyms(profile: UserProfile): UserProfile {
  const rev = profile.inventoryRev ?? 0;
  let changed = false;
  let gyms = profile.gyms.map((gym) => {
    if (gym.id !== APARTMENT_GYM.id) return gym;
    let next = gym;
    const stale =
      gym.kettlebells.length === OLD_APARTMENT_KETTLEBELLS.length &&
      gym.kettlebells.every((w, i) => w === OLD_APARTMENT_KETTLEBELLS[i]);
    if (stale) next = { ...next, kettlebells: [...APARTMENT_GYM.kettlebells] };
    if (!next.medicineBalls) next = { ...next, medicineBalls: [...APARTMENT_GYM.medicineBalls!] };
    if (next !== gym) changed = true;
    return next;
  });
  let next: UserProfile = profile;

  if (rev < 2) {
    // Both Fitness Connection clubs have stair climbers; North Hills has a
    // sauna. Dig Deeper became the lifting program on Mon Oct 26 2026.
    gyms = gyms.map((gym) => {
      if (!gym.id.startsWith('fc-')) return gym;
      let g = gym;
      if (!g.equipment.includes('stairClimber')) g = { ...g, equipment: [...g.equipment, 'stairClimber'] };
      if (g.id === FC_NORTH_HILLS_GYM.id && g.sauna === undefined) g = { ...g, sauna: true };
      return g;
    });
    next = { ...next, program: next.program ?? { kind: 'dig-deeper', ...DEFAULT_DD_SETTINGS } };
    changed = true;
  }

  if (rev < 3) {
    // The 40-day cruise push: Dig Deeper restarts at Week 1 on Mon Dec 14
    // (Mon–Fri), and the Miami trip on Thu Jan 21 joins the countdowns.
    if (next.program?.kind === 'dig-deeper' && next.program.startDate === '2026-10-26') {
      next = { ...next, program: { kind: 'dig-deeper', ...DEFAULT_DD_SETTINGS } };
    }
    if (!next.events) next = { ...next, events: [...DEFAULT_EVENTS] };
    changed = true;
  }

  if (rev < 4) {
    // Dec 14 weigh-in (294.5 lb, 23% fat, 226.8 lb lean): 250 lb at 15% would
    // cost lean mass, and Dec 31 is too close. The goal becomes the trip —
    // about 1% of bodyweight a week to Jan 21. Only untouched defaults move.
    if (goalsUntouched(next)) {
      next = { ...next, goalDate: TRIP_GOAL.date, goalWeight: TRIP_GOAL.weight, goalBodyFatPct: TRIP_GOAL.bodyFatPct };
    }
    changed = true;
  }

  if (rev < 5 && !gyms.some((g) => g.id === PF_GLENWOOD_GYM.id)) {
    // Dec 21: training moves to Planet Fitness Glenwood. The FC clubs stay one tap away.
    gyms = [...gyms, { ...PF_GLENWOOD_GYM, dumbbells: [...PF_GLENWOOD_GYM.dumbbells], equipment: [...PF_GLENWOOD_GYM.equipment] }];
    next = { ...next, activeGymId: PF_GLENWOOD_GYM.id };
    changed = true;
  } else if (rev < 5) {
    changed = true;
  }

  if (rev < 6) {
    // Dec 26: "go for 270". Only the trip goal the app itself set moves.
    if (next.goalWeight === TRIP_GOAL.weight && next.goalBodyFatPct === TRIP_GOAL.bodyFatPct && next.goalDate === TRIP_GOAL.date) {
      next = { ...next, goalWeight: PUSH_GOAL.weight, goalBodyFatPct: PUSH_GOAL.bodyFatPct };
    }
    changed = true;
  }

  if (rev < 7) {
    // Dec 28: the rowing program. PF Glenwood and the FC clubs have rowers (remove in Settings if one doesn't).
    gyms = gyms.map((g) => (g.id === PF_GLENWOOD_GYM.id || g.id.startsWith('fc-')) && !g.equipment.includes('rower') ? { ...g, equipment: [...g.equipment, 'rower'] } : g);
    changed = true;
  }

  if (!changed) return profile;
  return { ...next, gyms, inventoryRev: INVENTORY_REV };
}
