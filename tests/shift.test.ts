import { describe, expect, it } from 'vitest';
import { SHIFT_PREP, UNWIND } from '../src/pillars/shift';
import { cooldownSession, warmupSession } from '../src/pillars/warmCool';
import { PILLAR_GROUPS } from '../src/pillars/library';

const seconds = (s: typeof SHIFT_PREP) =>
  s.steps.reduce((t, x) => t + (x.type === 'move' ? x.seconds : x.protocol.phases.reduce((a, p) => a + p.seconds, 0) * x.cycles), 0);
const text = (s: typeof SHIFT_PREP) => s.steps.map((x) => (x.type === 'move' ? `${x.title} ${x.cue}` : x.protocol.name)).join(' ');

describe('bartending-night routines', () => {
  it('keeps Shift Prep near 5 minutes and Unwind near 10', () => {
    expect(seconds(SHIFT_PREP) / 60).toBeGreaterThan(4);
    expect(seconds(SHIFT_PREP) / 60).toBeLessThan(6);
    expect(seconds(UNWIND) / 60).toBeGreaterThan(8);
    expect(seconds(UNWIND) / 60).toBeLessThan(12);
  });

  it('works the feet, calves and hips with the roller or massage gun, and keeps the gun off bone', () => {
    expect(text(UNWIND)).toMatch(/Feet/);
    expect(text(UNWIND)).toMatch(/massage gun/i);
    expect(text(UNWIND)).toMatch(/never on bone/i);
    expect(text(UNWIND)).toMatch(/Legs up the wall/);
  });

  it('sits in its own Recover group', () => {
    expect(PILLAR_GROUPS.find((g) => g.title === 'Bartending nights')!.kinds).toEqual(['shiftprep', 'unwind']);
  });
});

describe('massage gun in the warm-up and cool-down', () => {
  it('aims the gun at the day’s muscles', () => {
    expect(text(warmupSession('lower'))).toMatch(/Massage gun.*quads, glutes, hamstrings, calves/);
    expect(text(warmupSession('upper'))).toMatch(/chest, lats, shoulders/);
    expect(text(cooldownSession('upper'))).toMatch(/massage gun/i);
  });
});
