/**
 * Hand-Crafted GTA PS2-Era NPC & Player Locomotion Animation Preset System.
 *
 * Built with exact 3D analytical 2-bone leg IK + shoe-sole forward-kinematics
 * ground locking so EVERY preset:
 *   1. Plants the stance foot sole flush on y = 0.000 (zero floating, zero sinking).
 *   2. Sweeps the stance foot backward linearly across its true geometric stride
 *      length, synced 1:1 with `computePhaseDelta()` (zero ice-skating / slow-mo glide).
 *   3. Keeps pelvis/spine/chest/head sway natural, composed, and human — never
 *      wacky, crooked, or rubbery.
 *
 * Character Local Frame Conventions (matching `buildSculptedHumanoid`):
 *   +Z = forward, +Y = up, +X = character left, -X = character right
 *   Rotation order: YXZ (Ry * Rx * Rz) on pelvis, spine, chest, head, hips, knees, ankles.
 *   hipX (-): swings leg Forward (+Z); hipX (+): Backward (-Z)
 *   kneeX (+): bends knee Backward (-Z)
 *   ankleX (-): toes Up (dorsiflexion); ankleX (+): toes Down (plantarflexion)
 *   spinePitch/chestPitch (+): lean Forward (+Z); (-): arch Back (-Z)
 *   pelvisRoll (+Z): lifts Left (+X) hip up; spineRoll (+Z): leans torso Right (-X)
 *   shoulderX (-): swings arm Forward (+Z); shoulderZ (+ Left, - Right): abducts Outward
 *   elbowX (-): bends forearm Forward/Up
 */

import type { GangFaction, NpcArchetype } from './npcGenerator';

export type NpcAnimPresetId =
  | 'man'
  | 'woman'
  | 'sexywoman'
  | 'busywoman'
  | 'gang1'
  | 'gang2'
  | 'vagos'
  | 'mafia'
  | 'cop'
  | 'swat'
  | 'jogger'
  | 'oldman'
  | 'fatman'
  | 'drunkman';

export interface JointPose {
  pelvisY: number;
  pelvisX: number;
  pelvisZ: number;
  pelvisPitch: number;
  pelvisYaw: number;
  pelvisRoll: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  chestPitch: number;
  chestYaw: number;
  chestRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  lHipX: number;
  lHipY: number;
  lHipZ: number;
  lKneeX: number;
  lAnkleX: number;
  rHipX: number;
  rHipY: number;
  rHipZ: number;
  rKneeX: number;
  rAnkleX: number;
  lShX: number;
  lShY: number;
  lShZ: number;
  lElbX: number;
  lElbY: number;
  lElbZ: number;
  lHandX: number;
  lHandZ: number;
  rShX: number;
  rShY: number;
  rShZ: number;
  rElbX: number;
  rElbY: number;
  rElbZ: number;
  rHandX: number;
  rHandZ: number;
}

export type PartialJointPose = Partial<JointPose>;

// ============================================================================
// Exact Skeleton Geometry (must match `buildSculptedHumanoid` in CitySandbox.jsx)
// ============================================================================
export const RIG_HIP_OFFSET_Y = -0.04;
export const RIG_HIP_OFFSET_X_MALE = 0.106;
export const RIG_HIP_OFFSET_X_FEMALE = 0.094;
export const RIG_THIGH_LEN = 0.39;
export const RIG_SHIN_LEN = 0.354;
export const RIG_SOLE_DROP_DEFAULT = 0.088;
export const RIG_SOLE_DROP_HEEL = 0.095;
export const RIG_SHOE_HEEL_Z = -0.07;
export const RIG_SHOE_TOE_Z = 0.166;
export const RIG_MAX_LEG_REACH = RIG_THIGH_LEN + RIG_SHIN_LEN; // 0.744 m
export const RIG_NEUTRAL_PELVIS_Y =
  RIG_MAX_LEG_REACH + RIG_SOLE_DROP_DEFAULT - RIG_HIP_OFFSET_Y; // 0.872 m

export const JOINT_POSE_KEYS: readonly (keyof JointPose)[] = [
  'pelvisY',
  'pelvisX',
  'pelvisZ',
  'pelvisPitch',
  'pelvisYaw',
  'pelvisRoll',
  'spinePitch',
  'spineYaw',
  'spineRoll',
  'chestPitch',
  'chestYaw',
  'chestRoll',
  'headPitch',
  'headYaw',
  'headRoll',
  'lHipX',
  'lHipY',
  'lHipZ',
  'lKneeX',
  'lAnkleX',
  'rHipX',
  'rHipY',
  'rHipZ',
  'rKneeX',
  'rAnkleX',
  'lShX',
  'lShY',
  'lShZ',
  'lElbX',
  'lElbY',
  'lElbZ',
  'lHandX',
  'lHandZ',
  'rShX',
  'rShY',
  'rShZ',
  'rElbX',
  'rElbY',
  'rElbZ',
  'rHandX',
  'rHandZ',
];

export const NEUTRAL_POSE: JointPose = {
  pelvisY: RIG_NEUTRAL_PELVIS_Y,
  pelvisX: 0,
  pelvisZ: 0,
  pelvisPitch: 0,
  pelvisYaw: 0,
  pelvisRoll: 0,
  spinePitch: 0,
  spineYaw: 0,
  spineRoll: 0,
  chestPitch: 0,
  chestYaw: 0,
  chestRoll: 0,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  lHipX: 0,
  lHipY: 0,
  lHipZ: 0,
  lKneeX: 0.04,
  lAnkleX: 0,
  rHipX: 0,
  rHipY: 0,
  rHipZ: 0,
  rKneeX: 0.04,
  rAnkleX: 0,
  lShX: 0,
  lShY: 0,
  lShZ: 0.09,
  lElbX: -0.22,
  lElbY: 0,
  lElbZ: 0,
  lHandX: 0,
  lHandZ: 0,
  rShX: 0,
  rShY: 0,
  rShZ: -0.09,
  rElbX: -0.22,
  rElbY: 0,
  rElbZ: 0,
  rHandX: 0,
  rHandZ: 0,
};

// ============================================================================
// Gait & Idle Blueprint Specifications
// ============================================================================

export interface GroundedGaitSpec {
  /** Half of horizontal stance foot travel relative to pelvis (meters). Full stance sweep = 2 * halfStride */
  halfStride: number;
  /** Asymmetric right-side half-stride override (e.g. subtle limp / drunk stumble) */
  halfStrideR?: number;
  /** Fraction of full cycle each foot spends planted on floor. Walk ~0.58–0.66, Run ~0.36–0.44 */
  dutyFactor: number;
  /** Foot lateral placement from centerline (meters). Must stay clear of thigh clipping (>= 0.068) */
  stanceHalfWidth: number;
  /** Optional lateral offset added to right foot only (drunk asymmetry) */
  stanceOffsetR?: number;
  /** Peak swing foot height clearance above floor (meters) */
  swingLift: number;
  /** Desired toe-out yaw angle per foot (radians, + = left foot toe-out, right mirrored) */
  toeOutYaw: number;
  /** Heel-strike foot pitch (radians, negative = toes up) */
  heelStrikePitch: number;
  /** Toe-off foot pitch (radians, positive = heel up, pushing off ball of foot) */
  toeOffPitch: number;
  /** Additional pelvis drop below full-reach cap (gives knee bend / crouch / bounce) */
  crouchDrop: number;
  /** Subtle extra pelvis dip during loading/down beat (double-freq) */
  downDipAmp: number;
  /** Extra dip ONLY on Right-foot loading beat (for classic G-walk bounce asymmetry) */
  downDipAsymR?: number;
  /** Subtle pelvis rise at passing midstance (inverted pendulum) */
  passRiseAmp: number;
  /** Airborne lift during flight frames when dutyFactor < 0.5 (meters) */
  flightLift: number;
  /** Lateral pelvis weight shift amplitude toward planted foot (meters, kept natural <= 0.036) */
  pelvisSwayX: number;
  /** Pelvis rotation amplitudes (radians) */
  pelvisYawAmp: number;
  pelvisRollAmp: number;
  pelvisPitchBase: number;
  pelvisPitchAmp: number;
  /** Torso / Spine posture */
  spinePitchBase: number;
  spinePitchAmp: number;
  spineYawCounter: number;
  spineRollBias: number; // Constant subtle attitude tilt (very small, e.g. gang1 ~0.035)
  spineRollCounter: number; // Counter-rotates pelvisRoll so upper body stays calm
  chestPitchBase: number;
  chestPitchAmp: number;
  chestYawCounter: number;
  chestRollBias: number;
  chestRollCounter: number;
  /** Head stabilization */
  headPitchBase: number;
  headPitchNodAmp: number; // Positive = slight chin nod on down beat
  headYawCounter: number;
  headRollCounter: number;
  headRollBias: number;
  /** Arm kinematics (left & right can differ for authentic gangster swagger!) */
  lArmSwingAmp: number;
  lArmSwingBias: number;
  lArmAbduct: number;
  lArmAbductSwing: number;
  lElbowBase: number;
  lElbowSwing: number;
  lHandPitchAmp: number;
  lHandZBias: number;
  rArmSwingAmp: number;
  rArmSwingBias: number;
  rArmAbduct: number;
  rArmAbductSwing: number;
  rElbowBase: number;
  rElbowSwing: number;
  rHandPitchAmp: number;
  rHandZBias: number;
  /** True for female slim hip spacing */
  isFemale?: boolean;
  /** Extra irregular wobble overlay (drunkman only) */
  stumbleWobble?: number;
}

export interface IdleCycleSpec {
  frames: readonly [JointPose, JointPose, JointPose, JointPose];
  breathRate: number;
  shiftRate: number;
  glanceAmp: number;
  glanceRate: number;
  breathAmp: number;
  isFemale?: boolean;
}

export interface NpcAnimPreset {
  id: NpcAnimPresetId;
  label: string;
  description: string;
  isFemale: boolean;
  /** Natural stroll speed (m/s) matched to real cadence */
  defaultWalkSpeed: number;
  /** Natural flee/run speed (m/s) */
  defaultRunSpeed: number;
  /** Exact geometric meters covered per full 2-step walk cycle (derived from halfStride / dutyFactor) */
  walkCycleMeters: number;
  /** Exact geometric meters covered per full 2-step run cycle */
  runCycleMeters: number;
  /** Backwards-compatible relative phase rate multipliers */
  walkPhaseRate: number;
  runPhaseRate: number;
  turnBankScale: number;
  idle: IdleCycleSpec;
  walk: GroundedGaitSpec;
  run: GroundedGaitSpec;
}

// ============================================================================
// Pure 3D Math Helpers (YXZ Euler, Forward Kinematics, Analytical 2-Bone IK)
// ============================================================================

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Mat3 {
  m00: number; m01: number; m02: number;
  m10: number; m11: number; m12: number;
  m20: number; m21: number; m22: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Build exact Three.js `YXZ` rotation matrix R = Ry(y) * Rx(x) * Rz(z) */
function makeMat3YXZ(rx: number, ry: number, rz: number): Mat3 {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return {
    m00: cy * cz + sy * sx * sz,
    m01: cz * sy * sx - cy * sz,
    m02: cx * sy,
    m10: cx * sz,
    m11: cx * cz,
    m12: -sx,
    m20: cy * sx * sz - cz * sy,
    m21: cy * cz * sx + sy * sz,
    m22: cx * cy,
  };
}

function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return {
    m00: a.m00 * b.m00 + a.m01 * b.m10 + a.m02 * b.m20,
    m01: a.m00 * b.m01 + a.m01 * b.m11 + a.m02 * b.m21,
    m02: a.m00 * b.m02 + a.m01 * b.m12 + a.m02 * b.m22,
    m10: a.m10 * b.m00 + a.m11 * b.m10 + a.m12 * b.m20,
    m11: a.m10 * b.m01 + a.m11 * b.m11 + a.m12 * b.m21,
    m12: a.m10 * b.m02 + a.m11 * b.m12 + a.m12 * b.m22,
    m20: a.m20 * b.m00 + a.m21 * b.m10 + a.m22 * b.m20,
    m21: a.m20 * b.m01 + a.m21 * b.m11 + a.m22 * b.m21,
    m22: a.m20 * b.m02 + a.m21 * b.m12 + a.m22 * b.m22,
  };
}

function transformVec(m: Mat3, x: number, y: number, z: number): Vec3 {
  return {
    x: m.m00 * x + m.m01 * y + m.m02 * z,
    y: m.m10 * x + m.m11 * y + m.m12 * z,
    z: m.m20 * x + m.m21 * y + m.m22 * z,
  };
}

function transformVecT(m: Mat3, x: number, y: number, z: number): Vec3 {
  return {
    x: m.m00 * x + m.m10 * y + m.m20 * z,
    y: m.m01 * x + m.m11 * y + m.m21 * z,
    z: m.m02 * x + m.m12 * y + m.m22 * z,
  };
}

export interface FootContacts {
  lHeel: Vec3;
  lToe: Vec3;
  rHeel: Vec3;
  rToe: Vec3;
  lAnkle: Vec3;
  rAnkle: Vec3;
  minY: number;
}

/**
 * Exact 3D Forward Kinematics for both feet using `buildSculptedHumanoid` bone
 * lengths, offsets, and YXZ rotation order. Used both at runtime for sub-mm
 * ground locking and by unit tests to prove zero floating / sinking.
 */
export function computeFootContacts(
  p: JointPose,
  isFemale = false,
  soleDrop = RIG_SOLE_DROP_DEFAULT
): FootContacts {
  const hipOffsetX = isFemale ? RIG_HIP_OFFSET_X_FEMALE : RIG_HIP_OFFSET_X_MALE;
  const rPelvis = makeMat3YXZ(p.pelvisPitch, p.pelvisYaw, p.pelvisRoll);

  const evalFoot = (
    side: 1 | -1,
    hipX: number,
    hipY: number,
    hipZ: number,
    kneeX: number,
    ankleX: number
  ) => {
    const hRel = transformVec(rPelvis, side * hipOffsetX, RIG_HIP_OFFSET_Y, 0);
    const hipW: Vec3 = {
      x: p.pelvisX + hRel.x,
      y: p.pelvisY + hRel.y,
      z: p.pelvisZ + hRel.z,
    };
    const rHip = mulMat3(rPelvis, makeMat3YXZ(hipX, hipY, hipZ));
    const thighVec = transformVec(rHip, 0, -RIG_THIGH_LEN, 0);
    const kneeW: Vec3 = {
      x: hipW.x + thighVec.x,
      y: hipW.y + thighVec.y,
      z: hipW.z + thighVec.z,
    };
    const rKnee = mulMat3(rHip, makeMat3YXZ(kneeX, 0, 0));
    const shinVec = transformVec(rKnee, 0, -RIG_SHIN_LEN, 0);
    const ankleW: Vec3 = {
      x: kneeW.x + shinVec.x,
      y: kneeW.y + shinVec.y,
      z: kneeW.z + shinVec.z,
    };
    const rAnkle = mulMat3(rKnee, makeMat3YXZ(ankleX, 0, 0));
    const heelOff = transformVec(rAnkle, 0, -soleDrop, RIG_SHOE_HEEL_Z);
    const toeOff = transformVec(rAnkle, 0, -soleDrop, RIG_SHOE_TOE_Z);
    return {
      ankle: ankleW,
      heel: { x: ankleW.x + heelOff.x, y: ankleW.y + heelOff.y, z: ankleW.z + heelOff.z },
      toe: { x: ankleW.x + toeOff.x, y: ankleW.y + toeOff.y, z: ankleW.z + toeOff.z },
    };
  };

  const L = evalFoot(1, p.lHipX, p.lHipY, p.lHipZ, p.lKneeX, p.lAnkleX);
  const R = evalFoot(-1, p.rHipX, p.rHipY, p.rHipZ, p.rKneeX, p.rAnkleX);
  const minY = Math.min(L.heel.y, L.toe.y, R.heel.y, R.toe.y);
  return {
    lHeel: L.heel,
    lToe: L.toe,
    rHeel: R.heel,
    rToe: R.toe,
    lAnkle: L.ankle,
    rAnkle: R.ankle,
    minY,
  };
}

