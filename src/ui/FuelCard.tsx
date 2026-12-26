/**
 * Fuel — what's left to eat today, at a glance. Calories and protein left as
 * rings, carbs / fat / fiber as bars, the micronutrients against men's daily
 * values, and the five daily non-negotiables as chips.
 *
 * Reads its own data so Today doesn't have to thread it through; bump
 * `refreshKey` after logging food elsewhere.
 */

import { useEffect, useState } from 'react';
import { habitChips, nextWater, type HabitDay, type HabitId } from '../engine/habits';
import { dailyTargets, left, MICRO_DEFS, MICROS, microStatus, paceGuard, totals, type FoodEntry } from '../engine/nutrition';
import type { BodyMetricLog, UserProfile } from '../engine/types';
import { styleDef } from '../programs/physique';
import { ymd } from '../programs/digDeeper';
import * as repo from '../storage/repository';

export interface FuelCardProps {
  profile: UserProfile;
  now: number;
  onOpenFood: () => void;
  refreshKey?: number;
}

function Ring({ frac, label, value, of }: { frac: number; label: string; value: string; of: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  return (
    <div className="fuel__ring">
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--track)" strokeWidth="8" />
        {f > 0 && (
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${c * f} ${c}`}
          transform="rotate(-90 32 32)"
        />
        )}
      </svg>
      <div className="fuel__ring-text">
        <span className="fuel__ring-value" data-numeric>
          {value}
        </span>
        <span className="fuel__ring-label">{label}</span>
        <span className="fuel__ring-of">{of}</span>
      </div>
    </div>
  );
}

function Bar({ label, eaten, target, unit = 'g' }: { label: string; eaten: number; target: number; unit?: string }) {
  return (
    <div className="fuel__bar">
      <span className="fuel__bar-label">{label}</span>
      <span className="fuel__bar-track">
        <i style={{ width: `${Math.min(100, (eaten / target) * 100)}%` }} />
      </span>
      <span className="fuel__bar-value" data-numeric>
        {Math.round(eaten)} / {target} {unit}
      </span>
    </div>
  );
}

export function FuelCard({ profile, now, onOpenFood, refreshKey }: FuelCardProps) {
  const date = ymd(new Date(now));
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [metrics, setMetrics] = useState<BodyMetricLog[]>([]);
  const [habits, setHabits] = useState<HabitDay>({});
  const [kegels, setKegels] = useState(false);
  const [showMicros, setShowMicros] = useState(false);
  const [editing, setEditing] = useState<HabitId | undefined>();
  const [draft, setDraft] = useState('');

  useEffect(() => {
    void Promise.all([repo.getFoodEntries(), repo.getBodyMetrics(), repo.getHabits(), repo.getPillarLogs()]).then(([food, m, h, pillars]) => {
      setEntries(food.filter((e) => e.date === date));
      setMetrics(m);
      setHabits(h[date] ?? {});
      setKegels(pillars.some((p) => p.kind === 'pelvic' && p.completedAt !== undefined && ymd(new Date(p.completedAt)) === date));
    });
  }, [date, refreshKey]);

  const fatFree = [...metrics].sort((a, b) => b.at - a.at).find((m) => m.fatFreeMass !== undefined)?.fatFreeMass;
  const targets = dailyTargets(profile.physiqueStyle, new Date(now).getDay(), fatFree, profile.macroOverrides);
  const eaten = totals(entries);
  const pace = paceGuard(metrics, now);
  const kcalLeft = left(targets.kcal, eaten.kcal);
  const proteinLeft = left(targets.protein, eaten.protein);
  const chips = habitChips(habits, eaten.protein, targets.protein, kegels);

  const setHabit = async (patch: Partial<HabitDay>) => setHabits(await repo.updateHabits(date, patch));
  const tapChip = (id: HabitId) => {
    if (id === 'water') void setHabit({ waterOz: nextWater(habits.waterOz) });
    else if (id === 'steps' || id === 'sleep') {
      setEditing(editing === id ? undefined : id);
      setDraft(String((id === 'steps' ? habits.steps : habits.sleepHours) ?? ''));
    } else if (id === 'protein') onOpenFood();
  };
  const saveDraft = () => {
    const n = Number(draft.replace(',', '.'));
    if (editing === 'steps' && Number.isFinite(n) && n >= 0 && n < 100_000) void setHabit({ steps: Math.round(n) });
    if (editing === 'sleep' && Number.isFinite(n) && n >= 0 && n <= 16) void setHabit({ sleepHours: Math.round(n * 2) / 2 });
    setEditing(undefined);
  };

  return (
    <section className="fuel" aria-label="Fuel">
      <div className="fuel__head">
        <h2 className="fuel__title">Fuel</h2>
        <span className="fuel__style">{styleDef(profile.physiqueStyle).label}</span>
      </div>
      <div className="fuel__rings">
        <Ring
          frac={eaten.kcal / targets.kcal}
          value={kcalLeft >= 0 ? kcalLeft.toLocaleString() : `+${(-kcalLeft).toLocaleString()}`}
          label={kcalLeft >= 0 ? 'Calories left' : 'Calories over'}
          of={`of ${targets.kcal.toLocaleString()}`}
        />
        <Ring
          frac={eaten.protein / targets.protein}
          value={`${Math.max(0, proteinLeft)} g`}
          label="Protein left"
          of={`of ${targets.protein} g`}
        />
      </div>
      <div className="fuel__bars">
        <Bar label="Carbs" eaten={eaten.carbs} target={targets.carbs} />
        <Bar label="Fat" eaten={eaten.fat} target={targets.fat} />
        <Bar label="Fiber" eaten={eaten.fiber} target={targets.fiber} />
      </div>
      {pace.tooFast && (
        <p className="fuel__note fuel__note--warn">
          Losing about {pace.perWeek} lb a week — that’s the push. Keep protein at target and the lifts climbing. If your Dig Deeper weights drop two
          sessions running, add about 200 kcal of carbs on training days.
        </p>
      )}
      <p className="fuel__note">Push harder with steps and stairs, not by eating under 2,000 kcal — muscle is what shows shirtless.</p>
      {targets.proteinFromLeanMass && <p className="fuel__note">Protein set from your lean mass ({Math.round(fatFree!)} lb).</p>}

      <div className="fuel__chips">
        {chips.map((c) => (
          <button key={c.id} className={`fuel__chip${c.done ? ' fuel__chip--done' : ''}`} onClick={() => tapChip(c.id)} aria-pressed={c.done}>
            {c.label}
            {c.done ? ' ✓' : c.id === 'water' ? ' +16' : ''}
          </button>
        ))}
      </div>
      {editing && (
        <div className="fuel__edit">
          <input
            type="text"
            inputMode="decimal"
            autoFocus
            aria-label={editing === 'steps' ? 'Steps today' : 'Hours slept last night'}
            placeholder={editing === 'steps' ? 'Steps today' : 'Hours slept'}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && saveDraft()}
          />
          <button className="btn btn--ghost" onClick={saveDraft}>
            Save
          </button>
        </div>
      )}

      <button className="fuel__micros-toggle" onClick={() => setShowMicros((v) => !v)} aria-expanded={showMicros}>
        Micros {showMicros ? '▴' : '▾'}
      </button>
      {showMicros && (
        <div className="fuel__micros">
          {MICROS.map((m) => {
            const d = MICRO_DEFS[m];
            const amount = eaten.micros[m];
            return (
              <div key={m} className={`fuel__micro fuel__micro--${microStatus(m, amount)}`}>
                <span>{d.label}</span>
                <span data-numeric>
                  {amount === undefined ? '—' : Math.round(amount * 10) / 10} / {d.target.toLocaleString()} {d.unit}
                  {d.ceiling ? ' max' : ''}
                </span>
              </div>
            );
          })}
          <p className="fuel__note">
            Counted from foods with full data (USDA search and AI estimates) — {eaten.withMicros} of {eaten.entries} today. Men 31–50 daily values.
          </p>
        </div>
      )}

      <button className="btn btn--hero fuel__log" onClick={onOpenFood}>
        Log food
      </button>
    </section>
  );
}
