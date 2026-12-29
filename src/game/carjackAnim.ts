/**
 * Frame-by-frame GTA PS2-era (III / Vice City / San Andreas `ped.ifp`) carjacking,
 * door-open, pull-driver-out, step-in, seat-settle, close-door, exit, and victim
 * tumble/roll/scramble-up animation pose engine.
 *
 * Uses smooth cubic Catmull-Rom / ease-weighted interpolation across densely keyed
 * full-body poses so every joint (pelvis, spine, chest, head, shoulders, elbows,
 * hips, knees, ankles, root offset, door angle) moves with human weight transfer,
 * anticipation, overshoot, and follow-through — zero robotic linear slides.
 *
 * Coordinate convention in `driverSeatAnchor` local space:
 *   +X = outward left (driver's door side)
 *   +Y = up
 *   +Z = forward toward steering wheel / hood
 *   (0, 0, 0) = driver seat anchor; seated pelvis rests at (0, 0.08, 0)
 *   Standing ground level relative to driverSeatAnchor is passed as `standY` (typically ~ -0.68 to -0.82).
 *   Standing lateral spot just outside driver door is passed as `standX` (typically ~ 0.92 to 1.08).
 */

export type Vec3Tuple = readonly [number, number, number];

export interface FullBodyPose {
  /** Root offset relative to driverSeatAnchor in normalized units: x = fraction of standX, y = 0 (seat) to 1 (standY), z = meters */
  rootNorm: Vec3Tuple;
  /** Root yaw relative to car forward (+Z = 0, facing car side = -PI/2) */
  rootYaw: number;
  pelvisPos: Vec3Tuple;
  pelvisRot: Vec3Tuple;
  spineRot: Vec3Tuple;
  chestRot: Vec3Tuple;
  headRot: Vec3Tuple;
  leftShoulderRot: Vec3Tuple;
  leftElbowRot: Vec3Tuple;
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  leftHipRot: Vec3Tuple;
  leftKneeRot: Vec3Tuple;
  leftAnkleRot: Vec3Tuple;
  rightHipRot: Vec3Tuple;
  rightKneeRot: Vec3Tuple;
  rightAnkleRot: Vec3Tuple;
  /** Driver door hinge opening magnitude (0 closed .. ~1.18 wide open rad) */
  doorOpen: number;
  /** Extra chassis roll kick triggered when door slams or victim is yanked out */
  chassisRollKick: number;
}

export interface KeyframePose {
  t: number;
  pose: FullBodyPose;
}

export type CarjackPhase =
  | 'door_open'
  | 'pull_out'
  | 'enter_seat'
  | 'close_door'
  | 'exit_open'
  | 'exit_step'
  | 'exit_close';

export interface SampledCarjackState {
  phase: CarjackPhase;
  normalized: number;
  pose: FullBodyPose;
  /** 0..1 victim pull progress while player physically drags NPC out of seat */
  victimPullProgress: number;
  /** True at the exact moment victim breaks free and should launch into airborne tumble */
  victimShouldRelease: boolean;
  /** True when door slams shut (good moment for latch bounce / particle dust) */
  doorSlammed: boolean;
  /** True when steering wheel hand should blend smoothly into live IK */
  rightHandOnWheelBlend: number;
  leftHandOnWheelBlend: number;
}

export const CARJACK_DURATION_OCCUPIED = 2.86;
export const CARJACK_DURATION_EMPTY = 1.76;
export const CAR_EXIT_DURATION = 1.06;

// Seated pose exact match to CitySandbox.jsx driver pose (lines 26536–26547)
const SEATED_POSE: FullBodyPose = {
  rootNorm: [0, 0, 0],
  rootYaw: 0,
  pelvisPos: [0, 0.08, 0],
  pelvisRot: [0, 0, 0],
  spineRot: [-0.11, 0, 0],
  chestRot: [-0.08, 0, 0],
  headRot: [0.14, 0, 0],
  leftShoulderRot: [-1.12, 0.14, 0.14],
  leftElbowRot: [-0.62, 0, 0],
  rightShoulderRot: [-1.12, -0.14, -0.14],
  rightElbowRot: [-0.62, 0, 0],
  leftHipRot: [-1.34, 0.06, 0.05],
  leftKneeRot: [1.36, 0, 0],
  leftAnkleRot: [0, 0, 0],
  rightHipRot: [-1.34, -0.06, -0.05],
  rightKneeRot: [1.36, 0, 0],
  rightAnkleRot: [0, 0, 0],
  doorOpen: 0,
  chassisRollKick: 0,
};

