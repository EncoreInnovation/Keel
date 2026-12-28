/**
 * Train from your own notes, no video needed: the moves you logged the last
 * time you did this workout, with last weight × reps and what to aim for.
 * Tap a move to tick it off — ticks last for the day. Discreet: it's just
 * your phone.
 */

import { useState } from 'react';
import { cheatLine, nextStep, type CheatRow } from '../programs/digDeeper';
import { readCheatTicks, writeCheatTicks } from '../state/program';

export function CheatSheet({ rows, date, slotId }: { rows: CheatRow[]; date: string; slotId: string }) {
  const [ticks, setTicks] = useState(() => readCheatTicks(date, slotId));
  const toggle = (exercise: string) => {
    const next = ticks.includes(exercise) ? ticks.filter((t) => t !== exercise) : [...ticks, exercise];
    setTicks(next);
    writeCheatTicks(date, slotId, next);
  };
  return (
    <details className="cheat" open={rows.length > 0}>
      <summary>
        Your cheat sheet{rows.length ? ` · ${ticks.filter((t) => rows.some((r) => r.exercise === t)).length}/${rows.length}` : ''}
      </summary>
      {rows.length === 0 ? (
        <p className="cheat__empty">First time through: log your moves after, and next week they’ll be here with your weights.</p>
      ) : (
        <ol className="cheat__list">
          {rows.map((r) => {
            const done = ticks.includes(r.exercise);
            return (
              <li key={r.exercise}>
                <button className={`cheat__row${done ? ' cheat__row--done' : ''}`} aria-pressed={done} onClick={() => toggle(r.exercise)}>
                  <span className="cheat__check" aria-hidden="true">
                    {done ? '✓' : ''}
                  </span>
                  <span className="cheat__text">
                    <span className="cheat__name">{r.exercise}</span>
                    <span className="cheat__last" data-numeric>
                      Last: {cheatLine(r)}
                    </span>
                    {!done && <span className="cheat__next">{nextStep(r)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </details>
  );
}
