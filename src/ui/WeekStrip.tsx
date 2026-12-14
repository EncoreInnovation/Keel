/** Mon–Sun at a glance: purple check on trained days, a ring on today. */

import { useEffect, useState } from 'react';
import { trainedDates, weekStrip, type WeekDay } from '../engine/week';
import * as repo from '../storage/repository';

export function WeekStrip({ now }: { now: number }) {
  const [days, setDays] = useState<WeekDay[]>(() => weekStrip(now, new Set()));

  useEffect(() => {
    void Promise.all([repo.getProgramLogs(), repo.getConditioningLogs(), repo.getCompletedSessions()]).then(([program, conditioning, sessions]) =>
      setDays(weekStrip(now, trainedDates(program, conditioning, sessions))),
    );
  }, [now]);

  return (
    <ol className="week" aria-label="This week">
      {days.map((d) => (
        <li key={d.date} className={`week__day week__day--${d.state}`}>
          <span className="week__label">{d.label}</span>
          <span className="week__dot" aria-label={`${d.label} ${d.day}${d.state.includes('done') ? ', trained' : ''}`}>
            {d.state === 'done' || d.state === 'today-done' ? '✓' : d.day}
          </span>
        </li>
      ))}
    </ol>
  );
}
