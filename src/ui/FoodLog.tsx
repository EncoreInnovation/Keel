/**
 * Log food four ways: a saved meal (one tap), USDA search (exact macros and
 * micros), quick calories, or describe it and let the coach estimate — shown
 * for a yes before anything is saved.
 */

import { useEffect, useState } from 'react';
import { askCoach } from '../ai/client';
import { estimatePrompt, parseEstimate, totals, type EstimateItem, type FoodEntry, type SavedMeal } from '../engine/nutrition';
import { forGrams, mapFdcFood, type FdcFood, type FoodHit } from '../engine/usda';
import { ymd } from '../programs/digDeeper';
import * as repo from '../storage/repository';

type Tab = 'meals' | 'search' | 'quick' | 'describe';

export interface FoodLogProps {
  onBack: () => void;
}

const fmt = (e: { kcal: number; protein: number; carbs: number; fat: number }) =>
  `${Math.round(e.kcal)} kcal · P ${Math.round(e.protein)} · C ${Math.round(e.carbs)} · F ${Math.round(e.fat)}`;

const numberOr = (raw: string, fallback = 0) => {
  const n = Number(raw.replace(',', '.'));
  return raw.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : fallback;
};

export function FoodLog({ onBack }: FoodLogProps) {
  const date = ymd(new Date());
  const [tab, setTab] = useState<Tab>('meals');
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [flash, setFlash] = useState<string | undefined>();

  // Search
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<FoodHit[] | undefined>();
  const [searchNote, setSearchNote] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<FoodHit | undefined>();
  const [grams, setGrams] = useState('100');

  // Quick
  const [quick, setQuick] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' });

  // Describe
  const [described, setDescribed] = useState('');
  const [estimate, setEstimate] = useState<EstimateItem[] | undefined>();
  const [estimateNote, setEstimateNote] = useState<string | undefined>();

  useEffect(() => {
    void repo.getFoodEntries().then((all) => setEntries(all.filter((e) => e.date === date)));
    void repo.getSavedMeals().then(setMeals);
  }, [date]);

  const add = async (items: Omit<FoodEntry, 'id' | 'date' | 'at'>[], message: string) => {
    const now = Date.now();
    const made = items.map((it, i) => ({ ...it, id: `food-${now}-${i}`, date, at: now + i }));
    const all = await repo.addFoodEntries(made);
    setEntries(all.filter((e) => e.date === date));
    setFlash(message);
    window.setTimeout(() => setFlash(undefined), 2500);
  };

  const remove = async (id: string) => {
    const all = await repo.deleteFoodEntry(id);
    setEntries(all.filter((e) => e.date === date));
  };

  const saveAsMeal = async (e: FoodEntry) => {
    const next = [...meals.filter((m) => m.name !== e.name), { id: `meal-${Date.now()}`, name: e.name, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fiber: e.fiber, micros: e.micros }];
    setMeals(next);
    await repo.saveMeals(next);
    setFlash(`Saved “${e.name}” as a meal`);
  };

  const deleteMeal = async (id: string) => {
    const next = meals.filter((m) => m.id !== id);
    setMeals(next);
    await repo.saveMeals(next);
  };

  const search = async () => {
    const q = query.trim();
    if (!q || busy) return;
    setBusy(true);
    setPicked(undefined);
    setSearchNote(undefined);
    try {
      const res = await fetch(`/api/food?q=${encodeURIComponent(q)}`);
      const data = (await res.json().catch(() => undefined)) as { foods?: FdcFood[]; error?: string; demo?: boolean } | undefined;
      if (!res.ok || !data?.foods) {
        setHits([]);
        setSearchNote(data?.error ?? 'Food search is unavailable right now. Use a saved meal, quick calories or Describe.');
      } else {
        setHits(data.foods.map(mapFdcFood).filter((h): h is FoodHit => Boolean(h)));
        if (data.demo) setSearchNote('Running on USDA’s shared demo key — add your own USDA_API_KEY in Vercel for reliable search.');
      }
    } catch {
      setHits([]);
      setSearchNote('Food search needs a connection. Use a saved meal or quick calories offline.');
    }
    setBusy(false);
  };

  const describe = async () => {
    const text = described.trim();
    if (!text || busy) return;
    setBusy(true);
    setEstimate(undefined);
    setEstimateNote(undefined);
    const res = await askCoach(estimatePrompt(text));
    const items = res.ok ? parseEstimate(res.text) : undefined;
    if (!res.ok) setEstimateNote(res.error);
    else if (!items) setEstimateNote('Couldn’t get an estimate that adds up. Add portions (“8 oz chicken, 1 cup rice”) or use Search.');
    setEstimate(items);
    setBusy(false);
  };

  const pickedAmount = picked ? forGrams(picked, numberOr(grams, 100)) : undefined;
  const day = totals(entries);

  return (
    <div className="phase-screen food">
      <div className="phase-screen__eyebrow">Log food</div>
      <div className="food__today" data-numeric>
        Today: {fmt(day)}
      </div>

      <div className="food__tabs" role="tablist">
        {(['meals', 'search', 'quick', 'describe'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`chip${tab === t ? ' chip--active' : ''}`} onClick={() => setTab(t)}>
            {t === 'meals' ? 'Meals' : t === 'search' ? 'Search' : t === 'quick' ? 'Quick' : 'Describe'}
          </button>
        ))}
      </div>

      {flash && <div className="food__flash">{flash}</div>}

      {tab === 'meals' && (
        <div className="food__panel">
          {meals.map((m) => (
            <div key={m.id} className="food__row">
              <button className="food__row-main" onClick={() => void add([{ name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, fiber: m.fiber, micros: m.micros, source: 'meal' }], `Added ${m.name}`)}>
                <span className="food__name">{m.name}</span>
                <span className="food__macros" data-numeric>
                  {fmt(m)}
                </span>
              </button>
              <button className="food__x" aria-label={`Delete saved meal ${m.name}`} onClick={() => void deleteMeal(m.id)}>
                ×
              </button>
            </div>
          ))}
          <p className="food__hint">Starting estimates from your cruise plan. Log your real recipe once (Search or Quick), then “Save as meal” below.</p>
        </div>
      )}

      {tab === 'search' && (
        <div className="food__panel">
          <div className="food__search">
            <input
              type="search"
              aria-label="Search USDA foods"
              placeholder="e.g. chicken breast, jasmine rice"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void search()}
            />
            <button className="btn btn--ghost" onClick={() => void search()} disabled={busy}>
              {busy ? '…' : 'Search'}
            </button>
          </div>
          {searchNote && <p className="food__hint">{searchNote}</p>}
          {picked && pickedAmount ? (
            <div className="food__pick">
              <div className="food__name">{picked.name}</div>
              <label className="food__grams">
                <span>Amount (g)</span>
                <input type="text" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} aria-label="Amount in grams" />
              </label>
              <div className="food__amounts">
                {picked.serving && (
                  <button className="chip" onClick={() => setGrams(String(Math.round(picked.serving!.grams)))}>
                    1 serving · {picked.serving.text}
                  </button>
                )}
                {[100, 150, 200].map((g) => (
                  <button key={g} className="chip" onClick={() => setGrams(String(g))}>
                    {g} g
                  </button>
                ))}
              </div>
              <div className="food__macros" data-numeric>
                {fmt(pickedAmount)}
              </div>
              <div className="checkin-card__row">
                <button
                  className="btn btn--hero"
                  onClick={() => {
                    void add([{ name: `${picked.name} (${Math.round(numberOr(grams, 100))} g)`, ...pickedAmount, source: 'usda' }], `Added ${picked.name}`);
                    setPicked(undefined);
                  }}
                >
                  Add
                </button>
                <button className="btn btn--text" onClick={() => setPicked(undefined)}>
                  Back to results
                </button>
              </div>
            </div>
          ) : (
            hits?.map((h) => (
              <button
                key={h.fdcId}
                className="food__row food__row-main"
                onClick={() => {
                  setPicked(h);
                  setGrams(String(Math.round(h.serving?.grams ?? 100)));
                }}
              >
                <span className="food__name">
                  {h.name}
                  {h.brand ? <span className="food__brand"> · {h.brand}</span> : null}
                </span>
                <span className="food__macros" data-numeric>
                  per 100 g: {fmt(h.per100)}
                </span>
              </button>
            ))
          )}
          {hits && hits.length === 0 && !searchNote && <p className="food__hint">Nothing found. Try fewer words.</p>}
        </div>
      )}

      {tab === 'quick' && (
        <div className="food__panel">
          <input className="food__input" placeholder="What was it? (optional)" aria-label="Food name" value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} />
          <div className="food__quick-grid">
            {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
              <label key={k} className="food__grams">
                <span>{k === 'kcal' ? 'Calories' : `${k[0]!.toUpperCase()}${k.slice(1)} (g)`}</span>
                <input type="text" inputMode="decimal" aria-label={k} value={quick[k]} onChange={(e) => setQuick({ ...quick, [k]: e.target.value })} />
              </label>
            ))}
          </div>
          <button
            className="btn btn--hero"
            disabled={numberOr(quick.kcal) === 0 && numberOr(quick.protein) === 0}
            onClick={() => {
              const p = numberOr(quick.protein);
              const c = numberOr(quick.carbs);
              const f = numberOr(quick.fat);
              const kcal = numberOr(quick.kcal, Math.round(p * 4 + c * 4 + f * 9));
              void add([{ name: quick.name.trim() || 'Quick add', kcal: kcal || Math.round(p * 4 + c * 4 + f * 9), protein: p, carbs: c, fat: f, source: 'quick' }], 'Added');
              setQuick({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
            }}
          >
            Add
          </button>
        </div>
      )}

      {tab === 'describe' && (
        <div className="food__panel">
          <textarea
            className="food__input"
            rows={3}
            aria-label="Describe what you ate"
            placeholder="e.g. 2 slices pepperoni pizza and a Michelob Ultra"
            value={described}
            onChange={(e) => setDescribed(e.target.value)}
          />
          <button className="btn btn--ghost" onClick={() => void describe()} disabled={busy || !described.trim()}>
            {busy ? 'Estimating…' : 'Estimate'}
          </button>
          {estimateNote && <p className="food__hint">{estimateNote}</p>}
          {estimate && (
            <div className="food__pick">
              <p className="food__hint">An estimate, not a label. Check it looks right:</p>
              {estimate.map((it, i) => (
                <div key={i} className="food__row">
                  <span className="food__name">{it.name}</span>
                  <span className="food__macros" data-numeric>
                    {fmt(it)}
                  </span>
                </div>
              ))}
              <div className="checkin-card__row">
                <button
                  className="btn btn--hero"
                  onClick={() => {
                    void add(estimate.map((it) => ({ ...it, source: 'ai' as const })), 'Added the estimate');
                    setEstimate(undefined);
                    setDescribed('');
                  }}
                >
                  Looks right — add
                </button>
                <button className="btn btn--text" onClick={() => setEstimate(undefined)}>
                  Discard
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <section className="food__list" aria-label="Eaten today">
        <h2 className="progress-section__title">Eaten today</h2>
        {entries.length === 0 && <p className="food__hint">Nothing logged yet today.</p>}
        {[...entries].reverse().map((e) => (
          <div key={e.id} className="food__row">
            <div className="food__row-main">
              <span className="food__name">{e.name}</span>
              <span className="food__macros" data-numeric>
                {fmt(e)}
              </span>
              {e.source !== 'meal' && (
                <button className="food__save" onClick={() => void saveAsMeal(e)}>
                  Save as meal
                </button>
              )}
            </div>
            <button className="food__x" aria-label={`Delete ${e.name}`} onClick={() => void remove(e.id)}>
              ×
            </button>
          </div>
        ))}
      </section>

      <button className="btn btn--text" onClick={onBack}>
        Done
      </button>
    </div>
  );
}
