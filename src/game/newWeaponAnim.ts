/**
 * Frame-by-frame GTA PS2-era (`ped.ifp`, `knife.ifp`, `python.ifp`, `sniper.ifp`, `rocket.ifp`)
 * animation & gameplay math for four new weapons:
 *   1. `knife`    — Combat Bowie Knife (stealth-ready low grip, 3-hit slash/backhand/stab combo)
 *   2. `revolver` — Colt Python .357 Magnum (heavy single-action kick, rotating 6-rd cylinder, swing-out speedloader reload)
 *   3. `sniper`   — Remington 700 / M40 Bolt-Action Rifle (cheek-weld scope aim, bolt lift/pull/push/lock cycle, scope sway)
 *   4. `rpg`      — RPG-7 Rocket Launcher (high shoulder mount, heavy recoil buck, kneel/tilt muzzle reload, blast falloff)
 *
 * Pure TypeScript (no Three.js or DOM dependency) so all kinematics and ballistic
 * helpers are deterministically unit-testable via `node:test`.
 */

import type { Vec3Tuple } from './longGunAnim';

export type NewWeaponId = 'knife' | 'revolver' | 'sniper' | 'rpg';

export const SNIPER_SCALE = 1.04;
export const RPG_SCALE = 1.12;
export const REVOLVER_SCALE = 1.16;
export const KNIFE_SCALE = 1.1;

export const SNIPER_RIGHT_SOCKET_LOCAL: Vec3Tuple = [0, -0.028, -0.01];
export const SNIPER_LEFT_SOCKET_LOCAL: Vec3Tuple = [0, -0.008, 0.28];

export const RPG_RIGHT_SOCKET_LOCAL: Vec3Tuple = [0, -0.072, 0.085];
export const RPG_LEFT_SOCKET_LOCAL: Vec3Tuple = [0, -0.068, 0.275];

export const SNIPER_BOLT_BASE_Z = 0.098;
export const SNIPER_BOLT_BACK_Z = 0.018;

export const RPG_WARHEAD_SEATED_Z = 0.56;
export const RPG_WARHEAD_INSERT_START_Z = 0.98;

export const RPG_BLAST_RADIUS = 10.5;
export const RPG_BASE_DAMAGE = 240;
export const RPG_VEHICLE_DAMAGE = 360;
export const RPG_LAUNCH_SPEED = 42;
export const RPG_MAX_FLIGHT_TIME = 4.5;

