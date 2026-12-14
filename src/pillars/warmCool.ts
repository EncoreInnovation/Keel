/**
 * Warm-up and cool-down, matched to what the day trains.
 *
 * Order matters: heat first, mobility next, static stretching only at the
 * end. A cold muscle stretched hard is a cold rubber band; warmed, it gives.
 *
 * Warm-up (about 12 min): a jump-rope heat, the posture fix for flared ribs
 * and uneven shoulders (90/90 breathing, dead bugs, wall slides, open books),
 * then band and dynamic work for today's muscles.
 *
 * Cool-down (about 9–10 min) is the daily recovery routine: foam-roll what
 * was trained, hold the stretches for those muscles 30–45 s a side, legs up
 * the wall, and a slow-exhale breath to switch the nervous system from
 * training to recovery.
 */

import { PROTOCOLS, type BreathProtocol } from '../ui/BreathPacer';
import type { MoveStep, PillarSession, PillarStep } from './types';

export type TrainingFocus = 'upper' | 'lower' | 'total' | 'cardio';

export const FOCUS_LABEL: Record<TrainingFocus, string> = {
  upper: 'upper body',
  lower: 'lower body',
  total: 'total body',
  cardio: 'Insanity / cardio',
};

const move = (title: string, cue: string, seconds: number): MoveStep => ({ type: 'move', title, cue, seconds });

const NINETY_NINETY: BreathProtocol = {
  name: '90/90 breathing',
  phases: [
    { kind: 'in', seconds: 4, label: 'Feet on a bench, inhale through the nose — ribs stay down' },
    { kind: 'out', seconds: 6, label: 'Breathe out hard until the ribs drop' },
  ],
};

const ACTIVATION: Record<TrainingFocus, MoveStep[]> = {
  upper: [
    move('Band pull-aparts', '15 reps, squeeze the shoulder blades together.', 30),
    move('Band pass-throughs', '10 reps, over the head and back, arms straight.', 30),
    move('Band external rotations', '12 per arm, elbow pinned to your side.', 45),
    move('Scap push-ups', '10 reps — arms straight, let the shoulder blades sink and spread.', 30),
  ],
  lower: [
    move('Lateral band walks', '10 steps each way, toes forward, knees out.', 45),
    move('Banded glute bridges', '15 reps, 2-second squeeze at the top.', 45),
    move('Leg swings', '10 front-to-back and 10 side-to-side per leg, holding something.', 45),
    move('Walking lunges with a twist', '8 per side, rotate toward the front leg.', 45),
    move('Bodyweight squats', '10 slow reps, sit between the heels.', 30),
  ],
  total: [
    move('Band pull-aparts', '15 reps, squeeze the shoulder blades together.', 30),
    move('Band pass-throughs', '10 reps, over the head and back.', 30),
    move('Banded glute bridges', '15 reps, 2-second squeeze at the top.', 45),
    move('Walking lunges with a twist', '8 per side.', 45),
    move('Leg swings', '10 each way per leg.', 45),
  ],
  cardio: [
    move('Ankle bounces', 'Small, quick bounces on the balls of the feet — wakes up the calves and Achilles.', 30),
    move('Leg swings', '10 each way per leg.', 45),
    move('Hip circles', 'Big slow circles, both directions.', 30),
    move('Walking lunges with a twist', '8 per side.', 45),
    move('Inchworms', '5 reps, walk the hands out to a plank and back.', 45),
  ],
};

export function warmupSession(focus: TrainingFocus = 'total'): PillarSession {
  const steps: PillarStep[] = [
    move(
      'Jump rope heat',
      '30 s low bounce, 30 s rest, 4 rounds. Calves sore or knees cranky? 4 minutes on the stair climber or bike instead.',
      240,
    ),
    move(
      'Massage gun (optional)',
      `15–20 s on each of today’s muscles — ${GUN_TARGETS[focus]}. Low speed, keep it moving. Loosens without costing strength.`,
      60,
    ),
    { type: 'breath', protocol: NINETY_NINETY, cycles: 5 },
    move('Dead bugs', '2 × 8 per side, lower back pressed into the floor.', 60),
    move('Wall slides', '2 × 10, back and arms against the wall, ribs down.', 45),
    move('Side-lying open books', '8 per side, follow the hand with your eyes.', 45),
    ...ACTIVATION[focus],
  ];
  if (focus !== 'cardio') {
    steps.push(move('Ramp-up sets', 'First exercise: one light set of 12, one medium set of 6, then your working sets.', 15));
  }
  return {
    kind: 'warmup',
    name: `Warm-up — ${FOCUS_LABEL[focus]}`,
    minutes: Math.round(sessionSeconds(steps) / 60),
    purpose: 'Heat, posture fix, then wake up the muscles you’re about to train.',
    when: 'Before every workout — Dig Deeper, Insanity or stairs.',
    steps,
  };
}

