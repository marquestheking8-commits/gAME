/**
 * Pure TypeScript C1-continuous, IK-driven reload pose & phase evaluators for:
 *   - `colt45` (Single 9mm Pistol)
 *   - `dual_colt45` (Dual 9mm Pistols — staggered tactical hip-pouch reload)
 *   - `micro_uzi` (Single Micro SMG)
 *   - `dual_micro_uzi` (Dual Micro SMGs — staggered hip-pouch reload)
 *   - `tec9` (TEC-9 forward-magwell & side-bolt reload)
 *   - `mac10` (MAC-10 grip-magwell & top-bolt reload)
 *   - `mp5` (HK MP5 lock-back -> mag swap -> iconic downward HK slap)
 *   - `sawnoff` (Double-barrel break-action open -> shell feed -> snap shut)
 *
 * Kept free of Three.js/DOM dependencies so every phase boundary, IK path,
 * and continuity invariant can be unit-tested via `node:test`.
 */

import type { Vec3Tuple } from './longGunAnim';

export type HandgunSmgReloadId =
  | 'colt45'
  | 'dual_colt45'
  | 'micro_uzi'
  | 'dual_micro_uzi'
  | 'tec9'
  | 'mac10'
  | 'mp5'
  | 'sawnoff';

export type LeftHandIkSpace =
  | 'none'
  | 'chest'
  | 'weapon'
  | 'weapon_mag'
  | 'weapon_prop_align'
  | 'charging'
  | 'barrel_hinge';

export interface LeftHandTargetSpec {
  /** Blend weight of analytical palm IK (0 = use Euler idle/aim pose, 1 = full IK lock) */
  ikBlend: number;
  /** From-anchor space & local point */
  fromSpace: LeftHandIkSpace;
  fromLocal: Vec3Tuple;
  /** To-anchor space & local point */
  toSpace: LeftHandIkSpace;
  toLocal: Vec3Tuple;
  /** Smooth 0..1 interpolation between fromLocal and toLocal */
  segmentT: number;
  /** Desired left-hand Euler offset relative to chest or weapon/mag frame */
  handLocalEuler: Vec3Tuple;
  /** Whether handLocalEuler is relative to chest ('chest'), weapon ('weapon'), or mag ('mag') */
  handEulerFrame: 'chest' | 'weapon' | 'mag' | 'hinge';
  /** Outward elbow pole vector in chest space */
  elbowPole: Vec3Tuple;
  /** True when fresh magazine/shells should align prop origin cleanly to magwell/breech */
  alignFreshProp: boolean;
}

export interface SingleWeaponReloadSample {
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  chestPitchDelta: number;
  chestYawDelta: number;
  headPitchDelta: number;
  wepPosOffset: Vec3Tuple;
  wepRotOffset: Vec3Tuple;
  magVisible: boolean;
  magDropSlide: number; // 0 = seated, 1 = slid clear downward
  magTapOffset: number; // upward seating bump
  shouldDropOldMag: boolean;
  freshPropVisible: boolean;
  slideOrBoltPull: number; // 0 = closed, 1 = full back
  chargingLockRot: number; // MP5 cocking notch lock angle (rad)
  slideStopAngle: number; // Colt45 slide stop lever
  hammerAngle: number;
  hingeOpenRad: number; // Sawnoff break angle
  openingLeverRad: number; // Sawnoff top lever
  leftHand: LeftHandTargetSpec;
}

export interface DualWeaponReloadSample {
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  leftShoulderRot: Vec3Tuple;
  leftElbowRot: Vec3Tuple;
  chestPitchDelta: number;
  chestYawDelta: number;
  spinePitchDelta: number;
  spineYawDelta: number;
  rightWepPosOffset: Vec3Tuple;
  rightWepRotOffset: Vec3Tuple;
  leftWepPosOffset: Vec3Tuple;
  leftWepRotOffset: Vec3Tuple;
  rightMagVisible: boolean;
  leftMagVisible: boolean;
  rightMagDropSlide: number;
  leftMagDropSlide: number;
  shouldDropMags: boolean;
  rightSlideOrBoltBack: number;
  leftSlideOrBoltBack: number;
  rightSlideStopAngle: number;
  leftSlideStopAngle: number;
  hammerAngle: number;
  /** Always false for dual wield — left hand holds a second gun, never a phantom extra mag */
  showPhantomLeftProp: false;
}

