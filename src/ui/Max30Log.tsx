/**
 * Logging an INSANITY MAX:30 workout. The number that matters is the Max Out
 * time — when you first had to stop — because that's how the program itself
 * measures progress; it's shown beside last time's for the same workout.
 */

import { useMemo, useState } from 'react';
import type { ConditioningLog } from '../engine/types';
import { clockText, MAX30_ID_PREFIX, MAX30_MINUTES, MAX30_WORKOUTS, type Max30Workout } from '../programs/max30';

const titleOf = (id: string | undefined) =>
  id?.startsWith(MAX30_ID_PREFIX) ? MAX30_WORKOUTS[Number(id.slice(MAX30_ID_PREFIX.length)) - 1]?.title : undefined;

export interface Max30LogProps {
  workout: Max30Workout;
  /** Every conditioning log, to show last time's Max Out for this workout. */
  history: ConditioningLog[];
  onSave: (minutes: number, maxOutSec: number | undefined, effort: number) => Promise<void>;
  onCancel: () => void;
}

const num = (s: string) => {
  const n = Number(s.trim());
  return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : undefined;
};

export function Max30Log({ workout, history, onSave, onCancel }: Max30LogProps) {
  const [minutes, setMinutes] = useState(String(MAX30_MINUTES));
  const [maxMin, setMaxMin] = useState('');
  const [maxSec, setMaxSec] = useState('');
  const [noStop, setNoStop] = useState(false);
  const [effort, setEffort] = useState('8');
  const [busy, setBusy] = useState(false);

  const last = useMemo(
    () =>
      history
        .filter((l) => l.maxOutSec !== undefined && titleOf(l.programWorkoutId) === workout.title)
        .sort((x, y) => x.startedAt - y.startedAt)
        .at(-1),
    [history, workout.title],
  );

  const total = num(minutes) ?? MAX30_MINUTES;
  const maxOut = noStop ? total * 60 : num(maxMin) !== undefined || num(maxSec) !== undefined ? (num(maxMin) ?? 0) * 60 + (num(maxSec) ?? 0) : undefined;

  const save = async () => {
    if (busy) return;
    setBusy(true);
    await onSave(total, maxOut, num(effort) ?? 8);
  };

  return (
    <div className="phase-screen dd-log">
      <div className="phase-screen__eyebrow">
        Insanity MAX:30 · workout {workout.number} of 40
      </div>
      <h1 className="dd-card__title">{workout.title}</h1>
      <p className="placeholder__body">
        Your Max Out time is when you first had to stop. {last ? `Last time: ${clockText(last.maxOutSec!)}.` : 'Beat it next time.'}
      </p>

      <div className="weigh-in__row dd-log__basics">
        <label className="weigh-in__field">
          <span className="weigh-in__label">Max Out — min</span>
          <input type="text" inputMode="numeric" value={maxMin} disabled={noStop} onChange={(e) => setMaxMin(e.target.value)} placeholder="e.g. 12" />
        </label>
        <label className="weigh-in__field">
          <span className="weigh-in__label">Max Out — sec</span>
          <input type="text" inputMode="numeric" value={maxSec} disabled={noStop} onChange={(e) => setMaxSec(e.target.value)} placeholder="e.g. 40" />
        </label>
      </div>
      <div className="settings-options">
        <button className={`chip${noStop ? ' chip--active' : ''}`} onClick={() => setNoStop((v) => !v)}>
          Never stopped — went the whole way
        </button>
      </div>
      <div className="weigh-in__row dd-log__basics">
        <label className="weigh-in__field">
          <span className="weigh-in__label">Minutes</span>
          <input type="text" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </label>
        <label className="weigh-in__field">
          <span className="weigh-in__label">Effort (1–10)</span>
          <select className="settings-input" value={effort} onChange={(e) => setEffort(e.target.value)}>
            {[5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button className="btn btn--hero" onClick={() => void save()} disabled={busy}>
        Save workout
      </button>
      <button className="btn btn--text" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
