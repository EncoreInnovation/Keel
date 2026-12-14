/**
 * Physique styles — the look you're building toward, which sets the macro
 * split and the 10-minute Tuesday/Thursday add-on.
 *
 * During the cruise cut every style sits near the same ~2,300 kcal (2,050 on
 * Sunday); the style changes where those calories come from and what the
 * add-on builds. The splits are starting points, adjustable in Settings.
 */

export type PhysiqueStyle = 'model' | 'bodybuilder' | 'athlete' | 'linebacker' | 'wrestler';

export interface AddOn {
  title: string;
  /** One line for Today's order. */
  summary: string;
  /** Every move with its cue, for Details. */
  lines: string[];
}

export interface StyleDef {
  id: PhysiqueStyle;
  label: string;
  /** What the look is. */
  look: string;
  /** What the macros lean toward, in one line. */
  emphasis: string;
  /** Training-day grams. */
  protein: number;
  carbs: number;
  fat: number;
  addOn: AddOn;
}

const ROUNDS = '3 rounds, about a minute of rest between rounds.';

export const STYLES: Record<PhysiqueStyle, StyleDef> = {
  model: {
    id: 'model',
    label: 'Model',
    look: 'Lean, tight waist, wide shoulders',
    emphasis: 'Fiber and steady sodium for a flat, tight waist — no bloat.',
    protein: 220,
    carbs: 170,
    fat: 80,
    addOn: {
      title: 'Beach add-on — 10 min',
      summary: '3 rounds: lateral raises ×15, face pulls ×15, curls ×12 + rope pushdowns ×12, stomach vacuums 3 × 20 s.',
      lines: [
        'Lateral raises ×15: light, slow, stop at shoulder height.',
        'Face pulls ×15: rope to the forehead, elbows high, squeeze the upper back.',
        'Curls ×12 + rope pushdowns ×12: back to back, no rest between.',
        'Stomach vacuums 3 × 20 s: breathe all the way out, pull the belly button in, hold.',
        ROUNDS,
      ],
    },
  },
  bodybuilder: {
    id: 'bodybuilder',
    label: 'Bodybuilder',
    look: 'Full, round muscle — arms and shoulders',
    emphasis: 'Carbs around training to keep the muscles full while cutting.',
    protein: 230,
    carbs: 190,
    fat: 65,
    addOn: {
      title: 'Arms & delts add-on — 10 min',
      summary: '3 rounds: curls ×12, rope pushdowns ×12, lateral raises ×15, rear-delt flyes ×15.',
      lines: [
        'Curls ×12: elbows pinned, squeeze at the top, 2 seconds down.',
        'Rope pushdowns ×12: spread the rope at the bottom, elbows still.',
        'Lateral raises ×15: light, slow, stop at shoulder height.',
        'Rear-delt flyes ×15: chest on an incline bench or bent over, thumbs down slightly.',
        ROUNDS,
      ],
    },
  },
  athlete: {
    id: 'athlete',
    label: 'Athlete',
    look: 'Fast, powerful, conditioned',
    emphasis: 'More carbs before and after training for power and speed.',
    protein: 200,
    carbs: 230,
    fat: 60,
    addOn: {
      title: 'Power add-on — 10 min',
      summary: '3 rounds: med-ball chest throws ×8, med-ball slams ×8, low broad jumps ×5.',
      lines: [
        'Med-ball chest throws ×8: explode from the chest into a wall, catch, reset.',
        'Med-ball slams ×8: reach tall, slam hard, hinge to pick it up.',
        'Low broad jumps ×5: small and quick, land soft on both feet. Calves sore? Swap for fast step-ups.',
        ROUNDS,
      ],
    },
  },
  linebacker: {
    id: 'linebacker',
    label: 'Linebacker',
    look: 'Thick upper back, traps and neck, powerful hips',
    emphasis: 'Balanced carbs for heavy pushes and carries.',
    protein: 210,
    carbs: 220,
    fat: 65,
    addOn: {
      title: 'Yoke add-on — 10 min',
      summary: '3 rounds: shrugs ×15, light neck work ×12, farmer carry 40 yd, heavy sled push 20 yd.',
      lines: [
        'Shrugs ×15: straight up, hold 1 second at the top, no rolling.',
        'Neck work ×12 each way: lying on a bench with a light plate on a towel. Slow, small range, never heavy.',
        'Farmer carry 40 yd: heaviest dumbbells you can hold with a tall chest.',
        'Sled push 20 yd: low hips, drive through the whole foot. No sled? A second, heavier farmer carry.',
        ROUNDS,
      ],
    },
  },
  wrestler: {
    id: 'wrestler',
    label: 'Pro wrestler',
    look: 'Dense, powerful and durable',
    emphasis: 'A bit more fat for steady energy through long shifts and hard sessions.',
    protein: 220,
    carbs: 190,
    fat: 75,
    addOn: {
      title: 'Power-build add-on — 10 min',
      summary: '3 rounds: shrugs ×15, plate pinch 20 s, bear-hug carry 30 yd, kettlebell swings ×15.',
      lines: [
        'Shrugs ×15: heavy, straight up, hold at the top.',
        'Plate pinch 20 s: two plates smooth side out, pinched between fingers and thumb.',
        'Bear-hug carry 30 yd: hug a heavy dumbbell or sandbag to the chest, walk tall.',
        'Kettlebell swings ×15: hinge, snap the hips, the bell floats to chest height.',
        ROUNDS,
      ],
    },
  },
};

export const STYLE_ORDER: PhysiqueStyle[] = ['model', 'bodybuilder', 'athlete', 'linebacker', 'wrestler'];
export const DEFAULT_STYLE: PhysiqueStyle = 'model';

export function styleDef(style: PhysiqueStyle | undefined): StyleDef {
  return STYLES[style ?? DEFAULT_STYLE] ?? STYLES[DEFAULT_STYLE];
}