/** Shifts `pelvisY` so the lowest point of either shoe sole sits exactly at `targetFloorY`. */
export function groundPoseToFloor(
  p: JointPose,
  isFemale = false,
  soleDrop = RIG_SOLE_DROP_DEFAULT,
  targetFloorY = 0
): JointPose {
  const c = computeFootContacts(p, isFemale, soleDrop);
  p.pelvisY += targetFloorY - c.minY;
  return p;
}

/** Computes ankle joint height needed so a shoe at world pitch `fp` sits with sole at `footY`. */
function ankleHeightForFootPitch(footY: number, footPitch: number, soleDrop: number): number {
  const s = Math.sin(footPitch);
  const c = Math.cos(footPitch);
  // Under Three.js +X rotation: y' = y*c - z*s
  const heelY = -soleDrop * c - RIG_SHOE_HEEL_Z * s;
  const toeY = -soleDrop * c - RIG_SHOE_TOE_Z * s;
  return footY - Math.min(heelY, toeY);
}

/**
 * Exact 2-bone analytical leg IK in pelvis local space (YXZ Euler order).
 * Solves hipX, hipY, hipZ, kneeX, ankleX so the ankle reaches `targetW`
 * with zero backward knee bend and exact world foot pitch `footPitchW`.
 */
function solveLegIK(
  p: JointPose,
  rPelvis: Mat3,
  side: 1 | -1,
  isFemale: boolean,
  targetW: Vec3,
  footPitchW: number,
  toeOutYaw: number,
  soleDrop: number
): { hipX: number; hipY: number; hipZ: number; kneeX: number; ankleX: number } {
  const hipOffsetX = isFemale ? RIG_HIP_OFFSET_X_FEMALE : RIG_HIP_OFFSET_X_MALE;
  const hRel = transformVec(rPelvis, side * hipOffsetX, RIG_HIP_OFFSET_Y, 0);
  const hipW: Vec3 = {
    x: p.pelvisX + hRel.x,
    y: p.pelvisY + hRel.y,
    z: p.pelvisZ + hRel.z,
  };

  // Vector from hip to ankle in pelvis-local frame
  const v = transformVecT(rPelvis, targetW.x - hipW.x, targetW.y - hipW.y, targetW.z - hipW.z);

  const L1 = RIG_THIGH_LEN;
  const L2 = RIG_SHIN_LEN;
  const minDist = 0.28;
  const maxDist = (L1 + L2) * 0.9986; // Natural crisp straight stance leg without harsh snapping
  const rawDist = Math.hypot(v.x, v.y, v.z);
  const dist = clamp(rawDist, minDist, maxDist);

  // Law of cosines for knee bend angle (always >= 0 => natural backward knee bend)
  const cosKnee = clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
  const kneeX = Math.max(0.015, Math.PI - Math.acos(cosKnee));

  // Hip abduction angle (Z) aiming leg plane out toward targetX
  const hipZ = clamp(Math.asin(clamp(v.x / Math.max(dist, 1e-4), -0.45, 0.45)), -0.35, 0.35);

  // Sagittal pitch from hip to ankle (-Z forward = negative hipX)
  const horiz = Math.hypot(v.y, v.z) || 1e-4;
  const targetPitch = Math.atan2(-v.z, -v.y);
  const cosAlpha = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const alpha = Math.acos(cosAlpha);
  const hipX = clamp(targetPitch - alpha, -1.55, 1.05);

  // Compensate pitch so the shoe bottom aligns cleanly with desired world foot pitch
  // (accounting for residual hipZ/pelvisYaw projection via small exact adjustment)
  const hipY = side * toeOutYaw;
  const netPitch = p.pelvisPitch + hipX + kneeX;
  const ankleX = clamp(footPitchW - netPitch, -0.78, 0.88);
  void horiz;
  void soleDrop;
  return { hipX, hipY, hipZ, kneeX, ankleX };
}

interface FootTarget {
  x: number;
  y: number;
  z: number;
  pitch: number;
  inStance: boolean;
}

/**
 * Evaluates a single foot's exact target trajectory at local cycle coordinate `u ∈ [0, 1)`.
 * - `u ∈ [0, dutyFactor]`  => STANCE (foot planted at y = 0, sliding backward LINEARLY at constant speed!)
 * - `u ∈ (dutyFactor, 1)`  => SWING (smooth arc lifting forward back to heel-strike)
 */
function evaluateFootTarget(
  uRaw: number,
  side: 1 | -1,
  spec: GroundedGaitSpec,
  soleDrop: number
): FootTarget {
  let u = uRaw % 1;
  if (u < 0) u += 1;
  const df = spec.dutyFactor;
  const halfS = side < 0 && spec.halfStrideR !== undefined ? spec.halfStrideR : spec.halfStride;
  const x = side * spec.stanceHalfWidth + (side < 0 ? spec.stanceOffsetR ?? 0 : 0);

  if (u <= df) {
    // STANCE PHASE: EXACT linear sweep from +halfS (heel strike) -> -halfS (toe off)
    const s = u / df; // 0..1
    const z = halfS - s * (2 * halfS);
    // Smooth foot roll: heel strike -> flat plant (s = 0.16..0.68) -> toe push-off (s = 0.68..1.0)
    let pitch = 0;
    if (s < 0.16) {
      const t = s / 0.16;
      const e = 1 - (1 - t) * (1 - t);
      pitch = spec.heelStrikePitch * (1 - e);
    } else if (s > 0.68) {
      const t = (s - 0.68) / 0.32;
      const e = t * t * (3 - 2 * t);
      pitch = spec.toeOffPitch * e;
    }
    const ankleY = ankleHeightForFootPitch(0, pitch, soleDrop);
    return { x, y: ankleY, z, pitch, inStance: true };
  }

  // SWING PHASE: smooth recovery arc from -halfS -> +halfS
  const sw = (u - df) / (1 - df); // 0..1
  // Smooth ease-in-out horizontal swing (faster mid-swing so leg drives cleanly forward)
  const easeZ = sw * sw * (3 - 2 * sw);
  const z = -halfS + easeZ * (2 * halfS);

  // Bell-shaped foot clearance lift peaking around sw = 0.42 (just as knee passes stance leg)
  const liftEnv = Math.sin(Math.pow(sw, 0.85) * Math.PI);
  const footGroundY = spec.swingLift * liftEnv;

  // Natural ankle pitch: trails toe-down after push-off, levels mid-swing, dorsiflexes for heel-strike
  let pitch: number;
  if (sw < 0.38) {
    const t = sw / 0.38;
    const e = t * t * (3 - 2 * t);
    pitch = spec.toeOffPitch * (1 - e) + 0.08 * e;
  } else {
    const t = (sw - 0.38) / 0.62;
    const e = t * t * (3 - 2 * t);
    pitch = 0.08 * (1 - e) + spec.heelStrikePitch * e;
  }
  const ankleY = ankleHeightForFootPitch(footGroundY, pitch, soleDrop);
  return { x, y: ankleY, z, pitch, inStance: false };
}

/**
 * Computes maximum safe `pelvisY` so that every planted stance foot can be
 * reached by the leg with a soft natural bend (never popping straight or floating).
 */
function solvePelvisHeightForGait(
  spec: GroundedGaitSpec,
  pelvisX: number,
  pelvisZ: number,
  rPelvis: Mat3,
  lFoot: FootTarget,
  rFoot: FootTarget,
  isFemale: boolean,
  phase01: number
): { pelvisY: number; flightLift: number } {
  const hipOffsetX = isFemale ? RIG_HIP_OFFSET_X_FEMALE : RIG_HIP_OFFSET_X_MALE;
  const maxReach = RIG_MAX_LEG_REACH * 0.9982; // True straight-leg human stance reach (no crab-walk squat!)

  // For each stance foot, solve maximum pelvisY such that |ankle - hip| <= maxReach
  const maxPelvisYForFoot = (side: 1 | -1, foot: FootTarget): number => {
    const hOff = transformVec(rPelvis, side * hipOffsetX, RIG_HIP_OFFSET_Y, 0);
    const dx = foot.x - (pelvisX + hOff.x);
    const dz = foot.z - (pelvisZ + hOff.z);
    const horizSq = dx * dx + dz * dz;
    const avail = Math.sqrt(Math.max(0.08, maxReach * maxReach - horizSq));
    return foot.y + avail - hOff.y;
  };

  let capY = RIG_NEUTRAL_PELVIS_Y + 0.012;
  if (lFoot.inStance) capY = Math.min(capY, maxPelvisYForFoot(1, lFoot));
  if (rFoot.inStance) capY = Math.min(capY, maxPelvisYForFoot(-1, rFoot));

  // If BOTH feet are airborne (running flight phase), compute natural parabolic apex
  const doubleAir = !lFoot.inStance && !rFoot.inStance;
  let flightLift = 0;
  if (doubleAir && spec.flightLift > 0) {
    const fCenter1 = (spec.dutyFactor + 0.5) * 0.5;
    const fHalf = Math.max(0.02, (0.5 - spec.dutyFactor) * 0.5);
    const d1 = Math.abs(((phase01 - fCenter1 + 1.5) % 1) - 0.5);
    const d2 = Math.abs(((phase01 - (fCenter1 + 0.5) + 1.5) % 1) - 0.5);
    const d = Math.min(d1, d2);
    if (d < fHalf) {
      const k = Math.cos((d / fHalf) * Math.PI * 0.5);
      flightLift = spec.flightLift * k * k;
    }
    capY = Math.min(maxPelvisYForFoot(1, lFoot), maxPelvisYForFoot(-1, rFoot));
  }

  // Classic expressive GTA PS2-era vertical bounce (dynamic down-dip + passing spring rise)
  const doubleWave = Math.cos(phase01 * Math.PI * 4); // +1 at contacts, -1 at passing
  const asymR = spec.downDipAsymR
    ? Math.max(0, Math.sin((phase01 - 0.5) * Math.PI * 2)) * spec.downDipAsymR
    : 0;
  const downDip = (0.5 + 0.5 * doubleWave) * (spec.downDipAmp * 1.15) + asymR;
  const passLift = (0.5 - 0.5 * doubleWave) * (spec.passRiseAmp * 1.35);

  const desiredY = capY - spec.crouchDrop - downDip + passLift;
  const pelvisY = Math.min(desiredY, doubleAir ? capY + flightLift : capY);
  return { pelvisY: Math.max(0.64, pelvisY), flightLift };
}

/**
 * Evaluates a full 41-channel grounded pose from a `GroundedGaitSpec` at cycle phase `u ∈ [0, 1)`.
 */
function sampleGroundedGait(
  spec: GroundedGaitSpec,
  phase01: number,
  soleDrop: number,
  out: JointPose
): JointPose {
  let u = phase01 % 1;
  if (u < 0) u += 1;
  const isFemale = !!spec.isFemale;
  const w1 = Math.sin(u * Math.PI * 2); // + during Left stance, - during Right stance
  const c1 = Math.cos(u * Math.PI * 2); // + at L contact (0), - at R contact (0.5)
  const c2 = Math.cos(u * Math.PI * 4); // double-frequency bounce (peaks at 0, 0.5)
  const wobble = spec.stumbleWobble ? Math.sin(u * Math.PI * 2 + 0.55) * spec.stumbleWobble : 0;

  // Weight shift smoothly toward the planted foot (Left = +X, Right = -X)
  const pelvisX = spec.pelvisSwayX * Math.sin((u - 0.04) * Math.PI * 2) + wobble * 0.015;
  const pelvisZ = 0;

  // Pelvis rotation: slight yaw following advancing leg, subtle natural roll lifting swing hip/support
  const pelvisYaw = -spec.pelvisYawAmp * Math.cos((u - 0.02) * Math.PI * 2);
  const pelvisRoll = spec.pelvisRollAmp * Math.sin((u - 0.05) * Math.PI * 2);
  const pelvisPitch = spec.pelvisPitchBase + spec.pelvisPitchAmp * c2;

  const rPelvis = makeMat3YXZ(pelvisPitch, pelvisYaw, pelvisRoll);

  // Foot targets in world/character-local coordinates
  const lFoot = evaluateFootTarget(u, 1, spec, soleDrop);
  const rFoot = evaluateFootTarget(u + 0.5, -1, spec, soleDrop);

  // Solve pelvisY cleanly so stance leg always reaches floor with natural bend
  const { pelvisY, flightLift } = solvePelvisHeightForGait(
    spec,
    pelvisX,
    pelvisZ,
    rPelvis,
    lFoot,
    rFoot,
    isFemale,
    u
  );

  out.pelvisX = pelvisX;
  out.pelvisY = pelvisY;
  out.pelvisZ = pelvisZ;
  out.pelvisPitch = pelvisPitch;
  out.pelvisYaw = pelvisYaw;
  out.pelvisRoll = pelvisRoll;

  // Solve exact 2-bone analytical IK for both legs
  const lLeg = solveLegIK(
    out,
    rPelvis,
    1,
    isFemale,
    lFoot,
    lFoot.pitch,
    spec.toeOutYaw,
    soleDrop
  );
  const rLeg = solveLegIK(
    out,
    rPelvis,
    -1,
    isFemale,
    rFoot,
    rFoot.pitch,
    spec.toeOutYaw,
    soleDrop
  );

  out.lHipX = lLeg.hipX;
  out.lHipY = lLeg.hipY;
  out.lHipZ = lLeg.hipZ;
  out.lKneeX = lLeg.kneeX;
  out.lAnkleX = lLeg.ankleX;

  out.rHipX = rLeg.hipX;
  out.rHipY = rLeg.hipY;
  out.rHipZ = rLeg.hipZ;
  out.rKneeX = rLeg.kneeX;
  out.rAnkleX = rLeg.ankleX;

  // Upper body counter-rotation (keeps shoulders & head naturally poised & balanced!)
  out.spinePitch = spec.spinePitchBase + spec.spinePitchAmp * c2;
  out.spineYaw = -pelvisYaw * spec.spineYawCounter;
  out.spineRoll = spec.spineRollBias - pelvisRoll * spec.spineRollCounter + wobble * 0.032;

  out.chestPitch = spec.chestPitchBase + spec.chestPitchAmp * Math.cos((u - 0.06) * Math.PI * 4);
  out.chestYaw = -pelvisYaw * spec.chestYawCounter;
  out.chestRoll = spec.chestRollBias - pelvisRoll * spec.chestRollCounter + wobble * 0.022;

  // Head gently stabilized forward (smooth chin nod on beat where desired, zero whip/flop)
  out.headPitch =
    spec.headPitchBase +
    spec.headPitchNodAmp * Math.sin((u - 0.08) * Math.PI * 4) +
    wobble * 0.04;
  out.headYaw = -(out.spineYaw + out.chestYaw + out.pelvisYaw) * spec.headYawCounter;
  out.headRoll =
    spec.headRollBias -
    (out.pelvisRoll + out.spineRoll + out.chestRoll) * spec.headRollCounter -
    wobble * 0.045;

  // Expressive opposing arms with slightly lagged soft curved elbows & wrist follow-through
  const lPhase = Math.cos((u - 0.03) * Math.PI * 2); // + at L contact (L arm back, +shX)
  const rPhase = -lPhase;
  const lElbLag = Math.cos((u - 0.1) * Math.PI * 2);
  const rElbLag = -lElbLag;

  out.lShX = spec.lArmSwingBias + spec.lArmSwingAmp * lPhase;
  out.lShY = 0.04 * lPhase;
  out.lShZ = spec.lArmAbduct + spec.lArmAbductSwing * Math.max(0, w1);
  out.lElbX = Math.min(-0.08, spec.lElbowBase + spec.lElbowSwing * lElbLag);
  out.lElbY = 0;
  out.lElbZ = 0;
  out.lHandX = spec.lHandPitchAmp * lElbLag;
  out.lHandZ = spec.lHandZBias;

  out.rShX = spec.rArmSwingBias + spec.rArmSwingAmp * rPhase;
  out.rShY = -0.04 * rPhase;
  out.rShZ = -(spec.rArmAbduct + spec.rArmAbductSwing * Math.max(0, -w1));
  out.rElbX = Math.min(-0.08, spec.rElbowBase + spec.rElbowSwing * rElbLag);
  out.rElbY = 0;
  out.rElbZ = 0;
  out.rHandX = spec.rHandPitchAmp * rElbLag;
  out.rHandZ = -spec.rHandZBias;

  // Final sub-millimeter FK floor-lock pass: NEVER float or sink!
  const desiredFloorY = lFoot.inStance || rFoot.inStance ? 0 : flightLift;
  groundPoseToFloor(out, isFemale, soleDrop, desiredFloorY);
  void c1;
  return out;
}

