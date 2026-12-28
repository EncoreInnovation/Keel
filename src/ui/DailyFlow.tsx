/**
 * Today's order — the whole day as one checklist, morning then evening, each
 * step one tap from what it needs (the guided warm-up, the stair player, the
 * MAX:30 log). Steps tick themselves off from the logs; the few with nothing
 * to log (the beach add-on, an incline walk, food prep) tick by hand.
 * "Details" under each step opens the full specifics: every move, every
 * stair segment and level, the fat-burn zone, the rough calories.
 */

import type { FlowItem } from "../programs/push";
import type { TodayFlow } from "../state/program";

export interface DailyFlowProps {
  today: TodayFlow;
  onRun: (item: FlowItem) => void;
  onTick: (item: FlowItem, done: boolean) => void;
}

function Section({
  title,
  items,
  done,
  details,
  onRun,
  onTick,
}: {
  title: string;
  items: FlowItem[];
  done: Set<string>;
  details: Record<string, string[]>;
} & Omit<DailyFlowProps, "today">) {
  if (!items.length) return null;
  const minutes = items.reduce((t, i) => t + i.minutes, 0);
  const next = items.find((i) => !done.has(i.id));
  return (
    <div className="flow__section">
      <div className="flow__section-head">
        <span>{title}</span>
        <span className="flow__section-time" data-numeric>
          ≈ {minutes} min
        </span>
      </div>
      <ol className="flow__list">
        {items.map((item, n) => {
          const isDone = done.has(item.id);
          const manual = item.action.kind === "manual";
          return (
            <li
              key={item.id}
              className={`flow__item${isDone ? " flow__item--done" : ""}${item === next ? " flow__item--next" : ""}`}
            >
              <button
                className="flow__check"
                aria-label={
                  isDone ? `${item.title}: done` : `Mark ${item.title} done`
                }
                aria-pressed={isDone}
                onClick={() => onTick(item, !isDone)}
                disabled={!manual && isDone}
              >
                {isDone ? "✓" : n + 1}
              </button>
              <button
                className="flow__body"
                onClick={() => (manual ? onTick(item, !isDone) : onRun(item))}
              >
                <span className="flow__title">
                  {item.title}
                  {!manual && !isDone && <span className="flow__go"> ›</span>}
                </span>
                <span className="flow__detail">{item.detail}</span>
              </button>
              <span className="flow__min" data-numeric>
                {item.minutes} min
              </span>
              <div className="flow__extras">
                {item.swap && !isDone && (
                  <button
                    className="flow__swap"
                    onClick={() =>
                      onRun({ ...item, action: item.swap!.action })
                    }
                  >
                    {item.swap.label} ›
                  </button>
                )}
                {(details[item.id]?.length ?? 0) > 0 && (
                  <details className="flow__more">
                    <summary>Details</summary>
                    <ul>
                      {details[item.id]!.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function DailyFlow({ today, onRun, onTick }: DailyFlowProps) {
  const { flow, done } = today;
  if (!flow.am.length && !flow.pm.length) return null;
  return (
    <section className="flow" aria-label="Today's order">
      <h2 className="flow__heading">Today’s order</h2>
      {flow.note && <p className="flow__note">{flow.note}</p>}
      <Section
        title="Morning"
        items={flow.am}
        done={done}
        details={today.details}
        onRun={onRun}
        onTick={onTick}
      />
      <Section
        title={flow.pmTitle}
        items={flow.pm}
        done={done}
        details={today.details}
        onRun={onRun}
        onTick={onTick}
      />
    </section>
  );
}