export interface Mp5ReloadSample {
  wepPos: Vec3Tuple;
  wepRot: Vec3Tuple;
  chestPitchDelta: number;
  chestYawDelta: number;
  headPitchDelta: number;
  chargingPull: number; // 0 = forward battery, 1 = locked back
  chargingLockRot: number; // 0 = unlocked, 0.34 = hooked in notch
  magVisible: boolean;
  magSlideY: number; // downward extraction distance in meters
  magRockPitch: number; // forward rock angle on removal/insertion
  shouldDropOldMag: boolean;
  freshMagVisible: boolean;
  leftHand: LeftHandTargetSpec;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function seg(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  return smooth01((p - start) / (end - start));
}

function bell(p: number, start: number, end: number): number {
  if (p <= start || p >= end || end <= start) return 0;
  return Math.sin(((p - start) / (end - start)) * Math.PI);
}

// ============================================================================
// 1. SINGLE PISTOL (`colt45`) RELOAD — Full IK Belt -> Magwell -> Slide Rack
// ============================================================================
export function sampleColt45Reload(
  progress: number,
  slideLockedOpen: boolean
): SingleWeaponReloadSample {
  const p = clamp(progress, 0, 1);

  // Smooth overall envelope: raise into chest inspection (0..0.16), hold through 0.85, lower back (0.85..1.0)
  const inspectEnv = seg(p, 0, 0.16) * (1 - seg(p, 0.85, 1.0));
  const seatBump = bell(p, 0.49, 0.59);
  const rackPull = seg(p, 0.62, 0.75);
  const rackRelease = seg(p, 0.75, 0.83);
  const slidePullBack = rackPull * (1 - rackRelease);
  const snapImpulse = bell(p, 0.76, 0.85);

  const rightShoulderRot: Vec3Tuple = [
    lerp(-1.44, -0.88, inspectEnv) - 0.045 * seatBump + 0.03 * snapImpulse,
    lerp(0, -0.42, inspectEnv),
    lerp(-0.06, 0.22, inspectEnv),
  ];
  const rightElbowRot: Vec3Tuple = [
    lerp(-0.14, -1.26, inspectEnv) - 0.06 * seatBump - 0.05 * slidePullBack,
    lerp(0, 0.28, inspectEnv),
    0,
  ];

  // Weapon cant: ~32 deg inboard for clear 3rd-person silhouette, pitching subtly upward during mag insert
  const inwardCant = (32 * Math.PI) / 180;
  const wepPosOffset: Vec3Tuple = [
    0,
    -0.01 * seatBump,
    0.012 * seatBump - 0.014 * slidePullBack + 0.012 * snapImpulse,
  ];
  const wepRotOffset: Vec3Tuple = [
    -0.11 * inspectEnv - 0.06 * seatBump + 0.05 * snapImpulse,
    inwardCant * inspectEnv,
    0,
  ];

  // Mag drop & insertion timing
  const magSlide = seg(p, 0.07, 0.19);
  const shouldDropOldMag = p >= 0.17;
  const magSeated = p >= 0.52;
  const freshPropVisible = p >= 0.22 && !magSeated;
  const startSlide = slideLockedOpen ? 1 : 0;
  const currentSlide = Math.max(
    startSlide * (1 - rackPull),
    slidePullBack
  );
  const slideStopAngle = (slideLockedOpen ? 0.24 : 0) * (1 - seg(p, 0.65, 0.76));

  // Left-hand IK path
  const beltPos: Vec3Tuple = [0.21, -0.05, 0.14];
  const magApproachLocal: Vec3Tuple = [0, -0.225, -0.065]; // cleanly below pistol grip along grip axis
  const magSeatedLocal: Vec3Tuple = [0, -0.106, -0.038]; // exact colt45Rig.magGroup origin
  const slideRestLocal: Vec3Tuple = [-0.014, 0.044, -0.015];
  const slideBackLocal: Vec3Tuple = [-0.014, 0.044, -0.064];
  const restArmChest: Vec3Tuple = [0.24, -0.22, 0.22];

  let leftHand: LeftHandTargetSpec;
  if (p < 0.25) {
    // Reach smoothly from rest pose down to left belt mag pouch
    leftHand = {
      ikBlend: seg(p, 0, 0.12),
      fromSpace: 'chest',
      fromLocal: restArmChest,
      toSpace: 'chest',
      toLocal: beltPos,
      segmentT: seg(p, 0.03, 0.23),
      handLocalEuler: [-0.25, 0.18, -0.55],
      handEulerFrame: 'chest',
      elbowPole: [0.35, -0.92, -0.22],
      alignFreshProp: false,
    };
  } else if (p < 0.4) {
    // Carry fresh mag from belt pouch up to coaxial entry directly beneath the pistol grip
    leftHand = {
      ikBlend: 1,
      fromSpace: 'chest',
      fromLocal: beltPos,
      toSpace: 'weapon',
      toLocal: magApproachLocal,
      segmentT: seg(p, 0.25, 0.4),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.34, -0.92, -0.16],
      alignFreshProp: true,
    };
  } else if (p < 0.56) {
    // Drive fresh mag smoothly straight up along the pistol grip angle into magwell + tap
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: magApproachLocal,
      toSpace: 'weapon',
      toLocal: magSeatedLocal,
      segmentT: seg(p, 0.4, 0.52),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.32, -0.93, -0.14],
      alignFreshProp: true,
    };
  } else if (p < 0.65) {
    // Slide left hand up from baseplate to pinch top/rear slide serrations
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: magSeatedLocal,
      toSpace: 'weapon',
      toLocal: slideRestLocal,
      segmentT: seg(p, 0.56, 0.65),
      handLocalEuler: [-0.45, 0.12, -1.28],
      handEulerFrame: 'weapon',
      elbowPole: [0.38, -0.88, -0.12],
      alignFreshProp: false,
    };
  } else if (p < 0.84) {
    // Rack slide straight backward then release cleanly
    const t = p < 0.75 ? rackPull : 1 - rackRelease;
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: slideRestLocal,
      toSpace: 'weapon',
      toLocal: slideBackLocal,
      segmentT: t,
      handLocalEuler: [-0.48, 0.15, -1.32],
      handEulerFrame: 'weapon',
      elbowPole: [0.42, -0.85, -0.18],
      alignFreshProp: false,
    };
  } else {
    // Smooth recover back to rest arm (blend ikBlend 1 -> 0 cleanly)
    leftHand = {
      ikBlend: 1 - seg(p, 0.86, 0.99),
      fromSpace: 'weapon',
      fromLocal: slideRestLocal,
      toSpace: 'chest',
      toLocal: restArmChest,
      segmentT: seg(p, 0.84, 0.98),
      handLocalEuler: [-0.25, 0.1, -0.5],
      handEulerFrame: 'chest',
      elbowPole: [0.35, -0.92, -0.2],
      alignFreshProp: false,
    };
  }

  return {
    rightShoulderRot,
    rightElbowRot,
    chestPitchDelta: 0.04 * inspectEnv - 0.025 * seatBump,
    chestYawDelta: 0.12 * inspectEnv - 0.04 * slidePullBack,
    headPitchDelta: 0.14 * inspectEnv,
    wepPosOffset,
    wepRotOffset,
    magVisible: !shouldDropOldMag || magSeated,
    magDropSlide: magSlide,
    magTapOffset: 0.004 * seatBump,
    shouldDropOldMag,
    freshPropVisible,
    slideOrBoltPull: currentSlide,
    chargingLockRot: 0,
    slideStopAngle,
    hammerAngle: -0.58 * (1 - seg(p, 0.84, 1.0)),
    hingeOpenRad: 0,
    openingLeverRad: 0,
    leftHand,
  };
}