// ============================================================================
// Idle Helpers (with automatic FK ground-locking!)
// ============================================================================

function pose(overrides: PartialJointPose): JointPose {
  return { ...NEUTRAL_POSE, ...overrides };
}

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

function samplePeriodicFrames(
  frames: readonly JointPose[],
  normalizedPhase: number,
  out: JointPose
): JointPose {
  const n = frames.length;
  let u = normalizedPhase % 1;
  if (u < 0) u += 1;
  const scaled = u * n;
  const i1 = Math.floor(scaled) % n;
  const t = scaled - Math.floor(scaled);
  const i0 = (i1 - 1 + n) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;
  const f0 = frames[i0];
  const f1 = frames[i1];
  const f2 = frames[i2];
  const f3 = frames[i3];
  for (let k = 0; k < JOINT_POSE_KEYS.length; k++) {
    const key = JOINT_POSE_KEYS[k];
    out[key] = catmullRom(f0[key], f1[key], f2[key], f3[key], t);
  }
  return out;
}

function lerpPose(a: JointPose, b: JointPose, t: number, out: JointPose): JointPose {
  const w = clamp01(t);
  for (let k = 0; k < JOINT_POSE_KEYS.length; k++) {
    const key = JOINT_POSE_KEYS[k];
    out[key] = a[key] + (b[key] - a[key]) * w;
  }
  return out;
}

function cycleMetersFor(spec: GroundedGaitSpec): number {
  const avgHalf = spec.halfStrideR !== undefined ? (spec.halfStride + spec.halfStrideR) * 0.5 : spec.halfStride;
  return (2 * avgHalf) / spec.dutyFactor;
}

function createPreset(cfg: {
  id: NpcAnimPresetId;
  label: string;
  description: string;
  isFemale: boolean;
  defaultWalkSpeed: number;
  defaultRunSpeed: number;
  turnBankScale: number;
  idle: IdleCycleSpec;
  walk: GroundedGaitSpec;
  run: GroundedGaitSpec;
}): NpcAnimPreset {
  const walkCycleMeters = cycleMetersFor(cfg.walk);
  const runCycleMeters = cycleMetersFor(cfg.run);
  return {
    ...cfg,
    walk: { ...cfg.walk, isFemale: cfg.isFemale },
    run: { ...cfg.run, isFemale: cfg.isFemale },
    idle: { ...cfg.idle, isFemale: cfg.isFemale },
    walkCycleMeters,
    runCycleMeters,
    // Keep relative rate multipliers accurate to true geometric stride
    walkPhaseRate: Number((1.12 / walkCycleMeters).toFixed(3)),
    runPhaseRate: Number((2.28 / runCycleMeters).toFixed(3)),
  };
}

// ============================================================================
// 14 HAND-CRAFTED, VIDEO-GROUNDED, ZERO-FLOAT, ZERO-SKATE PRESETS
// ============================================================================

// 1. MAN — Balanced natural street male (relaxed, confident, zero rubbery sway)
const PRESET_MAN = createPreset({
  id: 'man',
  label: 'Man (Default)',
  description: 'Balanced heel-to-toe street stride, calm upright posture, natural curved arms.',
  isFemale: false,
  defaultWalkSpeed: 1.32,
  defaultRunSpeed: 5.2,
  turnBankScale: 1.0,
  idle: {
    frames: [
      pose({ pelvisX: 0.012, pelvisRoll: 0.016, spineRoll: -0.012, spinePitch: 0.018, chestPitch: 0.01, headPitch: -0.012, headYaw: 0.05, lHipZ: 0.025, rHipZ: -0.035, rKneeX: 0.08, lKneeX: 0.03, lShZ: 0.095, lElbX: -0.24, rShZ: -0.1, rElbX: -0.28 }),
      pose({ pelvisX: 0.002, pelvisRoll: 0.004, spineRoll: -0.003, spinePitch: 0.012, chestPitch: 0.0, headPitch: -0.018, headYaw: -0.03, lHipZ: 0.025, rHipZ: -0.03, lKneeX: 0.04, rKneeX: 0.05, lShZ: 0.09, lElbX: -0.22, rShZ: -0.095, rElbX: -0.24 }),
      pose({ pelvisX: -0.012, pelvisRoll: -0.016, spineRoll: 0.012, spinePitch: 0.02, chestPitch: 0.008, headPitch: -0.01, headYaw: -0.06, lHipZ: 0.035, rHipZ: -0.025, lKneeX: 0.08, rKneeX: 0.03, lShZ: 0.1, lElbX: -0.28, rShZ: -0.095, rElbX: -0.23 }),
      pose({ pelvisX: -0.002, pelvisRoll: -0.004, spineRoll: 0.003, spinePitch: 0.012, chestPitch: 0.004, headPitch: -0.015, headYaw: 0.02, lHipZ: 0.03, rHipZ: -0.025, lKneeX: 0.05, rKneeX: 0.04, lShZ: 0.092, lElbX: -0.23, rShZ: -0.09, rElbX: -0.22 }),
    ],
    breathRate: 1.9,
    shiftRate: 0.16,
    glanceAmp: 0.07,
    glanceRate: 0.55,
    breathAmp: 0.012,
  },
  walk: {
    halfStride: 0.34,
    dutyFactor: 0.56,
    stanceHalfWidth: 0.104,
    swingLift: 0.082,
    toeOutYaw: 0.05,
    heelStrikePitch: -0.22,
    toeOffPitch: 0.4,
    crouchDrop: 0.0,
    downDipAmp: 0.004,
    passRiseAmp: 0.012,
    flightLift: 0,
    pelvisSwayX: 0.019,
    pelvisYawAmp: 0.095,
    pelvisRollAmp: 0.055,
    pelvisPitchBase: 0.022,
    pelvisPitchAmp: 0.02,
    spinePitchBase: 0.032,
    spinePitchAmp: 0.016,
    spineYawCounter: 0.62,
    spineRollBias: 0,
    spineRollCounter: 0.52,
    chestPitchBase: 0.018,
    chestPitchAmp: 0.012,
    chestYawCounter: 0.55,
    chestRollBias: 0,
    chestRollCounter: 0.3,
    headPitchBase: -0.04,
    headPitchNodAmp: 0.018,
    headYawCounter: 0.68,
    headRollCounter: 0.65,
    headRollBias: 0,
    lArmSwingAmp: 0.48,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.105,
    lArmAbductSwing: 0.035,
    lElbowBase: -0.4,
    lElbowSwing: 0.2,
    lHandPitchAmp: 0.1,
    lHandZBias: 0.02,
    rArmSwingAmp: 0.48,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.105,
    rArmAbductSwing: 0.035,
    rElbowBase: -0.4,
    rElbowSwing: 0.2,
    rHandPitchAmp: 0.1,
    rHandZBias: 0.02,
  },
  run: {
    halfStride: 0.49,
    dutyFactor: 0.38,
    stanceHalfWidth: 0.098,
    swingLift: 0.25,
    toeOutYaw: 0.03,
    heelStrikePitch: -0.14,
    toeOffPitch: 0.54,
    crouchDrop: 0.028,
    downDipAmp: 0.022,
    passRiseAmp: 0.018,
    flightLift: 0.055,
    pelvisSwayX: 0.024,
    pelvisYawAmp: 0.14,
    pelvisRollAmp: 0.055,
    pelvisPitchBase: 0.14,
    pelvisPitchAmp: 0.026,
    spinePitchBase: 0.16,
    spinePitchAmp: 0.022,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.55,
    chestPitchBase: 0.09,
    chestPitchAmp: 0.018,
    chestYawCounter: 0.7,
    chestRollBias: 0,
    chestRollCounter: 0.32,
    headPitchBase: -0.26,
    headPitchNodAmp: 0.025,
    headYawCounter: 0.78,
    headRollCounter: 0.72,
    headRollBias: 0,
    lArmSwingAmp: 0.92,
    lArmSwingBias: -0.06,
    lArmAbduct: 0.15,
    lArmAbductSwing: 0.05,
    lElbowBase: -1.48,
    lElbowSwing: 0.22,
    lHandPitchAmp: 0.12,
    lHandZBias: 0.04,
    rArmSwingAmp: 0.92,
    rArmSwingBias: -0.06,
    rArmAbduct: 0.15,
    rArmAbductSwing: 0.05,
    rElbowBase: -1.48,
    rElbowSwing: 0.22,
    rHandPitchAmp: 0.12,
    rHandZBias: 0.04,
  },
});

// 2. WOMAN — Classic poised lady (narrow non-clipping track, smooth natural hip roll)
const PRESET_WOMAN = createPreset({
  id: 'woman',
  label: 'Woman (Classic)',
  description: 'Poised upright stride, clean narrow step, graceful gentle hip roll & soft arms.',
  isFemale: true,
  defaultWalkSpeed: 1.24,
  defaultRunSpeed: 4.85,
  turnBankScale: 0.9,
  idle: {
    frames: [
      pose({ pelvisX: 0.02, pelvisRoll: 0.034, pelvisYaw: 0.06, spineRoll: -0.026, spineYaw: -0.03, spinePitch: -0.006, chestPitch: -0.012, headPitch: 0.0, headYaw: -0.04, headRoll: 0.02, lHipZ: 0.0, rHipZ: -0.018, rKneeX: 0.09, lKneeX: 0.02, rAnkleX: 0.03, lShZ: 0.085, lElbX: -0.32, lHandZ: -0.08, rShZ: -0.095, rElbX: -0.38, rHandZ: 0.08 }),
      pose({ pelvisX: 0.008, pelvisRoll: 0.016, pelvisYaw: 0.02, spineRoll: -0.012, spinePitch: -0.012, chestPitch: -0.016, headPitch: -0.008, headYaw: 0.04, lHipZ: 0.0, rHipZ: -0.014, rKneeX: 0.06, lKneeX: 0.03, lShZ: 0.085, lElbX: -0.28, rShZ: -0.09, rElbX: -0.34 }),
      pose({ pelvisX: -0.02, pelvisRoll: -0.034, pelvisYaw: -0.06, spineRoll: 0.026, spineYaw: 0.03, spinePitch: -0.006, chestPitch: -0.012, headPitch: 0.0, headYaw: 0.05, headRoll: -0.02, lHipZ: 0.018, rHipZ: 0.0, lKneeX: 0.09, rKneeX: 0.02, lAnkleX: 0.03, lShZ: 0.095, lElbX: -0.38, lHandZ: -0.08, rShZ: -0.085, rElbX: -0.32, rHandZ: 0.08 }),
      pose({ pelvisX: -0.008, pelvisRoll: -0.016, pelvisYaw: -0.02, spineRoll: 0.012, spinePitch: -0.012, chestPitch: -0.016, headPitch: -0.008, headYaw: -0.02, lHipZ: 0.014, rHipZ: 0.0, lKneeX: 0.06, rKneeX: 0.03, lShZ: 0.09, lElbX: -0.34, rShZ: -0.085, rElbX: -0.28 }),
    ],
    breathRate: 2.05,
    shiftRate: 0.18,
    glanceAmp: 0.07,
    glanceRate: 0.62,
    breathAmp: 0.012,
  },
  walk: {
    halfStride: 0.285,
    dutyFactor: 0.6,
    stanceHalfWidth: 0.078,
    swingLift: 0.08,
    toeOutYaw: 0.015,
    heelStrikePitch: -0.16,
    toeOffPitch: 0.38,
    crouchDrop: 0.0,
    downDipAmp: 0.004,
    passRiseAmp: 0.008,
    flightLift: 0,
    pelvisSwayX: 0.028,
    pelvisYawAmp: 0.1,
    pelvisRollAmp: 0.088,
    pelvisPitchBase: 0.004,
    pelvisPitchAmp: 0.008,
    spinePitchBase: 0.012,
    spinePitchAmp: 0.006,
    spineYawCounter: 0.68,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: -0.006,
    chestPitchAmp: 0.006,
    chestYawCounter: 0.52,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.006,
    headPitchNodAmp: 0.006,
    headYawCounter: 0.78,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.25,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.088,
    lArmAbductSwing: 0.018,
    lElbowBase: -0.44,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.09,
    lHandZBias: -0.06,
    rArmSwingAmp: 0.25,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.088,
    rArmAbductSwing: 0.018,
    rElbowBase: -0.44,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.09,
    rHandZBias: -0.06,
  },
  run: {
    halfStride: 0.42,
    dutyFactor: 0.41,
    stanceHalfWidth: 0.076,
    swingLift: 0.2,
    toeOutYaw: 0.01,
    heelStrikePitch: -0.08,
    toeOffPitch: 0.48,
    crouchDrop: 0.005,
    downDipAmp: 0.01,
    passRiseAmp: 0.01,
    flightLift: 0.028,
    pelvisSwayX: 0.016,
    pelvisYawAmp: 0.095,
    pelvisRollAmp: 0.044,
    pelvisPitchBase: 0.065,
    pelvisPitchAmp: 0.014,
    spinePitchBase: 0.085,
    spinePitchAmp: 0.012,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.04,
    chestPitchAmp: 0.01,
    chestYawCounter: 0.68,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.13,
    headPitchNodAmp: 0.01,
    headYawCounter: 0.8,
    headRollCounter: 0.82,
    headRollBias: 0,
    lArmSwingAmp: 0.56,
    lArmSwingBias: -0.03,
    lArmAbduct: 0.14,
    lArmAbductSwing: 0.025,
    lElbowBase: -1.36,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.08,
    lHandZBias: -0.12,
    rArmSwingAmp: 0.56,
    rArmSwingBias: -0.03,
    rArmAbduct: 0.14,
    rArmAbductSwing: 0.025,
    rElbowBase: -1.36,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.08,
    rHandZBias: -0.12,
  },
});