export const SNIPER_BASE_FOV = 54;
export const SNIPER_ZOOM_MIN_FOV = 11;
export const SNIPER_ZOOM_MAX_FOV = 22;
export const SNIPER_DEFAULT_ZOOM_FOV = 16;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(a: Vec3Tuple, b: Vec3Tuple, t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function smooth01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

// ============================================================================
// 1. COMBAT KNIFE (`knife`) — 3-Hit Expressive Slash / Backhand / Stab Combo
// ============================================================================

export interface KnifePose {
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  rightHandRot: Vec3Tuple;
  leftShoulderRot: Vec3Tuple;
  leftElbowRot: Vec3Tuple;
  chestYawDelta: number;
  chestPitchDelta: number;
  spineYawDelta: number;
  pelvisDropY: number;
  ribbonOpacity: number;
  hitActive: boolean; // true once swing reaches impact window
  bladeWorldTipBias: number; // 0..1 forward lunge bias
}

export function sampleKnifeAnimation(input: {
  attackProgress: number; // 0 when idle, 0..1 during swing
  isAttacking: boolean;
  comboStep: number; // 0 = forehand slash, 1 = backhand cross, 2 = lunging thrust
  absSpeed: number;
  walkPhase: number;
  clockTime: number;
}): KnifePose {
  const { attackProgress, isAttacking, comboStep, absSpeed, walkPhase, clockTime } = input;
  const breathe = Math.sin(clockTime * 2.2) * 0.03;
  const moveEnv = smooth01(absSpeed / 4.5);

  if (!isAttacking) {
    // Classic GTA San Andreas reverse-canted street knife guard
    const armPump = Math.sin(walkPhase) * 0.22 * moveEnv;
    return {
      rightShoulderRot: [-0.34 + breathe * 0.6 + armPump * 0.4, -0.18, -0.22],
      rightElbowRot: [-0.95 - breathe * 0.5, 0.14, 0],
      rightHandRot: [0.16, 0.12, -0.18],
      leftShoulderRot: [-0.26 - armPump * 0.7, 0.24, 0.2],
      leftElbowRot: [-0.72, -0.12, 0],
      chestYawDelta: -0.12 * (1 - moveEnv * 0.5),
      chestPitchDelta: 0.08 * (1 - moveEnv * 0.3),
      spineYawDelta: -0.06,
      pelvisDropY: -0.015 * (1 - moveEnv * 0.4),
      ribbonOpacity: 0,
      hitActive: false,
      bladeWorldTipBias: 0,
    };
  }

  const p = clamp(attackProgress, 0, 1);
  const step = ((comboStep % 3) + 3) % 3;

  if (step === 0) {
    // Step 0: Fast horizontal forehand slash (right-to-left across torso)
    const wind = smooth01(p / 0.24);
    const snap = smooth01((p - 0.2) / 0.26);
    const rec = smooth01((p - 0.62) / 0.38);
    const rib = p > 0.22 && p < 0.62 ? Math.sin(((p - 0.22) / 0.4) * Math.PI) : 0;

    const rSh: Vec3Tuple = [
      lerp(lerp(-0.4, -1.25, wind), lerp(-1.38, -0.34, rec), snap),
      lerp(lerp(-0.18, -1.05, wind), lerp(0.95, -0.18, rec), snap),
      lerp(lerp(-0.22, -0.78, wind), lerp(0.32, -0.22, rec), snap),
    ];
    const rElb: Vec3Tuple = [
      lerp(lerp(-0.95, -0.68, wind), lerp(-0.18, -0.95, rec), snap),
      0,
      0,
    ];
    const rHand: Vec3Tuple = [
      lerp(0.18, 0.55, snap) * (1 - rec) + 0.16 * rec,
      lerp(-0.2, 0.45, snap) * (1 - rec),
      lerp(-0.45, 0.38, snap) * (1 - rec),
    ];
    return {
      rightShoulderRot: rSh,
      rightElbowRot: rElb,
      rightHandRot: rHand,
      leftShoulderRot: [-0.42 + 0.22 * snap, 0.35, 0.28],
      leftElbowRot: [-0.88, 0, 0],
      chestYawDelta: (-0.32 * wind + 0.56 * snap) * (1 - rec),
      chestPitchDelta: 0.12 * snap * (1 - rec),
      spineYawDelta: (-0.16 * wind + 0.28 * snap) * (1 - rec),
      pelvisDropY: -0.04 * snap * (1 - rec),
      ribbonOpacity: rib * 0.72,
      hitActive: p >= 0.34 && p <= 0.56,
      bladeWorldTipBias: snap * (1 - rec),
    };
  }

  if (step === 1) {
    // Step 1: Whipping backhand diagonal slice (left-to-right upward cross)
    const wind = smooth01(p / 0.22);
    const snap = smooth01((p - 0.18) / 0.28);
    const rec = smooth01((p - 0.62) / 0.38);
    const rib = p > 0.2 && p < 0.6 ? Math.sin(((p - 0.2) / 0.4) * Math.PI) : 0;

    return {
      rightShoulderRot: [
        lerp(lerp(-1.2, -0.78, wind), lerp(-1.55, -0.34, rec), snap),
        lerp(lerp(0.8, 0.96, wind), lerp(-0.98, -0.18, rec), snap),
        lerp(lerp(0.32, 0.55, wind), lerp(-0.68, -0.22, rec), snap),
      ],
      rightElbowRot: [lerp(lerp(-0.4, -0.82, wind), lerp(-0.2, -0.95, rec), snap), 0, 0],
      rightHandRot: [
        lerp(0.35, -0.25, snap) * (1 - rec) + 0.16 * rec,
        lerp(0.45, -0.45, snap) * (1 - rec),
        lerp(0.5, -0.48, snap) * (1 - rec),
      ],
      leftShoulderRot: [-0.36, -0.12, 0.34],
      leftElbowRot: [-0.82, 0, 0],
      chestYawDelta: (0.42 * wind - 0.58 * snap) * (1 - rec),
      chestPitchDelta: 0.08 * snap * (1 - rec),
      spineYawDelta: (0.2 * wind - 0.24 * snap) * (1 - rec),
      pelvisDropY: -0.045 * snap * (1 - rec),
      ribbonOpacity: rib * 0.78,
      hitActive: p >= 0.32 && p <= 0.54,
      bladeWorldTipBias: snap * (1 - rec),
    };
  }

  // Step 2: Lunging straight combat stab (classic GTA SA stealth/finisher thrust)
  const coil = smooth01(p / 0.28);
  const thrust = smooth01((p - 0.24) / 0.2);
  const hold = smooth01((p - 0.44) / 0.18);
  const rec = smooth01((p - 0.6) / 0.4);
  const rib = p > 0.26 && p < 0.54 ? Math.sin(((p - 0.26) / 0.28) * Math.PI) : 0;
  const fwdEnv = thrust * (1 - rec);

  return {
    rightShoulderRot: [
      lerp(lerp(-0.34, -0.62, coil), lerp(-1.58, -0.34, rec), thrust),
      lerp(lerp(-0.18, -0.45, coil), lerp(0.18, -0.18, rec), thrust),
      lerp(lerp(-0.22, -0.35, coil), lerp(-0.08, -0.22, rec), thrust),
    ],
    rightElbowRot: [lerp(lerp(-0.95, -1.52, coil), lerp(-0.06, -0.95, rec), thrust), 0, 0],
    rightHandRot: [lerp(0.16, 0.72, fwdEnv), 0, -0.06 * fwdEnv],
    leftShoulderRot: [-0.55 * fwdEnv - 0.26 * (1 - fwdEnv), 0.28, 0.28],
    leftElbowRot: [-0.95, 0, 0],
    chestYawDelta: (-0.34 * coil + 0.42 * thrust) * (1 - rec),
    chestPitchDelta: (0.24 * thrust + 0.04 * hold) * (1 - rec),
    spineYawDelta: (-0.18 * coil + 0.2 * thrust) * (1 - rec),
    pelvisDropY: -0.075 * fwdEnv,
    ribbonOpacity: rib * 0.65,
    hitActive: p >= 0.34 && p <= 0.54,
    bladeWorldTipBias: fwdEnv,
  };
}

// ============================================================================
// 2. COLT PYTHON .357 REVOLVER (`revolver`)
// ============================================================================

export type RevolverLeftHandAnchor =
  | 'rest'
  | 'cylinderSide'
  | 'ejector'
  | 'belt'
  | 'cylinderApproach'
  | 'cylinderRear';

export interface RevolverPose {
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  leftShoulderRot: Vec3Tuple;
  leftElbowRot: Vec3Tuple;
  chestPitchDelta: number;
  chestYawDelta: number;
  headPitchDelta: number;
  hammerAngle: number; // 0 = down, -0.78 = fully cocked back
  triggerAngle: number; // 0 = rest, 0.42 = squeezed
  craneSwingAngle: number; // 0 = locked in frame, -1.48 = swung out LEFT (+X) clear of frame
  cylinderSpinOffset: number; // additive spin during reload flick
  speedloaderVisible: boolean; // legacy crane-attached mesh flag (false when left hand holds speedloader)
  speedloaderOffset: Vec3Tuple;
  leftSpeedloaderVisible: boolean;
  speedloaderTwistRad: number;
  alignSpeedloader: boolean;
  leftHandIkBlend: number;
  leftHandFrom: RevolverLeftHandAnchor;
  leftHandTo: RevolverLeftHandAnchor;
  leftHandSegmentT: number;
  shellsDumpActive: boolean;
  wepPosOffset: Vec3Tuple;
  wepRotOffset: Vec3Tuple;
}

function seg01(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  return smooth01((p - start) / (end - start));
}

function bell01(p: number, start: number, end: number): number {
  if (p <= start || p >= end || end <= start) return 0;
  return Math.sin(((p - start) / (end - start)) * Math.PI);
}

export function sampleRevolverAnimation(input: {
  aimBlend: number;
  aimVerticalPitch: number;
  fireTimer: number; // counts down from 0.38 after shot
  reloadProgress: number; // 0..1 during reload
  isReloading: boolean;
  chamberIndex: number; // 0..5
  clockTime: number;
}): { pose: RevolverPose; cylinderAngle: number } {
  const { aimBlend, aimVerticalPitch, fireTimer, reloadProgress, isReloading, chamberIndex, clockTime } = input;
  const baseCylinderAngle = (chamberIndex % 6) * (Math.PI / 3);
  const breathe = Math.sin(clockTime * 2.1) * 0.016;
  const ab = clamp(aimBlend, 0, 1);

  if (isReloading) {
    const t = clamp(reloadProgress, 0, 1);
    const inspectEnv = seg01(t, 0, 0.14) * (1 - seg01(t, 0.86, 1.0));
    const craneOpen = seg01(t, 0.07, 0.17) * (1 - seg01(t, 0.74, 0.84));
    const dumpTilt = bell01(t, 0.17, 0.39);
    const ejectTap = bell01(t, 0.23, 0.35);
    const loadTilt = seg01(t, 0.38, 0.48) * (1 - seg01(t, 0.74, 0.86));
    const snapFlick = bell01(t, 0.75, 0.86);
    const spinFlick = t >= 0.72 && t <= 0.9 ? Math.sin(seg01(t, 0.72, 0.9) * Math.PI) * 0.65 : 0;

    // Speedloader twist around chamber bore once seated
    const twistEnv = seg01(t, 0.62, 0.7);
    const speedloaderTwistRad = twistEnv * 0.55;
    const leftSpeedloaderVisible = t >= 0.4 && t <= 0.72;

    const baseRSh: Vec3Tuple = [
      lerp(-0.28, -1.46, ab) + aimVerticalPitch * ab,
      0,
      lerp(-0.1, -0.06, ab),
    ];
    const baseRElb: Vec3Tuple = [lerp(-0.34, -0.11, ab), 0, 0];
    const baseLSh: Vec3Tuple = [
      lerp(-0.2, -1.28, ab) + aimVerticalPitch * ab,
      lerp(0, 0.28, ab),
      lerp(0.1, -0.38, ab),
    ];
    const baseLElb: Vec3Tuple = [lerp(-0.3, -0.32, ab), 0, 0];

    const relRSh: Vec3Tuple = [
      -0.86 + 0.28 * dumpTilt - 0.12 * loadTilt - 0.18 * snapFlick,
      -0.42,
      0.24 - 0.12 * snapFlick,
    ];
    const relRElb: Vec3Tuple = [
      -1.28 + 0.16 * dumpTilt - 0.08 * ejectTap - 0.14 * snapFlick,
      0.28,
      0,
    ];

    let leftHandIkBlend = 1;
    let leftHandFrom: RevolverLeftHandAnchor = 'rest';
    let leftHandTo: RevolverLeftHandAnchor = 'cylinderSide';
    let leftHandSegmentT = 0;
    let alignSpeedloader = false;

    if (t < 0.18) {
      leftHandIkBlend = seg01(t, 0, 0.11);
      leftHandFrom = 'rest';
      leftHandTo = 'cylinderSide';
      leftHandSegmentT = seg01(t, 0.02, 0.16);
    } else if (t < 0.37) {
      leftHandIkBlend = 1;
      leftHandFrom = 'cylinderSide';
      leftHandTo = 'ejector';
      leftHandSegmentT = t < 0.25 ? seg01(t, 0.18, 0.24) : 1 - seg01(t, 0.31, 0.37) * 0.35;
    } else if (t < 0.48) {
      leftHandIkBlend = 1;
      leftHandFrom = 'ejector';
      leftHandTo = 'belt';
      leftHandSegmentT = seg01(t, 0.37, 0.47);
    } else if (t < 0.59) {
      leftHandIkBlend = 1;
      leftHandFrom = 'belt';
      leftHandTo = 'cylinderApproach';
      leftHandSegmentT = seg01(t, 0.48, 0.59);
      alignSpeedloader = true;
    } else if (t < 0.74) {
      leftHandIkBlend = 1;
      leftHandFrom = 'cylinderApproach';
      leftHandTo = 'cylinderRear';
      leftHandSegmentT = seg01(t, 0.59, 0.69);
      alignSpeedloader = true;
    } else if (t < 0.85) {
      leftHandIkBlend = 1;
      leftHandFrom = 'cylinderRear';
      leftHandTo = 'cylinderSide';
      leftHandSegmentT = seg01(t, 0.74, 0.83);
    } else {
      leftHandIkBlend = 1 - seg01(t, 0.86, 0.99);
      leftHandFrom = 'cylinderSide';
      leftHandTo = 'rest';
      leftHandSegmentT = seg01(t, 0.85, 0.98);
    }

    const inwardCant = (32 * Math.PI) / 180;
    return {
      cylinderAngle: baseCylinderAngle + spinFlick,
      pose: {
        rightShoulderRot: lerp3(baseRSh, relRSh, inspectEnv),
        rightElbowRot: lerp3(baseRElb, relRElb, inspectEnv),
        leftShoulderRot: baseLSh,
        leftElbowRot: baseLElb,
        chestPitchDelta: 0.05 * inspectEnv - 0.03 * snapFlick,
        chestYawDelta: lerp(-0.08 * ab, 0.14, inspectEnv),
        headPitchDelta: aimVerticalPitch * 0.52 * ab * (1 - inspectEnv) + 0.2 * inspectEnv,
        hammerAngle: 0,
        triggerAngle: 0,
        // NEGATIVE Z rotation on cranePivot (+0.018, +0.006, +0.034) swings cylinder cleanly LEFT (+X) clear of frame!
        craneSwingAngle: -1.48 * craneOpen,
        cylinderSpinOffset: spinFlick,
        speedloaderVisible: false,
        speedloaderOffset: [0, 0, 0],
        leftSpeedloaderVisible,
        speedloaderTwistRad,
        alignSpeedloader,
        leftHandIkBlend,
        leftHandFrom,
        leftHandTo,
        leftHandSegmentT,
        shellsDumpActive: t >= 0.25 && t <= 0.34,
        wepPosOffset: [0, 0.008 * snapFlick, -0.01 * ejectTap],
        wepRotOffset: [
          -0.1 * inspectEnv - 0.42 * dumpTilt + 0.24 * loadTilt - 0.18 * snapFlick,
          inwardCant * inspectEnv - 0.25 * snapFlick,
          0,
        ],
      },
    };
  }

  // Heavy .357 Colt Python firing kick (sharp muzzle climb, zero mushy wobble)
  let kick = 0;
  let hammer = 0;
  let trig = 0;
  if (fireTimer > 0) {
    const p = clamp(1 - fireTimer / 0.38, 0, 1);
    const punch = p < 0.12 ? smooth01(p / 0.12) : Math.pow(1 - (p - 0.12) / 0.88, 2.0);
    kick = punch;
    hammer = p < 0.14 ? -0.78 * (1 - p / 0.14) : -0.72 * Math.max(0, 1 - Math.abs(p - 0.72) / 0.28) * 0.25;
    trig = p < 0.22 ? Math.sin((p / 0.22) * Math.PI) : 0;
  }

  return {
    cylinderAngle: baseCylinderAngle,
    pose: {
      rightShoulderRot: [
        lerp(-0.28, -1.46, ab) + aimVerticalPitch * ab - 0.18 * kick + breathe,
        0,
        lerp(-0.1, -0.06, ab),
      ],
      rightElbowRot: [lerp(-0.34, -0.11, ab) - 0.08 * kick, 0, 0],
      leftShoulderRot: [
        lerp(-0.2, -1.28, ab) + aimVerticalPitch * ab - 0.12 * kick,
        lerp(0, 0.28, ab),
        lerp(0.1, -0.38, ab),
      ],
      leftElbowRot: [lerp(-0.3, -0.32, ab) - 0.06 * kick, 0, 0],
      chestPitchDelta: -0.055 * kick,
      chestYawDelta: -0.08 * ab,
      headPitchDelta: aimVerticalPitch * 0.52 * ab - 0.03 * kick,
      hammerAngle: hammer,
      triggerAngle: trig * 0.42,
      craneSwingAngle: 0,
      cylinderSpinOffset: 0,
      speedloaderVisible: false,
      speedloaderOffset: [0, 0, 0],
      leftSpeedloaderVisible: false,
      speedloaderTwistRad: 0,
      alignSpeedloader: false,
      leftHandIkBlend: 0,
      leftHandFrom: 'rest',
      leftHandTo: 'rest',
      leftHandSegmentT: 0,
      shellsDumpActive: false,
      wepPosOffset: [0, 0.008 * kick, -0.018 * kick],
      wepRotOffset: [-0.14 * kick, 0, 0],
    },
  };
}

// ============================================================================
// 3. REMINGTON 700 / M40 BOLT-ACTION SNIPER RIFLE (`sniper`)
// ============================================================================

export type SniperLeftHandMode = 'forend' | 'magwell_grab' | 'belt' | 'mag_approach' | 'mag_seat' | 'return';

export interface SniperPose {
  wepScale: number;
  wepPos: Vec3Tuple;
  wepRot: Vec3Tuple;
  pelvisOffset: Vec3Tuple;
  pelvisRot: Vec3Tuple;
  spineRot: Vec3Tuple;
  chestRot: Vec3Tuple;
  headRot: Vec3Tuple;
  rightElbowPole: Vec3Tuple;
  leftElbowPole: Vec3Tuple;
  rightHandWepRot: Vec3Tuple;
  leftHandWepRot: Vec3Tuple;
  rightHandMode: 'grip' | 'bolt';
  rightHandIkBlend: number;
  leftHandMode: SniperLeftHandMode;
  leftHandSegT: number;
  leftHandFreshMagVisible: boolean;
  magVisible: boolean;
  boltLiftAngle: number; // 0 = locked down, +1.05 = rotated up
  boltBack: number; // 0 = battery, 1 = pulled fully rearward
  triggerPull: number;
  shellShouldEject: boolean;
  magDropAmount: number; // 0 = seated, 1 = removed
}

export function sampleSniperAnimation(input: {
  mode: 'idle' | 'move' | 'aim' | 'fire_bolt' | 'reload';
  clockTime: number;
  walkPhase: number;
  absSpeed: number;
  aimVerticalPitch: number;
  aimBlend: number;
  actionProgress: number;
  prevActionProgress: number;
}): SniperPose {
  const { mode, clockTime, walkPhase, absSpeed, aimVerticalPitch, aimBlend, actionProgress, prevActionProgress } = input;
  const br = Math.sin(clockTime * 1.9);
  const stride = Math.sin(walkPhase);
  const moveW = smooth01(absSpeed / 4.2);

  // Base shouldered cheek-weld pose (dead-on world target: pelvisY + spineY + chestY + wepY = 0)
  const aimPos: Vec3Tuple = [-0.095, 0.452, 0.215];
  const aimRot: Vec3Tuple = [-0.04 + aimVerticalPitch, 0.66, -0.01];
  const idlePos: Vec3Tuple = [-0.1, 0.34, 0.21 + br * 0.005];
  const idleRot: Vec3Tuple = [0.22 + br * 0.012, 0.88 + stride * 0.05 * moveW, -0.14];

  let wepPos: Vec3Tuple = lerp3(idlePos, aimPos, aimBlend);
  let wepRot: Vec3Tuple = lerp3(idleRot, aimRot, aimBlend);
  let pelvisOffset: Vec3Tuple = [0, lerp(0, -0.015, aimBlend), 0];
  let pelvisRot: Vec3Tuple = [lerp(0, 0.02, aimBlend), lerp(-0.08, -0.06, aimBlend), 0];
  let spineRot: Vec3Tuple = [lerp(0.02, 0.04, aimBlend), lerp(-0.18, -0.22, aimBlend), 0];
  let chestRot: Vec3Tuple = [lerp(0.02, 0.05, aimBlend), lerp(-0.34, -0.38, aimBlend), 0];
  let headRot: Vec3Tuple = [lerp(0.02, 0.14, aimBlend) + aimVerticalPitch * 0.35 * aimBlend, lerp(0.56, 0.64, aimBlend), -0.06 * aimBlend];
  let boltLiftAngle = 0;
  let boltBack = 0;
  let triggerPull = 0;
  let shellShouldEject = false;
  let magDropAmount = 0;
  let rightHandMode: 'grip' | 'bolt' = 'grip';
  let rightHandIkBlend = 0;
  let leftHandMode: SniperLeftHandMode = 'forend';
  let leftHandSegT = 0;
  let leftHandFreshMagVisible = false;
  let magVisible = true;
  let rightElbowPole: Vec3Tuple = [-0.88, -0.38, -0.24];
  let leftElbowPole: Vec3Tuple = [0.64, -0.78, 0.18];

  if (mode === 'fire_bolt') {
    const p = clamp(actionProgress, 0, 1);
    const kick = p < 0.12 ? smooth01(p / 0.12) : Math.max(0, 1 - smooth01((p - 0.12) / 0.18));
    const liftUp = smooth01((p - 0.26) / 0.12);
    const pullBack = smooth01((p - 0.38) / 0.18);
    const pushFwd = smooth01((p - 0.58) / 0.16);
    const lockDown = smooth01((p - 0.74) / 0.14);

    boltLiftAngle = 1.08 * liftUp * (1 - lockDown);
    boltBack = pullBack * (1 - pushFwd);
    triggerPull = p < 0.16 ? 1 : 0;
    shellShouldEject = prevActionProgress < 0.52 && p >= 0.52;

    // Right hand cleanly releases trigger grip -> grasps bolt knob -> cycles bolt -> returns to trigger
    rightHandIkBlend = seg01(p, 0.18, 0.27) * (1 - seg01(p, 0.86, 0.96));
    rightHandMode = rightHandIkBlend > 0.01 ? 'bolt' : 'grip';
    rightElbowPole = [
      lerp(-0.88, -0.96, rightHandIkBlend),
      lerp(-0.38, 0.08, rightHandIkBlend),
      lerp(-0.24, -0.28, rightHandIkBlend),
    ];

    const cant = 0.22 * liftUp * (1 - lockDown);
    wepPos = [
      aimPos[0] + 0.008 * cant,
      aimPos[1] + 0.012 * kick - 0.014 * cant,
      aimPos[2] - 0.048 * kick + 0.018 * boltBack,
    ];
    wepRot = [
      aimRot[0] - 0.21 * kick + 0.03 * boltBack,
      aimRot[1],
      aimRot[2] - cant,
    ];
    chestRot = [chestRot[0] - 0.075 * kick, chestRot[1], chestRot[2]];
    spineRot = [spineRot[0] - 0.03 * kick, spineRot[1], spineRot[2]];
    pelvisOffset = [0, -0.025 - 0.012 * kick, -0.015 * kick];
  } else if (mode === 'reload') {
    const p = clamp(actionProgress, 0, 1);
    const tilt = smooth01(p / 0.16) * (1 - smooth01((p - 0.84) / 0.16));
    const drop = smooth01((p - 0.15) / 0.14);
    const insert = smooth01((p - 0.49) / 0.12);
    const seatBump = bell01(p, 0.56, 0.65);

    const cycleUp = smooth01((p - 0.69) / 0.07);
    const cycleBack = smooth01((p - 0.74) / 0.07);
    const cycleFwd = smooth01((p - 0.82) / 0.07);
    const cycleDn = smooth01((p - 0.88) / 0.06);

    magDropAmount = drop * (1 - insert);
    magVisible = p < 0.29 || p >= 0.59;
    leftHandFreshMagVisible = p >= 0.36 && p < 0.59;

    boltLiftAngle = 1.05 * cycleUp * (1 - cycleDn);
    boltBack = cycleBack * (1 - cycleFwd);

    // Left hand swaps the detachable box mag via IK (forend -> magwell -> belt -> approach -> seat -> forend)
    if (p < 0.18) {
      leftHandMode = 'magwell_grab';
      leftHandSegT = seg01(p, 0.02, 0.16);
    } else if (p < 0.37) {
      leftHandMode = 'belt';
      leftHandSegT = seg01(p, 0.18, 0.35);
    } else if (p < 0.49) {
      leftHandMode = 'mag_approach';
      leftHandSegT = seg01(p, 0.37, 0.48);
    } else if (p < 0.62) {
      leftHandMode = 'mag_seat';
      leftHandSegT = seg01(p, 0.49, 0.59);
    } else if (p < 0.76) {
      leftHandMode = 'return';
      leftHandSegT = seg01(p, 0.62, 0.75);
    } else {
      leftHandMode = 'forend';
      leftHandSegT = 1;
    }

    // Right hand leaves grip to cycle the bolt handle after fresh mag seats
    rightHandIkBlend = seg01(p, 0.62, 0.69) * (1 - seg01(p, 0.92, 0.99));
    rightHandMode = rightHandIkBlend > 0.01 ? 'bolt' : 'grip';
    rightElbowPole = [
      lerp(-0.88, -0.96, rightHandIkBlend),
      lerp(-0.38, 0.08, rightHandIkBlend),
      lerp(-0.24, -0.28, rightHandIkBlend),
    ];
    leftElbowPole = [0.58, -0.84, 0.14];

    wepPos = [
      lerp(wepPos[0], aimPos[0] - 0.02, tilt),
      lerp(wepPos[1], aimPos[1] - 0.065 + 0.012 * seatBump, tilt),
      lerp(wepPos[2], aimPos[2] + 0.02, tilt),
    ];
    wepRot = [
      lerp(wepRot[0], 0.18 - 0.04 * seatBump, tilt),
      lerp(wepRot[1], aimRot[1] + 0.22, tilt),
      lerp(wepRot[2], -0.34, tilt),
    ];
    headRot = [
      lerp(headRot[0], 0.26, tilt),
      headRot[1],
      headRot[2],
    ];
  } else if (mode === 'move') {
    wepPos = [wepPos[0], wepPos[1] + Math.sin(walkPhase * 2) * 0.018 * moveW, wepPos[2]];
  }

  return {
    wepScale: SNIPER_SCALE,
    wepPos,
    wepRot,
    pelvisOffset,
    pelvisRot,
    spineRot,
    chestRot,
    headRot,
    rightElbowPole,
    leftElbowPole,
    rightHandWepRot: [0.22, 0.12, -0.04],
    leftHandWepRot: [0.1, -0.2, 1.15],
    rightHandMode,
    rightHandIkBlend,
    leftHandMode,
    leftHandSegT,
    leftHandFreshMagVisible,
    magVisible,
    boltLiftAngle,
    boltBack,
    triggerPull,
    shellShouldEject,
    magDropAmount,
  };
}

/** Smooth breathing sway for the PS2 sniper scope overlay */
export function sampleSniperScopeSway(clockTime: number, absSpeed: number): { x: number; y: number } {
  const moveMult = 1 + Math.min(2.2, absSpeed * 0.45);
  return {
    x: (Math.sin(clockTime * 1.15) * 3.2 + Math.sin(clockTime * 2.35) * 1.1) * moveMult,
    y: (Math.cos(clockTime * 1.65) * 4.5 + Math.sin(clockTime * 0.72) * 1.6) * moveMult,
  };
}

// ============================================================================
// 4. RPG-7 ROCKET LAUNCHER (`rpg`)
// ============================================================================

export type RpgLeftHandMode = 'forend' | 'belt' | 'warhead_grab' | 'warhead_push' | 'return';

export interface RpgPose {
  wepScale: number;
  wepPos: Vec3Tuple;
  wepRot: Vec3Tuple;
  pelvisOffset: Vec3Tuple;
  pelvisRot: Vec3Tuple;
  spineRot: Vec3Tuple;
  chestRot: Vec3Tuple;
  headRot: Vec3Tuple;
  rightElbowPole: Vec3Tuple;
  leftElbowPole: Vec3Tuple;
  rightHandWepRot: Vec3Tuple;
  leftHandWepRot: Vec3Tuple;
  leftHandMode: RpgLeftHandMode;
  leftHandSegT: number;
  warheadVisible: boolean;
  warheadZ: number;
  triggerPull: number;
}

export function sampleRpgAnimation(input: {
  mode: 'idle' | 'move' | 'aim' | 'fire' | 'reload';
  clockTime: number;
  walkPhase: number;
  absSpeed: number;
  aimVerticalPitch: number;
  aimBlend: number;
  hasWarheadLoaded: boolean;
  actionProgress: number;
}): RpgPose {
  const { mode, clockTime, walkPhase, absSpeed, aimVerticalPitch, aimBlend, hasWarheadLoaded, actionProgress } = input;
  const br = Math.sin(clockTime * 1.7);
  const moveW = smooth01(absSpeed / 4.2);

  // High over-the-right-shoulder tube mount matching GTA San Andreas / Vice City RPG-7
  const shoulderAimPos: Vec3Tuple = [-0.245, 0.59, 0.12];
  const shoulderAimRot: Vec3Tuple = [aimVerticalPitch, 0.32, 0];
  const shoulderIdlePos: Vec3Tuple = [-0.255, 0.565 + br * 0.008, 0.11];
  const shoulderIdleRot: Vec3Tuple = [-0.08 + br * 0.015, 0.4 + Math.sin(walkPhase) * 0.04 * moveW, 0.04];

  let wepPos: Vec3Tuple = lerp3(shoulderIdlePos, shoulderAimPos, aimBlend);
  let wepRot: Vec3Tuple = lerp3(shoulderIdleRot, shoulderAimRot, aimBlend);
  let pelvisOffset: Vec3Tuple = [0, lerp(0, -0.028, aimBlend), 0];
  let pelvisRot: Vec3Tuple = [0.02, -0.08, 0];
  let spineRot: Vec3Tuple = [0.04, -0.14, 0];
  let chestRot: Vec3Tuple = [0.04, -0.18, 0];
  let headRot: Vec3Tuple = [aimVerticalPitch * 0.4 * aimBlend + 0.02, 0.32, -0.04];
  let warheadVisible = hasWarheadLoaded;
  let warheadZ = RPG_WARHEAD_SEATED_Z;
  let triggerPull = 0;
  let leftHandMode: RpgLeftHandMode = 'forend';
  let leftHandSegT = 0;
  let leftElbowPole: Vec3Tuple = [0.32, -0.88, 0.28];

  if (mode === 'fire') {
    const p = clamp(actionProgress, 0, 1);
    const kick = p < 0.1 ? smooth01(p / 0.1) : Math.pow(1 - (p - 0.1) / 0.9, 1.8);
    wepPos = [shoulderAimPos[0], shoulderAimPos[1] + 0.028 * kick, shoulderAimPos[2] - 0.095 * kick];
    wepRot = [shoulderAimRot[0] - 0.18 * kick, shoulderAimRot[1], shoulderAimRot[2]];
    chestRot = [chestRot[0] - 0.12 * kick, chestRot[1], chestRot[2]];
    spineRot = [spineRot[0] - 0.06 * kick, spineRot[1], spineRot[2]];
    pelvisOffset = [0, -0.042 * kick, -0.045 * kick];
    warheadVisible = false;
    triggerPull = p < 0.25 ? 1 : 0;
  } else if (mode === 'reload') {
    const p = clamp(actionProgress, 0, 1);
    const tilt = smooth01(p / 0.22) * (1 - smooth01((p - 0.78) / 0.22));
    const slideIn = smooth01((p - 0.36) / 0.38);
    const seatBump = bell01(p, 0.69, 0.78);
    warheadVisible = p >= 0.22;
    warheadZ = lerp(RPG_WARHEAD_INSERT_START_Z, RPG_WARHEAD_SEATED_Z, slideIn);

    if (p < 0.24) {
      leftHandMode = 'belt';
      leftHandSegT = seg01(p, 0.04, 0.22);
    } else if (p < 0.36) {
      leftHandMode = 'warhead_grab';
      leftHandSegT = seg01(p, 0.24, 0.35);
    } else if (p < 0.76) {
      leftHandMode = 'warhead_push';
      leftHandSegT = 1;
    } else {
      leftHandMode = 'return';
      leftHandSegT = seg01(p, 0.76, 0.96);
    }
    leftElbowPole = [0.46, -0.82, 0.22];

    // Lower & tilt muzzle slightly forward/downward so left hand reaches and feeds PG-7V warhead smoothly
    wepPos = [
      lerp(wepPos[0], -0.18, tilt),
      lerp(wepPos[1], 0.38, tilt) - 0.01 * seatBump,
      lerp(wepPos[2], 0.16, tilt) - 0.015 * seatBump,
    ];
    wepRot = [
      lerp(wepRot[0], 0.42 + 0.04 * seatBump, tilt),
      lerp(wepRot[1], 0.56, tilt),
      -0.18 * tilt,
    ];
    pelvisOffset = [0, lerp(pelvisOffset[1], -0.055, tilt), 0];
    chestRot = [lerp(chestRot[0], 0.16, tilt), -0.22, 0];
    headRot = [lerp(headRot[0], 0.32, tilt), 0.36, 0];
  } else if (mode === 'move') {
    wepPos = [wepPos[0], wepPos[1] + Math.sin(walkPhase * 2) * 0.022 * moveW, wepPos[2]];
  }

  return {
    wepScale: RPG_SCALE,
    wepPos,
    wepRot,
    pelvisOffset,
    pelvisRot,
    spineRot,
    chestRot,
    headRot,
    rightElbowPole: [-0.9, -0.45, -0.12],
    leftElbowPole,
    rightHandWepRot: [0.18, 0.06, 0],
    leftHandWepRot: [0.16, -0.12, 0.14],
    leftHandMode,
    leftHandSegT,
    warheadVisible,
    warheadZ,
    triggerPull,
  };
}

/** Smooth explosive blast falloff (returns 0 outside radius, 0.3..1.0 inside) */
export function computeRpgBlastFalloff(dist: number, radius = RPG_BLAST_RADIUS): number {
  if (dist > radius || radius <= 0) return 0;
  return clamp(1.18 - dist / radius, 0.3, 1.0);
}
