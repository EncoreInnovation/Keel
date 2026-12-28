/**
 * Settings — the profile fields that are meant to change after setup.
 *
 * Notably absent: bodyweight and schedule. Bodyweight isn't duplicated here
 * because the Progress screen already owns weight as a tracked trend
 * (BodyMetricLog) — a second editable copy of the same concept would create
 * exactly the two-sources-of-truth problem this app has avoided everywhere
 * else. Schedule (4 days/week, 30-45 min) is a locked program decision from
 * the plan, not a preference, so it's shown read-only rather than editable.
 */

import { useRef, useState } from 'react';
import { EQUIPMENT, JOINTS } from '../engine/types';
import { IMPACT_ORDER } from '../engine/recovery';
import { exportAll, importAll, saveProfile } from '../storage/repository';
import type { Equipment, ExperienceLevel, ImpactLevel, Joint, UserProfile } from '../engine/types';
import { resolveGoals } from '../engine/goals';
import { programSettings } from '../state/program';
import { DEFAULT_STAIR_BASE } from '../programs/finishers';
import { LEAN_GOAL } from '../config/gyms';
import { STYLE_ORDER, STYLES, styleDef } from '../programs/physique';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const EQUIPMENT_LABEL: Record<Equipment, string> = {
  bodyweight: 'Bodyweight / floor',
  dumbbell: 'Dumbbells',
  barbell: 'Barbell',
  ezBar: 'EZ curl bar',
  kettlebell: 'Kettlebell',
  band: 'Resistance bands',
  suspension: 'Suspension trainer',
  pullupBar: 'Pull-up bar',
  bench: 'Bench',
  cable: 'Cable machine',
  legPress: 'Leg press',
  medicineBall: 'Medicine ball',
  battleRopes: 'Battle ropes',
  abRoller: 'Ab roller',
  punchingBag: 'Punching bag',
  mat: 'Mat',
  wall: 'Wall space',
  chair: 'Chair',
  squatRack: 'Squat rack',
  smithMachine: 'Smith machine',
  machine: 'Selectorized machines',
  plyoBox: 'Plyo boxes',
  sled: 'Sled',
  stairClimber: 'Stair climber',
  rower: 'Rowing machine',
};

const JOINT_LABEL: Record<Joint, string> = {
  knee: 'Knee',
  hip: 'Hip',
  lowBack: 'Low back',
  shoulder: 'Shoulder',
  elbow: 'Elbow',
  wrist: 'Wrist',
  ankle: 'Ankle',
  neck: 'Neck',
};

const LEVELS: ExperienceLevel[] = ['novice', 'intermediate', 'advanced'];

export interface SettingsProps {
  profile: UserProfile;
  onSaved: (profile: UserProfile) => void;
  onBack: () => void;
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** "10, 20, 30" -> [10, 20, 30]. Tolerates trailing commas and stray spaces. */
function parseWeightList(raw: string): number[] {
  return raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

/**
 * A comma-separated weight list that keeps the text as typed. Re-rendering
 * from the parsed numbers on every keystroke would eat a half-typed "8." or a
 * trailing comma, making decimals and new entries impossible to type.
 */
/** One number, kept as typed until it parses; blank or out of range leaves the value alone. */
function NumberInput({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  const [text, setText] = useState(String(value));
  return (
    <input
      type="text"
      inputMode="decimal"
      className="settings-input"
      aria-label={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value.trim());
        if (e.target.value.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) onChange(n);
      }}
      onBlur={() => setText(String(value))}
    />
  );
}

function WeightListInput({ values, onChange }: { values: number[]; onChange: (next: number[]) => void }) {
  const [text, setText] = useState(values.join(', '));
  return (
    <input
      type="text"
      inputMode="text"
      className="settings-input"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseWeightList(e.target.value));
      }}
      onBlur={() => setText(values.join(', '))}
    />
  );
}

