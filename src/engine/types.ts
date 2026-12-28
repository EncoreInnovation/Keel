/**
 * COLOSSUS domain model.
 *
 * Everything in `src/engine` is pure: plain data in, plain data out, no I/O and
 * no React. That is what makes the programming logic testable and what keeps
 * the app fully functional offline.
 */

/* ------------------------------------------------------------------ *
 * Muscles
 * ------------------------------------------------------------------ */

/**
 * Fifteen addressable muscle groups. Fourteen give the per-muscle recovery
 * granularity that makes a body map worth looking at (broad "legs"/"push"
 * buckets don't); neck is the fifteenth — it matters for both the wrestler
 * build and forward-head posture.
 */
export const MUSCLES = [
  'chest',
  'upperBack',
  'lats',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'lowerBack',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
  'adductors',
  'neck',
] as const;

export type Muscle = (typeof MUSCLES)[number];

export type MuscleMap = Record<Muscle, number>;

/** Muscles whose fatigue clears slowly. Drives the decay half-life. */
export const LARGE_MUSCLES: ReadonlySet<Muscle> = new Set<Muscle>([
  'chest',
  'upperBack',
  'lats',
  'glutes',
  'quads',
  'hamstrings',
  'lowerBack',
]);

/* ------------------------------------------------------------------ *
 * Movement vocabulary
 * ------------------------------------------------------------------ */

export const MOVEMENT_PATTERNS = [
  'horizontalPush',
  'verticalPush',
  'horizontalPull',
  'verticalPull',
  'squat',
  'hinge',
  'lunge',
  'carry',
  'rotation',
  'antiRotation',
  'antiExtension',
  'bridge',
  'neck',
  'gait',
  // Added for the physique-catalog expansion — true single-joint isolation
  // work doesn't fit any of the compound patterns above without corrupting
  // slot-matching for the real compound lifts that already use them.
  'elbowFlexion',
  'elbowExtension',
  'shoulderAbduction',
  'calfRaise',
  'coreFlexion',
  /** Explosive intent — jumps, throws, slams, swings. Programmed first, fresh. */
  'power',
  /** Hamstring curls — the only direct hamstring isolation pattern. */
  'kneeFlexion',
  /** Upper-trap work — the yoke that makes the wrestler silhouette. */
  'shrug',
  /** Rear-delt isolation (reverse flies, face pulls). */
  'rearDelt',
  /** Grip endurance and crushing/pinching strength. */
  'grip',
] as const;

export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const EQUIPMENT = [
  'bodyweight',
  'dumbbell',
  'barbell',
  'ezBar',
  'kettlebell',
  'band',
  'suspension',
  'pullupBar',
  'bench',
  'cable',
  'legPress',
  'medicineBall',
  'battleRopes',
  'abRoller',
  'punchingBag',
  'mat',
  'wall',
  'chair',
  // Big-box gym kit — present at Fitness Connection, absent at home and in
  // the apartment gym, so these are what let the same slot resolve to a
  // barbell back squat at FC and a goblet squat everywhere else.
  'squatRack',
  'smithMachine',
  /** Selectorized pin-stack stations (pulldown, leg curl, leg extension, …). */
  'machine',
  'plyoBox',
  'sled',
  /** Stepmill / StairMaster — for the stair-climber finisher, not catalog lifts. */
  'stairClimber',
  /** Rowing machine — for the rowing program, not catalog lifts. */
  'rower',
] as const;

export type Equipment = (typeof EQUIPMENT)[number];

/** Joints that can be flagged as cranky, suppressing exercises that load them. */
export const JOINTS = ['knee', 'hip', 'lowBack', 'shoulder', 'elbow', 'wrist', 'ankle', 'neck'] as const;
export type Joint = (typeof JOINTS)[number];

/**
 * How an exercise gets harder. This is the crux of home training: without a
 * weight stack, most progression is `ladder`, not `load`.
 */