// ============================================================================
// 2. DUAL PISTOLS (`dual_colt45`) & DUAL MICRO UZIS (`dual_micro_uzi`)
//    Asymmetric staggered belt-pouch slam — zero phantom extra mags!
// ============================================================================
export function sampleDualWeaponReload(
  weapon: 'dual_colt45' | 'dual_micro_uzi',
  progress: number,
  rightSlideLocked = false,
  leftSlideLocked = false
): DualWeaponReloadSample {
  const p = clamp(progress, 0, 1);
  const isPistol = weapon === 'dual_colt45';

  // Phase envelopes:
  // 0.00..0.22: Cross-cant inward across chest & drop empty mags
  // 0.20..0.46: Right arm dips to right hip pouch & slams fresh mag home (tap at 0.42)
  // 0.28..0.58: Left arm dips staggered to left hip pouch & slams fresh mag home (tap at 0.54)
  // 0.58..0.84: Staggered slide/bolt rack flick (Left 0.60..0.72, Right 0.70..0.82)
  // 0.84..1.00: Smooth C1 return to dual firing stance (-1.46)
  const cantEnv = seg(p, 0, 0.18) * (1 - seg(p, 0.82, 0.99));
  const rDip = bell(p, 0.2, 0.44);
  const lDip = bell(p, 0.28, 0.56);
  const rTap = bell(p, 0.39, 0.47);
  const lTap = bell(p, 0.51, 0.59);
  const lSnap = bell(p, 0.6, 0.72);
  const rSnap = bell(p, 0.7, 0.82);

  const magDropSlide = seg(p, 0.07, 0.19);
  const shouldDropMags = p >= 0.16;
  const rMagSeated = p >= 0.41;
  const lMagSeated = p >= 0.53;

  const inwardRoll = ((isPistol ? 32 : 30) * Math.PI) / 180;

  // Shoulders blend smoothly from -1.46 aim -> -0.84 chest tuck -> belt dip (-0.18) -> chest -> -1.46 aim
  const rightShoulderRot: Vec3Tuple = [
    lerp(-1.46, -0.84, cantEnv) + 0.66 * rDip - 0.1 * rTap - 0.18 * rSnap,
    lerp(-0.04, -0.36, cantEnv) * (1 - 0.45 * rDip),
    lerp(-0.07, 0.2, cantEnv) - 0.14 * rDip,
  ];
  const rightElbowRot: Vec3Tuple = [
    lerp(-0.12, -1.24, cantEnv) + 0.36 * rDip - 0.12 * rTap - 0.16 * rSnap,
    lerp(0, 0.26, cantEnv),
    0,
  ];

  const leftShoulderRot: Vec3Tuple = [
    lerp(-1.46, -0.84, cantEnv) + 0.66 * lDip - 0.1 * lTap - 0.18 * lSnap,
    lerp(0.04, 0.36, cantEnv) * (1 - 0.45 * lDip),
    lerp(0.07, -0.2, cantEnv) + 0.14 * lDip,
  ];
  const leftElbowRot: Vec3Tuple = [
    lerp(-0.12, -1.24, cantEnv) + 0.36 * lDip - 0.12 * lTap - 0.16 * lSnap,
    lerp(0, -0.26, cantEnv),
    0,
  ];

  // Staggered slide/bolt motion
  const lPullT = seg(p, 0.6, 0.66);
  const lRelT = seg(p, 0.66, 0.72);
  const rPullT = seg(p, 0.7, 0.76);
  const rRelT = seg(p, 0.76, 0.82);

  const lSlide = Math.max(leftSlideLocked ? 1 - lRelT : 0, lPullT * (1 - lRelT));
  const rSlide = Math.max(rightSlideLocked ? 1 - rRelT : 0, rPullT * (1 - rRelT));

  return {
    rightShoulderRot,
    rightElbowRot,
    leftShoulderRot,
    leftElbowRot,
    chestPitchDelta: 0.08 * (rDip + lDip) - 0.03 * (rTap + lTap),
    chestYawDelta: -0.09 * rDip + 0.09 * lDip - 0.05 * lSnap + 0.05 * rSnap,
    spinePitchDelta: 0.06 * (rDip + lDip),
    spineYawDelta: -0.04 * rDip + 0.04 * lDip,
    rightWepPosOffset: [0, -0.008 * rTap, 0.012 * rTap - 0.012 * rSnap],
    rightWepRotOffset: [-0.1 * cantEnv - 0.08 * rTap - 0.12 * rSnap, inwardRoll * cantEnv, 0],
    leftWepPosOffset: [0, -0.008 * lTap, 0.012 * lTap - 0.012 * lSnap],
    leftWepRotOffset: [-0.1 * cantEnv - 0.08 * lTap - 0.12 * lSnap, -inwardRoll * cantEnv, 0],
    rightMagVisible: !shouldDropMags || rMagSeated,
    leftMagVisible: !shouldDropMags || lMagSeated,
    rightMagDropSlide: magDropSlide,
    leftMagDropSlide: magDropSlide,
    shouldDropMags,
    rightSlideOrBoltBack: rSlide,
    leftSlideOrBoltBack: lSlide,
    rightSlideStopAngle: (rightSlideLocked ? 0.24 : 0) * (1 - lRelT) * (1 - rPullT),
    leftSlideStopAngle: (leftSlideLocked ? 0.24 : 0) * (1 - lPullT),
    hammerAngle: -0.58 * (1 - seg(p, 0.84, 1.0)),
    showPhantomLeftProp: false,
  };
}

