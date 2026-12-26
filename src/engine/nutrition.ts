/**
 * Nutrition: daily targets from the physique style, what's been eaten, what's
 * left, the micronutrients against men's 31–50 daily values, and a guard that
 * speaks up if the weight is coming off faster than muscle can be kept.
 *
 * Pure — storage and the network live elsewhere.
 */

import { styleDef, type PhysiqueStyle } from '../programs/physique';
import { SAFE_WEEKLY_LOSS } from './goals';
import type { BodyMetricLog } from './types';

export const MICROS = ['sodium', 'potassium', 'magnesium', 'calcium', 'iron', 'zinc', 'vitaminD'] as const;
export type Micro = (typeof MICROS)[number];

export interface MicroDef {
  label: string;
  unit: 'mg' | 'mcg';
  /** Men 31–50 (NIH RDA / AI). Sodium is a ceiling, not a target. */
  target: number;
  ceiling?: boolean;
}

export const MICRO_DEFS: Record<Micro, MicroDef> = {
  sodium: { label: 'Sodium', unit: 'mg', target: 2300, ceiling: true },
  potassium: { label: 'Potassium', unit: 'mg', target: 3400 },
  magnesium: { label: 'Magnesium', unit: 'mg', target: 420 },
  calcium: { label: 'Calcium', unit: 'mg', target: 1000 },
  iron: { label: 'Iron', unit: 'mg', target: 8 },
  zinc: { label: 'Zinc', unit: 'mg', target: 11 },
  vitaminD: { label: 'Vitamin D', unit: 'mcg', target: 15 },
};

export const FIBER_TARGET = 38;

export type FoodSource = 'usda' | 'meal' | 'quick' | 'ai';

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

export interface FoodEntry extends Macros {
  id: string;
  /** Local YYYY-MM-DD the food counts toward. */
  date: string;
  at: number;
  name: string;
  source: FoodSource;
  micros?: Partial<Record<Micro, number>>;
}

export interface SavedMeal extends Macros {
  id: string;
  name: string;
  micros?: Partial<Record<Micro, number>>;
}

export interface MacroOverrides {
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface Targets extends Required<Macros> {
  /** Protein was raised to match the latest fat-free mass. */
  proteinFromLeanMass: boolean;
}

export function kcalOf(m: { protein: number; carbs: number; fat: number }): number {
  return Math.round(m.protein * 4 + m.carbs * 4 + m.fat * 9);
}

/** Sunday is the low day: about 250 kcal less, taken from carbs. */
const SUNDAY_CARB_CUT = 62;

/**
 * Today's targets. Protein is never below 1 g per lb of fat-free mass (from
 * the scale) — when it's raised, the extra comes out of carbs so the calories
 * stay put.
 */
export function dailyTargets(style: PhysiqueStyle | undefined, dow: number, fatFreeMassLb?: number, overrides: MacroOverrides = {}): Targets {
  const s = styleDef(style);
  let protein = overrides.protein ?? s.protein;
  let carbs = overrides.carbs ?? s.carbs;
  const fat = overrides.fat ?? s.fat;
  let proteinFromLeanMass = false;
  if (fatFreeMassLb && overrides.protein === undefined && Math.round(fatFreeMassLb) > protein) {
    const floor = Math.round(fatFreeMassLb);
    carbs = Math.max(100, carbs - (floor - protein));
    protein = floor;
    proteinFromLeanMass = true;
  }
  if (dow === 0) carbs = Math.max(80, carbs - SUNDAY_CARB_CUT);
  return { protein, carbs, fat, fiber: FIBER_TARGET, kcal: kcalOf({ protein, carbs, fat }), proteinFromLeanMass };
}

export interface Totals extends Required<Macros> {
  micros: Partial<Record<Micro, number>>;
  /** Entries that carried micronutrient data. */
  withMicros: number;
  entries: number;
}

export function totals(entries: FoodEntry[]): Totals {
  const t: Totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, micros: {}, withMicros: 0, entries: entries.length };
  for (const e of entries) {
    t.kcal += e.kcal;
    t.protein += e.protein;
    t.carbs += e.carbs;
    t.fat += e.fat;
    t.fiber += e.fiber ?? 0;
    if (e.micros && Object.keys(e.micros).length) {
      t.withMicros += 1;
      for (const m of MICROS) if (e.micros[m] !== undefined) t.micros[m] = (t.micros[m] ?? 0) + e.micros[m]!;
    }
  }
  return t;
}

export function left(target: number, eaten: number): number {
  return Math.round(target - eaten);
}

export type MicroStatus = 'good' | 'low' | 'over' | 'none';

/** Green / amber / red for one micronutrient, so far today. */
export function microStatus(micro: Micro, amount: number | undefined): MicroStatus {
  if (amount === undefined) return 'none';
  const d = MICRO_DEFS[micro];
  if (d.ceiling) return amount > d.target ? 'over' : 'good';
  return amount >= d.target * 0.9 ? 'good' : 'low';
}

