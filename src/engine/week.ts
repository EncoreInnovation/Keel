/**
 * The Mon–Sun strip at the top of Today: a check on every day you trained,
 * a ring on today. "Trained" means a logged workout — Dig Deeper, a COLOSSUS
 * session, or cardio (stairs, rope, MAX:30, a run) — not the sauna.
 */

import { ymd } from '../programs/digDeeper';

export type WeekDayState = 'done' | 'today' | 'today-done' | 'missed' | 'upcoming';

export interface WeekDay {
  date: string;
  label: string;
  day: number;
  state: WeekDayState;
}

const LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function weekStrip(now: number, trained: Set<string>): WeekDay[] {
  const today = new Date(now);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const todayYmd = ymd(today);
  return LABELS.map((label, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const date = ymd(d);
    const did = trained.has(date);
    const state: WeekDayState = date === todayYmd ? (did ? 'today-done' : 'today') : did ? 'done' : date < todayYmd ? 'missed' : 'upcoming';
    return { date, label, day: d.getDate(), state };
  });
}

/** Local dates with a training log, from the raw logs. */
export function trainedDates(
  programLogs: { date: string; type: string }[],
  conditioning: { kind: string; startedAt: number }[],
  sessions: { completedAt?: number }[],
): Set<string> {
  const out = new Set<string>();
  for (const l of programLogs) if (l.type === 'completed' || l.type === 'substitute') out.add(l.date);
  for (const c of conditioning) if (c.kind !== 'sauna') out.add(ymd(new Date(c.startedAt)));
  for (const s of sessions) if (s.completedAt) out.add(ymd(new Date(s.completedAt)));
  return out;
}