// ============================================================================
// 3. SINGLE SMGs (`micro_uzi`, `tec9`, `mac10`) — Exact Magwell + Charging IK
// ============================================================================
export function sampleSingleSmgReload(
  weapon: 'micro_uzi' | 'tec9' | 'mac10',
  progress: number
): SingleWeaponReloadSample {
  const p = clamp(progress, 0, 1);

  const inspectEnv = seg(p, 0, 0.16) * (1 - seg(p, 0.85, 1.0));
  const seatBump = bell(p, 0.51, 0.6);
  const rackPull = seg(p, 0.65, 0.76);
  const rackRelease = seg(p, 0.76, 0.84);
  const boltStroke = rackPull * (1 - rackRelease);
  const snapImpulse = bell(p, 0.77, 0.85);

  const rightShoulderRot: Vec3Tuple = [
    lerp(-1.46, -0.84, inspectEnv) - 0.045 * seatBump + 0.03 * snapImpulse,
    lerp(0, -0.44, inspectEnv),
    lerp(-0.05, 0.24, inspectEnv),
  ];
  const rightElbowRot: Vec3Tuple = [
    lerp(-0.11, -1.32, inspectEnv) - 0.06 * seatBump - 0.05 * boltStroke,
    lerp(0, 0.3, inspectEnv),
    0,
  ];

  // Weapon magwell & charging knob coordinates matching exact mesh geometry
  const magSeatedLocal: Vec3Tuple =
    weapon === 'tec9'
      ? [0, -0.028, 0.094]
      : weapon === 'mac10'
        ? [0, -0.1, -0.009]
        : [0, -0.114, 0.002];
  const magApproachLocal: Vec3Tuple =
    weapon === 'tec9'
      ? [0, -0.2, 0.084]
      : weapon === 'mac10'
        ? [0, -0.24, -0.022]
        : [0, -0.25, -0.015];
  const magGrabMidLocal: Vec3Tuple =
    weapon === 'tec9'
      ? [0, -0.135, 0.088]
      : weapon === 'mac10'
        ? [0, -0.18, -0.016]
        : [0, -0.195, -0.01];

  const chargeRestLocal: Vec3Tuple =
    weapon === 'tec9'
      ? [-0.028, 0.036, 0.062]
      : weapon === 'mac10'
        ? [0.006, 0.072, 0.042]
        : [0.006, 0.076, 0.044];
  const chargeBackLocal: Vec3Tuple =
    weapon === 'tec9'
      ? [-0.028, 0.036, -0.002]
      : weapon === 'mac10'
        ? [0.006, 0.072, -0.016]
        : [0.006, 0.076, -0.014];

  const beltPos: Vec3Tuple = [0.22, -0.04, 0.14];
  const restArmChest: Vec3Tuple = [0.24, -0.22, 0.22];

  const magStripT = seg(p, 0.1, 0.21);
  const shouldDropOldMag = p >= 0.19;
  const magSeated = p >= 0.54;
  const freshPropVisible = p >= 0.25 && !magSeated;

  const inwardCant = (34 * Math.PI) / 180;
  let leftHand: LeftHandTargetSpec;

  if (p < 0.14) {
    // Reach cleanly from low-ready to grip the old magazine in its well
    leftHand = {
      ikBlend: seg(p, 0, 0.1),
      fromSpace: 'chest',
      fromLocal: restArmChest,
      toSpace: 'weapon',
      toLocal: magGrabMidLocal,
      segmentT: seg(p, 0, 0.12),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.34, -0.92, -0.16],
      alignFreshProp: false,
    };
  } else if (p < 0.27) {
    // Strip old mag downward then sweep to left belt mag pouch
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: magGrabMidLocal,
      toSpace: 'chest',
      toLocal: beltPos,
      segmentT: seg(p, 0.14, 0.26),
      handLocalEuler: [-0.25, 0.16, -0.6],
      handEulerFrame: 'chest',
      elbowPole: [0.36, -0.92, -0.2],
      alignFreshProp: false,
    };
  } else if (p < 0.42) {
    // Draw fresh mag from belt pouch up to coaxial entry directly beneath magwell
    leftHand = {
      ikBlend: 1,
      fromSpace: 'chest',
      fromLocal: beltPos,
      toSpace: 'weapon',
      toLocal: magApproachLocal,
      segmentT: seg(p, 0.27, 0.41),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.34, -0.92, -0.16],
      alignFreshProp: true,
    };
  } else if (p < 0.57) {
    // Slide fresh mag straight up along the exact magwell axis & heel-tap
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: magApproachLocal,
      toSpace: 'weapon',
      toLocal: magSeatedLocal,
      segmentT: seg(p, 0.42, 0.54),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.32, -0.93, -0.14],
      alignFreshProp: true,
    };
  } else if (p < 0.66) {
    // Transition hand cleanly up to the charging knob (left-side on TEC-9, top on MAC-10/Uzi)
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: magSeatedLocal,
      toSpace: 'weapon',
      toLocal: chargeRestLocal,
      segmentT: seg(p, 0.57, 0.66),
      handLocalEuler: weapon === 'tec9' ? [-0.36, 0.18, -1.18] : [-0.48, 0.14, -1.28],
      handEulerFrame: 'weapon',
      elbowPole: [0.42, -0.84, -0.16],
      alignFreshProp: false,
    };
  } else if (p < 0.85) {
    // Pull charging bolt straight rearward along -Z, then snap forward
    const t = p < 0.76 ? rackPull : 1 - rackRelease;
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: chargeRestLocal,
      toSpace: 'weapon',
      toLocal: chargeBackLocal,
      segmentT: t,
      handLocalEuler: weapon === 'tec9' ? [-0.4, 0.2, -1.22] : [-0.52, 0.16, -1.32],
      handEulerFrame: 'weapon',
      elbowPole: [0.45, -0.82, -0.2],
      alignFreshProp: false,
    };
  } else {
    // Smooth blend back to low-ready arm
    leftHand = {
      ikBlend: 1 - seg(p, 0.87, 0.99),
      fromSpace: 'weapon',
      fromLocal: chargeRestLocal,
      toSpace: 'chest',
      toLocal: restArmChest,
      segmentT: seg(p, 0.85, 0.98),
      handLocalEuler: [-0.25, 0.1, -0.5],
      handEulerFrame: 'chest',
      elbowPole: [0.35, -0.92, -0.2],
      alignFreshProp: false,
    };
  }

  return {
    rightShoulderRot,
    rightElbowRot,
    chestPitchDelta: 0.04 * inspectEnv - 0.025 * seatBump,
    chestYawDelta: 0.13 * inspectEnv - 0.045 * boltStroke,
    headPitchDelta: 0.14 * inspectEnv,
    wepPosOffset: [
      0,
      -0.01 * seatBump,
      0.012 * seatBump - 0.014 * boltStroke + 0.012 * snapImpulse,
    ],
    wepRotOffset: [-0.1 * inspectEnv - 0.05 * seatBump + 0.04 * snapImpulse, inwardCant * inspectEnv, 0],
    magVisible: !shouldDropOldMag || magSeated,
    magDropSlide: magStripT,
    magTapOffset: 0.004 * seatBump,
    shouldDropOldMag,
    freshPropVisible,
    slideOrBoltPull: boltStroke,
    chargingLockRot: 0,
    slideStopAngle: 0,
    hammerAngle: 0,
    hingeOpenRad: 0,
    openingLeverRad: 0,
    leftHand,
  };
}

