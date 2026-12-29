/**
 * Exact GTA PS2 player movement & locomotion extracted from the classic build
 * (`public/assets/aistudio/game_146a62e0.html`, lines 3028–3079 and 8202–8254).
 *
 * Pure TypeScript (no Three.js / DOM dependencies) returning `JointPose`
 * directly compatible with `applyJointPoseToRig()`.
 */

import type { JointPose } from './npcAnimPresets';

export const LEGACY_PS2_WALK_STYLE_ID = 'ps2_classic' as const;
export const LEGACY_PS2_WALK_STYLE_LABEL = 'Old PS2 Classic (Default)';

export const LEGACY_PS2_AIM_MOVE_SPEED = 3.8;
export const LEGACY_PS2_AIM_STRIDE_FREQ = 2.05;
export const LEGACY_PS2_SLOW_SPEED = 3.6;
export const LEGACY_PS2_RUN_SPEED = 5.8;
export const LEGACY_PS2_SPRINT_SPEED = 8.4;
export const LEGACY_PS2_TURN_RATE_MAX = 2.55;
export const LEGACY_PS2_TURN_SMOOTH = 10;
export const LEGACY_PS2_SPEED_ACCEL = 9;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function wrapLegacyAngleRad(angle: number): number {
  let a = (angle + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

export function computeLegacyPs2MoveSpeed(opts: { sprint: boolean; slow: boolean }): number {
  if (opts.sprint) return LEGACY_PS2_SPRINT_SPEED;
  if (opts.slow) return LEGACY_PS2_SLOW_SPEED;
  return LEGACY_PS2_RUN_SPEED;
}

export function computeLegacyPs2StrideFreq(absSpeed: number): number {
  const gaitNorm = clamp((absSpeed - 3.6) / 4.8, 0, 1);
  return lerp(2.05, 1.48, gaitNorm);
}

/**
 * Advances `walkPhase` using the exact classic PS2 stride curve when moving, and
 * smoothly settles wrapped phase back toward neutral when stopped (preventing
 * multi-turn spinback after long runs while preserving the 1 - dt * 8 settle feel).
 */
export function advanceLegacyPs2WalkPhase(input: {
  currentPhase: number;
  speed: number;
  absSpeed: number;
  dt: number;
  aiming: boolean;
  moving: boolean;
}): number {
  const { currentPhase, speed, absSpeed, dt, aiming, moving } = input;
  if (aiming) {
    if (moving) {
      return currentPhase + absSpeed * dt * LEGACY_PS2_AIM_STRIDE_FREQ;
    }
    return wrapLegacyAngleRad(currentPhase) * Math.max(0, 1 - dt * 8);
  }
  if (absSpeed > 0.05) {
    const strideFreq = computeLegacyPs2StrideFreq(absSpeed);
    return currentPhase + speed * dt * strideFreq;
  }
  return wrapLegacyAngleRad(currentPhase) * Math.max(0, 1 - dt * 8);
}

/**
 * Port of `updatePedLocomotion` from `public/assets/aistudio/game_146a62e0.html`
 * (lines 3028–3079) producing the exact classic PS2 walk/jog/sprint/idle pose.
 */
export function evaluateLegacyPs2Locomotion(
  speed: number,
  phase: number,
  turnRate: number,
  idleTime: number
): JointPose {
  const moveFactor = clamp(speed / 1.8, 0, 1);
  const jogBlend = clamp((speed - 3.4) / 2.4, 0, 1);
  const sprintBlend = clamp((speed - 5.8) / 2.6, 0, 1);
  const breath = Math.sin(idleTime * 2.1);
  const weightShift = Math.sin(idleTime * 1.05);
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const doubleStep = Math.abs(s);

  const hipSwingAmp = lerp(0.44, lerp(0.66, 0.94, sprintBlend), jogBlend) * moveFactor;
  const kneeBendAmp = lerp(0.52, lerp(0.92, 1.38, sprintBlend), jogBlend) * moveFactor;
  const armSwingAmp = lerp(0.42, lerp(0.72, 1.02, sprintBlend), jogBlend) * moveFactor;

  const hipBob =
    moveFactor > 0.05
      ? (doubleStep - 0.5) * lerp(0.03, 0.078, sprintBlend) * moveFactor
      : breath * 8e-3;

  const pelvisY = 0.88 + hipBob;
  const pelvisX = moveFactor > 0.05 ? c * 0.017 * moveFactor : weightShift * 0.012;
  const pelvisPitch = 0;
  const pelvisYaw = s * lerp(0.035, 0.075, sprintBlend) * moveFactor;
  const pelvisRoll = moveFactor > 0.05 ? -c * 0.026 * moveFactor : weightShift * 0.018;

  const basePitch = moveFactor * lerp(0.04, 0.28, jogBlend * 0.5 + sprintBlend * 0.5);
  const speedBankScale = clamp(speed / 6.5, 0, 1);
  const spineRollBank = -clamp(turnRate * 0.042, -0.09, 0.09) * speedBankScale;
  const strideCounterTwist = -s * lerp(0.05, 0.115, sprintBlend) * moveFactor;

  const spinePitch = basePitch * 0.55 + (1 - moveFactor) * (0.012 + breath * 8e-3);
  const spineYaw = strideCounterTwist * 0.45;
  const spineRoll =
    spineRollBank + (moveFactor > 0.05 ? c * 0.018 * moveFactor : -weightShift * 0.012);

  const chestPitch = basePitch * 0.45 + (1 - moveFactor) * (8e-3 + breath * 7e-3);
  const chestYaw = strideCounterTwist * 0.55;
  const chestRoll = spineRollBank * 0.45 + (moveFactor > 0.05 ? c * 0.012 * moveFactor : 0);

  const totalPitch = spinePitch + chestPitch;
  const totalYaw = pelvisYaw + spineYaw + chestYaw;
  const headPitch = -totalPitch * 0.74 + (1 - moveFactor) * Math.sin(idleTime * 1.4) * 0.03;
  const headYaw =
    -totalYaw * 0.65 +
    clamp(turnRate * 0.09, -0.22, 0.22) +
    (1 - moveFactor) * Math.sin(idleTime * 0.7) * 0.1;
  const headRoll = -(spineRoll + chestRoll) * 0.5;

  const lHipX = s * hipSwingAmp;
  const rHipX = -s * hipSwingAmp || 0;
  const leftKneeLift = Math.max(0, -c) * kneeBendAmp + Math.max(0, s) * 0.22 * moveFactor;
  const rightKneeLift = Math.max(0, c) * kneeBendAmp + Math.max(0, -s) * 0.22 * moveFactor;
  const lKneeX = leftKneeLift + (1 - moveFactor) * 0.04;
  const rKneeX = rightKneeLift + (1 - moveFactor) * 0.04;
  const lAnkleX = -lHipX * 0.28 - leftKneeLift * 0.35;
  const rAnkleX = -rHipX * 0.28 - rightKneeLift * 0.35;

  const baseElbowBend =
    (1 - moveFactor) * 0.2 +
    moveFactor * lerp(0.24, 1.44, jogBlend * 0.65 + sprintBlend * 0.35);

  const lShX = -s * armSwingAmp + moveFactor * 0.08 * jogBlend;
  const rShX = s * armSwingAmp + moveFactor * 0.08 * jogBlend;
  const lShZ = 0.09 + (1 - moveFactor) * 0.02;
  const rShZ = -0.09 - (1 - moveFactor) * 0.02;
  const lElbX = -(baseElbowBend + Math.max(0, s) * 0.36 * moveFactor);
  const rElbX = -(baseElbowBend + Math.max(0, -s) * 0.36 * moveFactor);

  return {
    pelvisY,
    pelvisX,
    pelvisZ: 0,
    pelvisPitch,
    pelvisYaw,
    pelvisRoll,
    spinePitch,
    spineYaw,
    spineRoll,
    chestPitch,
    chestYaw,
    chestRoll,
    headPitch,
    headYaw,
    headRoll,
    lHipX,
    lHipY: 0,
    lHipZ: 0,
    lKneeX,
    lAnkleX,
    rHipX,
    rHipY: 0,
    rHipZ: 0,
    rKneeX,
    rAnkleX,
    lShX,
    lShY: 0,
    lShZ,
    lElbX,
    lElbY: 0,
    lElbZ: 0,
    lHandX: 0,
    lHandZ: 0,
    rShX,
    rShY: 0,
    rShZ,
    rElbX,
    rElbY: 0,
    rElbZ: 0,
    rHandX: 0,
    rHandZ: 0,
  };
}