export type LoadType = 'external' | 'bodyweight' | 'band' | 'time';

/** Ground-reaction impact. Gates plyometric work behind earned joint tolerance. */
export type ImpactLevel = 'none' | 'low' | 'moderate' | 'high';

export type ExperienceLevel = 'novice' | 'intermediate' | 'advanced';

/* ------------------------------------------------------------------ *
 * Exercise
 * ------------------------------------------------------------------ */

export interface Exercise {
  id: string;
  name: string;

  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  patterns: MovementPattern[];
  equipment: Equipment[];

  loadType: LoadType;
  impact: ImpactLevel;
  level: ExperienceLevel;

  /** True when the movement is performed one side at a time — logged per side. */
  unilateral: boolean;

  /**
   * Isolation or skill work that shares a compound pattern (a fly fills a
   * push slot, a face pull a row slot) but can't anchor a block. Never chosen
   * as a locked primary; still free to rotate through open slots.
   */
  isolation?: boolean;

  /**
   * 0..1 fit for the wrestler-build goal: thick upper back, traps, delts,
   * posterior chain, and the compound patterns that carry them.
   */
  goalFit: number;

  /**
   * 0..1 value for the corrective agenda — repositioning, anti-rotation,
   * offset loading, scapular control. Directly counteracts the postural
   * pattern rather than merely avoiding aggravating it.
   */
  correctiveFit: number;

  /** Joints this movement meaningfully loads; cross-referenced with user flags. */
  jointLoad: Joint[];

  /**
   * Ladder edge. Points at the id of the easier rung directly below this one,
   * which is the single source of truth for the progression graph — the
   * upward edges are derived by inverting it, so the two can never disagree.
   */
  progressionOf?: string;

  instructions: string[];
  /** Short breath cue shown during the set — ties the pillar work into lifting. */
  breathCue?: string;
  /** e.g. "3-1-1-0" (eccentric-pause-concentric-pause) */
  tempo?: string;

  images: string[];
  /** Hand-picked technique demo. Rendered via youtube-nocookie, rel=0. */
  videoUrl?: string;
}

/* ------------------------------------------------------------------ *
 * Logging
 * ------------------------------------------------------------------ */

export type Side = 'left' | 'right' | 'both';

export type SkipReason = 'pain' | 'time' | 'equipment' | 'other';

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  /** Index of the set within its exercise, 0-based. */
  setIndex: number;
  side: Side;

  weight: number; // lbs; 0 for unloaded bodyweight work
  reps: number;
  /** Rate of perceived exertion, 6..10. The engine's most important input. */
  rpe: number;

  completedAt: number; // epoch ms
  skipped?: boolean;
  skipReason?: SkipReason;
}

export interface SessionLog {
  id: string;
  blockId: string;
  weekNumber: number; // 1-based
  dayId: string;
  startedAt: number;
  completedAt?: number;
  sets: SetLog[];
  /** Pre-session readiness, 1..5. Feeds systemic fatigue. */
  readiness?: number;
  /** One-line post-session reflection, captured in Downshift. */
  notes?: string;
  /** The cue word chosen in Arrive, repeated back during rests. */
  cueWord?: string;
}

/* ------------------------------------------------------------------ *
 * Pillar micro-sessions — breath, nervous-system, mobility, corrective
 * ------------------------------------------------------------------ */

export const PILLAR_KINDS = [
  'activate',
  'reset',
  'sigh',
  'resonance',
  'nsdr',
  'focus',
  'pelvic',
  'warmup',
  'cooldown',
  'shiftprep',
  'unwind',
  'control',
  'hipflow',
  'realign',
  'unlock',
  'ground',
] as const;
export type PillarKind = (typeof PILLAR_KINDS)[number];

export interface PillarLog {
  id: string;
  kind: PillarKind;
  startedAt: number;
  completedAt?: number;
  /** 1..5 self-rated activation, captured immediately before and after. */
  preActivation?: number;
  postActivation?: number;
}

