import { describe, expect, it } from 'vitest';
import { newBests, type DDLog } from '../src/programs/digDeeper';
import { stairSession } from '../src/programs/finishers';
import { spokenDuration, spokenSegment, spokenWarning } from '../src/ui/voice';

const log = (rows: DDLog['rows'], i = 1): DDLog => ({ id: `l${i}`, date: '2026-12-14', type: 'completed', rows, createdAt: i });

describe('voice coach lines', () => {
  it('says the segment, level and time', () => {
    const push = stairSession(9).segments.find((s) => s.label.startsWith('Push'))!;
    expect(spokenSegment(push)).toBe('Push. Level 7. One minute.');
    expect(spokenSegment({ label: 'Jump 3/8', seconds: 20 })).toBe('Jump. 20 seconds.');
  });

  it('reads durations naturally', () => {
    expect(spokenDuration(30)).toBe('30 seconds');
    expect(spokenDuration(180)).toBe('Three minutes');
    expect(spokenDuration(150)).toBe('Two minutes 30');
    expect(spokenDuration(45 * 60)).toBe('45 minutes');
  });

  it('warns ten seconds out with what comes next', () => {
    expect(spokenWarning({ label: 'Push 2/3', level: 8 })).toBe('Ten seconds. Then push, level 8.');
    expect(spokenWarning(undefined)).toBe('Ten seconds left.');
  });
});

describe('new bests', () => {
  const history = [log([{ exercise: 'Lateral raise', weight: 15 }, { exercise: 'Goblet squat', weight: 50 }], 1), log([{ exercise: 'lateral  raise', weight: 17.5 }], 2)];

  it('flags a weight that beats every earlier log of the same exercise', () => {
    expect(newBests([{ exercise: 'Lateral Raise', weight: 20 }, { exercise: 'Goblet squat', weight: 50 }], history)).toEqual([{ exercise: 'Lateral Raise', weight: 20, was: 17.5 }]);
  });

  it('does not call a first-ever log or a tie a best', () => {
    expect(newBests([{ exercise: 'Single-arm row', weight: 50 }], history)).toEqual([]);
    expect(newBests([{ exercise: 'Lateral raise', weight: 17.5 }], history)).toEqual([]);
    expect(newBests(undefined, history)).toEqual([]);
  });
});
