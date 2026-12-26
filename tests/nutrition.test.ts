import { clear } from 'idb-keyval';
import { beforeEach, describe, expect, it } from 'vitest';
import { habitChips, nextWater } from '../src/engine/habits';
import { dailyTargets, DEFAULT_MEALS, kcalOf, microStatus, paceGuard, parseEstimate, totals, type FoodEntry } from '../src/engine/nutrition';
import { forGrams, mapFdcFood, type FdcFood } from '../src/engine/usda';
import { trainedDates, weekStrip } from '../src/engine/week';
import { STYLE_ORDER, STYLES } from '../src/programs/physique';
import { keelStore } from '../src/storage/db';
import { addFoodEntries, deleteFoodEntry, exportAll, getFoodEntries, getHabits, getSavedMeals, importAll, saveMeals, updateHabits } from '../src/storage/repository';

const DAY = 86_400_000;
const entry = (over: Partial<FoodEntry>): FoodEntry => ({ id: 'e', date: '2026-12-15', at: 1, name: 'x', kcal: 0, protein: 0, carbs: 0, fat: 0, source: 'quick', ...over });

beforeEach(async () => {
  await clear(keelStore);
});

describe('physique styles and targets', () => {
  it('keeps every style near 2,300 kcal on a training day', () => {
    for (const id of STYLE_ORDER) {
      const t = dailyTargets(id, 2);
      expect(t.kcal, id).toBeGreaterThan(2200);
      expect(t.kcal, id).toBeLessThan(2350);
    }
  });

  it('drops about 250 kcal from carbs on Sunday', () => {
    const tue = dailyTargets('model', 2);
    const sun = dailyTargets('model', 0);
    expect(tue.kcal - sun.kcal).toBeGreaterThan(240);
    expect(sun.protein).toBe(tue.protein);
    expect(sun.carbs).toBe(tue.carbs - 62);
  });

  it('raises protein to 1 g per lb of fat-free mass, taking it out of carbs', () => {
    const t = dailyTargets('athlete', 2, 226.8);
    expect(t.protein).toBe(227);
    expect(t.carbs).toBe(STYLES.athlete.carbs - 27);
    expect(t.proteinFromLeanMass).toBe(true);
    expect(dailyTargets('bodybuilder', 2, 226.8).proteinFromLeanMass).toBe(false); // 230 is already higher
  });

  it('uses your own grams when you set them', () => {
    const t = dailyTargets('model', 2, 226.8, { protein: 240, fat: 70 });
    expect(t.protein).toBe(240);
    expect(t.fat).toBe(70);
    expect(t.kcal).toBe(kcalOf({ protein: 240, carbs: 170, fat: 70 }));
  });

  it('seeds the cruise-plan meals at 220 g of protein, plus a post-workout dextrose', () => {
    expect(DEFAULT_MEALS.reduce((t, m) => t + m.protein, 0)).toBe(220);
    expect(DEFAULT_MEALS.find((m) => m.id === 'meal-dextrose')).toMatchObject({ carbs: 25, kcal: 100 });
  });
});

describe('totals and micros', () => {
  it('adds up the day and counts which foods carried micros', () => {
    const t = totals([
      entry({ kcal: 500, protein: 40, carbs: 50, fat: 15, fiber: 6, micros: { sodium: 800, potassium: 600 } }),
      entry({ kcal: 300, protein: 30, carbs: 20, fat: 10 }),
    ]);
    expect(t).toMatchObject({ kcal: 800, protein: 70, carbs: 70, fat: 25, fiber: 6, withMicros: 1, entries: 2 });
    expect(t.micros).toEqual({ sodium: 800, potassium: 600 });
  });

  it('treats sodium as a ceiling and the rest as targets', () => {
    expect(microStatus('sodium', 2000)).toBe('good');
    expect(microStatus('sodium', 2600)).toBe('over');
    expect(microStatus('magnesium', 400)).toBe('good');
    expect(microStatus('magnesium', 200)).toBe('low');
    expect(microStatus('zinc', undefined)).toBe('none');
  });
});