/* ------------------------------------------------------------------ *
 * Body metrics — weight and tape measurements
 * ------------------------------------------------------------------ */

export const MEASUREMENT_SITES = ['waist', 'chest', 'hips', 'neck'] as const;
export type MeasurementSite = (typeof MEASUREMENT_SITES)[number];

export interface BodyMetricLog {
  id: string;
  at: number;
  /** lbs. */
  weight?: number;
  /** Inches, keyed by site. Sparse — log only what you measured that day. */
  measurements?: Partial<Record<MeasurementSite, number>>;
  /**
   * Smart-scale readings. Bioimpedance is noisy in absolute terms (hydration
   * alone moves it a couple of points), so only the trend is trusted — same
   * scale, same time of day, each time.
   */
  bodyFatPct?: number;
  /** The scale's visceral-fat rating. Units vary by brand; only direction is used. */
  visceralFat?: number;
  /** Fat-free mass from the scale, lb — sets the daily protein target. */
  fatFreeMass?: number;
  notes?: string;
}

/* ------------------------------------------------------------------ *
 * Posture scan
 *
 * A tracker, not a diagnosis: a single 2D photo can't measure true pelvic
 * tilt, and camera angle alone can swing these numbers more than real change
 * will. The value is in the delta across repeated, same-conditions captures,
 * not in any one reading's absolute number.
 * ------------------------------------------------------------------ */

export interface PostureAngles {
  /** Degrees off horizontal. Positive = right shoulder higher. */
  shoulderTilt: number;
  /** Degrees off horizontal. Positive = right hip higher. */
  hipTilt: number;
  /** Signed midline offset of shoulders vs. hips, as a fraction of shoulder width. Positive = shifted right. */
  lateralShift: number;
  /** Side-view only: ear-to-shoulder horizontal offset, as a fraction of shoulder width. */
  forwardHead?: number;
  /** Side-view only: degrees of shoulder-over-hip forward lean. */
  trunkLean?: number;
}

export type PostureView = 'front' | 'side';

/* ------------------------------------------------------------------ *
 * Physique check-ins — monthly front/side/back photos
 * ------------------------------------------------------------------ */

export const PHYSIQUE_VIEWS = ['front', 'side', 'back'] as const;
export type PhysiqueView = (typeof PHYSIQUE_VIEWS)[number];

/** Metadata only — the photos live in their own blob keys, on this device only. */
export interface PhysiqueLog {
  id: string;
  at: number;
  views: PhysiqueView[];
}

export interface PostureLog {
  id: string;
  at: number;
  angles: PostureAngles;
  /** Which views contributed a photo — drives which angle fields are meaningful. */
  views: PostureView[];
}

/* ------------------------------------------------------------------ *
 * Conditioning
 * ------------------------------------------------------------------ */

export type ConditioningKind =
  | 'run'
  | 'walk'
  | 'bike'
  | 'elliptical'
  | 'circuit'
  | 'hiit'
  | 'insanity'
  | 'dig-deeper'
  | 'stairs'
  | 'rope'
  | 'rower'
  | 'sauna'
  | 'other';

export interface ConditioningLog {
  id: string;
  kind: ConditioningKind;
  startedAt: number;
  durationSec: number;
  distanceM?: number;
  avgHr?: number;
  /** 1..10 subjective effort; used when heart rate is absent. */
  effort: number;
  impact: ImpactLevel;
  source: 'strava' | 'manual';
  externalId?: string;
  /**
   * Per-minute muscle stimulus overriding the kind's default — a Dig Deeper
   * "Chest & Back" day loads very different muscles from its "Legs" day.
   */
  muscles?: Partial<MuscleMap>;
  /** Which session of a progressive finisher program this was (stairs, rope). */
  finisherSession?: number;
  /** The program workout behind the entry: a Dig Deeper id ('sd6') or 'max30:<n>'. */
  programWorkoutId?: string;
  /** INSANITY MAX:30's "Max Out" time — when you first had to stop — in seconds. */
  maxOutSec?: number;
  /** How the session felt against its target; drives finisher progression. */
  rating?: FinisherRating;
}