/**
 * The pace guard. Losing more than 1% of bodyweight a week on top of this
 * much training starts to cost muscle; the fix is a little more food on
 * training days, from carbs. Needs two weigh-ins at least six days apart
 * within the last two weeks.
 */
export function paceGuard(metrics: BodyMetricLog[], now: number): { tooFast: boolean; perWeek?: number } {
  const recent = metrics
    .filter((m) => m.weight !== undefined && m.at <= now && now - m.at <= 14 * 86_400_000)
    .sort((a, b) => a.at - b.at);
  if (recent.length < 2) return { tooFast: false };
  const first = recent[0]!;
  const last = recent[recent.length - 1]!;
  const days = (last.at - first.at) / 86_400_000;
  if (days < 6) return { tooFast: false };
  const perWeek = ((first.weight! - last.weight!) / days) * 7;
  return { tooFast: perWeek > last.weight! * SAFE_WEEKLY_LOSS, perWeek: Math.round(perWeek * 10) / 10 };
}

/* ------------------------------------------------------------------ *
 * The typed-food AI estimate. The model is asked for strict JSON; this
 * parser is the gate — anything that doesn't add up is refused rather than
 * logged as fact.
 * ------------------------------------------------------------------ */

export function estimatePrompt(text: string): string {
  return [
    'You are a nutrition estimator. Estimate the nutrition of this food, as eaten:',
    `"${text.replace(/"/g, "'").slice(0, 400)}"`,
    'Use USDA values for typical US portions. If a portion is not given, assume one typical serving.',
    'Reply with ONLY this JSON, no prose:',
    '{"items":[{"name":"...","kcal":0,"protein_g":0,"carbs_g":0,"fat_g":0,"fiber_g":0,"sodium_mg":0,"potassium_mg":0}]}',
  ].join('\n');
}

export interface EstimateItem extends Macros {
  name: string;
  micros: Partial<Record<Micro, number>>;
}

const num = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined);

/** Parses the model's reply; undefined when it isn't believable. */
export function parseEstimate(reply: string): EstimateItem[] | undefined {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  let data: unknown;
  try {
    data = JSON.parse(reply.slice(start, end + 1));
  } catch {
    return undefined;
  }
  const items = (data as { items?: unknown }).items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 12) return undefined;
  const out: EstimateItem[] = [];
  for (const raw of items as Record<string, unknown>[]) {
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '';
    const kcal = num(raw.kcal, 3000);
    const protein = num(raw.protein_g, 300);
    const carbs = num(raw.carbs_g, 500);
    const fat = num(raw.fat_g, 300);
    if (!name || kcal === undefined || protein === undefined || carbs === undefined || fat === undefined) return undefined;
    // The macros have to roughly add up to the calories (alcohol and rounding allowed for).
    const fromMacros = kcalOf({ protein, carbs, fat });
    if (kcal > 40 && (fromMacros < kcal * 0.6 || fromMacros > kcal * 1.4)) return undefined;
    const micros: Partial<Record<Micro, number>> = {};
    const sodium = num(raw.sodium_mg, 10000);
    const potassium = num(raw.potassium_mg, 10000);
    if (sodium !== undefined) micros.sodium = Math.round(sodium);
    if (potassium !== undefined) micros.potassium = Math.round(potassium);
    out.push({ name, kcal: Math.round(kcal), protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat), fiber: num(raw.fiber_g, 100), micros });
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * The day's meals from the cruise plan — 220 g of protein across five
 * meals. Starting estimates: log your real recipe once and save it over.
 * ------------------------------------------------------------------ */

export const DEFAULT_MEALS: SavedMeal[] = [
  { id: 'meal-shake', name: 'Morning shake (+ creatine)', protein: 70, carbs: 50, fat: 10, fiber: 5, kcal: kcalOf({ protein: 70, carbs: 50, fat: 10 }) },
  { id: 'meal-lunch', name: 'Lunch — chicken, rice, veg', protein: 45, carbs: 60, fat: 15, fiber: 8, kcal: kcalOf({ protein: 45, carbs: 60, fat: 15 }) },
  { id: 'meal-preshift', name: 'Pre-shift meal', protein: 45, carbs: 50, fat: 15, fiber: 8, kcal: kcalOf({ protein: 45, carbs: 50, fat: 15 }) },
  { id: 'meal-kings', name: 'Snack at Kings', protein: 30, carbs: 20, fat: 10, fiber: 3, kcal: kcalOf({ protein: 30, carbs: 20, fat: 10 }) },
  { id: 'meal-aftershift', name: 'After-shift meal', protein: 30, carbs: 15, fat: 15, fiber: 4, kcal: kcalOf({ protein: 30, carbs: 15, fat: 15 }) },
  { id: 'meal-dextrose', name: 'Dextrose 25 g (post-workout)', protein: 0, carbs: 25, fat: 0, fiber: 0, kcal: 100 },
];