export function Settings({ profile, onSaved, onBack }: SettingsProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [saved, setSaved] = useState(false);
  const [restoreArmed, setRestoreArmed] = useState(false);
  const [restoreError, setRestoreError] = useState<string | undefined>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const goals = resolveGoals(draft, Date.now());
  const program = programSettings(draft);

  const handleSave = async () => {
    await saveProfile(draft);
    onSaved(draft);
    setSaved(true);
  };

  const handleExport = async () => {
    const snapshot = await exportAll(Date.now());
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `colossus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (file: File) => {
    setRestoreError(undefined);
    try {
      const parsed = JSON.parse(await file.text());
      await importAll(parsed);
      // A full reload is the simplest correct way to get every screen's
      // in-memory state (profile, today's session, etc.) back in sync with
      // what was just written straight into IndexedDB underneath it.
      window.location.reload();
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Could not read that backup file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="phase-screen settings">
      <div className="phase-screen__eyebrow">Settings</div>

      <section className="settings-section">
        <h2 className="settings-section__title">Lifting program</h2>
        <p className="settings-section__hint">
          Dig Deeper replaces COLOSSUS's own lifting sessions while it runs; when its 12 weeks are done, COLOSSUS takes back over.
        </p>
        <div className="settings-options">
          {(['dig-deeper', 'colossus'] as const).map((kind) => (
            <button
              key={kind}
              className={`chip${program.kind === kind ? ' chip--active' : ''}`}
              onClick={() => setDraft({ ...draft, program: { ...program, kind } })}
            >
              {kind === 'dig-deeper' ? 'Dig Deeper' : 'COLOSSUS lifting'}
            </button>
          ))}
        </div>
        {program.kind === 'dig-deeper' && (
          <>
            <h3 className="settings-section__title">Start date</h3>
            <input
              type="date"
              className="settings-input"
              aria-label="Dig Deeper start date"
              value={program.startDate}
              onChange={(e) => e.target.value && setDraft({ ...draft, program: { ...program, startDate: e.target.value } })}
            />
            <h3 className="settings-section__title">Training days</h3>
            <div className="settings-options">
              {DAY_NAMES.map((name, d) => (
                <button
                  key={name}
                  className={`chip${program.trainingDays.includes(d) ? ' chip--active' : ''}`}
                  onClick={() => setDraft({ ...draft, program: { ...program, trainingDays: toggle(program.trainingDays, d).sort() } })}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="settings-options">
              <button
                className={`chip${program.includeCardio ? ' chip--active' : ''}`}
                onClick={() => setDraft({ ...draft, program: { ...program, includeCardio: !program.includeCardio } })}
              >
                Include Saturday Steady State Cardio
              </button>
            </div>
          </>
        )}
        <h3 className="settings-section__title">Stair climber base level</h3>
        <p className="settings-section__hint">The level where a steady pace feels 6/10. Easy is 2 below, hard is 3 above.</p>
        <NumberInput
          label="Stair climber base level"
          value={draft.stairBaseLevel ?? DEFAULT_STAIR_BASE}
          min={1}
          max={20}
          onChange={(stairBaseLevel) => setDraft({ ...draft, stairBaseLevel: Math.round(stairBaseLevel) })}
        />
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Physique style</h2>
        <p className="settings-section__hint">Sets your macro split and the 10-minute Tuesday/Thursday add-on. All five stay near 2,300 kcal during the cut.</p>
        <div className="settings-options">
          {STYLE_ORDER.map((id) => (
            <button
              key={id}
              className={`chip${styleDef(draft.physiqueStyle).id === id ? ' chip--active' : ''}`}
              onClick={() => setDraft({ ...draft, physiqueStyle: id })}
            >
              {STYLES[id].label}
            </button>
          ))}
        </div>
        <p className="settings-section__hint">
          <strong>{styleDef(draft.physiqueStyle).look}.</strong> {styleDef(draft.physiqueStyle).emphasis} Training day: P{' '}
          {styleDef(draft.physiqueStyle).protein} g · C {styleDef(draft.physiqueStyle).carbs} g · F {styleDef(draft.physiqueStyle).fat} g. Protein rises to
          match your fat-free mass when that's higher.
        </p>
        <h3 className="settings-section__title">Your own grams (optional)</h3>
        <p className="settings-section__hint">Leave at 0 to use the style's numbers.</p>
        {(['protein', 'carbs', 'fat'] as const).map((k) => (
          <div key={k} className="settings-macro">
            <span className="settings-section__hint">{k[0]!.toUpperCase() + k.slice(1)} (g)</span>
            <NumberInput
              label={`${k} grams override`}
              value={draft.macroOverrides?.[k] ?? 0}
              min={0}
              max={600}
              onChange={(v) => setDraft({ ...draft, macroOverrides: { ...draft.macroOverrides, [k]: v > 0 ? Math.round(v) : undefined } })}
            />
          </div>
        ))}
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Goals</h2>
        <p className="settings-section__hint">
          What the Q4 plan tracks you against, due {new Date(goals.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}.
        </p>
        <h3 className="settings-section__title">Goal weight (lb)</h3>
        <NumberInput label="Goal weight in pounds" value={goals.weight} min={80} max={600} onChange={(goalWeight) => setDraft({ ...draft, goalWeight })} />
        <h3 className="settings-section__title">Goal body fat (%)</h3>
        <NumberInput label="Goal body fat percent" value={goals.bodyFatPct} min={3} max={60} onChange={(goalBodyFatPct) => setDraft({ ...draft, goalBodyFatPct })} />
        <p className="settings-section__hint">
          After the trip: about {LEAN_GOAL.weight} lb at {LEAN_GOAL.bodyFatPct}% keeps all the lean mass from your Dec 14 weigh-in. Lower
          than that and some of the loss would be muscle.
        </p>
        <h3 className="settings-section__title">Birthday</h3>
        <div className="settings-options">
          <select
            className="settings-input"
            aria-label="Birthday month"
            value={goals.birthday.month}
            onChange={(e) => setDraft({ ...draft, birthday: { ...goals.birthday, month: Number(e.target.value) } })}
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            className="settings-input"
            aria-label="Birthday day"
            value={goals.birthday.day}
            onChange={(e) => setDraft({ ...draft, birthday: { ...goals.birthday, day: Number(e.target.value) } })}
          >
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Experience level</h2>
        <div className="settings-options">
          {LEVELS.map((level) => (
            <button
              key={level}
              className={`chip${draft.level === level ? ' chip--active' : ''}`}
              onClick={() => setDraft({ ...draft, level })}
            >
              {level}
            </button>
          ))}
        </div>
      </section>

      {draft.gyms.map((gym, gymIndex) => {
        const updateGym = (patch: Partial<typeof gym>) =>
          setDraft({
            ...draft,
            gyms: draft.gyms.map((g, i) => (i === gymIndex ? { ...g, ...patch } : g)),
          });

        return (
          <section key={gym.id} className="settings-section">
            <h2 className="settings-section__title">{gym.name} — equipment</h2>
            <div className="settings-options">
              {EQUIPMENT.map((eq) => (
                <button
                  key={eq}
                  className={`chip${gym.equipment.includes(eq) ? ' chip--active' : ''}`}
                  onClick={() => updateGym({ equipment: toggle(gym.equipment, eq) })}
                >
                  {EQUIPMENT_LABEL[eq]}
                </button>
              ))}
              <button
                className={`chip${gym.sauna ? ' chip--active' : ''}`}
                onClick={() => updateGym({ sauna: !gym.sauna })}
              >
                Sauna
              </button>
            </div>

            <h3 className="settings-section__title">Dumbbells you own (lb)</h3>
            <p className="settings-section__hint">
              The actual weights, comma separated — not a jump size. Fixed dumbbells don't
              increment, so the engine needs the real list to avoid prescribing a weight you
              can't pick up.
            </p>
            <WeightListInput
              key={`${gym.id}-dumbbells`}
              values={gym.dumbbells}
              onChange={(next) => updateGym({ dumbbells: next })}
            />

            <h3 className="settings-section__title">Kettlebells (lb)</h3>
            <WeightListInput
              key={`${gym.id}-kettlebells`}
              values={gym.kettlebells}
              onChange={(next) => updateGym({ kettlebells: next })}
            />

            {gym.equipment.includes('medicineBall') && (
              <>
                <h3 className="settings-section__title">Medicine / slam balls (lb)</h3>
                <WeightListInput
                  key={`${gym.id}-medicineBalls`}
                  values={gym.medicineBalls ?? []}
                  onChange={(next) => updateGym({ medicineBalls: next })}
                />
              </>
            )}

            {gym.barbell && (
              <>
                <h3 className="settings-section__title">Barbell plates</h3>
                <p className="settings-section__hint">
                  Pairs of each plate — 2×25 lb plates is one pair. Bar is {gym.barbell.barWeight} lb.
                </p>
                <div className="settings-plates">
                  {gym.barbell.plates.map((denom, i) => (
                    <label key={denom} className="settings-plate">
                      <span>{denom} lb</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        className="settings-input"
                        value={gym.barbell!.pairsPerPlate[i] ?? 0}
                        onChange={(e) =>
                          updateGym({
                            barbell: {
                              ...gym.barbell!,
                              pairsPerPlate: gym.barbell!.pairsPerPlate.map((p, j) =>
                                j === i ? Math.max(0, Number(e.target.value) || 0) : p,
                              ),
                            },
                          })
                        }
                      />
                      <span className="settings-plate__unit">pairs</span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </section>
        );
      })}

      <section className="settings-section">
        <h2 className="settings-section__title">Flagged joints</h2>
        <p className="settings-section__hint">
          Movements loading a flagged joint drop out of rotation until you clear it here.
        </p>
        <div className="settings-options">
          {JOINTS.map((joint) => (
            <button
              key={joint}
              className={`chip${draft.flaggedJoints.includes(joint) ? ' chip--active chip--warn' : ''}`}
              onClick={() => setDraft({ ...draft, flaggedJoints: toggle(draft.flaggedJoints, joint) })}
            >
              {JOINT_LABEL[joint]}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Impact ceiling</h2>
        <p className="settings-section__hint">
          A hard cap on top of what the engine has earned through joint-load history — never higher,
          only ever a further limit.
        </p>
        <div className="settings-options">
          {IMPACT_ORDER.map((level: ImpactLevel) => (
            <button
              key={level}
              className={`chip${draft.impactCeiling === level ? ' chip--active' : ''}`}
              onClick={() => setDraft({ ...draft, impactCeiling: level })}
            >
              {level}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section settings-section--locked">
        <h2 className="settings-section__title">Program schedule</h2>
        <p className="settings-section__hint">
          Four-day hybrid rotation, ~{draft.sessionMinutes} min sessions. Three-session weeks are
          fine — the rotation carries over instead of skipping a day.
        </p>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Backup</h2>
        <p className="settings-section__hint">
          Training history, PRs, and posture measurements live only on this device. Export a
          backup before switching phones, clearing browser data, or reinstalling. Scan photos
          are on-device binaries and don&rsquo;t round-trip through this file — only the
          measurements do.
        </p>
        <button type="button" className="btn btn--ghost" onClick={() => void handleExport()}>
          Export backup
        </button>

        {!restoreArmed ? (
          <button
            type="button"
            className="btn btn--text"
            onClick={() => {
              setRestoreArmed(true);
              setRestoreError(undefined);
            }}
          >
            Restore from backup…
          </button>
        ) : (
          <div className="settings-restore">
            <p className="settings-section__hint settings-section__hint--warn">
              This replaces everything on this device with the backup file — there&rsquo;s no
              undo.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="settings-file-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleRestoreFile(file);
              }}
            />
            {restoreError && (
              <p className="settings-section__hint settings-section__hint--warn">{restoreError}</p>
            )}
            <button type="button" className="btn btn--text" onClick={() => setRestoreArmed(false)}>
              Cancel
            </button>
          </div>
        )}
      </section>

      <button className="btn btn--hero" onClick={() => void handleSave()}>
        {saved ? 'Saved' : 'Save'}
      </button>
      <button className="btn btn--ghost" onClick={onBack}>
        Back
      </button>
    </div>
  );
}