export type FinisherRating = 'easy' | 'right' | 'hard';

/* ------------------------------------------------------------------ *
 * Programming
 * ------------------------------------------------------------------ */

export type SlotRole = 'primary' | 'secondary' | 'accessory' | 'finisher';

export interface Slot {
  id: string;
  role: SlotRole;
  /** The slot demands a pattern; the selector picks the exercise that fills it. */
  pattern: MovementPattern;
  sets: number;
  repMin: number;
  repMax: number;
  /** Target RPE. Autoregulation measures deviation from this. */
  targetRpe: number;
  restSec: number;
  /** Primary slots lock their exercise for the whole block. */
  locked: boolean;
  /** Bias the selector toward corrective value in this slot. */
  preferCorrective?: boolean;
  /**
   * A guaranteed weekly dose (traps, rear delts, glutes, calves): survives
   * the tired-day accessory trim, so the weekly floor holds even in hard weeks.
   */
  guaranteed?: boolean;
}

export interface DayTemplate {
  id: string;
  name: string;
  slots: Slot[];
}

export interface Block {
  id: string;
  name: string;
  weeks: number;
  /** Index of the deload week, 1-based. Always the final week. */
  deloadWeek: number;
  days: DayTemplate[];
  startedAt: number;
  /**
   * Exercise chosen for each locked slot, per gym, held constant across the
   * block. Keyed by gym because the gyms differ too much for one lock to
   * hold: a barbell squat locked at Fitness Connection can't be loaded at
   * home. Each gym gets its own primaries, assigned the first time a session
   * is generated there, so progress stays measurable within each gym.
   */
  lockedAssignments: Partial<Record<GymId, Record<string, string>>>; // gymId -> slotId -> exerciseId
}

/* ------------------------------------------------------------------ *
 * Prescription — what the player actually renders
 * ------------------------------------------------------------------ */

export interface PrescribedSet {
  setIndex: number;
  weight: number;
  repTarget: number;
  targetRpe: number;
  side: Side;
}

export interface PrescribedExercise {
  slotId: string;
  role: SlotRole;
  exercise: Exercise;
  sets: PrescribedSet[];
  restSec: number;
  /** Populated from history so the player can show "last time" ghosts. */
  lastPerformance?: { weight: number; reps: number; rpe: number; at: number };
  /** Best e1RM ever logged for this exercise, if any — the bar a PR clears. */
  bestE1RM?: number;
  /**
   * Set when the recovery guard cut this exercise back. Surfaced in the player
   * so a lighter day reads as a deliberate call rather than the app losing
   * track of what you lifted last week.
   */
  reducedForRecovery?: boolean;
}

export interface PrescribedSession {
  blockId: string;
  weekNumber: number;
  dayId: string;
  dayName: string;
  isDeload: boolean;
  exercises: PrescribedExercise[];
  estimatedMinutes: number;
  /** Cut down to the 20–25 minute version for a busy day. */
  express?: boolean;
}

/* ------------------------------------------------------------------ *
 * User profile
 * ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ *
 * Gyms
 * ------------------------------------------------------------------ */

export type GymId = 'home' | 'apartment' | 'fc-north-hills' | 'fc-rtp' | 'pf-glenwood';

/**
 * A loadable bar: its own weight plus the plate pairs available for it.
 * Plates are per-side counts of each denomination, because that's how you
 * actually load a bar — two 25s means one pair, adding 50 lb total.
 */
export interface BarInventory {
  barWeight: number;
  /** Plate denominations owned, e.g. [45, 25, 10, 5, 2.5]. */
  plates: number[];
  /** How many PAIRS of each denomination, index-aligned with `plates`. */
  pairsPerPlate: number[];
}