/**
 * Full GTA San Andreas `CAR_open_LHS` -> `CAR_pullout_LHS` -> `CAR_getin_LHS` -> `CAR_closedoor_LHS`
 * 30fps reference timeline (~86 frames = 2.86s).
 */
export const CARJACK_OCCUPIED_KEYFRAMES: readonly KeyframePose[] = [
  // Frame 0 (0.00s): Standing outside driver door, athletic crouch anticipation facing door
  {
    t: 0.0,
    pose: {
      rootNorm: [1.02, 1.0, -0.22],
      rootYaw: -1.44,
      pelvisPos: [0, 0.87, 0],
      pelvisRot: [0.03, -0.1, 0],
      spineRot: [0.06, -0.1, 0],
      chestRot: [0.05, -0.12, 0],
      headRot: [0.08, 0.16, 0],
      leftShoulderRot: [-0.42, 0.08, 0.18],
      leftElbowRot: [-0.48, 0, 0],
      rightShoulderRot: [0.16, -0.06, -0.16],
      rightElbowRot: [-0.36, 0, 0],
      leftHipRot: [-0.14, 0.06, 0.08],
      leftKneeRot: [0.24, 0, 0],
      leftAnkleRot: [-0.1, 0, 0],
      rightHipRot: [0.16, -0.06, -0.08],
      rightKneeRot: [0.18, 0, 0],
      rightAnkleRot: [-0.12, 0, 0],
      doorOpen: 0,
      chassisRollKick: 0,
    },
  },
  // Frame 5 (0.16s): Weight forward on left foot; left hand grabs outer chrome door handle
  {
    t: 0.16,
    pose: {
      rootNorm: [0.98, 1.0, -0.14],
      rootYaw: -1.5,
      pelvisPos: [0, 0.85, 0.02],
      pelvisRot: [0.04, -0.18, -0.02],
      spineRot: [0.1, -0.18, 0.02],
      chestRot: [0.1, -0.16, 0.02],
      headRot: [0.1, 0.22, 0],
      leftShoulderRot: [-1.18, -0.12, 0.22],
      leftElbowRot: [-0.46, 0, 0],
      rightShoulderRot: [0.24, -0.12, -0.2],
      rightElbowRot: [-0.44, 0, 0],
      leftHipRot: [-0.26, 0.08, 0.1],
      leftKneeRot: [0.38, 0, 0],
      leftAnkleRot: [-0.12, 0, 0],
      rightHipRot: [0.24, -0.08, -0.1],
      rightKneeRot: [0.22, 0, 0],
      rightAnkleRot: [-0.16, 0, 0],
      doorOpen: 0.04,
      chassisRollKick: 0.008,
    },
  },
  // Frame 11 (0.37s): Latch pops — steps slightly back-right, yanking door wide open with full follow-through!
  {
    t: 0.37,
    pose: {
      rootNorm: [1.16, 1.0, -0.26],
      rootYaw: -1.24,
      pelvisPos: [0, 0.84, -0.04],
      pelvisRot: [-0.04, 0.22, 0.05],
      spineRot: [-0.06, 0.32, -0.04],
      chestRot: [-0.05, 0.26, -0.04],
      headRot: [0.06, -0.32, 0],
      leftShoulderRot: [-1.06, 0.38, 0.56],
      leftElbowRot: [-0.84, 0, 0],
      rightShoulderRot: [-0.42, -0.2, -0.26],
      rightElbowRot: [-0.82, 0, 0],
      leftHipRot: [-0.22, 0.12, 0.12],
      leftKneeRot: [0.34, 0, 0],
      leftAnkleRot: [-0.12, 0, 0],
      rightHipRot: [0.34, -0.12, -0.12],
      rightKneeRot: [0.3, 0, 0],
      rightAnkleRot: [-0.2, 0, 0],
      doorOpen: 1.06,
      chassisRollKick: -0.018,
    },
  },
  // Frame 15 (0.52s): Door overshoots open (1.15 rad); player clears arc & prepares lunge inside
  {
    t: 0.52,
    pose: {
      rootNorm: [0.98, 1.0, -0.14],
      rootYaw: -1.48,
      pelvisPos: [0, 0.82, 0.02],
      pelvisRot: [0.06, -0.12, -0.02],
      spineRot: [0.18, -0.1, 0.02],
      chestRot: [0.14, -0.08, 0.02],
      headRot: [0.02, 0.14, 0],
      leftShoulderRot: [-1.52, -0.14, 0.24],
      leftElbowRot: [-0.38, 0, 0],
      rightShoulderRot: [-1.36, 0.18, -0.22],
      rightElbowRot: [-0.48, 0, 0],
      leftHipRot: [-0.36, 0.08, 0.11],
      leftKneeRot: [0.54, 0, 0],
      leftAnkleRot: [-0.18, 0, 0],
      rightHipRot: [0.24, -0.1, -0.1],
      rightKneeRot: [0.34, 0, 0],
      rightAnkleRot: [-0.2, 0, 0],
      doorOpen: 1.15,
      chassisRollKick: -0.006,
    },
  },
  // Frame 21 (0.72s): Aggressive lunge into cabin — head ducks under roof, BOTH hands grab victim collar/chest!
  {
    t: 0.72,
    pose: {
      rootNorm: [0.78, 0.94, -0.02],
      rootYaw: -1.56,
      pelvisPos: [0, 0.79, 0.06],
      pelvisRot: [0.14, -0.06, -0.04],
      spineRot: [0.3, 0.04, 0.02],
      chestRot: [0.24, 0.06, -0.02],
      headRot: [-0.14, 0.06, 0],
      leftShoulderRot: [-1.86, -0.2, 0.12],
      leftElbowRot: [-0.32, 0, 0],
      rightShoulderRot: [-1.92, 0.22, -0.12],
      rightElbowRot: [-0.34, 0, 0],
      leftHipRot: [-0.54, 0.12, 0.12],
      leftKneeRot: [0.76, 0, 0],
      leftAnkleRot: [-0.24, 0, 0],
      rightHipRot: [0.34, -0.12, -0.12],
      rightKneeRot: [0.46, 0, 0],
      rightAnkleRot: [-0.24, 0, 0],
      doorOpen: 1.12,
      chassisRollKick: 0.025,
    },
  },
  // Frame 27 (0.92s): Heavy grip tension — hips sink, pulling weight starts dragging victim across seat
  {
    t: 0.92,
    pose: {
      rootNorm: [0.94, 0.98, -0.08],
      rootYaw: -1.42,
      pelvisPos: [0, 0.77, -0.02],
      pelvisRot: [0.06, 0.16, 0.04],
      spineRot: [0.1, 0.24, -0.04],
      chestRot: [0.08, 0.2, -0.04],
      headRot: [-0.04, -0.22, 0],
      leftShoulderRot: [-1.56, 0.16, 0.34],
      leftElbowRot: [-0.88, 0, 0],
      rightShoulderRot: [-1.62, -0.16, -0.26],
      rightElbowRot: [-0.86, 0, 0],
      leftHipRot: [-0.46, 0.14, 0.14],
      leftKneeRot: [0.7, 0, 0],
      leftAnkleRot: [-0.24, 0, 0],
      rightHipRot: [0.38, -0.14, -0.14],
      rightKneeRot: [0.52, 0, 0],
      rightAnkleRot: [-0.24, 0, 0],
      doorOpen: 1.11,
      chassisRollKick: -0.032,
    },
  },
  // Frame 35 (1.18s): VIOLENT YANK & TWIST — whips torso open, flinging driver out onto asphalt!
  {
    t: 1.18,
    pose: {
      rootNorm: [1.18, 1.0, -0.24],
      rootYaw: -0.96,
      pelvisPos: [0, 0.83, -0.05],
      pelvisRot: [-0.06, 0.42, 0.06],
      spineRot: [-0.1, 0.44, -0.06],
      chestRot: [-0.08, 0.38, -0.05],
      headRot: [0.08, -0.52, 0],
      leftShoulderRot: [-1.18, 0.56, 0.64],
      leftElbowRot: [-0.58, 0, 0],
      rightShoulderRot: [-1.42, -0.32, -0.4],
      rightElbowRot: [-0.48, 0, 0],
      leftHipRot: [-0.24, 0.18, 0.16],
      leftKneeRot: [0.42, 0, 0],
      leftAnkleRot: [-0.16, 0, 0],
      rightHipRot: [0.4, -0.14, -0.12],
      rightKneeRot: [0.34, 0, 0],
      rightAnkleRot: [-0.22, 0, 0],
      doorOpen: 1.14,
      chassisRollKick: -0.044,
    },
  },
  // Frame 44 (1.48s): Follow-through & pivot step back facing open doorway
  {
    t: 1.48,
    pose: {
      rootNorm: [0.98, 1.0, -0.12],
      rootYaw: -1.12,
      pelvisPos: [0, 0.86, 0],
      pelvisRot: [0.04, 0.14, 0.02],
      spineRot: [0.1, 0.1, -0.02],
      chestRot: [0.08, 0.06, 0],
      headRot: [0.1, -0.16, 0],
      leftShoulderRot: [-0.72, 0.16, 0.28],
      leftElbowRot: [-0.58, 0, 0],
      rightShoulderRot: [-0.94, -0.16, -0.2],
      rightElbowRot: [-0.54, 0, 0],
      leftHipRot: [-0.18, 0.08, 0.1],
      leftKneeRot: [0.28, 0, 0],
      leftAnkleRot: [-0.1, 0, 0],
      rightHipRot: [-0.28, -0.06, -0.08],
      rightKneeRot: [0.44, 0, 0],
      rightAnkleRot: [-0.12, 0, 0],
      doorOpen: 1.12,
      chassisRollKick: 0,
    },
  },
  // Frame 52 (1.74s): Right leg lifts HIGH over door sill, head ducks sharply under roofline!
  {
    t: 1.74,
    pose: {
      rootNorm: [0.74, 0.72, -0.04],
      rootYaw: -0.74,
      pelvisPos: [0, 0.64, 0.02],
      pelvisRot: [0.12, -0.18, -0.06],
      spineRot: [0.26, -0.1, 0.04],
      chestRot: [0.24, -0.06, 0.04],
      headRot: [0.24, 0.14, 0],
      leftShoulderRot: [-1.22, 0.14, 0.34],
      leftElbowRot: [-0.66, 0, 0],
      rightShoulderRot: [-1.42, 0.16, -0.16],
      rightElbowRot: [-0.46, 0, 0],
      leftHipRot: [-0.24, 0.12, 0.14],
      leftKneeRot: [0.46, 0, 0],
      leftAnkleRot: [-0.2, 0, 0],
      // Right leg steps high up cleanly over the door sill!
      rightHipRot: [-1.52, -0.1, -0.12],
      rightKneeRot: [1.56, 0, 0],
      rightAnkleRot: [0.2, 0, 0],
      doorOpen: 1.11,
      chassisRollKick: 0.018,
    },
  },
  // Frame 61 (2.04s): Hips swing in & drop decisively onto seat cushion; right hand catches wheel rim
  {
    t: 2.04,
    pose: {
      rootNorm: [0.14, 0.12, -0.02],
      rootYaw: -0.32,
      pelvisPos: [0, 0.09, 0.01],
      pelvisRot: [0.05, -0.2, -0.04],
      spineRot: [0.12, -0.1, 0.03],
      chestRot: [0.08, -0.06, 0.02],
      headRot: [0.18, 0.12, 0],
      leftShoulderRot: [-0.88, 0.22, 0.42],
      leftElbowRot: [-0.68, 0, 0],
      rightShoulderRot: [-1.22, -0.18, -0.12],
      rightElbowRot: [-0.52, 0, 0],
      leftHipRot: [-0.96, 0.34, 0.24],
      leftKneeRot: [1.54, 0, 0],
      leftAnkleRot: [0.18, 0, 0],
      rightHipRot: [-1.32, -0.06, -0.06],
      rightKneeRot: [1.34, 0, 0],
      rightAnkleRot: [0, 0, 0],
      doorOpen: 1.09,
      chassisRollKick: 0.042,
    },
  },
  // Frame 68 (2.28s): Left leg sweeps briskly inside onto pedals; hips settle into cushion
  {
    t: 2.28,
    pose: {
      rootNorm: [0.0, -0.02, 0.0],
      rootYaw: -0.08,
      pelvisPos: [0, 0.055, 0],
      pelvisRot: [-0.04, -0.04, 0],
      spineRot: [-0.06, 0.12, -0.03],
      chestRot: [-0.04, 0.14, -0.03],
      headRot: [0.12, 0.34, 0],
      leftShoulderRot: [-0.54, -0.08, 0.92],
      leftElbowRot: [-0.46, 0, 0],
      rightShoulderRot: [-1.12, -0.14, -0.14],
      rightElbowRot: [-0.62, 0, 0],
      leftHipRot: [-1.34, 0.08, 0.07],
      leftKneeRot: [1.38, 0, 0],
      leftAnkleRot: [0, 0, 0],
      rightHipRot: [-1.34, -0.06, -0.05],
      rightKneeRot: [1.36, 0, 0],
      rightAnkleRot: [0, 0, 0],
      doorOpen: 1.06,
      chassisRollKick: 0.015,
    },
  },
  // Frame 73 (2.46s): Left arm stretches OUTWARD (+X) through doorway to grab open inner door handle!
  {
    t: 2.46,
    pose: {
      rootNorm: [0.0, 0.0, 0.0],
      rootYaw: 0,
      pelvisPos: [0, 0.08, 0],
      pelvisRot: [0, 0.08, 0.02],
      spineRot: [-0.02, 0.24, -0.05],
      chestRot: [-0.02, 0.26, -0.05],
      headRot: [0.1, 0.56, 0],
      leftShoulderRot: [-0.36, -0.34, 1.48],
      leftElbowRot: [-0.22, 0, 0],
      rightShoulderRot: [-1.12, -0.14, -0.14],
      rightElbowRot: [-0.62, 0, 0],
      leftHipRot: [-1.34, 0.06, 0.05],
      leftKneeRot: [1.36, 0, 0],
      leftAnkleRot: [0, 0, 0],
      rightHipRot: [-1.34, -0.06, -0.05],
      rightKneeRot: [1.36, 0, 0],
      rightAnkleRot: [0, 0, 0],
      doorOpen: 1.02,
      chassisRollKick: -0.008,
    },
  },
  // Frame 81 (2.72s): YANK! Left arm bends inward slamming door violently shut!
  {
    t: 2.72,
    pose: {
      rootNorm: [0.0, 0.0, 0.0],
      rootYaw: 0,
      pelvisPos: [0, 0.08, 0],
      pelvisRot: [0, -0.05, -0.03],
      spineRot: [-0.12, -0.1, 0.03],
      chestRot: [-0.1, -0.12, 0.03],
      headRot: [0.14, 0.14, 0],
      leftShoulderRot: [-0.88, 0.12, 0.42],
      leftElbowRot: [-1.12, 0, 0],
      rightShoulderRot: [-1.12, -0.14, -0.14],
      rightElbowRot: [-0.62, 0, 0],
      leftHipRot: [-1.34, 0.06, 0.05],
      leftKneeRot: [1.36, 0, 0],
      leftAnkleRot: [0, 0, 0],
      rightHipRot: [-1.34, -0.06, -0.05],
      rightKneeRot: [1.36, 0, 0],
      rightAnkleRot: [0, 0, 0],
      doorOpen: 0.0,
      chassisRollKick: -0.038,
    },
  },
  // Frame 86 (2.86s): Settled cleanly into driving idle
  { t: CARJACK_DURATION_OCCUPIED, pose: SEATED_POSE },
];