// 3. SEXYWOMAN — Confident runway stride (fluid figure-8 hips, zero clipping, rock-steady head)
const PRESET_SEXYWOMAN = createPreset({
  id: 'sexywoman',
  label: 'Woman (Runway / Sway)',
  description: 'Confident runway step with fluid figure-8 hip sway, poised torso, calm head.',
  isFemale: true,
  defaultWalkSpeed: 1.18,
  defaultRunSpeed: 4.8,
  turnBankScale: 0.85,
  idle: {
    frames: [
      pose({ pelvisX: 0.03, pelvisRoll: 0.06, pelvisYaw: 0.12, pelvisPitch: -0.018, spineRoll: -0.046, spineYaw: -0.06, spinePitch: -0.016, chestPitch: -0.02, chestYaw: -0.05, chestRoll: -0.016, headPitch: -0.01, headYaw: -0.04, headRoll: 0.035, lHipZ: -0.012, lKneeX: 0.02, rHipX: -0.12, rHipZ: -0.022, rKneeX: 0.22, rAnkleX: 0.12, lShZ: 0.17, lShX: 0.04, lElbX: -0.78, lElbZ: -0.22, lHandZ: -0.16, rShZ: -0.085, rShX: -0.03, rElbX: -0.34, rHandZ: 0.12 }),
      pose({ pelvisX: 0.014, pelvisRoll: 0.03, pelvisYaw: 0.06, pelvisPitch: -0.014, spineRoll: -0.022, spineYaw: -0.025, spinePitch: -0.02, chestPitch: -0.022, headPitch: -0.016, headYaw: 0.04, headRoll: 0.015, rHipX: -0.07, rKneeX: 0.14, rAnkleX: 0.08, lShZ: 0.13, lElbX: -0.62, rShZ: -0.085, rElbX: -0.3 }),
      pose({ pelvisX: -0.03, pelvisRoll: -0.06, pelvisYaw: -0.12, pelvisPitch: -0.018, spineRoll: 0.046, spineYaw: 0.06, spinePitch: -0.016, chestPitch: -0.02, chestYaw: 0.05, chestRoll: 0.016, headPitch: -0.01, headYaw: 0.05, headRoll: -0.035, lHipX: -0.12, lHipZ: 0.022, lKneeX: 0.22, lAnkleX: 0.12, rHipZ: 0.012, rKneeX: 0.02, lShZ: 0.085, lShX: -0.03, lElbX: -0.34, lHandZ: -0.12, rShZ: -0.17, rShX: 0.04, rElbX: -0.78, rElbZ: 0.22, rHandZ: 0.16 }),
      pose({ pelvisX: -0.014, pelvisRoll: -0.03, pelvisYaw: -0.06, pelvisPitch: -0.014, spineRoll: 0.022, spineYaw: 0.025, spinePitch: -0.02, chestPitch: -0.022, headPitch: -0.016, headYaw: -0.03, headRoll: -0.015, lHipX: -0.07, lKneeX: 0.14, lAnkleX: 0.08, lShZ: 0.085, lElbX: -0.3, rShZ: -0.13, rElbX: -0.62 }),
    ],
    breathRate: 1.85,
    shiftRate: 0.2,
    glanceAmp: 0.09,
    glanceRate: 0.5,
    breathAmp: 0.015,
  },
  walk: {
    halfStride: 0.295,
    dutyFactor: 0.59,
    stanceHalfWidth: 0.068, // Narrow runway track without thigh clipping!
    swingLift: 0.086,
    toeOutYaw: 0.0,
    heelStrikePitch: -0.1,
    toeOffPitch: 0.42,
    crouchDrop: 0.0,
    downDipAmp: 0.004,
    passRiseAmp: 0.012,
    flightLift: 0,
    pelvisSwayX: 0.048, // Classic expressive Vice City / SA runway sway!
    pelvisYawAmp: 0.16,
    pelvisRollAmp: 0.125,
    pelvisPitchBase: -0.016,
    pelvisPitchAmp: 0.014,
    spinePitchBase: -0.012,
    spinePitchAmp: 0.01,
    spineYawCounter: 0.7,
    spineRollBias: 0,
    spineRollCounter: 0.62,
    chestPitchBase: -0.018,
    chestPitchAmp: 0.01,
    chestYawCounter: 0.56,
    chestRollBias: 0,
    chestRollCounter: 0.34,
    headPitchBase: 0.01,
    headPitchNodAmp: 0.01,
    headYawCounter: 0.82,
    headRollCounter: 0.84,
    headRollBias: 0,
    lArmSwingAmp: 0.22,
    lArmSwingBias: 0.03,
    lArmAbduct: 0.092,
    lArmAbductSwing: 0.022,
    lElbowBase: -0.54,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.12,
    lHandZBias: -0.1,
    rArmSwingAmp: 0.22,
    rArmSwingBias: 0.03,
    rArmAbduct: 0.092,
    rArmAbductSwing: 0.022,
    rElbowBase: -0.54,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.12,
    rHandZBias: -0.1,
  },
  run: {
    halfStride: 0.415,
    dutyFactor: 0.41,
    stanceHalfWidth: 0.07,
    swingLift: 0.21,
    toeOutYaw: 0.0,
    heelStrikePitch: -0.06,
    toeOffPitch: 0.5,
    crouchDrop: 0.005,
    downDipAmp: 0.009,
    passRiseAmp: 0.01,
    flightLift: 0.028,
    pelvisSwayX: 0.02,
    pelvisYawAmp: 0.11,
    pelvisRollAmp: 0.056,
    pelvisPitchBase: 0.055,
    pelvisPitchAmp: 0.012,
    spinePitchBase: 0.075,
    spinePitchAmp: 0.01,
    spineYawCounter: 0.74,
    spineRollBias: 0,
    spineRollCounter: 0.68,
    chestPitchBase: 0.028,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.68,
    chestRollBias: 0,
    chestRollCounter: 0.34,
    headPitchBase: -0.1,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.85,
    headRollCounter: 0.88,
    headRollBias: 0,
    lArmSwingAmp: 0.52,
    lArmSwingBias: -0.02,
    lArmAbduct: 0.18,
    lArmAbductSwing: 0.03,
    lElbowBase: -1.4,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.12,
    lHandZBias: -0.18,
    rArmSwingAmp: 0.52,
    rArmSwingBias: -0.02,
    rArmAbduct: 0.18,
    rArmAbductSwing: 0.03,
    rElbowBase: -1.4,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.12,
    rHandZBias: -0.18,
  },
});

// 4. BUSYWOMAN — Brisk focused commuter
const PRESET_BUSYWOMAN = createPreset({
  id: 'busywoman',
  label: 'Woman (Busy Commuter)',
  description: 'Brisk purposeful pace, slight forward lean, crisp bent-elbow arm pump.',
  isFemale: true,
  defaultWalkSpeed: 1.62,
  defaultRunSpeed: 5.25,
  turnBankScale: 1.05,
  idle: {
    frames: [
      pose({ pelvisX: 0.01, pelvisRoll: 0.014, spinePitch: 0.026, chestPitch: 0.016, headPitch: 0.04, headYaw: 0.12, lShZ: 0.09, lShX: -0.22, lElbX: -1.04, rShZ: -0.09, rElbX: -0.28 }),
      pose({ pelvisX: -0.006, pelvisRoll: -0.01, spinePitch: 0.02, chestPitch: 0.01, headPitch: -0.02, headYaw: -0.14, lShZ: 0.09, lShX: -0.16, lElbX: -0.84, rShZ: -0.09, rElbX: -0.26 }),
      pose({ pelvisX: -0.012, pelvisRoll: -0.016, spinePitch: 0.028, chestPitch: 0.018, headPitch: 0.01, headYaw: -0.18, lShZ: 0.088, lShX: -0.06, lElbX: -0.44, rShZ: -0.09, rElbX: -0.34 }),
      pose({ pelvisX: 0.006, pelvisRoll: 0.01, spinePitch: 0.022, chestPitch: 0.01, headPitch: 0.03, headYaw: 0.12, lShZ: 0.09, lShX: -0.14, lElbX: -0.78, rShZ: -0.09, rElbX: -0.28 }),
    ],
    breathRate: 2.4,
    shiftRate: 0.28,
    glanceAmp: 0.11,
    glanceRate: 0.95,
    breathAmp: 0.012,
  },
  walk: {
    halfStride: 0.305,
    dutyFactor: 0.56,
    stanceHalfWidth: 0.08,
    swingLift: 0.092,
    toeOutYaw: 0.015,
    heelStrikePitch: -0.2,
    toeOffPitch: 0.4,
    crouchDrop: 0.0,
    downDipAmp: 0.004,
    passRiseAmp: 0.008,
    flightLift: 0,
    pelvisSwayX: 0.014,
    pelvisYawAmp: 0.062,
    pelvisRollAmp: 0.036,
    pelvisPitchBase: 0.035,
    pelvisPitchAmp: 0.012,
    spinePitchBase: 0.048,
    spinePitchAmp: 0.01,
    spineYawCounter: 0.68,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.035,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.58,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.095,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.78,
    headRollCounter: 0.8,
    headRollBias: 0,
    lArmSwingAmp: 0.36,
    lArmSwingBias: -0.02,
    lArmAbduct: 0.09,
    lArmAbductSwing: 0.018,
    lElbowBase: -0.82,
    lElbowSwing: 0.14,
    lHandPitchAmp: 0.05,
    lHandZBias: -0.02,
    rArmSwingAmp: 0.36,
    rArmSwingBias: -0.02,
    rArmAbduct: 0.09,
    rArmAbductSwing: 0.018,
    rElbowBase: -0.82,
    rElbowSwing: 0.14,
    rHandPitchAmp: 0.05,
    rHandZBias: -0.02,
  },
  run: {
    halfStride: 0.44,
    dutyFactor: 0.39,
    stanceHalfWidth: 0.078,
    swingLift: 0.215,
    toeOutYaw: 0.01,
    heelStrikePitch: -0.1,
    toeOffPitch: 0.5,
    crouchDrop: 0.006,
    downDipAmp: 0.01,
    passRiseAmp: 0.01,
    flightLift: 0.032,
    pelvisSwayX: 0.012,
    pelvisYawAmp: 0.075,
    pelvisRollAmp: 0.034,
    pelvisPitchBase: 0.095,
    pelvisPitchAmp: 0.014,
    spinePitchBase: 0.115,
    spinePitchAmp: 0.012,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.068,
    chestPitchAmp: 0.01,
    chestYawCounter: 0.68,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.19,
    headPitchNodAmp: 0.01,
    headYawCounter: 0.82,
    headRollCounter: 0.82,
    headRollBias: 0,
    lArmSwingAmp: 0.66,
    lArmSwingBias: -0.06,
    lArmAbduct: 0.115,
    lArmAbductSwing: 0.022,
    lElbowBase: -1.62,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.05,
    lHandZBias: 0,
    rArmSwingAmp: 0.66,
    rArmSwingBias: -0.06,
    rArmAbduct: 0.115,
    rArmAbductSwing: 0.022,
    rElbowBase: -1.62,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.05,
    rHandZBias: 0,
  },
});

// 5. GANG1 — Iconic Grove Street / West Coast Swagger (`walk_gang1`)
//    Grounded, cool, authentic: subtle beat dip on right step, relaxed loose left arm
//    swinging wider than the cool right arm, tiny chin-nod groove, ZERO crooked tower!
const PRESET_GANG1 = createPreset({
  id: 'gang1',
  label: 'Gangster (Grove Swagger)',
  description: 'Authentic West Coast G-walk: subtle beat dip, relaxed left arm swing, cool chin nod.',
  isFemale: false,
  defaultWalkSpeed: 1.26,
  defaultRunSpeed: 5.4,
  turnBankScale: 1.05,
  idle: {
    frames: [
      pose({ pelvisX: -0.018, pelvisRoll: -0.026, pelvisYaw: -0.14, pelvisPitch: -0.018, spinePitch: 0.018, spineYaw: 0.09, spineRoll: 0.036, chestPitch: -0.015, chestYaw: 0.06, chestRoll: 0.016, headPitch: -0.03, headYaw: -0.06, headRoll: -0.035, lHipZ: 0.04, lHipX: -0.08, lKneeX: 0.1, rHipZ: -0.04, rKneeX: 0.06, lShZ: 0.14, lShX: -0.06, lElbX: -0.44, rShZ: -0.12, rShX: 0.04, rElbX: -0.36 }),
      pose({ pelvisX: -0.014, pelvisRoll: -0.02, pelvisYaw: -0.12, pelvisPitch: -0.014, spinePitch: 0.028, spineYaw: 0.08, spineRoll: 0.03, chestPitch: -0.005, chestYaw: 0.05, chestRoll: 0.012, headPitch: 0.025, headYaw: -0.02, headRoll: -0.028, lHipZ: 0.04, lHipX: -0.08, lKneeX: 0.12, rHipZ: -0.04, rKneeX: 0.08, lShZ: 0.15, lShX: -0.02, lElbX: -0.48, rShZ: -0.12, rShX: 0.05, rElbX: -0.4 }),
      pose({ pelvisX: -0.02, pelvisRoll: -0.028, pelvisYaw: -0.15, pelvisPitch: -0.02, spinePitch: 0.015, spineYaw: 0.095, spineRoll: 0.04, chestPitch: -0.018, chestYaw: 0.065, chestRoll: 0.018, headPitch: -0.035, headYaw: -0.1, headRoll: -0.038, lHipZ: 0.04, lHipX: -0.09, lKneeX: 0.1, rHipZ: -0.04, rKneeX: 0.06, lShZ: 0.135, lShX: -0.08, lElbX: -0.42, rShZ: -0.115, rShX: 0.03, rElbX: -0.34 }),
      pose({ pelvisX: -0.015, pelvisRoll: -0.022, pelvisYaw: -0.125, pelvisPitch: -0.015, spinePitch: 0.026, spineYaw: 0.082, spineRoll: 0.032, chestPitch: -0.008, chestYaw: 0.055, chestRoll: 0.014, headPitch: 0.018, headYaw: -0.04, headRoll: -0.03, lHipZ: 0.04, lHipX: -0.08, lKneeX: 0.12, rHipZ: -0.04, rKneeX: 0.08, lShZ: 0.145, lShX: -0.03, lElbX: -0.46, rShZ: -0.12, rShX: 0.05, rElbX: -0.38 }),
    ],
    breathRate: 1.75,
    shiftRate: 0.25,
    glanceAmp: 0.08,
    glanceRate: 0.52,
    breathAmp: 0.014,
  },
  walk: {
    halfStride: 0.305,
    halfStrideR: 0.29, // Subtle cool West Coast stutter cadence
    dutyFactor: 0.59,
    stanceHalfWidth: 0.114,
    swingLift: 0.082,
    toeOutYaw: 0.085,
    heelStrikePitch: -0.18,
    toeOffPitch: 0.34,
    crouchDrop: 0.0, // Classic GTA SA Grove Street G-walk stutter & bounce without squatting!
    downDipAmp: 0.004,
    downDipAsymR: 0.006,
    passRiseAmp: 0.015,
    flightLift: 0,
    pelvisSwayX: 0.042,
    pelvisYawAmp: 0.125,
    pelvisRollAmp: 0.072,
    pelvisPitchBase: -0.024,
    pelvisPitchAmp: 0.024,
    spinePitchBase: 0.02,
    spinePitchAmp: 0.022,
    spineYawCounter: 0.62,
    spineRollBias: 0.068, // Classic unmistakable West Coast shoulder lean!
    spineRollCounter: 0.5,
    chestPitchBase: -0.02,
    chestPitchAmp: 0.02,
    chestYawCounter: 0.58,
    chestRollBias: 0.032,
    chestRollCounter: 0.28,
    headPitchBase: -0.03,
    headPitchNodAmp: 0.062, // Big iconic hip-hop chin-nod groove!
    headYawCounter: 0.68,
    headRollCounter: 0.72,
    headRollBias: -0.055,
    // Iconic ASYMMETRICAL arm swing: loose left arm swings wider, right arm cool & relaxed
    lArmSwingAmp: 0.44,
    lArmSwingBias: 0.03,
    lArmAbduct: 0.14,
    lArmAbductSwing: 0.04,
    lElbowBase: -0.48,
    lElbowSwing: 0.18,
    lHandPitchAmp: 0.1,
    lHandZBias: 0.04,
    rArmSwingAmp: 0.16,
    rArmSwingBias: 0.04,
    rArmAbduct: 0.11,
    rArmAbductSwing: 0.015,
    rElbowBase: -0.52,
    rElbowSwing: 0.08,
    rHandPitchAmp: 0.04,
    rHandZBias: 0.02,
  },
  run: {
    halfStride: 0.5,
    dutyFactor: 0.38,
    stanceHalfWidth: 0.108,
    swingLift: 0.26,
    toeOutYaw: 0.065,
    heelStrikePitch: -0.14,
    toeOffPitch: 0.54,
    crouchDrop: 0.034,
    downDipAmp: 0.024,
    passRiseAmp: 0.018,
    flightLift: 0.056,
    pelvisSwayX: 0.028,
    pelvisYawAmp: 0.15,
    pelvisRollAmp: 0.06,
    pelvisPitchBase: 0.16,
    pelvisPitchAmp: 0.028,
    spinePitchBase: 0.18,
    spinePitchAmp: 0.024,
    spineYawCounter: 0.68,
    spineRollBias: 0.045,
    spineRollCounter: 0.55,
    chestPitchBase: 0.1,
    chestPitchAmp: 0.018,
    chestYawCounter: 0.72,
    chestRollBias: 0.02,
    chestRollCounter: 0.3,
    headPitchBase: -0.28,
    headPitchNodAmp: 0.032,
    headYawCounter: 0.76,
    headRollCounter: 0.74,
    headRollBias: -0.035,
    lArmSwingAmp: 0.98,
    lArmSwingBias: -0.06,
    lArmAbduct: 0.26,
    lArmAbductSwing: 0.06,
    lElbowBase: -1.42,
    lElbowSwing: 0.24,
    lHandPitchAmp: 0.12,
    lHandZBias: 0.06,
    rArmSwingAmp: 0.88,
    rArmSwingBias: -0.04,
    rArmAbduct: 0.22,
    rArmAbductSwing: 0.05,
    rElbowBase: -1.48,
    rElbowSwing: 0.22,
    rHandPitchAmp: 0.1,
    rHandZBias: 0.04,
  },
});