/**
 * Where training happens, and what is physically there.
 *
 * This exists because "increment" is the wrong abstraction for a home gym.
 * Fixed dumbbells don't increment — they jump. A 10 lb pair to a 20 lb pair
 * is a 100% load increase with nothing in between, so the engine has to know
 * the actual discrete set of weights it can ask for rather than assuming it
 * can add a little more.
 */
export interface Gym {
  id: GymId;
  name: string;
  /** Dumbbell weights physically present, e.g. [10, 20, 30]. */
  dumbbells: number[];
  /** False when only single dumbbells are owned — forces unilateral loading. */
  dumbbellsPaired: boolean;
  barbell?: BarInventory;
  ezBar?: BarInventory;
  /** Kettlebell weights physically present. */
  kettlebells: number[];
  /** Offers a sauna after training here. */
  sauna?: boolean;
  /** Medicine / slam ball weights present. Absent = the ball's weight isn't tracked. */
  medicineBalls?: number[];
  equipment: Equipment[];
}

/* ------------------------------------------------------------------ *
 * User profile
 * ------------------------------------------------------------------ */

export interface UserProfile {
  bodyweight: number;
  level: ExperienceLevel;
  /** Every gym the user trains in. The active one is chosen per session. */
  gyms: Gym[];
  /** Which gym today's session is being built for. */
  activeGymId: GymId;
  flaggedJoints: Joint[];
  /** Highest impact level currently unlocked. Earned, not chosen. */
  impactCeiling: ImpactLevel;
  daysPerWeek: number;
  sessionMinutes: number;
  /** Deadline for the body goals below. Defaults to the end of Dec 31 this year. */
  goalDate?: number;
  /** lb to be at or under by `goalDate`. */
  goalWeight?: number;
  /** Body fat % to be at or under by `goalDate`. */
  goalBodyFatPct?: number;
  /** For the birthday countdown. Month is 1-based. */
  birthday?: { month: number; day: number };
  /** One-off dates to count down to (a trip), local YYYY-MM-DD. */
  events?: { label: string; date: string }[];
  /**
   * An outside lifting program that replaces COLOSSUS's own sessions while it
   * runs. Absent or 'colossus' means COLOSSUS generates the lifting.
   */
  program?: ProgramSettings;
  /** Stair-climber level where a steady pace feels 6/10; every session is set from it. */
  stairBaseLevel?: number;
  /** The look being built — sets the macro split and the Tue/Thu add-on. */
  physiqueStyle?: import('../programs/physique').PhysiqueStyle;
  /** Hand-set grams that replace the style's numbers. */
  macroOverrides?: { protein?: number; carbs?: number; fat?: number };
  /** Which one-time profile upgrades have run (see `upgradeGyms`). */
  inventoryRev?: number;
  /**
   * Ladder rungs the baseline test measured you onto.
   *
   * Without this, every bodyweight ladder starts at its bottom rung, which is
   * why a man who can do a dozen push-ups was being handed wall push-ups. One
   * max-rep test places him where he actually belongs instead of spending six
   * weeks climbing back to his own starting point.
   */
  baselineRungs?: string[];
  /**
   * Set once the baseline question has been resolved — taken OR explicitly
   * skipped — so it isn't asked again on every relaunch. Whether real data
   * came out of it is a separate question, answered by `baselineRungs` and
   * the presence of `baseline-*` SetLogs.
   */
  baselineCompletedAt?: number;
}

export interface ProgramSettings {
  kind: 'dig-deeper' | 'colossus';
  /** Local calendar date, YYYY-MM-DD. */
  startDate: string;
  /** Days of the week trained, 0 = Sunday. */
  trainingDays: number[];
  /** Include Dig Deeper's optional Saturday Steady State Cardio. */
  includeCardio: boolean;
}

/** The gym the profile currently points at, with a safe fallback. */
export function activeGym(profile: UserProfile): Gym {
  return profile.gyms.find((g) => g.id === profile.activeGymId) ?? profile.gyms[0]!;
}