/**
 * Unoccupied car entry (`CAR_open_LHS` -> `CAR_getin_LHS` -> `CAR_closedoor_LHS`), 1.76s.
 * Reuses the exact same natural door-open, high step-in, roof duck, hip drop, and door slam.
 */
export const CAR_EMPTY_ENTRY_KEYFRAMES: readonly KeyframePose[] = [
  CARJACK_OCCUPIED_KEYFRAMES[0],
  { t: 0.16, pose: CARJACK_OCCUPIED_KEYFRAMES[1].pose },
  { t: 0.36, pose: CARJACK_OCCUPIED_KEYFRAMES[2].pose },
  { t: 0.50, pose: CARJACK_OCCUPIED_KEYFRAMES[7].pose },
  { t: 0.76, pose: CARJACK_OCCUPIED_KEYFRAMES[8].pose },
  { t: 1.06, pose: CARJACK_OCCUPIED_KEYFRAMES[9].pose },
  { t: 1.28, pose: CARJACK_OCCUPIED_KEYFRAMES[10].pose },
  { t: 1.44, pose: CARJACK_OCCUPIED_KEYFRAMES[11].pose },
  { t: 1.64, pose: CARJACK_OCCUPIED_KEYFRAMES[12].pose },
  { t: CARJACK_DURATION_EMPTY, pose: SEATED_POSE },
];