const GUN_TARGETS: Record<TrainingFocus, string> = {
  upper: 'chest, lats, shoulders, upper back',
  lower: 'quads, glutes, hamstrings, calves',
  total: 'quads, glutes, lats, chest',
  cardio: 'calves, quads, glutes',
};

const GUN = ' Or the massage gun: 30–60 s a muscle, slow, never on bone, joints or the spine.';

const ROLL: Record<TrainingFocus, MoveStep> = {
  upper: move('Roll: upper back and lats', 'Foam roller, slow passes, pause 10 s on any tender spot. Arms crossed for the upper back.' + GUN, 90),
  lower: move('Roll: quads, glutes, calves', 'Foam roller, about 40 s each, slow passes, pause on tender spots.' + GUN, 120),
  total: move('Roll: upper back, glutes, quads', 'Foam roller, about 40 s each, slow passes.' + GUN, 120),
  cardio: move('Roll: calves, quads, glutes', 'Calves first — they take every landing.' + GUN, 120),
};

const STRETCH = {
  chest: move('Doorway chest stretch', 'Forearm on the frame, step through until the chest opens. 45 s a side.', 90),
  lats: move('Lat stretch', 'Hands on a bench or rack, sit the hips back, let the armpits sink. 45 s a side.', 90),
  triceps: move('Overhead triceps stretch', 'Elbow up, hand down the back, gently pull the elbow. 30 s a side.', 60),
  shoulder: move('Cross-body shoulder stretch', 'Arm across the chest, pull at the elbow. 30 s a side.', 60),
  child: move("Child's pose", 'Knees wide, arms long, breathe into the back.', 45),
  hipFlexor: move('Hip-flexor lunge stretch', 'Half-kneeling, tuck the tailbone, squeeze the back glute. 45 s a side.', 90),
  hamstring: move('Hamstring stretch', 'Heel on a low step, hinge forward with a flat back. 45 s a side.', 90),
  glute: move('Figure-4 glute stretch', 'On your back, ankle over the opposite knee, pull the thigh in. 45 s a side.', 90),
  quad: move('Standing quad stretch', 'Heel to glute, knees together, hips forward. 30 s a side.', 60),
  calf: move('Calf wall stretch', 'Back heel down, knee straight, then bent. 30 s a side.', 60),
};

const STRETCHES: Record<TrainingFocus, MoveStep[]> = {
  upper: [STRETCH.chest, STRETCH.lats, STRETCH.triceps, STRETCH.shoulder, STRETCH.child],
  lower: [STRETCH.hipFlexor, STRETCH.hamstring, STRETCH.glute, STRETCH.quad, STRETCH.calf],
  total: [STRETCH.chest, STRETCH.lats, STRETCH.hipFlexor, STRETCH.hamstring, STRETCH.glute],
  cardio: [STRETCH.calf, STRETCH.hipFlexor, STRETCH.hamstring, STRETCH.quad, STRETCH.glute],
};

export function cooldownSession(focus: TrainingFocus = 'total'): PillarSession {
  const steps: PillarStep[] = [
    ROLL[focus],
    ...STRETCHES[focus],
    move('Legs up the wall', 'Lie on your back, legs up the wall. Lets the legs drain and the heart rate settle.', 60),
    { type: 'breath', protocol: PROTOCOLS.extendedExhale, cycles: 4 },
  ];
  return {
    kind: 'cooldown',
    name: `Cool-down — ${FOCUS_LABEL[focus]}`,
    minutes: Math.round(sessionSeconds(steps) / 60),
    purpose: 'The daily recovery routine: roll and stretch what you trained, then calm the body down.',
    when: 'Right after every workout, before the sauna or shower.',
    steps,
  };
}

function sessionSeconds(steps: PillarStep[]): number {
  return steps.reduce(
    (sum, s) => sum + (s.type === 'move' ? s.seconds : s.protocol.phases.reduce((a, p) => a + p.seconds, 0) * s.cycles),
    0,
  );
}