describe('pace guard', () => {
  const now = new Date(2026, 11, 28).getTime();
  it('speaks up past 1% of bodyweight a week', () => {
    const fast = paceGuard([{ id: 'a', at: now - 7 * DAY, weight: 294.5 }, { id: 'b', at: now, weight: 288 }], now);
    expect(fast.tooFast).toBe(true);
    expect(fast.perWeek).toBe(6.5);
    expect(paceGuard([{ id: 'a', at: now - 7 * DAY, weight: 294.5 }, { id: 'b', at: now, weight: 292 }], now).tooFast).toBe(false);
  });

  it('waits for two weigh-ins six or more days apart', () => {
    expect(paceGuard([{ id: 'a', at: now - 3 * DAY, weight: 294.5 }, { id: 'b', at: now, weight: 288 }], now).tooFast).toBe(false);
  });
});

describe('AI food estimate parser', () => {
  it('accepts JSON that adds up, even wrapped in prose or a code fence', () => {
    const reply = 'Sure!\n```json\n{"items":[{"name":"Pepperoni pizza, 2 slices","kcal":620,"protein_g":26,"carbs_g":70,"fat_g":26,"fiber_g":4,"sodium_mg":1400}]}\n```';
    const items = parseEstimate(reply)!;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ name: 'Pepperoni pizza, 2 slices', kcal: 620, protein: 26, micros: { sodium: 1400 } });
  });

  it('rejects nonsense', () => {
    expect(parseEstimate('I think about 500 calories')).toBeUndefined();
    expect(parseEstimate('{"items":[]}')).toBeUndefined();
    expect(parseEstimate('{"items":[{"name":"Burger","kcal":"lots","protein_g":30,"carbs_g":40,"fat_g":20}]}')).toBeUndefined();
    // Macros that can't make the calories.
    expect(parseEstimate('{"items":[{"name":"Salad","kcal":900,"protein_g":5,"carbs_g":10,"fat_g":2}]}')).toBeUndefined();
    expect(parseEstimate('{"items":[{"name":"Steak","kcal":-5,"protein_g":50,"carbs_g":0,"fat_g":20}]}')).toBeUndefined();
  });
});

describe('USDA search mapping', () => {
  // The shape FoodData Central returns from /foods/search (values per 100 g).
  const chicken: FdcFood = {
    fdcId: 171477,
    description: 'CHICKEN, BROILERS OR FRYERS, BREAST, MEAT ONLY, COOKED, ROASTED',
    dataType: 'SR Legacy',
    foodNutrients: [
      { nutrientNumber: '208', nutrientName: 'Energy', unitName: 'KCAL', value: 165 },
      { nutrientNumber: '203', nutrientName: 'Protein', unitName: 'G', value: 31.0 },
      { nutrientNumber: '204', nutrientName: 'Total lipid (fat)', unitName: 'G', value: 3.57 },
      { nutrientNumber: '205', nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 0 },
      { nutrientNumber: '307', nutrientName: 'Sodium, Na', unitName: 'MG', value: 74 },
      { nutrientNumber: '306', nutrientName: 'Potassium, K', unitName: 'MG', value: 256 },
      { nutrientNumber: '309', nutrientName: 'Zinc, Zn', unitName: 'MG', value: 1.0 },
    ],
  };
  const bar: FdcFood = {
    fdcId: 2000001,
    description: 'Protein Bar',
    dataType: 'Branded',
    brandOwner: 'Example Foods',
    servingSize: 60,
    servingSizeUnit: 'g',
    householdServingFullText: '1 bar',
    foodNutrients: [
      { nutrientNumber: '208', unitName: 'KCAL', value: 350 },
      { nutrientNumber: '203', unitName: 'G', value: 33.3 },
      { nutrientNumber: '204', unitName: 'G', value: 11.7 },
      { nutrientNumber: '205', unitName: 'G', value: 36.7 },
      { nutrientNumber: '291', unitName: 'G', value: 16.7 },
    ],
  };

  it('reads macros and micros by nutrient number, per 100 g', () => {
    const hit = mapFdcFood(chicken)!;
    expect(hit.name).toBe('Chicken, Broilers Or Fryers, Breast, Meat Only, Cooked, Roasted');
    expect(hit.per100).toMatchObject({ kcal: 165, protein: 31, fat: 3.57, carbs: 0 });
    expect(hit.per100.micros).toEqual({ sodium: 74, potassium: 256, zinc: 1 });
  });

  it('scales to the amount eaten and keeps the label serving', () => {
    const six = forGrams(mapFdcFood(chicken)!, 170);
    expect(six.kcal).toBe(281);
    expect(six.protein).toBe(52.7);
    expect(six.micros.zinc).toBe(1.7);
    const hit = mapFdcFood(bar)!;
    expect(hit.brand).toBe('Example Foods');
    expect(hit.serving).toEqual({ grams: 60, text: '1 bar (60 g)' });
    expect(forGrams(hit, 60).protein).toBe(20);
  });
});