// 6. GANG2 — Squared Territorial Strut (`walk_gang2`: broad chest, wide stance, powerful arms)
const PRESET_GANG2 = createPreset({
  id: 'gang2',
  label: 'Gangster (Ballas Strut)',
  description: 'Broad squared shoulders, wide confident stance, elbows cleared out in a street strut.',
  isFemale: false,
  defaultWalkSpeed: 1.32,
  defaultRunSpeed: 5.5,
  turnBankScale: 0.95,
  idle: {
    frames: [
      pose({ pelvisX: 0.01, pelvisPitch: -0.015, pelvisYaw: 0.05, spinePitch: -0.02, chestPitch: -0.035, headPitch: 0.04, headYaw: -0.06, lHipZ: 0.06, rHipZ: -0.06, lKneeX: 0.06, rKneeX: 0.06, lShZ: 0.21, lShX: -0.04, lElbX: -0.44, rShZ: -0.21, rShX: -0.04, rElbX: -0.44 }),
      pose({ pelvisX: -0.008, pelvisPitch: -0.012, pelvisYaw: -0.02, spinePitch: -0.016, chestPitch: -0.03, headPitch: 0.05, headYaw: 0.06, lHipZ: 0.06, rHipZ: -0.06, lKneeX: 0.08, rKneeX: 0.08, lShZ: 0.22, lElbX: -0.46, rShZ: -0.22, rElbX: -0.46 }),
      pose({ pelvisX: -0.01, pelvisPitch: -0.016, pelvisYaw: -0.05, spinePitch: -0.022, chestPitch: -0.038, headPitch: 0.038, headYaw: 0.08, lHipZ: 0.06, rHipZ: -0.06, lKneeX: 0.06, rKneeX: 0.06, lShZ: 0.21, lShX: -0.05, lElbX: -0.42, rShZ: -0.21, rShX: -0.05, rElbX: -0.42 }),
      pose({ pelvisX: 0.008, pelvisPitch: -0.014, pelvisYaw: 0.02, spinePitch: -0.018, chestPitch: -0.032, headPitch: 0.048, headYaw: -0.04, lHipZ: 0.06, rHipZ: -0.06, lKneeX: 0.08, rKneeX: 0.08, lShZ: 0.22, lElbX: -0.45, rShZ: -0.22, rElbX: -0.45 }),
    ],
    breathRate: 1.8,
    shiftRate: 0.2,
    glanceAmp: 0.1,
    glanceRate: 0.56,
    breathAmp: 0.018,
  },
  walk: {
    halfStride: 0.315,
    dutyFactor: 0.58,
    stanceHalfWidth: 0.124,
    swingLift: 0.088,
    toeOutYaw: 0.08,
    heelStrikePitch: -0.18,
    toeOffPitch: 0.36,
    crouchDrop: 0.0,
    downDipAmp: 0.005,
    passRiseAmp: 0.008,
    flightLift: 0,
    pelvisSwayX: 0.018,
    pelvisYawAmp: 0.082,
    pelvisRollAmp: 0.032,
    pelvisPitchBase: 0.004,
    pelvisPitchAmp: 0.008,
    spinePitchBase: 0.012,
    spinePitchAmp: 0.008,
    spineYawCounter: 0.85,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: -0.012, // Proud chest up, upright spine
    chestPitchAmp: 0.006,
    chestYawCounter: 0.9,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: 0.008,
    headPitchNodAmp: 0.014,
    headYawCounter: 0.85,
    headRollCounter: 0.8,
    headRollBias: 0,
    lArmSwingAmp: 0.34,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.195,
    lArmAbductSwing: 0.03,
    lElbowBase: -0.56,
    lElbowSwing: 0.14,
    lHandPitchAmp: 0.06,
    lHandZBias: 0.05,
    rArmSwingAmp: 0.34,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.195,
    rArmAbductSwing: 0.03,
    rElbowBase: -0.56,
    rElbowSwing: 0.14,
    rHandPitchAmp: 0.06,
    rHandZBias: 0.05,
  },
  run: {
    halfStride: 0.48,
    dutyFactor: 0.4,
    stanceHalfWidth: 0.116,
    swingLift: 0.22,
    toeOutYaw: 0.055,
    heelStrikePitch: -0.1,
    toeOffPitch: 0.52,
    crouchDrop: 0.006,
    downDipAmp: 0.012,
    passRiseAmp: 0.012,
    flightLift: 0.036,
    pelvisSwayX: 0.016,
    pelvisYawAmp: 0.1,
    pelvisRollAmp: 0.034,
    pelvisPitchBase: 0.075,
    pelvisPitchAmp: 0.014,
    spinePitchBase: 0.09,
    spinePitchAmp: 0.012,
    spineYawCounter: 0.82,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.035,
    chestPitchAmp: 0.01,
    chestYawCounter: 0.85,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.12,
    headPitchNodAmp: 0.012,
    headYawCounter: 0.82,
    headRollCounter: 0.82,
    headRollBias: 0,
    lArmSwingAmp: 0.76,
    lArmSwingBias: -0.02,
    lArmAbduct: 0.26,
    lArmAbductSwing: 0.04,
    lElbowBase: -1.42,
    lElbowSwing: 0.14,
    lHandPitchAmp: 0.08,
    lHandZBias: 0.06,
    rArmSwingAmp: 0.76,
    rArmSwingBias: -0.02,
    rArmAbduct: 0.26,
    rArmAbductSwing: 0.04,
    rElbowBase: -1.42,
    rElbowSwing: 0.14,
    rHandPitchAmp: 0.08,
    rHandZBias: 0.06,
  },
});

// 7. VAGOS — Smooth laid-back East LS cruiser (NO crooked permanent lean!)
const PRESET_VAGOS = createPreset({
  id: 'vagos',
  label: 'Gangster (Vagos Cruise)',
  description: 'Unhurried low-slung street cruise, easy symmetrical roll, loose hanging arms.',
  isFemale: false,
  defaultWalkSpeed: 1.18,
  defaultRunSpeed: 5.35,
  turnBankScale: 1.1,
  idle: {
    frames: [
      pose({ pelvisX: 0.018, pelvisRoll: 0.026, pelvisPitch: -0.016, spinePitch: -0.008, spineRoll: -0.02, chestPitch: -0.012, headPitch: -0.04, headRoll: 0.022, headYaw: 0.08, lHipZ: 0.048, rHipZ: -0.042, rKneeX: 0.1, lShZ: 0.145, lElbX: -0.24, rShZ: -0.135, rElbX: -0.2 }),
      pose({ pelvisX: 0.004, pelvisRoll: 0.006, pelvisPitch: -0.012, spineRoll: -0.008, chestPitch: -0.008, headPitch: -0.02, headYaw: 0.02, lHipZ: 0.048, rHipZ: -0.045, lKneeX: 0.06, rKneeX: 0.08, lShZ: 0.15, lElbX: -0.26, rShZ: -0.14, rElbX: -0.22 }),
      pose({ pelvisX: -0.018, pelvisRoll: -0.026, pelvisPitch: -0.016, spineRoll: 0.02, chestPitch: -0.012, headPitch: -0.04, headRoll: -0.022, headYaw: -0.08, lHipZ: 0.042, lKneeX: 0.1, rHipZ: -0.048, lShZ: 0.135, lElbX: -0.2, rShZ: -0.145, rElbX: -0.24 }),
      pose({ pelvisX: -0.004, pelvisRoll: -0.006, pelvisPitch: -0.012, spineRoll: 0.008, chestPitch: -0.008, headPitch: -0.02, headYaw: -0.02, lHipZ: 0.045, rHipZ: -0.048, lKneeX: 0.08, rKneeX: 0.06, lShZ: 0.14, lElbX: -0.22, rShZ: -0.14, rElbX: -0.22 }),
    ],
    breathRate: 1.6,
    shiftRate: 0.18,
    glanceAmp: 0.09,
    glanceRate: 0.48,
    breathAmp: 0.014,
  },
  walk: {
    halfStride: 0.295,
    dutyFactor: 0.61,
    stanceHalfWidth: 0.118,
    swingLift: 0.074,
    toeOutYaw: 0.08,
    heelStrikePitch: -0.16,
    toeOffPitch: 0.3,
    crouchDrop: 0.0,
    downDipAmp: 0.002,
    passRiseAmp: 0.008,
    flightLift: 0,
    pelvisSwayX: 0.022,
    pelvisYawAmp: 0.065,
    pelvisRollAmp: 0.042,
    pelvisPitchBase: 0.004,
    pelvisPitchAmp: 0.008,
    spinePitchBase: 0.016,
    spinePitchAmp: 0.008,
    spineYawCounter: 0.62,
    spineRollBias: 0,
    spineRollCounter: 0.62,
    chestPitchBase: -0.004,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.55,
    chestRollBias: 0,
    chestRollCounter: 0.38,
    headPitchBase: -0.016,
    headPitchNodAmp: 0.018,
    headYawCounter: 0.72,
    headRollCounter: 0.78,
    headRollBias: 0,
    lArmSwingAmp: 0.36,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.16,
    lArmAbductSwing: 0.028,
    lElbowBase: -0.22,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.12,
    lHandZBias: 0.04,
    rArmSwingAmp: 0.36,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.16,
    rArmAbductSwing: 0.028,
    rElbowBase: -0.22,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.12,
    rHandZBias: 0.04,
  },
  run: PRESET_GANG1.run,
});