/**
 * Natural car exit (`CAR_getout_LHS`): push door open, swing left leg out, stand up, clear door.
 */
export const CAR_EXIT_KEYFRAMES: readonly KeyframePose[] = [
  { t: 0.0, pose: SEATED_POSE },
  {
    t: 0.22,
    pose: {
      rootNorm: [0, 0.02, 0],
      rootYaw: -0.1,
      pelvisPos: [0, 0.08, 0],
      pelvisRot: [0.02, 0.14, 0.04],
      spineRot: [0.04, 0.22, -0.04],
      chestRot: [0.06, 0.22, -0.04],
      headRot: [0.1, 0.44, 0],
      leftShoulderRot: [-1.18, 0.58, 0.62],
      leftElbowRot: [-0.42, 0, 0],
      rightShoulderRot: [-0.94, -0.14, -0.14],
      rightElbowRot: [-0.62, 0, 0],
      leftHipRot: [-1.3, 0.18, 0.16],
      leftKneeRot: [1.38, 0, 0],
      leftAnkleRot: [0, 0, 0],
      rightHipRot: [-1.34, -0.06, -0.05],
      rightKneeRot: [1.36, 0, 0],
      rightAnkleRot: [0, 0, 0],
      doorOpen: 0.88,
      chassisRollKick: -0.02,
    },
  },
  {
    t: 0.54,
    pose: {
      rootNorm: [0.46, 0.34, -0.04],
      rootYaw: -0.82,
      pelvisPos: [0, 0.28, 0.02],
      pelvisRot: [0.14, -0.18, -0.06],
      spineRot: [0.3, -0.12, 0.04],
      chestRot: [0.24, -0.08, 0.04],
      headRot: [0.2, 0.14, 0],
      leftShoulderRot: [-0.72, 0.22, 0.34],
      leftElbowRot: [-0.68, 0, 0],
      rightShoulderRot: [-0.96, 0.16, -0.2],
      rightElbowRot: [-0.62, 0, 0],
      leftHipRot: [-0.68, 0.18, 0.18],
      leftKneeRot: [0.88, 0, 0],
      leftAnkleRot: [-0.18, 0, 0],
      rightHipRot: [-1.18, -0.12, -0.1],
      rightKneeRot: [1.32, 0, 0],
      rightAnkleRot: [0.14, 0, 0],
      doorOpen: 1.06,
      chassisRollKick: -0.032,
    },
  },
  {
    t: 0.84,
    pose: {
      rootNorm: [0.92, 0.94, -0.16],
      rootYaw: -1.12,
      pelvisPos: [0, 0.82, 0],
      pelvisRot: [0.06, -0.06, 0],
      spineRot: [0.12, 0.08, 0],
      chestRot: [0.08, 0.08, 0],
      headRot: [0.06, -0.16, 0],
      leftShoulderRot: [-0.34, 0.14, 0.2],
      leftElbowRot: [-0.46, 0, 0],
      rightShoulderRot: [-0.22, -0.08, -0.16],
      rightElbowRot: [-0.42, 0, 0],
      leftHipRot: [-0.24, 0.08, 0.08],
      leftKneeRot: [0.36, 0, 0],
      leftAnkleRot: [-0.12, 0, 0],
      rightHipRot: [0.18, -0.06, -0.06],
      rightKneeRot: [0.22, 0, 0],
      rightAnkleRot: [-0.14, 0, 0],
      doorOpen: 0.92,
      chassisRollKick: -0.01,
    },
  },
  {
    t: CAR_EXIT_DURATION,
    pose: {
      rootNorm: [1.08, 1.0, -0.22],
      rootYaw: -0.22,
      pelvisPos: [0, 0.88, 0],
      pelvisRot: [0, 0, 0],
      spineRot: [0, 0, 0],
      chestRot: [0, 0, 0],
      headRot: [0, 0, 0],
      leftShoulderRot: [0, 0, 0.09],
      leftElbowRot: [-0.2, 0, 0],
      rightShoulderRot: [0, 0, -0.09],
      rightElbowRot: [-0.2, 0, 0],
      leftHipRot: [0, 0, 0],
      leftKneeRot: [0, 0, 0],
      leftAnkleRot: [0, 0, 0],
      rightHipRot: [0, 0, 0],
      rightKneeRot: [0, 0, 0],
      rightAnkleRot: [0, 0, 0],
      doorOpen: 0.62,
      chassisRollKick: 0,
    },
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function smoothEase(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Catmull-Rom spline evaluation on scalar channel so motion flows organically
 * through keyframes with real momentum instead of sharp corner stops.
 */
function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function interpVec3(
  p0: Vec3Tuple,
  p1: Vec3Tuple,
  p2: Vec3Tuple,
  p3: Vec3Tuple,
  t: number
): [number, number, number] {
  return [
    catmullRom(p0[0], p1[0], p2[0], p3[0], t),
    catmullRom(p0[1], p1[1], p2[1], p3[1], t),
    catmullRom(p0[2], p1[2], p2[2], p3[2], t),
  ];
}

export function sampleKeyframeList(
  frames: readonly KeyframePose[],
  elapsed: number
): FullBodyPose {
  const n = frames.length;
  if (elapsed <= frames[0].t) return frames[0].pose;
  if (elapsed >= frames[n - 1].t) return frames[n - 1].pose;

  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    if (elapsed >= frames[i].t && elapsed <= frames[i + 1].t) {
      idx = i;
      break;
    }
  }
  const f1 = frames[idx];
  const f2 = frames[idx + 1];
  const f0 = frames[Math.max(0, idx - 1)];
  const f3 = frames[Math.min(n - 1, idx + 2)];
  const span = Math.max(1e-4, f2.t - f1.t);
  const localT = clamp01((elapsed - f1.t) / span);

  const a = f0.pose;
  const b = f1.pose;
  const c = f2.pose;
  const d = f3.pose;

  return {
    rootNorm: interpVec3(a.rootNorm, b.rootNorm, c.rootNorm, d.rootNorm, localT),
    rootYaw: catmullRom(a.rootYaw, b.rootYaw, c.rootYaw, d.rootYaw, localT),
    pelvisPos: interpVec3(a.pelvisPos, b.pelvisPos, c.pelvisPos, d.pelvisPos, localT),
    pelvisRot: interpVec3(a.pelvisRot, b.pelvisRot, c.pelvisRot, d.pelvisRot, localT),
    spineRot: interpVec3(a.spineRot, b.spineRot, c.spineRot, d.spineRot, localT),
    chestRot: interpVec3(a.chestRot, b.chestRot, c.chestRot, d.chestRot, localT),
    headRot: interpVec3(a.headRot, b.headRot, c.headRot, d.headRot, localT),
    leftShoulderRot: interpVec3(a.leftShoulderRot, b.leftShoulderRot, c.leftShoulderRot, d.leftShoulderRot, localT),
    leftElbowRot: interpVec3(a.leftElbowRot, b.leftElbowRot, c.leftElbowRot, d.leftElbowRot, localT),
    rightShoulderRot: interpVec3(a.rightShoulderRot, b.rightShoulderRot, c.rightShoulderRot, d.rightShoulderRot, localT),
    rightElbowRot: interpVec3(a.rightElbowRot, b.rightElbowRot, c.rightElbowRot, d.rightElbowRot, localT),
    leftHipRot: interpVec3(a.leftHipRot, b.leftHipRot, c.leftHipRot, d.leftHipRot, localT),
    leftKneeRot: interpVec3(a.leftKneeRot, b.leftKneeRot, c.leftKneeRot, d.leftKneeRot, localT),
    leftAnkleRot: interpVec3(a.leftAnkleRot, b.leftAnkleRot, c.leftAnkleRot, d.leftAnkleRot, localT),
    rightHipRot: interpVec3(a.rightHipRot, b.rightHipRot, c.rightHipRot, d.rightHipRot, localT),
    rightKneeRot: interpVec3(a.rightKneeRot, b.rightKneeRot, c.rightKneeRot, d.rightKneeRot, localT),
    rightAnkleRot: interpVec3(a.rightAnkleRot, b.rightAnkleRot, c.rightAnkleRot, d.rightAnkleRot, localT),
    doorOpen: Math.max(0, lerp(b.doorOpen, c.doorOpen, smoothEase(localT))),
    chassisRollKick: lerp(b.chassisRollKick, c.chassisRollKick, smoothEase(localT)),
  };
}

export function sampleCarjackAnimation(
  mode: 'occupied' | 'empty' | 'exit',
  elapsed: number,
  prevElapsed: number
): SampledCarjackState {
  if (mode === 'occupied') {
    const t = Math.min(elapsed, CARJACK_DURATION_OCCUPIED);
    const pose = sampleKeyframeList(CARJACK_OCCUPIED_KEYFRAMES, t);
    let phase: CarjackPhase = 'door_open';
    if (t >= 2.28) phase = 'close_door';
    else if (t >= 1.48) phase = 'enter_seat';
    else if (t >= 0.52) phase = 'pull_out';

    const victimPullProgress = clamp01((t - 0.68) / 0.54);
    const victimShouldRelease = prevElapsed < 1.18 && t >= 1.18;
    const doorSlammed = prevElapsed < 2.7 && t >= 2.7;
    const rightHandOnWheelBlend = smoothEase((t - 2.02) / 0.34);
    const leftHandOnWheelBlend = smoothEase((t - 2.72) / 0.14);

    return {
      phase,
      normalized: clamp01(t / CARJACK_DURATION_OCCUPIED),
      pose,
      victimPullProgress,
      victimShouldRelease,
      doorSlammed,
      rightHandOnWheelBlend,
      leftHandOnWheelBlend,
    };
  }

  if (mode === 'empty') {
    const t = Math.min(elapsed, CARJACK_DURATION_EMPTY);
    const pose = sampleKeyframeList(CAR_EMPTY_ENTRY_KEYFRAMES, t);
    let phase: CarjackPhase = 'door_open';
    if (t >= 1.28) phase = 'close_door';
    else if (t >= 0.50) phase = 'enter_seat';

    const doorSlammed = prevElapsed < 1.62 && t >= 1.62;
    const rightHandOnWheelBlend = smoothEase((t - 1.02) / 0.3);
    const leftHandOnWheelBlend = smoothEase((t - 1.62) / 0.14);

    return {
      phase,
      normalized: clamp01(t / CARJACK_DURATION_EMPTY),
      pose,
      victimPullProgress: 0,
      victimShouldRelease: false,
      doorSlammed,
      rightHandOnWheelBlend,
      leftHandOnWheelBlend,
    };
  }

  // exit
  const t = Math.min(elapsed, CAR_EXIT_DURATION);
  const pose = sampleKeyframeList(CAR_EXIT_KEYFRAMES, t);
  let phase: CarjackPhase = 'exit_open';
  if (t >= 0.78) phase = 'exit_close';
  else if (t >= 0.24) phase = 'exit_step';

  return {
    phase,
    normalized: clamp01(t / CAR_EXIT_DURATION),
    pose,
    victimPullProgress: 0,
    victimShouldRelease: false,
    doorSlammed: false,
    rightHandOnWheelBlend: 1 - smoothEase(t / 0.22),
    leftHandOnWheelBlend: 1 - smoothEase(t / 0.14),
  };
}
