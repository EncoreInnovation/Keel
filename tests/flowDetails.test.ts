import { describe, expect, it } from 'vitest';
import { clock, flowDetails } from '../src/programs/flowDetails';
import { dailyFlow, type FlowInput } from '../src/programs/push';
import { warmupSession } from '../src/pillars/warmCool';

const input: FlowInput = {
  date: '2026-12-22',
  ddWorkoutId: 'dc2',
  hasStairs: true,
  hasSauna: true,
  stairNumber: 1,
  stairSummary: '10 min steady at level 5',
  ropeNumber: 1,
  ropeSummary: '8 × 20 s on / 40 s off',
  saunaMinutes: 10,
  calvesTired: false,
};
const ctx = { bodyweightLb: 294.5, stairNumber: 1, ropeNumber: 1, saunaVisits: 0 };
const flow = dailyFlow(input);
const all = [...flow.am, ...flow.pm];
const item = (id: string) => all.find((i) => i.id === id)!;

describe('details under each step', () => {
  it('every step on a full day has details', () => {
    for (const i of all) expect(flowDetails(i, ctx).length, i.id).toBeGreaterThan(0);
  });

  it('lists every move of the guided warm-up, with its time and cue', () => {
    const lines = flowDetails(item('warmup'), ctx);
    const session = warmupSession('total');
    expect(lines).toHaveLength(session.steps.length + 2); // purpose + moves + the energy-patch line
    const firstMove = session.steps.find((s) => s.type === 'move')!;
    if (firstMove.type === 'move') expect(lines.some((l) => l.startsWith(firstMove.title))).toBe(true);
  });

  it('gives the stairs every segment with its level, the fat-burn zone and rough calories for your weight', () => {
    const lines = flowDetails(item('stairs'), ctx);
    expect(lines[0]).toMatch(/^Warm-up · 3 min · level 3/);
    expect(lines.some((l) => l.includes('108–126 bpm'))).toBe(true);
    expect(lines.some((l) => /About \d+ kcal at 295 lb/.test(l))).toBe(true);
  });

  it("uses the night's 30-minute climb for Tuesday's evening stairs", () => {
    const lines = flowDetails(item('stairs-pm'), ctx);
    expect(lines.some((l) => l.startsWith('Steady · 25 min'))).toBe(true);
  });

  it('says how to train Dig Deeper, lighter in the taper', () => {
    expect(flowDetails(item('dd'), ctx).join(' ')).toContain('ramp-up');
    expect(flowDetails(item('dd'), { ...ctx, taper: true }).join(' ')).toContain('20% lighter');
  });

  it('puts the stack where it is used: patch before the warm-up, creatine and dextrose with the shake', () => {
    expect(flowDetails(item('warmup'), ctx).at(-1)).toContain('Energy patch');
    const shake = flowDetails(item('pelvic'), ctx).join(' ');
    expect(shake).toContain('Creatine: one scoop (5 g)');
    expect(shake).toContain('Dextrose: 20–30 g');
    expect(shake).toContain('yohimbine');
    expect(flowDetails(item('cooldown-am'), ctx).join(' ')).not.toContain('Energy patch');
  });

  it('lists last time’s moves under Dig Deeper when there are some', () => {
    const lines = flowDetails(item('dd'), { ...ctx, cheatSheet: [{ exercise: 'Lateral raise', weight: 15, reps: 12, sets: 3 }] });
    expect(lines[0]).toBe('Last time: Lateral raise — 15 lb × 12 · 3 sets');
    expect(flowDetails(item('dd'), ctx)[0]).toMatch(/^Weight:/);
  });

  it('formats times', () => {
    expect(clock(45)).toBe('45 s');
    expect(clock(180)).toBe('3 min');
    expect(clock(90)).toBe('1:30');
  });
});