// 8. MAFIA — Tailored sharp formal bearing (minimal hip sway, calm stern posture)
const PRESET_MAFIA = createPreset({
  id: 'mafia',
  label: 'Mafia (Sharp Formal)',
  description: 'Disciplined upright bearing, minimal hip sway, poised forearms, measured stride.',
  isFemale: false,
  defaultWalkSpeed: 1.28,
  defaultRunSpeed: 5.1,
  turnBankScale: 0.72,
  idle: {
    frames: [
      pose({ pelvisX: 0.004, pelvisRoll: 0.006, spinePitch: -0.018, chestPitch: -0.024, headPitch: 0.016, headYaw: 0.12, lHipZ: 0.024, rHipZ: -0.024, lKneeX: 0.02, rKneeX: 0.02, lShZ: 0.08, lShX: -0.04, lElbX: -0.34, rShZ: -0.08, rShX: -0.06, rElbX: -0.44 }),
      pose({ pelvisX: 0, pelvisRoll: 0, spinePitch: -0.022, chestPitch: -0.028, headPitch: 0.012, headYaw: 0.02, lHipZ: 0.024, rHipZ: -0.024, lShZ: 0.08, lElbX: -0.32, rShZ: -0.08, rElbX: -0.4 }),
      pose({ pelvisX: -0.004, pelvisRoll: -0.006, spinePitch: -0.018, chestPitch: -0.024, headPitch: 0.016, headYaw: -0.12, lHipZ: 0.024, rHipZ: -0.024, lKneeX: 0.02, rKneeX: 0.02, lShZ: 0.08, lShX: -0.05, lElbX: -0.38, rShZ: -0.08, rShX: -0.04, rElbX: -0.34 }),
      pose({ pelvisX: 0, pelvisRoll: 0, spinePitch: -0.02, chestPitch: -0.026, headPitch: 0.014, headYaw: -0.02, lHipZ: 0.024, rHipZ: -0.024, lShZ: 0.08, lElbX: -0.35, rShZ: -0.08, rElbX: -0.35 }),
    ],
    breathRate: 1.65,
    shiftRate: 0.14,
    glanceAmp: 0.13,
    glanceRate: 0.48,
    breathAmp: 0.01,
  },
  walk: {
    halfStride: 0.285,
    dutyFactor: 0.59,
    stanceHalfWidth: 0.094,
    swingLift: 0.072,
    toeOutYaw: 0.02,
    heelStrikePitch: -0.16,
    toeOffPitch: 0.32,
    crouchDrop: 0.0,
    downDipAmp: 0.003,
    passRiseAmp: 0.004,
    flightLift: 0,
    pelvisSwayX: 0.008,
    pelvisYawAmp: 0.028,
    pelvisRollAmp: 0.014,
    pelvisPitchBase: 0.004,
    pelvisPitchAmp: 0.004,
    spinePitchBase: 0.012,
    spinePitchAmp: 0.004,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: -0.008,
    chestPitchAmp: 0.004,
    chestYawCounter: 0.6,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.004,
    headPitchNodAmp: 0.004,
    headYawCounter: 0.85,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.18,
    lArmSwingBias: 0.01,
    lArmAbduct: 0.08,
    lArmAbductSwing: 0.01,
    lElbowBase: -0.4,
    lElbowSwing: 0.08,
    lHandPitchAmp: 0.04,
    lHandZBias: 0,
    rArmSwingAmp: 0.18,
    rArmSwingBias: 0.01,
    rArmAbduct: 0.08,
    rArmAbductSwing: 0.01,
    rElbowBase: -0.4,
    rElbowSwing: 0.08,
    rHandPitchAmp: 0.04,
    rHandZBias: 0,
  },
  run: {
    halfStride: 0.435,
    dutyFactor: 0.41,
    stanceHalfWidth: 0.094,
    swingLift: 0.19,
    toeOutYaw: 0.02,
    heelStrikePitch: -0.1,
    toeOffPitch: 0.46,
    crouchDrop: 0.004,
    downDipAmp: 0.008,
    passRiseAmp: 0.008,
    flightLift: 0.026,
    pelvisSwayX: 0.008,
    pelvisYawAmp: 0.06,
    pelvisRollAmp: 0.02,
    pelvisPitchBase: 0.06,
    pelvisPitchAmp: 0.01,
    spinePitchBase: 0.078,
    spinePitchAmp: 0.008,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.045,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.65,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.12,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.85,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.56,
    lArmSwingBias: -0.02,
    lArmAbduct: 0.105,
    lArmAbductSwing: 0.015,
    lElbowBase: -1.48,
    lElbowSwing: 0.1,
    lHandPitchAmp: 0.05,
    lHandZBias: 0,
    rArmSwingAmp: 0.56,
    rArmSwingBias: -0.02,
    rArmAbduct: 0.105,
    rArmAbductSwing: 0.015,
    rElbowBase: -1.48,
    rElbowSwing: 0.1,
    rHandPitchAmp: 0.05,
    rHandZBias: 0,
  },
});

// 9. COP — Authoritative patrol officer
const PRESET_COP = createPreset({
  id: 'cop',
  label: 'Cop (Patrol)',
  description: 'Square-shouldered patrol march, brisk even stride, elbows clear of duty belt.',
  isFemale: false,
  defaultWalkSpeed: 1.46,
  defaultRunSpeed: 5.4,
  turnBankScale: 0.85,
  idle: {
    frames: [
      pose({ pelvisX: 0, pelvisRoll: 0, spinePitch: -0.018, chestPitch: -0.036, headPitch: 0.028, headYaw: 0.16, lHipZ: 0.052, rHipZ: -0.052, lShZ: 0.22, lShX: 0.06, lElbX: -0.74, lElbZ: -0.22, rShZ: -0.22, rShX: 0.06, rElbX: -0.74, rElbZ: 0.22 }),
      pose({ pelvisX: 0.008, pelvisRoll: 0.008, spinePitch: -0.022, chestPitch: -0.042, headPitch: 0.024, headYaw: 0, lHipZ: 0.052, rHipZ: -0.052, lShZ: 0.23, lShX: 0.05, lElbX: -0.78, lElbZ: -0.23, rShZ: -0.23, rShX: 0.05, rElbX: -0.78, rElbZ: 0.23 }),
      pose({ pelvisX: -0.008, pelvisRoll: -0.008, spinePitch: -0.018, chestPitch: -0.036, headPitch: 0.028, headYaw: -0.18, lHipZ: 0.052, rHipZ: -0.052, lShZ: 0.22, lShX: 0.06, lElbX: -0.74, lElbZ: -0.22, rShZ: -0.22, rShX: 0.06, rElbX: -0.74, rElbZ: 0.22 }),
      pose({ pelvisX: 0, pelvisRoll: 0, spinePitch: -0.02, chestPitch: -0.04, headPitch: 0.026, headYaw: 0.02, lHipZ: 0.052, rHipZ: -0.052, lShZ: 0.225, lShX: 0.055, lElbX: -0.76, lElbZ: -0.225, rShZ: -0.225, rShX: 0.055, rElbX: -0.76, rElbZ: 0.225 }),
    ],
    breathRate: 1.85,
    shiftRate: 0.18,
    glanceAmp: 0.15,
    glanceRate: 0.72,
    breathAmp: 0.015,
  },
  walk: {
    halfStride: 0.315,
    dutyFactor: 0.57,
    stanceHalfWidth: 0.112,
    swingLift: 0.088,
    toeOutYaw: 0.04,
    heelStrikePitch: -0.22,
    toeOffPitch: 0.38,
    crouchDrop: 0.0,
    downDipAmp: 0.004,
    passRiseAmp: 0.008,
    flightLift: 0,
    pelvisSwayX: 0.012,
    pelvisYawAmp: 0.045,
    pelvisRollAmp: 0.022,
    pelvisPitchBase: 0.006,
    pelvisPitchAmp: 0.006,
    spinePitchBase: 0.01,
    spinePitchAmp: 0.006,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: -0.012,
    chestPitchAmp: 0.006,
    chestYawCounter: 0.68,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: 0.006,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.82,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.3,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.19,
    lArmAbductSwing: 0.02,
    lElbowBase: -0.52,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.05,
    lHandZBias: 0.02,
    rArmSwingAmp: 0.3,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.19,
    rArmAbductSwing: 0.02,
    rElbowBase: -0.52,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.05,
    rHandZBias: 0.02,
  },
  run: PRESET_MAN.run,
});

// 10. SWAT — Low tactical ready crouch (grounded bent knees, armor lean)
const PRESET_SWAT = createPreset({
  id: 'swat',
  label: 'SWAT (Tactical)',
  description: 'Low crouched center of gravity, protective hunched torso, ready guard arms.',
  isFemale: false,
  defaultWalkSpeed: 1.72,
  defaultRunSpeed: 5.3,
  turnBankScale: 0.8,
  idle: {
    frames: [
      pose({ pelvisX: 0.008, pelvisPitch: 0.14, spinePitch: 0.15, chestPitch: 0.11, headPitch: -0.32, headYaw: 0.24, lHipX: -0.32, lHipZ: 0.09, lKneeX: 0.52, lAnkleX: -0.2, rHipX: -0.14, rHipZ: -0.09, rKneeX: 0.4, rAnkleX: -0.24, lShX: -0.52, lShZ: 0.2, lElbX: -1.42, rShX: -0.48, rShZ: -0.22, rElbX: -1.48 }),
      pose({ pelvisX: 0, pelvisPitch: 0.13, spinePitch: 0.14, chestPitch: 0.1, headPitch: -0.3, headYaw: -0.04, lHipX: -0.3, lHipZ: 0.09, lKneeX: 0.48, lAnkleX: -0.18, rHipX: -0.12, rHipZ: -0.09, rKneeX: 0.36, rAnkleX: -0.22, lShX: -0.5, lShZ: 0.2, lElbX: -1.38, rShX: -0.46, rShZ: -0.22, rElbX: -1.44 }),
      pose({ pelvisX: -0.008, pelvisPitch: 0.14, spinePitch: 0.15, chestPitch: 0.11, headPitch: -0.32, headYaw: -0.24, lHipX: -0.32, lHipZ: 0.09, lKneeX: 0.52, lAnkleX: -0.2, rHipX: -0.14, rHipZ: -0.09, rKneeX: 0.4, rAnkleX: -0.24, lShX: -0.52, lShZ: 0.2, lElbX: -1.42, rShX: -0.48, rShZ: -0.22, rElbX: -1.48 }),
      pose({ pelvisX: 0, pelvisPitch: 0.13, spinePitch: 0.14, chestPitch: 0.1, headPitch: -0.3, headYaw: 0.04, lHipX: -0.3, lHipZ: 0.09, lKneeX: 0.48, lAnkleX: -0.18, rHipX: -0.12, rHipZ: -0.09, rKneeX: 0.36, rAnkleX: -0.22, lShX: -0.5, lShZ: 0.2, lElbX: -1.38, rShX: -0.46, rShZ: -0.22, rElbX: -1.44 }),
    ],
    breathRate: 2.2,
    shiftRate: 0.28,
    glanceAmp: 0.2,
    glanceRate: 0.9,
    breathAmp: 0.012,
  },
  walk: {
    halfStride: 0.295,
    dutyFactor: 0.58,
    stanceHalfWidth: 0.128,
    swingLift: 0.088,
    toeOutYaw: 0.06,
    heelStrikePitch: -0.16,
    toeOffPitch: 0.32,
    crouchDrop: 0.068, // Distinct low tactical stance — feet still 100% planted!
    downDipAmp: 0.006,
    passRiseAmp: 0.004,
    flightLift: 0,
    pelvisSwayX: 0.012,
    pelvisYawAmp: 0.042,
    pelvisRollAmp: 0.018,
    pelvisPitchBase: 0.12,
    pelvisPitchAmp: 0.008,
    spinePitchBase: 0.145,
    spinePitchAmp: 0.008,
    spineYawCounter: 0.68,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.11,
    chestPitchAmp: 0.006,
    chestYawCounter: 0.58,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.32,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.8,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.14,
    lArmSwingBias: -0.52,
    lArmAbduct: 0.22,
    lArmAbductSwing: 0.012,
    lElbowBase: -1.48,
    lElbowSwing: 0.06,
    lHandPitchAmp: 0.03,
    lHandZBias: -0.06,
    rArmSwingAmp: 0.14,
    rArmSwingBias: -0.52,
    rArmAbduct: 0.22,
    rArmAbductSwing: 0.012,
    rElbowBase: -1.48,
    rElbowSwing: 0.06,
    rHandPitchAmp: 0.03,
    rHandZBias: -0.06,
  },
  run: {
    halfStride: 0.44,
    dutyFactor: 0.42,
    stanceHalfWidth: 0.122,
    swingLift: 0.195,
    toeOutYaw: 0.05,
    heelStrikePitch: -0.08,
    toeOffPitch: 0.44,
    crouchDrop: 0.052,
    downDipAmp: 0.01,
    passRiseAmp: 0.008,
    flightLift: 0.024,
    pelvisSwayX: 0.014,
    pelvisYawAmp: 0.068,
    pelvisRollAmp: 0.026,
    pelvisPitchBase: 0.16,
    pelvisPitchAmp: 0.012,
    spinePitchBase: 0.185,
    spinePitchAmp: 0.01,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.13,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.65,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.38,
    headPitchNodAmp: 0.01,
    headYawCounter: 0.85,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.36,
    lArmSwingBias: -0.34,
    lArmAbduct: 0.24,
    lArmAbductSwing: 0.02,
    lElbowBase: -1.62,
    lElbowSwing: 0.1,
    lHandPitchAmp: 0.04,
    lHandZBias: -0.04,
    rArmSwingAmp: 0.36,
    rArmSwingBias: -0.34,
    rArmAbduct: 0.24,
    rArmAbductSwing: 0.02,
    rElbowBase: -1.62,
    rElbowSwing: 0.1,
    rHandPitchAmp: 0.04,
    rHandZBias: -0.04,
  },
});

// 11. JOGGER — Athletic power-jogger (springy knee drive, 90° pumping elbows)
const PRESET_JOGGER = createPreset({
  id: 'jogger',
  label: 'Jogger (Athletic)',
  description: 'Energetic bouncy athletic stride, higher knee lift, crisp 90° pumping elbows.',
  isFemale: false,
  defaultWalkSpeed: 2.35,
  defaultRunSpeed: 5.9,
  turnBankScale: 1.12,
  idle: {
    frames: [
      pose({ pelvisX: 0.014, pelvisPitch: 0.04, spinePitch: 0.05, chestPitch: 0.025, headPitch: -0.07, lHipZ: 0.05, rHipZ: -0.05, lKneeX: 0.14, rKneeX: 0.18, lShX: -0.1, lShZ: 0.14, lElbX: -1.28, rShX: -0.06, rShZ: -0.14, rElbX: -1.2 }),
      pose({ pelvisX: 0, pelvisPitch: 0.025, spinePitch: 0.035, chestPitch: 0.012, headPitch: -0.05, lHipZ: 0.05, rHipZ: -0.05, lKneeX: 0.05, rKneeX: 0.05, lShX: -0.06, lShZ: 0.14, lElbX: -1.22, rShX: -0.1, rShZ: -0.14, rElbX: -1.28 }),
      pose({ pelvisX: -0.014, pelvisPitch: 0.04, spinePitch: 0.05, chestPitch: 0.025, headPitch: -0.07, lHipZ: 0.05, rHipZ: -0.05, lKneeX: 0.18, rKneeX: 0.14, lShX: -0.06, lShZ: 0.14, lElbX: -1.2, rShX: -0.1, rShZ: -0.14, rElbX: -1.28 }),
      pose({ pelvisX: 0, pelvisPitch: 0.025, spinePitch: 0.035, chestPitch: 0.012, headPitch: -0.05, lHipZ: 0.05, rHipZ: -0.05, lKneeX: 0.05, rKneeX: 0.05, lShX: -0.1, lShZ: 0.14, lElbX: -1.28, rShX: -0.06, rShZ: -0.14, rElbX: -1.22 }),
    ],
    breathRate: 3.1,
    shiftRate: 0.72,
    glanceAmp: 0.07,
    glanceRate: 0.7,
    breathAmp: 0.018,
  },
  walk: {
    halfStride: 0.34,
    dutyFactor: 0.52,
    stanceHalfWidth: 0.098,
    swingLift: 0.155,
    toeOutYaw: 0.025,
    heelStrikePitch: -0.18,
    toeOffPitch: 0.44,
    crouchDrop: 0.002,
    downDipAmp: 0.012,
    passRiseAmp: 0.012,
    flightLift: 0,
    pelvisSwayX: 0.012,
    pelvisYawAmp: 0.068,
    pelvisRollAmp: 0.028,
    pelvisPitchBase: 0.06,
    pelvisPitchAmp: 0.014,
    spinePitchBase: 0.075,
    spinePitchAmp: 0.012,
    spineYawCounter: 0.72,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.048,
    chestPitchAmp: 0.01,
    chestYawCounter: 0.68,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.12,
    headPitchNodAmp: 0.012,
    headYawCounter: 0.8,
    headRollCounter: 0.82,
    headRollBias: 0,
    lArmSwingAmp: 0.52,
    lArmSwingBias: -0.06,
    lArmAbduct: 0.13,
    lArmAbductSwing: 0.025,
    lElbowBase: -1.5,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.05,
    lHandZBias: 0.02,
    rArmSwingAmp: 0.52,
    rArmSwingBias: -0.06,
    rArmAbduct: 0.13,
    rArmAbductSwing: 0.025,
    rElbowBase: -1.5,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.05,
    rHandZBias: 0.02,
  },
  run: {
    halfStride: 0.495,
    dutyFactor: 0.38,
    stanceHalfWidth: 0.094,
    swingLift: 0.25,
    toeOutYaw: 0.02,
    heelStrikePitch: -0.1,
    toeOffPitch: 0.54,
    crouchDrop: 0.006,
    downDipAmp: 0.014,
    passRiseAmp: 0.014,
    flightLift: 0.044,
    pelvisSwayX: 0.012,
    pelvisYawAmp: 0.095,
    pelvisRollAmp: 0.034,
    pelvisPitchBase: 0.11,
    pelvisPitchAmp: 0.016,
    spinePitchBase: 0.128,
    spinePitchAmp: 0.014,
    spineYawCounter: 0.74,
    spineRollBias: 0,
    spineRollCounter: 0.65,
    chestPitchBase: 0.075,
    chestPitchAmp: 0.012,
    chestYawCounter: 0.72,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.2,
    headPitchNodAmp: 0.014,
    headYawCounter: 0.82,
    headRollCounter: 0.84,
    headRollBias: 0,
    lArmSwingAmp: 0.78,
    lArmSwingBias: -0.08,
    lArmAbduct: 0.135,
    lArmAbductSwing: 0.03,
    lElbowBase: -1.62,
    lElbowSwing: 0.14,
    lHandPitchAmp: 0.06,
    lHandZBias: 0.02,
    rArmSwingAmp: 0.78,
    rArmSwingBias: -0.08,
    rArmAbduct: 0.135,
    rArmAbductSwing: 0.03,
    rElbowBase: -1.62,
    rElbowSwing: 0.14,
    rHandPitchAmp: 0.06,
    rHandZBias: 0.02,
  },
});