describe('daily non-negotiables', () => {
  it('ticks protein, water, steps, sleep and Kegels', () => {
    const chips = habitChips({ waterOz: 128, steps: 10400, sleepHours: 6.5 }, 215, 225, true);
    expect(Object.fromEntries(chips.map((c) => [c.id, c.done]))).toEqual({ protein: true, water: true, steps: true, sleep: false, kegels: true });
    expect(chips.find((c) => c.id === 'steps')!.label).toBe('Steps 10.4k');
  });

  it('adds water 16 oz a tap, and wraps to zero after an overshoot', () => {
    expect(nextWater(undefined)).toBe(16);
    expect(nextWater(112)).toBe(128);
    expect(nextWater(160)).toBe(0);
  });
});

describe('week strip', () => {
  it('checks trained days Mon–Sun and rings today', () => {
    const now = new Date(2026, 11, 16, 9).getTime(); // Wed Dec 16
    const trained = trainedDates(
      [{ date: '2026-12-14', type: 'completed' }, { date: '2026-12-15', type: 'skipped' }],
      [{ kind: 'sauna', startedAt: new Date(2026, 11, 15, 10).getTime() }, { kind: 'stairs', startedAt: new Date(2026, 11, 16, 8).getTime() }],
      [],
    );
    const days = weekStrip(now, trained);
    expect(days.map((d) => d.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(days.map((d) => d.state)).toEqual(['done', 'missed', 'today-done', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
    expect(days[0]!.day).toBe(14);
  });

  it('starts the week on Monday even on a Sunday', () => {
    const days = weekStrip(new Date(2026, 11, 20, 9).getTime(), new Set());
    expect(days[0]!.date).toBe('2026-12-14');
    expect(days[6]!.state).toBe('today');
  });
});

describe('storage and backup', () => {
  it('logs and deletes food, seeds the cruise meals, keeps habits by day', async () => {
    await addFoodEntries([entry({ id: 'a', kcal: 300 }), entry({ id: 'b', kcal: 200, at: 2 })]);
    expect((await deleteFoodEntry('a')).map((e) => e.id)).toEqual(['b']);
    expect((await getSavedMeals()).length).toBe(DEFAULT_MEALS.length);
    await updateHabits('2026-12-15', { waterOz: 32 });
    await updateHabits('2026-12-15', { steps: 8000 });
    expect((await getHabits())['2026-12-15']).toEqual({ waterOz: 32, steps: 8000 });
  });

  it('round-trips through the backup; older backups still import', async () => {
    await addFoodEntries([entry({ id: 'a', kcal: 300 })]);
    await saveMeals([{ id: 'm', name: 'My shake', kcal: 500, protein: 60, carbs: 40, fat: 10 }]);
    await updateHabits('2026-12-15', { waterOz: 64 });
    const snapshot = await exportAll(1);
    await clear(keelStore);
    await importAll(snapshot);
    expect((await getFoodEntries()).map((e) => e.id)).toEqual(['a']);
    expect((await getSavedMeals())[0]!.name).toBe('My shake');
    expect((await getHabits())['2026-12-15']!.waterOz).toBe(64);

    const legacy = { ...snapshot, nutritionLogs: undefined, savedMeals: undefined, habits: undefined };
    await importAll(legacy);
    expect(await getFoodEntries()).toEqual([]);
    expect((await getSavedMeals()).length).toBe(DEFAULT_MEALS.length);
  });
});
