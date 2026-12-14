import { describe, expect, it } from 'vitest';
import {
  nextSessionNumber,
  ropeSession,
  saunaSession,
  stairSession,
  totalSeconds,
  maxHeartRate,
  fatBurnZone,
  kcalPerMinute,
  stairCalories,
  sundayStairMinutes,
} from '../src/programs/finishers';
import type { ConditioningLog, FinisherRating } from '../src/engine/types';
import type { FinisherSession } from '../src/programs/finishers';

const mins = (s: { segments: { seconds: number }[] }) => s.segments.reduce((t, x) => t + x.seconds, 0) / 60;
const work = (s: { segments: { seconds: number; rest?: boolean; label: string; level?: number }[] }) =>
  s.segments.filter((x) => !x.rest && !/Warm|Cool|Calf/.test(x.label));

describe('stair climber program (fat loss)', () => {
  const steady = (x: { label: string }) => x.label.startsWith('Steady');
  const pushes = (s: FinisherSession) => s.segments.filter((x) => x.label.startsWith('Push'));

  it('starts with 15 minutes of steady fat burn and builds to 20 by session 8', () => {
    expect(mins(stairSession(1))).toBe(15);
    expect(mins(stairSession(8))).toBe(20);
    expect(stairSession(1).segments.find(steady)!.seconds).toBe(10 * 60);
    expect(pushes(stairSession(8))).toHaveLength(0);
  });

  it('sets every level from the base level', () => {
    const s = stairSession(9, 6);
    expect(s.segments[0]!.level).toBe(4); // easy = base − 2
    expect(s.segments.find(steady)!.level).toBe(6);
    expect(pushes(s)[0]!.level).toBe(8); // push = base + 2
  });

  it('then 3 min steady / 1 min push: 3 rounds, 4 from session 13', () => {
    expect(pushes(stairSession(9))).toHaveLength(3);
    expect(pushes(stairSession(9))[0]!.seconds).toBe(60);
    expect(pushes(stairSession(13))).toHaveLength(4);
    expect(mins(stairSession(16))).toBe(21);
  });

  it('finishes with 20 minutes of work and a 2-minute push every 6 minutes', () => {
    const s = stairSession(17);
    expect(pushes(s)).toHaveLength(3);
    expect(pushes(s)[0]!.seconds).toBe(120);
    expect(mins(s) - 5).toBe(20);
    expect(pushes(stairSession(24))[0]!.level).toBe(8); // base 5 + 3 in the last block
  });

  it('works out the fat-burn zone and a rough calorie count', () => {
    expect(maxHeartRate(41)).toBe(179);
    expect(fatBurnZone(41)).toEqual({ low: 108, high: 126 });
    expect(kcalPerMinute(8, 294.5)).toBeCloseTo(18.7, 1);
    const kcal = stairCalories(stairSession(1), 294.5);
    expect(kcal).toBeGreaterThan(220);
    expect(kcal).toBeLessThan(300);
  });

  it('lengthens Sunday from 45 to 60 minutes, 5 more every two weeks', () => {
    expect(sundayStairMinutes(undefined)).toBe(45);
    expect(sundayStairMinutes(1)).toBe(45);
    expect(sundayStairMinutes(15)).toBe(50);
    expect(sundayStairMinutes(29)).toBe(55);
    expect(sundayStairMinutes(99)).toBe(60);
  });
});

describe('jump rope program', () => {
  it('starts with 8 × 20 s and builds to 3 × 3 min', () => {
    const first = work(ropeSession(1));
    expect(first).toHaveLength(8);
    expect(first[0]!.seconds).toBe(20);
    expect(work(ropeSession(11))).toHaveLength(10);
    expect(work(ropeSession(20)).map((x) => x.seconds)).toEqual([180, 180, 180]);
  });
});

describe('sauna', () => {
  it('starts at 10 minutes and builds to 20', () => {
    expect(saunaSession(0).segments[0]!.seconds).toBe(600);
    expect(saunaSession(5).segments[0]!.seconds).toBe(900);
    expect(saunaSession(10).segments[0]!.seconds).toBe(1200);
    expect(saunaSession(10, true).segments).toHaveLength(3);
  });
});

describe('progression', () => {
  const at = (i: number) => 1_800_000_000_000 + i * 86_400_000;
  const done = (kind: 'stairs' | 'rope', session: number, rating: FinisherRating, i: number): ConditioningLog => ({
    id: `c${i}`,
    kind,
    startedAt: at(i),
    durationSec: 600,
    effort: 6,
    impact: 'low',
    source: 'manual',
    finisherSession: session,
    rating,
  });

  it('starts at session 1', () => {
    expect(nextSessionNumber([], 'stairs')).toBe(1);
  });

  it('moves on after right or too easy, repeats after too hard', () => {
    expect(nextSessionNumber([done('stairs', 1, 'right', 1)], 'stairs')).toBe(2);
    expect(nextSessionNumber([done('stairs', 1, 'right', 1), done('stairs', 2, 'hard', 2)], 'stairs')).toBe(2);
    expect(nextSessionNumber([done('stairs', 2, 'easy', 2), done('stairs', 1, 'right', 1)], 'stairs')).toBe(3);
  });

  it('keeps stairs and rope apart and stops at the last session', () => {
    expect(nextSessionNumber([done('rope', 4, 'right', 1)], 'stairs')).toBe(1);
    expect(nextSessionNumber([done('rope', 20, 'right', 1)], 'rope')).toBe(20);
  });
});