// 12. OLDMAN — Weary hunched elder (short flat-footed shuffle, knees soft, chin up)
const PRESET_OLDMAN = createPreset({
  id: 'oldman',
  label: 'Elder (Hunched Shuffle)',
  description: 'Curved forward spine, cautious short shuffle, bent knees, chin lifted ahead.',
  isFemale: false,
  defaultWalkSpeed: 0.72,
  defaultRunSpeed: 3.25,
  turnBankScale: 0.65,
  idle: {
    frames: [
      pose({ pelvisX: 0.01, pelvisPitch: 0.06, spinePitch: 0.23, chestPitch: 0.16, headPitch: -0.32, headYaw: 0.06, lHipZ: 0.042, rHipZ: -0.042, lKneeX: 0.16, rKneeX: 0.2, lAnkleX: -0.1, rAnkleX: -0.12, lShX: 0.1, lShZ: 0.125, lElbX: -0.36, rShX: 0.12, rShZ: -0.125, rElbX: -0.4 }),
      pose({ pelvisX: 0.002, pelvisPitch: 0.055, spinePitch: 0.21, chestPitch: 0.14, headPitch: -0.29, headYaw: -0.02, lHipZ: 0.042, rHipZ: -0.042, lKneeX: 0.14, rKneeX: 0.16, lAnkleX: -0.09, rAnkleX: -0.1, lShX: 0.08, lShZ: 0.125, lElbX: -0.34, rShX: 0.08, rShZ: -0.125, rElbX: -0.36 }),
      pose({ pelvisX: -0.01, pelvisPitch: 0.062, spinePitch: 0.24, chestPitch: 0.17, headPitch: -0.33, headYaw: -0.08, lHipZ: 0.042, rHipZ: -0.042, lKneeX: 0.2, rKneeX: 0.16, lAnkleX: -0.12, rAnkleX: -0.1, lShX: 0.12, lShZ: 0.13, lElbX: -0.4, rShX: 0.1, rShZ: -0.13, rElbX: -0.36 }),
      pose({ pelvisX: -0.002, pelvisPitch: 0.058, spinePitch: 0.22, chestPitch: 0.15, headPitch: -0.3, headYaw: 0.02, lHipZ: 0.042, rHipZ: -0.042, lKneeX: 0.16, rKneeX: 0.14, lAnkleX: -0.1, rAnkleX: -0.09, lShX: 0.09, lShZ: 0.125, lElbX: -0.35, rShX: 0.09, rShZ: -0.125, rElbX: -0.34 }),
    ],
    breathRate: 1.5,
    shiftRate: 0.15,
    glanceAmp: 0.07,
    glanceRate: 0.42,
    breathAmp: 0.02,
  },
  walk: {
    halfStride: 0.2, // Short cautious shuffle!
    dutyFactor: 0.66, // Long double-support for steady old-man balance
    stanceHalfWidth: 0.112,
    swingLift: 0.042, // Low shuffle clearance
    toeOutYaw: 0.06,
    heelStrikePitch: -0.06,
    toeOffPitch: 0.18,
    crouchDrop: 0.022, // Gentle elder bent knees (not deep squat!)
    downDipAmp: 0.004,
    passRiseAmp: 0.004,
    flightLift: 0,
    pelvisSwayX: 0.016,
    pelvisYawAmp: 0.028,
    pelvisRollAmp: 0.02,
    pelvisPitchBase: 0.075,
    pelvisPitchAmp: 0.008,
    spinePitchBase: 0.245,
    spinePitchAmp: 0.008,
    spineYawCounter: 0.55,
    spineRollBias: 0,
    spineRollCounter: 0.6,
    chestPitchBase: 0.175,
    chestPitchAmp: 0.006,
    chestYawCounter: 0.45,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.34,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.72,
    headRollCounter: 0.8,
    headRollBias: 0,
    lArmSwingAmp: 0.14,
    lArmSwingBias: 0.08,
    lArmAbduct: 0.14,
    lArmAbductSwing: 0.015,
    lElbowBase: -0.4,
    lElbowSwing: 0.06,
    lHandPitchAmp: 0.03,
    lHandZBias: 0.02,
    rArmSwingAmp: 0.14,
    rArmSwingBias: 0.08,
    rArmAbduct: 0.14,
    rArmAbductSwing: 0.015,
    rElbowBase: -0.4,
    rElbowSwing: 0.06,
    rHandPitchAmp: 0.03,
    rHandZBias: 0.02,
  },
  run: {
    halfStride: 0.33,
    dutyFactor: 0.48,
    stanceHalfWidth: 0.112,
    swingLift: 0.115,
    toeOutYaw: 0.06,
    heelStrikePitch: -0.06,
    toeOffPitch: 0.3,
    crouchDrop: 0.024,
    downDipAmp: 0.006,
    passRiseAmp: 0.006,
    flightLift: 0.012,
    pelvisSwayX: 0.016,
    pelvisYawAmp: 0.048,
    pelvisRollAmp: 0.024,
    pelvisPitchBase: 0.14,
    pelvisPitchAmp: 0.01,
    spinePitchBase: 0.26,
    spinePitchAmp: 0.01,
    spineYawCounter: 0.6,
    spineRollBias: 0,
    spineRollCounter: 0.6,
    chestPitchBase: 0.185,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.5,
    chestRollBias: 0,
    chestRollCounter: 0.35,
    headPitchBase: -0.36,
    headPitchNodAmp: 0.01,
    headYawCounter: 0.72,
    headRollCounter: 0.8,
    headRollBias: 0,
    lArmSwingAmp: 0.36,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.19,
    lArmAbductSwing: 0.02,
    lElbowBase: -0.96,
    lElbowSwing: 0.1,
    lHandPitchAmp: 0.04,
    lHandZBias: 0.02,
    rArmSwingAmp: 0.36,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.19,
    rArmAbductSwing: 0.02,
    rElbowBase: -0.96,
    rElbowSwing: 0.1,
    rHandPitchAmp: 0.04,
    rHandZBias: 0.02,
  },
});

// 13. FATMAN — Heavy grounded lumbering waddle (wide stance, modest believable sway)
const PRESET_FATMAN = createPreset({
  id: 'fatman',
  label: 'Heavy (Waddle)',
  description: 'Wide-legged heavy stride, modest side-to-side weight shift, wide arm clearance.',
  isFemale: false,
  defaultWalkSpeed: 1.0,
  defaultRunSpeed: 4.1,
  turnBankScale: 0.75,
  idle: {
    frames: [
      pose({ pelvisX: 0.016, pelvisPitch: -0.025, pelvisRoll: 0.02, spinePitch: -0.02, chestPitch: -0.028, headPitch: 0.032, lHipZ: 0.088, rHipZ: -0.088, lKneeX: 0.08, rKneeX: 0.09, lShZ: 0.28, lElbX: -0.32, rShZ: -0.28, rElbX: -0.32 }),
      pose({ pelvisX: 0.004, pelvisPitch: -0.022, spinePitch: -0.016, chestPitch: -0.022, headPitch: 0.026, lHipZ: 0.088, rHipZ: -0.088, lKneeX: 0.06, rKneeX: 0.06, lShZ: 0.295, lElbX: -0.34, rShZ: -0.295, rElbX: -0.34 }),
      pose({ pelvisX: -0.016, pelvisPitch: -0.026, pelvisRoll: -0.02, spinePitch: -0.022, chestPitch: -0.03, headPitch: 0.034, lHipZ: 0.088, rHipZ: -0.088, lKneeX: 0.09, rKneeX: 0.08, lShZ: 0.28, lElbX: -0.32, rShZ: -0.28, rElbX: -0.32 }),
      pose({ pelvisX: -0.004, pelvisPitch: -0.022, spinePitch: -0.018, chestPitch: -0.024, headPitch: 0.028, lHipZ: 0.088, rHipZ: -0.088, lKneeX: 0.06, rKneeX: 0.06, lShZ: 0.295, lElbX: -0.34, rShZ: -0.295, rElbX: -0.34 }),
    ],
    breathRate: 2.05,
    shiftRate: 0.18,
    glanceAmp: 0.06,
    glanceRate: 0.48,
    breathAmp: 0.022,
  },
  walk: {
    halfStride: 0.245,
    dutyFactor: 0.63,
    stanceHalfWidth: 0.15, // Wide heavy-set stance
    swingLift: 0.068,
    toeOutYaw: 0.14,
    heelStrikePitch: -0.14,
    toeOffPitch: 0.26,
    crouchDrop: 0.0,
    downDipAmp: 0.002,
    passRiseAmp: 0.006,
    flightLift: 0,
    pelvisSwayX: 0.028, // Controlled grounded waddle (no 15cm cartoon teleport!)
    pelvisYawAmp: 0.055,
    pelvisRollAmp: 0.038,
    pelvisPitchBase: 0.004,
    pelvisPitchAmp: 0.006,
    spinePitchBase: 0.012,
    spinePitchAmp: 0.006,
    spineYawCounter: 0.6,
    spineRollBias: 0,
    spineRollCounter: -0.42, // Slight classic waddle tilt following planted leg
    chestPitchBase: -0.008,
    chestPitchAmp: 0.006,
    chestYawCounter: 0.48,
    chestRollBias: 0,
    chestRollCounter: -0.22,
    headPitchBase: -0.002,
    headPitchNodAmp: 0.008,
    headYawCounter: 0.72,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.22,
    lArmSwingBias: 0.02,
    lArmAbduct: 0.285,
    lArmAbductSwing: 0.025,
    lElbowBase: -0.42,
    lElbowSwing: 0.08,
    lHandPitchAmp: 0.05,
    lHandZBias: 0.04,
    rArmSwingAmp: 0.22,
    rArmSwingBias: 0.02,
    rArmAbduct: 0.285,
    rArmAbductSwing: 0.025,
    rElbowBase: -0.42,
    rElbowSwing: 0.08,
    rHandPitchAmp: 0.05,
    rHandZBias: 0.04,
  },
  run: {
    halfStride: 0.375,
    dutyFactor: 0.45,
    stanceHalfWidth: 0.148,
    swingLift: 0.155,
    toeOutYaw: 0.12,
    heelStrikePitch: -0.08,
    toeOffPitch: 0.38,
    crouchDrop: 0.008,
    downDipAmp: 0.01,
    passRiseAmp: 0.008,
    flightLift: 0.016,
    pelvisSwayX: 0.028,
    pelvisYawAmp: 0.068,
    pelvisRollAmp: 0.044,
    pelvisPitchBase: 0.065,
    pelvisPitchAmp: 0.012,
    spinePitchBase: 0.078,
    spinePitchAmp: 0.01,
    spineYawCounter: 0.65,
    spineRollBias: 0,
    spineRollCounter: -0.35,
    chestPitchBase: 0.04,
    chestPitchAmp: 0.008,
    chestYawCounter: 0.55,
    chestRollBias: 0,
    chestRollCounter: -0.2,
    headPitchBase: -0.09,
    headPitchNodAmp: 0.01,
    headYawCounter: 0.72,
    headRollCounter: 0.85,
    headRollBias: 0,
    lArmSwingAmp: 0.5,
    lArmSwingBias: -0.02,
    lArmAbduct: 0.34,
    lArmAbductSwing: 0.03,
    lElbowBase: -1.16,
    lElbowSwing: 0.12,
    lHandPitchAmp: 0.06,
    lHandZBias: 0.04,
    rArmSwingAmp: 0.5,
    rArmSwingBias: -0.02,
    rArmAbduct: 0.34,
    rArmAbductSwing: 0.03,
    rElbowBase: -1.16,
    rElbowSwing: 0.12,
    rHandPitchAmp: 0.06,
    rHandZBias: 0.04,
  },
});

