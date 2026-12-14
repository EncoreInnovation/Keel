/**
 * Bartending nights: hours on your feet, leaning over a bar, then straight to
 * bed. Two short routines keep that from turning into aching feet, a stiff
 * lower back and tight hips the next morning.
 *
 * Shift Prep (about 5 min, before you leave): wake up the calves and glutes so
 * they carry the standing instead of the lower back, and open the hips you'll
 * be standing on all night.
 *
 * Unwind (about 10 min, after the shift): roller or massage gun on the feet,
 * calves and hips that took the night, legs up the wall to drain them, then a
 * slow 4-7-8 breath to get to sleep.
 *
 * Massage gun: 15–30 s a spot, up to about 2 min a muscle, lowest speed first,
 * keep it moving. Never on the front or sides of the neck, on bone or the
 * spine itself, on joints, bruises or varicose veins; skip it if you take a
 * blood thinner. Used before training it loosens a muscle for the session
 * without costing strength (Konrad et al., J Sports Sci Med 2020).
 */

import { PROTOCOLS } from '../ui/BreathPacer';
import type { MoveStep, PillarSession } from './types';

const move = (title: string, cue: string, seconds: number): MoveStep => ({ type: 'move', title, cue, seconds });

export const SHIFT_PREP: PillarSession = {
  kind: 'shiftprep',
  name: 'Shift Prep',
  minutes: 5,
  purpose: 'Calves and glutes switched on so they carry the standing — not your lower back.',
  when: 'Before a bartending shift, at home or in the parking lot.',
  steps: [
    move('Slow calf raises', '2 × 15, up for 2 s, down for 3 s. Your feet and calves do the standing tonight.', 50),
    move('Ankle circles', '10 each way, each foot.', 30),
    move('Glute bridges', '15 reps, 2-second squeeze at the top — glutes on so the lower back stays quiet.', 45),
    move('Hip circles', 'Big slow circles, both directions.', 30),
    move('Standing hip-flexor stretch', 'Staggered stance, tuck the tailbone, squeeze the back glute. 30 s a side.', 60),
    move('Band pull-aparts or doorway chest stretch', '15 pull-aparts, or 30 s in a doorway — undoes leaning over the bar.', 30),
    move(
      'On the shift',
      'Shift your weight often, one foot up on the rail or a crate when you can, calf raises in the lulls, water every hour. On your break: 1 minute of hip-flexor and calf stretch.',
      30,
    ),
  ],
};

export const UNWIND: PillarSession = {
  kind: 'unwind',
  name: 'Unwind',
  minutes: 10,
  purpose: 'Undo a night on your feet: roll or gun the feet, calves and hips, drain the legs, then breathe down for sleep.',
  when: 'Straight after a shift, before bed.',
  steps: [
    move(
      'Feet',
      'Roll the arch of each foot over the roller (or a ball) with some weight on it, 45 s a foot.',
      90,
    ),
    move(
      'Calves — massage gun or roller',
      'Gun: lowest speed, slow passes up the back of the calf, 30–45 s a leg. Roller: cross one leg over the other for more pressure.',
      90,
    ),
    move(
      'Glutes and hips — massage gun or roller',
      'Glutes, then the side of the hip and the front of the thigh, 20–30 s each spot. Muscle only — never on bone or the spine.',
      90,
    ),
    move('Legs up the wall', 'Lie on your back, legs up the wall, arms out. Lets the blood that pooled all night drain back.', 120),
    move('Knees to chest', 'Hug both knees in and rock gently side to side — eases the lower back.', 45),
    move('Figure-4 glute stretch', 'On your back, ankle over the opposite knee, pull the thigh in. 45 s a side.', 90),
    { type: 'breath', protocol: PROTOCOLS.fourSevenEight, cycles: 4 },
  ],
};