// ============================================================================
// 4. HK MP5 (`mp5`) RELOAD — Cocking Lock -> Mag Swap -> Iconic HK Slap!
// ============================================================================
export function sampleMp5Reload(progress: number): Mp5ReloadSample {
  const p = clamp(progress, 0, 1);

  const inspectEnv = seg(p, 0, 0.18) * (1 - seg(p, 0.85, 1.0));
  const seatBump = bell(p, 0.56, 0.65);
  const slapChop = bell(p, 0.72, 0.83);

  // Pull & hook charging handle into notch during 0.08..0.22; slam home on slap at 0.76..0.81
  const lockPull = seg(p, 0.08, 0.18);
  const lockHook = seg(p, 0.16, 0.22);
  const slapRelease = seg(p, 0.75, 0.81);
  const chargingPull = lockPull * (1 - slapRelease);
  const chargingLockRot = 0.34 * lockHook * (1 - slapRelease);

  // Magazine drop & insertion
  const magExtractT = seg(p, 0.28, 0.39);
  const shouldDropOldMag = p >= 0.37;
  const magSeated = p >= 0.59;
  const freshMagVisible = p >= 0.42 && !magSeated;

  // MP5 root pose in chest frame: transitions cleanly from aim/combat anchor (-0.118, 0.449, 0.364)
  // to slightly cased-left chest work pose (-0.045, 0.405, 0.255) so silhouette pops!
  const aimAnchorPos: Vec3Tuple = [-0.118, 0.449, 0.364];
  const workAnchorPos: Vec3Tuple = [-0.045, 0.405, 0.255];

  const wepPos: Vec3Tuple = [
    lerp(aimAnchorPos[0], workAnchorPos[0], inspectEnv),
    lerp(aimAnchorPos[1], workAnchorPos[1], inspectEnv) + 0.012 * seatBump - 0.018 * slapChop,
    lerp(aimAnchorPos[2], workAnchorPos[2], inspectEnv) - 0.008 * chargingPull * 0.4 + 0.012 * slapChop,
  ];
  const wepRot: Vec3Tuple = [
    0.09 * inspectEnv - 0.05 * seatBump + 0.09 * slapChop,
    0.34 * inspectEnv,
    -0.36 * inspectEnv - 0.06 * slapChop,
  ];

  // Key MP5 weapon-space targets
  const handguardLocal: Vec3Tuple = [0, 0.002, 0.256];
  const handleBackLocal: Vec3Tuple = [0.022, 0.062, 0.168];
  const handleSlapAboveLocal: Vec3Tuple = [0.028, 0.135, 0.175]; // raised palm poised for HK chop
  const handleSlapDownLocal: Vec3Tuple = [0.02, 0.032, 0.168]; // chops sharply downward past cocking tube!
  const magApproachLocal: Vec3Tuple = [0, -0.145, 0.132];
  const magSeatedLocal: Vec3Tuple = [0, -0.004, 0.104];
  const beltPos: Vec3Tuple = [0.22, -0.04, 0.14];

  let leftHand: LeftHandTargetSpec;
  if (p < 0.12) {
    // Move left hand cleanly from forend handguard up to cocking handle
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: handguardLocal,
      toSpace: 'weapon',
      toLocal: [0.02, 0.058, 0.255],
      segmentT: seg(p, 0, 0.12),
      handLocalEuler: [-0.42, 0.18, -1.22],
      handEulerFrame: 'weapon',
      elbowPole: [0.28, -0.92, -0.12],
      alignFreshProp: false,
    };
  } else if (p < 0.23) {
    // Pull cocking handle straight back and lock upward into HK notch
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: [0.02, 0.058, 0.255],
      toSpace: 'weapon',
      toLocal: handleBackLocal,
      segmentT: seg(p, 0.12, 0.21),
      handLocalEuler: [-0.45, 0.22, -1.1],
      handEulerFrame: 'weapon',
      elbowPole: [0.3, -0.9, -0.14],
      alignFreshProp: false,
    };
  } else if (p < 0.43) {
    // Drop to grip curved mag, strip downward, and reach belt pouch for fresh mag
    if (p < 0.34) {
      leftHand = {
        ikBlend: 1,
        fromSpace: 'weapon',
        fromLocal: handleBackLocal,
        toSpace: 'weapon',
        toLocal: [0, -0.11, 0.128],
        segmentT: seg(p, 0.23, 0.32),
        handLocalEuler: [0, 0, 0],
        handEulerFrame: 'mag',
        elbowPole: [0.26, -0.94, -0.12],
        alignFreshProp: false,
      };
    } else {
      leftHand = {
        ikBlend: 1,
        fromSpace: 'weapon',
        fromLocal: [0, -0.11, 0.128],
        toSpace: 'chest',
        toLocal: beltPos,
        segmentT: seg(p, 0.34, 0.43),
        handLocalEuler: [-0.24, 0.15, -0.62],
        handEulerFrame: 'chest',
        elbowPole: [0.34, -0.92, -0.18],
        alignFreshProp: false,
      };
    }
  } else if (p < 0.51) {
    // Bring fresh curved mag from belt pouch up below magwell
    leftHand = {
      ikBlend: 1,
      fromSpace: 'chest',
      fromLocal: beltPos,
      toSpace: 'weapon',
      toLocal: magApproachLocal,
      segmentT: seg(p, 0.43, 0.51),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.3, -0.93, -0.14],
      alignFreshProp: true,
    };
  } else if (p < 0.64) {
    // Drive fresh curved mag cleanly up into magwell + firm upward tap
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: magApproachLocal,
      toSpace: 'weapon',
      toLocal: magSeatedLocal,
      segmentT: seg(p, 0.51, 0.59),
      handLocalEuler: [0, 0, 0],
      handEulerFrame: 'mag',
      elbowPole: [0.26, -0.94, -0.12],
      alignFreshProp: true,
    };
  } else if (p < 0.85) {
    // Raise palm poised high above cocking tube (0.64..0.73), then chop briskly DOWNWARD onto handle (HK slap!)
    if (p < 0.74) {
      leftHand = {
        ikBlend: 1,
        fromSpace: 'weapon',
        fromLocal: magSeatedLocal,
        toSpace: 'weapon',
        toLocal: handleSlapAboveLocal,
        segmentT: seg(p, 0.64, 0.74),
        handLocalEuler: [-0.15, 0.1, -1.55], // open knife-edge/palm poised above!
        handEulerFrame: 'weapon',
        elbowPole: [0.46, -0.78, -0.14],
        alignFreshProp: false,
      };
    } else {
      leftHand = {
        ikBlend: 1,
        fromSpace: 'weapon',
        fromLocal: handleSlapAboveLocal,
        toSpace: 'weapon',
        toLocal: handleSlapDownLocal,
        segmentT: seg(p, 0.74, 0.81),
        handLocalEuler: [0.1, 0.15, -1.52],
        handEulerFrame: 'weapon',
        elbowPole: [0.42, -0.84, -0.14],
        alignFreshProp: false,
      };
    }
  } else {
    // Glide smoothly back onto the forend handguard socket!
    leftHand = {
      ikBlend: 1,
      fromSpace: 'weapon',
      fromLocal: handleSlapDownLocal,
      toSpace: 'weapon',
      toLocal: handguardLocal,
      segmentT: seg(p, 0.85, 0.97),
      handLocalEuler: [-0.28, 0.2, -1.28],
      handEulerFrame: 'weapon',
      elbowPole: [0.24, -0.94, -0.14],
      alignFreshProp: false,
    };
  }

  return {
    wepPos,
    wepRot,
    chestPitchDelta: 0.04 * inspectEnv + 0.025 * slapChop,
    chestYawDelta: 0.06 * inspectEnv - 0.03 * slapChop,
    headPitchDelta: 0.14 * inspectEnv,
    chargingPull,
    chargingLockRot,
    magVisible: !shouldDropOldMag || magSeated,
    magSlideY: magExtractT * 0.18,
    magRockPitch: !magSeated ? 0.16 * magExtractT : 0,
    shouldDropOldMag,
    freshMagVisible,
    leftHand,
  };
}