// 14. DRUNKMAN — Grounded tipsy stagger (believable imbalance, feet ALWAYS planted!)
const PRESET_DRUNKMAN = createPreset({
  id: 'drunkman',
  label: 'Drunk (Stagger)',
  description: 'Uneven stumbling steps, gentle lagging sway, loose balancing arms, feet planted.',
  isFemale: false,
  defaultWalkSpeed: 0.94,
  defaultRunSpeed: 3.9,
  turnBankScale: 1.25,
  idle: {
    frames: [
      pose({ pelvisX: 0.028, pelvisRoll: 0.04, pelvisPitch: -0.03, spinePitch: 0.06, spineRoll: -0.055, chestPitch: 0.03, chestRoll: -0.03, headPitch: 0.1, headRoll: 0.065, headYaw: -0.1, lHipZ: 0.075, rHipZ: -0.065, lKneeX: 0.12, rKneeX: 0.06, lShZ: 0.19, lShX: 0.1, lElbX: -0.22, rShZ: -0.16, rShX: -0.14, rElbX: -0.34 }),
      pose({ pelvisX: -0.018, pelvisRoll: -0.026, pelvisPitch: 0.025, spinePitch: -0.02, spineRoll: 0.038, chestPitch: -0.015, chestRoll: 0.02, headPitch: -0.04, headRoll: -0.055, headYaw: 0.12, lHipZ: 0.06, rHipZ: -0.08, lKneeX: 0.06, rKneeX: 0.14, lShZ: 0.16, lShX: -0.16, lElbX: -0.38, rShZ: -0.22, rShX: 0.08, rElbX: -0.2 }),
      pose({ pelvisX: -0.028, pelvisRoll: -0.042, pelvisPitch: -0.015, spinePitch: 0.07, spineRoll: 0.058, chestPitch: 0.03, chestRoll: 0.03, headPitch: 0.11, headRoll: -0.07, headYaw: 0.06, lHipZ: 0.068, rHipZ: -0.072, lKneeX: 0.14, rKneeX: 0.08, lShZ: 0.22, lShX: 0.08, lElbX: -0.24, rShZ: -0.18, rShX: -0.12, rElbX: -0.28 }),
      pose({ pelvisX: 0.02, pelvisRoll: 0.028, pelvisPitch: 0.02, spinePitch: -0.02, spineRoll: -0.042, chestPitch: -0.018, chestRoll: -0.022, headPitch: 0.02, headRoll: 0.05, headYaw: -0.12, lHipZ: 0.08, rHipZ: -0.06, lKneeX: 0.06, rKneeX: 0.12, lShZ: 0.2, lShX: -0.12, lElbX: -0.34, rShZ: -0.17, rShX: 0.12, rElbX: -0.22 }),
    ],
    breathRate: 1.45,
    shiftRate: 0.28,
    glanceAmp: 0.16,
    glanceRate: 0.4,
    breathAmp: 0.018,
  },
  walk: {
    halfStride: 0.275,
    halfStrideR: 0.225, // Irregular stumble step!
    dutyFactor: 0.62,
    stanceHalfWidth: 0.126,
    stanceOffsetR: -0.022, // Slightly staggered footing
    swingLift: 0.085,
    toeOutYaw: 0.12,
    heelStrikePitch: -0.1,
    toeOffPitch: 0.24,
    crouchDrop: 0.008,
    downDipAmp: 0.008,
    downDipAsymR: 0.01,
    passRiseAmp: 0.006,
    flightLift: 0,
    pelvisSwayX: 0.032, // Noticeably tipsy, still human & grounded!
    pelvisYawAmp: 0.088,
    pelvisRollAmp: 0.052,
    pelvisPitchBase: 0.035,
    pelvisPitchAmp: 0.024,
    spinePitchBase: 0.065,
    spinePitchAmp: 0.028,
    spineYawCounter: 0.55,
    spineRollBias: 0,
    spineRollCounter: -1.12,
    chestPitchBase: 0.032,
    chestPitchAmp: 0.02,
    chestYawCounter: 0.45,
    chestRollBias: 0,
    chestRollCounter: -0.05,
    headPitchBase: 0.085,
    headPitchNodAmp: 0.045,
    headYawCounter: 0.5,
    headRollCounter: 0.72,
    headRollBias: 0,
    lArmSwingAmp: 0.42,
    lArmSwingBias: 0.06,
    lArmAbduct: 0.23,
    lArmAbductSwing: 0.055,
    lElbowBase: -0.26,
    lElbowSwing: 0.16,
    lHandPitchAmp: 0.14,
    lHandZBias: 0.08,
    rArmSwingAmp: 0.32,
    rArmSwingBias: -0.04,
    rArmAbduct: 0.21,
    rArmAbductSwing: 0.05,
    rElbowBase: -0.34,
    rElbowSwing: 0.16,
    rHandPitchAmp: 0.14,
    rHandZBias: 0.08,
    stumbleWobble: 0.55,
  },
  run: PRESET_FATMAN.run,
});

export const NPC_ANIM_PRESETS: Record<NpcAnimPresetId, NpcAnimPreset> = {
  man: PRESET_MAN,
  woman: PRESET_WOMAN,
  sexywoman: PRESET_SEXYWOMAN,
  busywoman: PRESET_BUSYWOMAN,
  gang1: PRESET_GANG1,
  gang2: PRESET_GANG2,
  vagos: PRESET_VAGOS,
  mafia: PRESET_MAFIA,
  cop: PRESET_COP,
  swat: PRESET_SWAT,
  jogger: PRESET_JOGGER,
  oldman: PRESET_OLDMAN,
  fatman: PRESET_FATMAN,
  drunkman: PRESET_DRUNKMAN,
};

export const NPC_ANIM_PRESET_LIST: readonly NpcAnimPreset[] = Object.values(NPC_ANIM_PRESETS);

export const NPC_ANIM_PRESET_IDS: readonly NpcAnimPresetId[] = [
  'man',
  'woman',
  'sexywoman',
  'busywoman',
  'gang1',
  'gang2',
  'vagos',
  'mafia',
  'cop',
  'swat',
  'jogger',
  'oldman',
  'fatman',
  'drunkman',
];

export function isValidAnimPresetId(id: string | undefined | null): id is NpcAnimPresetId {
  return typeof id === 'string' && id in NPC_ANIM_PRESETS;
}

/**
 * Picks an authentic GTA PS2 animation preset for a generated NPC based on
 * archetype, gang faction, outfit style, and deterministic seed.
 */
export function selectAnimPresetForNpc(
  archetype: NpcArchetype,
  gangFaction: GangFaction | null,
  seed: number,
  topStyle?: string,
  bottomStyle?: string
): NpcAnimPresetId {
  const roll = Math.abs(Math.imul(Math.floor(seed) + 17, 2654435761)) % 100;

  if (archetype === 'woman') {
    if (bottomStyle === 'skirt_pencil' || bottomStyle === 'skirt_pleated') {
      return roll < 58 ? 'sexywoman' : 'woman';
    }
    if (topStyle === 'hoodie' || bottomStyle === 'track_pants') {
      return roll < 52 ? 'busywoman' : 'woman';
    }
    return roll < 38 ? 'sexywoman' : roll < 70 ? 'woman' : 'busywoman';
  }

  if (archetype === 'gangster') {
    if (gangFaction === 'grove') return 'gang1';
    if (gangFaction === 'ballas') return 'gang2';
    if (gangFaction === 'vagos') return 'vagos';
    if (gangFaction === 'mafia') return 'mafia';
    return roll < 50 ? 'gang1' : 'gang2';
  }

  if (roll < 24) return 'man';
  if (roll < 42) return 'jogger';
  if (roll < 56) return 'cop';
  if (roll < 68) return 'oldman';
  if (roll < 80) return 'fatman';
  if (roll < 90) return 'swat';
  return 'drunkman';
}

/**
 * Computes the EXACT gait phase increment (in radians) for a given ground speed
 * so the planted stance foot sweeps backward at the exact same speed as the floor
 * (ZERO slow-motion ice-skating / gliding at ANY walk, jog, or sprint speed!).
 */
export function computePhaseDelta(
  presetId: NpcAnimPresetId | undefined | null,
  speed: number,
  dt: number,
  heightScale = 1
): number {
  const absSpeed = Math.abs(speed);
  if (absSpeed < 0.04 || dt <= 0) return 0;
  const preset = isValidAnimPresetId(presetId) ? NPC_ANIM_PRESETS[presetId] : PRESET_MAN;
  const runWeight = smoothstep(2.4, 4.4, absSpeed);
  const baseStride =
    preset.walkCycleMeters + (preset.runCycleMeters - preset.walkCycleMeters) * runWeight;
  const scaledStride = Math.max(0.45, baseStride * Math.max(0.75, heightScale));
  const sign = speed < 0 ? -1 : 1;
  return (absSpeed / scaledStride) * Math.PI * 2 * dt * sign;
}

// Reusable scratch poses to avoid per-frame allocations inside the 60fps tick loop
const _idleScratch: JointPose = { ...NEUTRAL_POSE };
const _walkScratch: JointPose = { ...NEUTRAL_POSE };
const _runScratch: JointPose = { ...NEUTRAL_POSE };
const _blendScratch: JointPose = { ...NEUTRAL_POSE };

/**
 * Evaluates a complete expressive 41-channel skeletal pose with exact 2-bone
 * leg IK and floor-locked shoe contact at y = 0.000.
 */
export function evaluateNpcAnimPreset(
  presetId: NpcAnimPresetId | undefined | null,
  speed: number,
  phaseRad: number,
  turnRate: number,
  idleTime: number,
  outPose?: JointPose,
  soleDrop = RIG_SOLE_DROP_DEFAULT
): JointPose {
  const preset = isValidAnimPresetId(presetId) ? NPC_ANIM_PRESETS[presetId] : PRESET_MAN;
  const target = outPose ?? { ...NEUTRAL_POSE };

  const absSpeed = Math.abs(speed);
  const moveWeight = smoothstep(0.06, 0.72, absSpeed);
  const runWeight = smoothstep(2.4, 4.4, absSpeed);

  const normPhase = phaseRad / (Math.PI * 2);

  // 1. Sample Idle cycle + organic breath & glance overlays (ground-locked!)
  const idleCycleU = idleTime * preset.idle.shiftRate;
  samplePeriodicFrames(preset.idle.frames, idleCycleU, _idleScratch);
  const breath = Math.sin(idleTime * preset.idle.breathRate);
  const breathLag = Math.sin(idleTime * preset.idle.breathRate - 0.55);
  const glance = Math.sin(idleTime * preset.idle.glanceRate);
  _idleScratch.spinePitch += breath * preset.idle.breathAmp * 0.42;
  _idleScratch.chestPitch += breathLag * preset.idle.breathAmp * 0.5;
  _idleScratch.headPitch += -breathLag * preset.idle.breathAmp * 0.25 + Math.sin(idleTime * 1.1) * 0.012;
  _idleScratch.headYaw += glance * preset.idle.glanceAmp;
  _idleScratch.lShZ += Math.max(0, breath) * preset.idle.breathAmp * 0.35;
  _idleScratch.rShZ -= Math.max(0, breath) * preset.idle.breathAmp * 0.35;
  groundPoseToFloor(_idleScratch, preset.isFemale, soleDrop, 0);

  // 2. Sample IK-grounded Walk & Run cycles
  sampleGroundedGait(preset.walk, normPhase, soleDrop, _walkScratch);
  sampleGroundedGait(preset.run, normPhase, soleDrop, _runScratch);

  // 3. Blend Walk <-> Run, then Idle <-> Locomotion
  lerpPose(_walkScratch, _runScratch, runWeight, _blendScratch);
  lerpPose(_idleScratch, _blendScratch, moveWeight, target);

  // 4. Subtle speed-scaled turn banking & look-into-turn head tracking
  const speedBank = clamp01(absSpeed / 5.5);
  const clampedTurn = clamp(turnRate, -2.0, 2.0);
  const spineBank = -clamp(clampedTurn * 0.032, -0.075, 0.075) * speedBank * preset.turnBankScale;
  target.spineRoll += spineBank;
  target.chestRoll += spineBank * 0.4;
  target.headYaw += clamp(clampedTurn * 0.08, -0.22, 0.22) * preset.turnBankScale;
  target.headRoll -= spineBank * 0.45;

  // 5. Final exact floor lock on blended pose (unless airborne in run flight!)
  const runFlightMin =
    runWeight > 0.35 && moveWeight > 0.6
      ? Math.max(0, computeFootContacts(_runScratch, preset.isFemale, soleDrop).minY) * runWeight
      : 0;
  groundPoseToFloor(target, preset.isFemale, soleDrop, runFlightMin);

  return target;
}

export interface RigJointTargets {
  isFemale?: boolean;
  soleDrop?: number;
  pelvis: { position: { x: number; y: number; z: number }; rotation: { x: number; y: number; z: number; order?: string } };
  spine: { rotation: { x: number; y: number; z: number; order?: string } };
  chest: { rotation: { x: number; y: number; z: number; order?: string } };
  head: { rotation: { x: number; y: number; z: number; order?: string } };
  leftHip: { rotation: { x: number; y: number; z: number; order?: string } };
  leftKnee: { rotation: { x: number; y: number; z: number } };
  leftAnkle: { rotation: { x: number; y: number; z: number } };
  rightHip: { rotation: { x: number; y: number; z: number; order?: string } };
  rightKnee: { rotation: { x: number; y: number; z: number } };
  rightAnkle: { rotation: { x: number; y: number; z: number } };
  leftShoulder: { rotation: { x: number; y: number; z: number } };
  leftElbow: { rotation: { x: number; y: number; z: number } };
  leftHand?: { rotation: { x: number; y: number; z: number } };
  rightShoulder: { rotation: { x: number; y: number; z: number } };
  rightElbow: { rotation: { x: number; y: number; z: number } };
  rightHand?: { rotation: { x: number; y: number; z: number } };
}

export function applyJointPoseToRig(rig: RigJointTargets, p: JointPose): number {
  rig.pelvis.rotation.order = 'YXZ';
  rig.spine.rotation.order = 'YXZ';
  rig.chest.rotation.order = 'YXZ';
  rig.head.rotation.order = 'YXZ';
  rig.leftHip.rotation.order = 'YXZ';
  rig.rightHip.rotation.order = 'YXZ';

  rig.pelvis.position.x = p.pelvisX;
  rig.pelvis.position.y = p.pelvisY;
  rig.pelvis.position.z = p.pelvisZ;
  rig.pelvis.rotation.x = p.pelvisPitch;
  rig.pelvis.rotation.y = p.pelvisYaw;
  rig.pelvis.rotation.z = p.pelvisRoll;

  rig.spine.rotation.x = p.spinePitch;
  rig.spine.rotation.y = p.spineYaw;
  rig.spine.rotation.z = p.spineRoll;

  rig.chest.rotation.x = p.chestPitch;
  rig.chest.rotation.y = p.chestYaw;
  rig.chest.rotation.z = p.chestRoll;

  rig.head.rotation.x = p.headPitch;
  rig.head.rotation.y = p.headYaw;
  rig.head.rotation.z = p.headRoll;

  rig.leftHip.rotation.x = p.lHipX;
  rig.leftHip.rotation.y = p.lHipY;
  rig.leftHip.rotation.z = p.lHipZ;
  rig.leftKnee.rotation.x = p.lKneeX;
  rig.leftKnee.rotation.y = 0;
  rig.leftKnee.rotation.z = 0;
  rig.leftAnkle.rotation.x = p.lAnkleX;
  rig.leftAnkle.rotation.y = 0;
  rig.leftAnkle.rotation.z = 0;

  rig.rightHip.rotation.x = p.rHipX;
  rig.rightHip.rotation.y = p.rHipY;
  rig.rightHip.rotation.z = p.rHipZ;
  rig.rightKnee.rotation.x = p.rKneeX;
  rig.rightKnee.rotation.y = 0;
  rig.rightKnee.rotation.z = 0;
  rig.rightAnkle.rotation.x = p.rAnkleX;
  rig.rightAnkle.rotation.y = 0;
  rig.rightAnkle.rotation.z = 0;

  rig.leftShoulder.rotation.x = p.lShX;
  rig.leftShoulder.rotation.y = p.lShY;
  rig.leftShoulder.rotation.z = p.lShZ;
  rig.leftElbow.rotation.x = p.lElbX;
  rig.leftElbow.rotation.y = p.lElbY;
  rig.leftElbow.rotation.z = p.lElbZ;
  if (rig.leftHand) {
    rig.leftHand.rotation.x = p.lHandX;
    rig.leftHand.rotation.y = 0;
    rig.leftHand.rotation.z = p.lHandZ;
  }

  rig.rightShoulder.rotation.x = p.rShX;
  rig.rightShoulder.rotation.y = p.rShY;
  rig.rightShoulder.rotation.z = p.rShZ;
  rig.rightElbow.rotation.x = p.rElbX;
  rig.rightElbow.rotation.y = p.rElbY;
  rig.rightElbow.rotation.z = p.rElbZ;
  if (rig.rightHand) {
    rig.rightHand.rotation.x = p.rHandX;
    rig.rightHand.rotation.y = 0;
    rig.rightHand.rotation.z = p.rHandZ;
  }

  return p.pelvisY - RIG_NEUTRAL_PELVIS_Y;
}
