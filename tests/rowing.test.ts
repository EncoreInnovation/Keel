import { describe, expect, it } from 'vitest';
import { upgradeGyms } from '../src/config/gyms';
import type { ConditioningLog } from '../src/engine/types';
import { flowDetails, ROWING_LESSON } from '../src/programs/flowDetails';
import { nextSessionNumber, rowerCalories, rowerSession, totalSeconds } from '../src/programs/finishers';
import { dailyFlow, type FlowInput } from '../src/programs/push';
import { spokenSegment, spokenWarning } from '../src/ui/voice';
import { DEFAULT_GYMS, APARTMENT_GYM } from '../src/config/gyms';

const mins = (n: number) => totalSeconds(rowerSession(n)) / 60;

describe('rowing program', () => {
  it('teaches the stroke first: the pick drill and a pause drill before steady rowing', () => {
    const labels = rowerSession(1).segments.map((s) => s.label);
    expect(labels.slice(1, 6)).toEqual(['Drill: arms only', 'Drill: arms and body', 'Drill: half slide', 'Drill: full stroke', 'Drill: pause']);
    expect(rowerSession(1).segments.find((s) => s.label === 'Steady')!.seconds).toBe(10 * 60);
    expect(rowerSession(4).segments.find((s) => s.label === 'Steady')!.seconds).toBe(14 * 60);
  });

  it('builds steady rowing from 20 to 30 minutes, then intervals', () => {
    expect(mins(5)).toBe(20);
    expect(mins(10)).toBe(30);
    expect(rowerSession(11).segments.filter((s) => s.label.startsWith('Strong'))).toHaveLength(8);
    const long = rowerSession(16).segments.filter((s) => s.label.startsWith('Strong'));
    expect(long).toHaveLength(4);
    expect(long[0]!.seconds).toBe(240);
  });

  it('gives every segment a stroke rate', () => {
    for (let n = 1; n <= 16; n += 1) for (const s of rowerSession(n).segments) expect(s.rate, `${n} ${s.label}`).toBeGreaterThan(0);
  });

  it('counts rough calories and progresses like the stairs', () => {
    const kcal = rowerCalories(rowerSession(5), 294.5);
    expect(kcal).toBeGreaterThan(280);
    expect(kcal).toBeLessThan(380);
    const log = (n: number, rating: 'easy' | 'right' | 'hard', i: number): ConditioningLog => ({
      id: `r${i}`, kind: 'rower', startedAt: i, durationSec: 60, effort: 7, impact: 'none', source: 'manual', finisherSession: n, rating,
    });
    expect(nextSessionNumber([], 'rower')).toBe(1);
    expect(nextSessionNumber([log(1, 'right', 1)], 'rower')).toBe(2);
    expect(nextSessionNumber([log(1, 'right', 1), log(2, 'hard', 2)], 'rower')).toBe(2);
    expect(nextSessionNumber([log(16, 'easy', 1)], 'rower')).toBe(16);
  });
});

describe('coordinated with Dig Deeper', () => {
  const base: FlowInput = {
    date: '2026-12-28', hasStairs: true, hasSauna: false, stairNumber: 1, stairSummary: '10 min steady at level 5',
    ropeNumber: 1, ropeSummary: '', saunaMinutes: 10, calvesTired: false,
    hasRower: true, rowerNumber: 1, rowerSummary: rowerSession(1).summary, rowerMinutes: 24,
  };
  const ids = (f: ReturnType<typeof dailyFlow>, part: 'am' | 'pm') => f[part].map((i) => i.id);

  it('climbs after upper-body days, with Row instead one tap away', () => {
    const mon = dailyFlow({ ...base, date: '2026-12-28', ddWorkoutId: 'dc1' });
    const stairs = mon.am.find((i) => i.id === 'stairs')!;
    expect(stairs.swap).toEqual({ label: 'Row instead', action: { kind: 'finisher', finisher: 'rower' } });
  });

  it('rows after lower-body days, and Tuesday night climbs instead', () => {
    const tue = dailyFlow({ ...base, date: '2026-12-29', ddWorkoutId: 'dc2' });
    expect(ids(tue, 'am')).toContain('rower');
    expect(tue.am.find((i) => i.id === 'rower')!.swap!.label).toBe('Stairs instead');
    expect(ids(tue, 'pm')[0]).toBe('stairs-pm');
    expect(ids(dailyFlow({ ...base, date: '2027-01-01', ddWorkoutId: 'dc5' }), 'am')).toContain('rower');
  });

  it('rows on Tuesday night when the morning climbed (an upper-body Tuesday)', () => {
    const tue = dailyFlow({ ...base, date: '2026-12-29', ddWorkoutId: 'sd2' });
    expect(ids(tue, 'am')).toContain('stairs');
    expect(ids(tue, 'pm')[0]).toBe('row-pm');
  });

  it('stays on the stairs everywhere without a rower, and Sunday has no swap', () => {
    const noRow = { ...base, hasRower: false };
    expect(ids(dailyFlow({ ...noRow, date: '2026-12-29', ddWorkoutId: 'dc2' }), 'am')).toContain('stairs');
    expect(dailyFlow({ ...noRow, date: '2026-12-28', ddWorkoutId: 'dc1' }).am.find((i) => i.id === 'stairs')!.swap).toBeUndefined();
    expect(dailyFlow({ ...base, date: '2027-01-03' }).am[0]!.swap).toBeUndefined();
  });

  it('teaches the stroke in the rowing step’s details', () => {
    const tue = dailyFlow({ ...base, date: '2026-12-29', ddWorkoutId: 'dc2' });
    const lines = flowDetails(tue.am.find((i) => i.id === 'rower')!, { bodyweightLb: 294.5, stairNumber: 1, ropeNumber: 1, rowerNumber: 1, saunaVisits: 0 });
    expect(lines[0]).toMatch(/^Warm-up · 3 min · 18 strokes\/min/);
    expect(lines).toEqual(expect.arrayContaining(ROWING_LESSON));
    expect(lines.some((l) => /About \d+ kcal/.test(l))).toBe(true);
  });
});

describe('rower in the gyms and the voice coach', () => {
  it('adds the rower to PF Glenwood and the FC clubs once, not the apartment', () => {
    const rev6 = { bodyweight: 294.5, level: 'intermediate' as const, gyms: DEFAULT_GYMS.map((g) => ({ ...g, equipment: g.equipment.filter((e) => e !== 'rower') })), activeGymId: 'pf-glenwood' as const, flaggedJoints: [], impactCeiling: 'low' as const, daysPerWeek: 4, sessionMinutes: 45, inventoryRev: 6 };
    const up = upgradeGyms(rev6);
    expect(up.gyms.find((g) => g.id === 'pf-glenwood')!.equipment).toContain('rower');
    expect(up.gyms.find((g) => g.id === 'fc-north-hills')!.equipment).toContain('rower');
    expect(up.gyms.find((g) => g.id === APARTMENT_GYM.id)!.equipment).not.toContain('rower');
    expect(upgradeGyms(up)).toBe(up);
  });

  it('says the stroke rate', () => {
    expect(spokenSegment({ label: 'Strong 2/8', seconds: 60, rate: 26 })).toBe('Strong. Rate 26. One minute.');
    expect(spokenSegment({ label: 'Drill: arms only', seconds: 60, rate: 20 })).toBe('Arms only drill. Rate 20. One minute.');
    expect(spokenWarning({ label: 'Easy', rate: 20 })).toBe('Ten seconds. Then easy, rate 20.');
  });
});