// ============================================================================
// 5. SAWN-OFF DOUBLE BARREL (`sawnoff`) — Break Open -> Feed Shells -> Snap Shut
// ============================================================================
export function sampleSawnoffReload(progress: number): SingleWeaponReloadSample {
  const p = clamp(progress, 0, 1);

  const inspectEnv = seg(p, 0, 0.18) * (1 - seg(p, 0.85, 1.0));
  const openBreak = seg(p, 0.09, 0.26);
  const snapClose = seg(p, 0.72, 0.82);
  const breakOpenNorm = openBreak * (1 - snapClose);
  const snapWristFlick = bell(p, 0.75, 0.86);

  const BREAK_OPEN_RAD = (47 * Math.PI) / 180; // big readable break-action silhouette!
  const hingeOpenRad = BREAK_OPEN_RAD * breakOpenNorm;
  const openingLeverRad = -0.52 * bell(p, 0.04, 0.24) - 0.24 * breakOpenNorm * (1 - seg(p, 0.7, 0.82));

  const rightShoulderRot: Vec3Tuple = [
    lerp(-1.42, -0.84, inspectEnv) - 0.16 * snapWristFlick,
    lerp(0, -0.4, inspectEnv),
    lerp(-0.06, 0.22, inspectEnv),
  ];
  const rightElbowRot: Vec3Tuple = [
    lerp(-0.14, -1.26, inspectEnv) - 0.12 * snapWristFlick,
    lerp(0, 0.28, inspectEnv),
    0,
  ];

  const inwardCant = (30 * Math.PI) / 180;
  const wepPosOffset: Vec3Tuple = [0, 0.014 * snapWristFlick, 0];
  const wepRotOffset: Vec3Tuple = [
    -0.09 * inspectEnv - 0.22 * snapWristFlick,
    inwardCant * inspectEnv,
    0,
  ];

  const shouldDropOldMag = p >= 0.21; // shells ejected
  const shellsSeated = p >= 0.63;
  const freshPropVisible = p >= 0.34 && !shellsSeated;

  // Barrel hinge local points (in barrelHingeGroup space!)
  const forendLocal: Vec3Tuple = [0, 0.008, 0.1];
  const breechApproachLocal: Vec3Tuple = [0, 0.032, -0.09];
  const breechSeatedLocal: Vec3Tuple = [0, 0.03, -0.008];
  const beltPos: Vec3Tuple = [0.22, -0.04, 0.14];
  const restArmChest: Vec3Tuple = [0.24, -0.22, 0.22];

  let leftHand: LeftHandTargetSpec;
  if (p < 0.26) {
    // Support forend as barrels swing open (hand physically tracks downward with barrelHingeGroup!)
    leftHand = {
      ikBlend: seg(p, 0, 0.11),
      fromSpace: 'chest',
      fromLocal: restArmChest,
      toSpace: 'barrel_hinge',
      toLocal: forendLocal,
      segmentT: seg(p, 0, 0.14),
      handLocalEuler: [-0.3, 0.2, -1.3],
      handEulerFrame: 'hinge',
      elbowPole: [0.34, -0.92, -0.16],
      alignFreshProp: false,
    };
  } else if (p < 0.38) {
    // Reach cleanly to left belt shell pouch
    leftHand = {
      ikBlend: 1,
      fromSpace: 'barrel_hinge',
      fromLocal: forendLocal,
      toSpace: 'chest',
      toLocal: beltPos,
      segmentT: seg(p, 0.26, 0.37),
      handLocalEuler: [-0.25, 0.18, -0.6],
      handEulerFrame: 'chest',
      elbowPole: [0.36, -0.92, -0.2],
      alignFreshProp: false,
    };
  } else if (p < 0.5) {
    // Bring twin red 12ga shells behind the open breech face
    leftHand = {
      ikBlend: 1,
      fromSpace: 'chest',
      fromLocal: beltPos,
      toSpace: 'barrel_hinge',
      toLocal: breechApproachLocal,
      segmentT: seg(p, 0.38, 0.49),
      handLocalEuler: [-0.1, 0.15, -1.35],
      handEulerFrame: 'hinge',
      elbowPole: [0.36, -0.9, -0.18],
      alignFreshProp: true,
    };
  } else if (p < 0.66) {
    // Push twin red shells straight into open chamber bores!
    leftHand = {
      ikBlend: 1,
      fromSpace: 'barrel_hinge',
      fromLocal: breechApproachLocal,
      toSpace: 'barrel_hinge',
      toLocal: breechSeatedLocal,
      segmentT: seg(p, 0.5, 0.63),
      handLocalEuler: [-0.08, 0.12, -1.38],
      handEulerFrame: 'hinge',
      elbowPole: [0.34, -0.91, -0.16],
      alignFreshProp: true,
    };
  } else if (p < 0.85) {
    // Move under forend & flick barrels forcefully upward to lock breech shut!
    leftHand = {
      ikBlend: 1,
      fromSpace: 'barrel_hinge',
      fromLocal: breechSeatedLocal,
      toSpace: 'barrel_hinge',
      toLocal: forendLocal,
      segmentT: seg(p, 0.66, 0.75),
      handLocalEuler: [-0.28, 0.2, -1.3],
      handEulerFrame: 'hinge',
      elbowPole: [0.32, -0.92, -0.14],
      alignFreshProp: false,
    };
  } else {
    // Smooth recover back to rest arm
    leftHand = {
      ikBlend: 1 - seg(p, 0.87, 0.99),
      fromSpace: 'barrel_hinge',
      fromLocal: forendLocal,
      toSpace: 'chest',
      toLocal: restArmChest,
      segmentT: seg(p, 0.85, 0.98),
      handLocalEuler: [-0.25, 0.1, -0.5],
      handEulerFrame: 'chest',
      elbowPole: [0.35, -0.92, -0.2],
      alignFreshProp: false,
    };
  }

  return {
    rightShoulderRot,
    rightElbowRot,
    chestPitchDelta: 0.05 * inspectEnv - 0.04 * snapWristFlick,
    chestYawDelta: 0.13 * inspectEnv,
    headPitchDelta: 0.16 * inspectEnv,
    wepPosOffset,
    wepRotOffset,
    magVisible: !shouldDropOldMag || shellsSeated,
    magDropSlide: openBreak,
    magTapOffset: 0,
    shouldDropOldMag,
    freshPropVisible,
    slideOrBoltPull: 0,
    chargingLockRot: 0,
    slideStopAngle: 0,
    hammerAngle: 0,
    hingeOpenRad,
    openingLeverRad,
    leftHand,
  };
}
