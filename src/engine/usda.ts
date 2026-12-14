/**
 * USDA FoodData Central search results, mapped to what the food log needs.
 *
 * FDC search returns nutrients per 100 g for every data type, plus a serving
 * size for branded foods. Nutrients are matched by their stable nutrient
 * number (208 = energy kcal, 203 = protein, …), not by name.
 */

import type { Macros, Micro } from './nutrition';

export interface FdcNutrient {
  nutrientNumber?: string;
  nutrientName?: string;
  unitName?: string;
  value?: number;
}

export interface FdcFood {
  fdcId: number;
  description: string;
  dataType?: string;
  brandOwner?: string;
  brandName?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  householdServingFullText?: string;
  foodNutrients?: FdcNutrient[];
}

export interface FoodHit {
  fdcId: number;
  name: string;
  brand?: string;
  /** Per 100 g. */
  per100: Macros & { micros: Partial<Record<Micro, number>> };
  /** The label serving, when the food has one. */
  serving?: { grams: number; text: string };
}

const MACRO_NUMBERS: Record<string, keyof Macros> = { '203': 'protein', '205': 'carbs', '204': 'fat', '291': 'fiber' };
const MICRO_NUMBERS: Record<string, Micro> = { '307': 'sodium', '306': 'potassium', '304': 'magnesium', '301': 'calcium', '303': 'iron', '309': 'zinc', '328': 'vitaminD' };

const titleCase = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s,(])([a-z])/g, (_, p, c: string) => p + c.toUpperCase()) : s);

export function mapFdcFood(food: FdcFood): FoodHit | undefined {
  const per100: FoodHit['per100'] = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, micros: {} };
  let kcal: number | undefined;
  let kj: number | undefined;
  for (const n of food.foodNutrients ?? []) {
    if (n.value === undefined || !n.nutrientNumber) continue;
    if (n.nutrientNumber === '208' || n.nutrientNumber === '957' || n.nutrientNumber === '958') {
      if (n.unitName?.toUpperCase() === 'KJ') kj ??= n.value;
      else kcal ??= n.value;
    }
    const macro = MACRO_NUMBERS[n.nutrientNumber];
    if (macro) per100[macro] = n.value;
    const micro = MICRO_NUMBERS[n.nutrientNumber];
    // Vitamin D sometimes comes in IU (nutrient 324); 328 is always µg.
    if (micro) per100.micros[micro] = n.value;
  }
  per100.kcal = kcal ?? (kj !== undefined ? kj / 4.184 : per100.protein * 4 + per100.carbs * 4 + per100.fat * 9);
  if (!food.description || !Number.isFinite(per100.kcal)) return undefined;
  const unit = food.servingSizeUnit?.toLowerCase();
  const serving =
    food.servingSize && (unit === 'g' || unit === 'grm' || unit === 'ml' || unit === 'mlt')
      ? { grams: food.servingSize, text: food.householdServingFullText ? `${food.householdServingFullText} (${Math.round(food.servingSize)} ${unit === 'g' || unit === 'grm' ? 'g' : 'ml'})` : `${Math.round(food.servingSize)} g` }
      : undefined;
  return { fdcId: food.fdcId, name: titleCase(food.description), brand: food.brandName ?? food.brandOwner, per100, serving };
}

/** Macros and micros for an amount in grams. */
export function forGrams(hit: FoodHit, grams: number): Macros & { micros: Partial<Record<Micro, number>> } {
  const f = grams / 100;
  const r = (v: number, d = 0) => Math.round(v * f * 10 ** d) / 10 ** d;
  const micros: Partial<Record<Micro, number>> = {};
  for (const [k, v] of Object.entries(hit.per100.micros) as [Micro, number][]) micros[k] = r(v, k === 'iron' || k === 'zinc' || k === 'vitaminD' ? 1 : 0);
  return { kcal: r(hit.per100.kcal), protein: r(hit.per100.protein, 1), carbs: r(hit.per100.carbs, 1), fat: r(hit.per100.fat, 1), fiber: r(hit.per100.fiber ?? 0, 1), micros };
}
