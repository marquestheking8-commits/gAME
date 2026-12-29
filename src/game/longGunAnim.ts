/**
 * Expressive, frame-by-frame GTA PS2-era (`shotgun.ifp` / `rifle.ifp` / `ped.ifp`)
 * full-body pose engine for Pump Shotgun (`shotgun`) and Assault Rifle (`ak47`).
 *
 * Design principles:
 * 1. Real bladed shooter posture: spine + chest twist cleanly right (`-Y`) while the
 *    weapon angles across (`+Y`) so in world space the barrel tracks dead-on target
 *    while keeping BOTH shoulders well inside anatomical arm reach (`<= 0.475m`).
 * 2. Expressive keyframed motion via Catmull-Rom splines & multi-harmonic secondary
 *    motion: 12-gauge blast shoulder slam, recoil recovery, inward cant & violent
 *    pump-back cycle with follow-through; 7.62mm cyclic burst lean & muzzle climb;
 *    weight-shifted low-ready street idle and dynamic carry stride; authentic rock-and-lock
 *    AK reload and canted dual-shell shotgun feed + rack.
 * 3. Lower-body combat stance weight (`stanceWeight`) blends hips/knees/ankles into a
 *    braced wide stance when aiming/firing stationary, yielding smoothly to walking/running.
 */

export type LongGunId = 'shotgun' | 'ak47';

export type LongGunMode = 'idle' | 'move' | 'aim' | 'fire_pump' | 'fire_auto' | 'reload';

export type Vec3Tuple = readonly [number, number, number];

export interface LongGunPose {
  /** Weapon scale inside chest space (calibrated to human rig proportions) */
  wepScale: number;
  /** Weapon root position in chest local space (meters) */
  wepPos: Vec3Tuple;
  /** Weapon root Euler ("YXZ") in chest local space (rad) */
  wepRot: Vec3Tuple;

  /** Additive pelvis position offsets (y added on top of 0.88, x/z lateral weight shift) */
  pelvisOffset: Vec3Tuple;
  pelvisRot: Vec3Tuple;
  spineRot: Vec3Tuple;
  chestRot: Vec3Tuple;
  headRot: Vec3Tuple;

  /** Bladed lower-body combat stance (blended by stanceWeight against walk/idle legs) */
  stanceWeight: number;
  leftHipRot: Vec3Tuple;
  leftKneeRot: Vec3Tuple;
  leftAnkleRot: Vec3Tuple;
  rightHipRot: Vec3Tuple;
  rightKneeRot: Vec3Tuple;
  rightAnkleRot: Vec3Tuple;

  /** Elbow outward pole hints in chest space */
  rightElbowPole: Vec3Tuple;
  leftElbowPole: Vec3Tuple;

  /** Right & left palm orientations relative to weapon root ("YXZ") */
  rightHandWepRot: Vec3Tuple;
  leftHandWepRot: Vec3Tuple;

  /** Weapon articulation channels */
  pumpBack: number; // 0..1 shotgun forend rearward travel
  boltBack: number; // 0..1 AK bolt carrier rearward travel
  triggerPull: number; // 0..1 trigger squeeze
  shellShouldEject: boolean; // fires once during shotgun pump-back stroke
}

export interface LongGunSampleInput {
  weapon: LongGunId;
  mode: LongGunMode;
  clockTime: number;
  walkPhase: number;
  absSpeed: number;
  turnRate: number;
  aimVerticalPitch: number;
  /** 0 = relaxed patrol, 1 = shouldered cheek-weld aim */
  aimBlend: number;
  /** 0..1 timeline progress for `fire_pump` (~1.02s) or `reload` */
  actionProgress: number;
  /** Previous frame actionProgress for one-shot triggers */
  prevActionProgress: number;
  /** 0..1 cumulative auto-fire heat for AK-47 */
  burstHeat: number;
  /** 0..1 per-round bolt/muzzle pulse for AK-47 */
  firePulse: number;
}

interface PumpKeyframe {
  t: number;
  wepPos: Vec3Tuple;
  wepRot: Vec3Tuple; // pitch delta (added to aimPitch), yaw, roll
  pelvisOffset: Vec3Tuple;
  pelvisRot: Vec3Tuple;
  spineRot: Vec3Tuple;
  chestRot: Vec3Tuple;
  headRot: Vec3Tuple;
  leftHipRot: Vec3Tuple;
  leftKneeRot: Vec3Tuple;
  rightHipRot: Vec3Tuple;
  rightKneeRot: Vec3Tuple;
  pumpBack: number;
  triggerPull: number;
}

export const SHOTGUN_SCALE = 0.86;
export const AK47_SCALE = 0.92;

export const SHOTGUN_RIGHT_SOCKET_LOCAL: Vec3Tuple = [0, -0.028, -0.022];
export const SHOTGUN_LEFT_SOCKET_IN_FOREND: Vec3Tuple = [0, -0.016, -0.098];

export const AK47_RIGHT_SOCKET_LOCAL: Vec3Tuple = [0, -0.036, -0.004];
export const AK47_LEFT_SOCKET_LOCAL: Vec3Tuple = [0, -0.008, 0.255];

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
// SHOTGUN 12-GAUGE BLAST + CRISP PS2 GTA PUMP CYCLE (0..1 over ~1.02s)
// Reference: GTA San Andreas `shotgun.ifp` (`buddy_fire` / `shotgun_fire`)
// Tight straight-back shoulder punch, zero torso/hip wobble, level forward pump!
// ============================================================================
const SHOTGUN_FIRE_PUMP_KEYS: readonly PumpKeyframe[] = [
  // t=0.00: Braced shoulder cheek-weld on target line (pelvisY+spineY+chestY+wepY === 0)
  {
    t: 0.0,
    wepPos: [-0.088, 0.448, 0.194],
    wepRot: [-0.06, 0.7, -0.02],
    pelvisOffset: [0, -0.015, 0],
    pelvisRot: [0.02, -0.06, 0],
    spineRot: [0.03, -0.22, 0.01],
    chestRot: [0.03, -0.42, 0.02],
    headRot: [0.11, 0.56, -0.09],
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    rightHipRot: [0.24, -0.1, -0.06],
    rightKneeRot: [0.26, 0, 0],
    pumpBack: 0,
    triggerPull: 0.9,
  },
  // t=0.07: Snappy PS2 GTA shoulder recoil punch — straight back into pocket, crisp 8° muzzle kick, firm stance
  {
    t: 0.07,
    wepPos: [-0.088, 0.456, 0.158],
    wepRot: [-0.2, 0.7, 0.02],
    pelvisOffset: [0, -0.024, -0.012],
    pelvisRot: [-0.01, -0.07, 0],
    spineRot: [-0.01, -0.22, 0],
    chestRot: [-0.06, -0.43, 0],
    headRot: [0.06, 0.56, -0.08],
    leftHipRot: [-0.18, 0.14, 0.07],
    leftKneeRot: [0.28, 0, 0],
    rightHipRot: [0.29, -0.1, -0.06],
    rightKneeRot: [0.36, 0, 0],
    pumpBack: 0,
    triggerPull: 1.0,
  },
  // t=0.21: Crisp recoil settle directly back onto target line before pumping
  {
    t: 0.21,
    wepPos: [-0.086, 0.444, 0.188],
    wepRot: [-0.05, 0.7, -0.1],
    pelvisOffset: [0, -0.017, -0.002],
    pelvisRot: [0.02, -0.06, 0],
    spineRot: [0.03, -0.22, 0.01],
    chestRot: [0.03, -0.42, 0.02],
    headRot: [0.11, 0.56, -0.09],
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    rightHipRot: [0.24, -0.1, -0.06],
    rightKneeRot: [0.28, 0, 0],
    pumpBack: 0.0,
    triggerPull: 0.05,
  },
  // t=0.42: Classic GTA PS2 pump-back — barrel stays steady forward, left arm drives forend straight back
  {
    t: 0.42,
    wepPos: [-0.086, 0.441, 0.212],
    wepRot: [-0.03, 0.71, -0.16],
    pelvisOffset: [0, -0.019, 0],
    pelvisRot: [0.02, -0.065, 0],
    spineRot: [0.035, -0.225, 0.01],
    chestRot: [0.04, -0.43, 0.015],
    headRot: [0.11, 0.56, -0.09],
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    rightHipRot: [0.25, -0.1, -0.06],
    rightKneeRot: [0.28, 0, 0],
    pumpBack: 1.0,
    triggerPull: 0,
  },
  // t=0.62: Authoritative forward lock back into battery
  {
    t: 0.62,
    wepPos: [-0.088, 0.446, 0.192],
    wepRot: [-0.055, 0.7, -0.05],
    pelvisOffset: [0, -0.016, 0],
    pelvisRot: [0.02, -0.06, 0],
    spineRot: [0.032, -0.22, 0.01],
    chestRot: [0.032, -0.42, 0.02],
    headRot: [0.11, 0.56, -0.09],
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    rightHipRot: [0.24, -0.1, -0.06],
    rightKneeRot: [0.26, 0, 0],
    pumpBack: 0.0,
    triggerPull: 0,
  },
  // t=0.82 -> 1.00: Rock-solid settle back on sight bead with zero overshoot bounce
  {
    t: 0.82,
    wepPos: [-0.088, 0.448, 0.194],
    wepRot: [-0.06, 0.7, -0.02],
    pelvisOffset: [0, -0.015, 0],
    pelvisRot: [0.02, -0.06, 0],
    spineRot: [0.03, -0.22, 0.01],
    chestRot: [0.03, -0.42, 0.02],
    headRot: [0.11, 0.56, -0.09],
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    rightHipRot: [0.24, -0.1, -0.06],
    rightKneeRot: [0.26, 0, 0],
    pumpBack: 0,
    triggerPull: 0,
  },
  {
    t: 1.0,
    wepPos: [-0.088, 0.448, 0.194],
    wepRot: [-0.06, 0.7, -0.02],
    pelvisOffset: [0, -0.015, 0],
    pelvisRot: [0.02, -0.06, 0],
    spineRot: [0.03, -0.22, 0.01],
    chestRot: [0.03, -0.42, 0.02],
    headRot: [0.11, 0.56, -0.09],
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    rightHipRot: [0.24, -0.1, -0.06],
    rightKneeRot: [0.26, 0, 0],
    pumpBack: 0,
    triggerPull: 0,
  },
];

function samplePumpKeyframes(progress: number): PumpKeyframe {
  const n = SHOTGUN_FIRE_PUMP_KEYS.length;
  const t = clamp(progress, 0, 1);
  if (t <= SHOTGUN_FIRE_PUMP_KEYS[0].t) return SHOTGUN_FIRE_PUMP_KEYS[0];
  if (t >= SHOTGUN_FIRE_PUMP_KEYS[n - 1].t) return SHOTGUN_FIRE_PUMP_KEYS[n - 1];

  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    if (t >= SHOTGUN_FIRE_PUMP_KEYS[i].t && t <= SHOTGUN_FIRE_PUMP_KEYS[i + 1].t) {
      idx = i;
      break;
    }
  }
  const f1 = SHOTGUN_FIRE_PUMP_KEYS[idx];
  const f2 = SHOTGUN_FIRE_PUMP_KEYS[idx + 1];
  const span = Math.max(1e-4, f2.t - f1.t);
  const rawU = clamp((t - f1.t) / span, 0, 1);
  // Crisp ballistic punch on segment 0 (ignition kick), monotonic smoothstep afterward (zero spline ringing/wobble)
  const u = idx === 0 ? 1 - Math.pow(1 - rawU, 2.4) : smooth01(rawU);

  return {
    t,
    wepPos: lerp3(f1.wepPos, f2.wepPos, u),
    wepRot: lerp3(f1.wepRot, f2.wepRot, u),
    pelvisOffset: lerp3(f1.pelvisOffset, f2.pelvisOffset, u),
    pelvisRot: lerp3(f1.pelvisRot, f2.pelvisRot, u),
    spineRot: lerp3(f1.spineRot, f2.spineRot, u),
    chestRot: lerp3(f1.chestRot, f2.chestRot, u),
    headRot: lerp3(f1.headRot, f2.headRot, u),
    leftHipRot: lerp3(f1.leftHipRot, f2.leftHipRot, u),
    leftKneeRot: lerp3(f1.leftKneeRot, f2.leftKneeRot, u),
    rightHipRot: lerp3(f1.rightHipRot, f2.rightHipRot, u),
    rightKneeRot: lerp3(f1.rightKneeRot, f2.rightKneeRot, u),
    pumpBack: lerp(f1.pumpBack, f2.pumpBack, u),
    triggerPull: lerp(f1.triggerPull, f2.triggerPull, u),
  };
}

/**
 * Sample complete expressive body + weapon + palm-grip pose for `shotgun` or `ak47`.
 */
export function sampleLongGunAnimation(input: LongGunSampleInput): LongGunPose {
  const {
    weapon,
    mode,
    clockTime,
    walkPhase,
    absSpeed,
    turnRate,
    aimVerticalPitch,
    aimBlend,
    actionProgress,
    prevActionProgress,
    burstHeat,
    firePulse,
  } = input;

  const isShotgun = weapon === 'shotgun';
  const wepScale = isShotgun ? SHOTGUN_SCALE : AK47_SCALE;
  const moveFactor = clamp(absSpeed / 2.2, 0, 1);
  const runFactor = clamp((absSpeed - 3.6) / 3.2, 0, 1);

  // Subtle multi-harmonic human life (never freezes like a statue)
  const breath = Math.sin(clockTime * 1.85);
  const breathSlow = Math.sin(clockTime * 0.92 + 0.7);
  const scanYaw = Math.sin(clockTime * 0.68) * 0.14 + Math.sin(clockTime * 1.31) * 0.04;
  const walkS = Math.sin(walkPhase);
  const walkC = Math.cos(walkPhase);
  const walk2S = Math.sin(walkPhase * 2);
  const walkBob = moveFactor * (0.008 + 0.01 * runFactor);
  const aimP = clamp(aimVerticalPitch, -0.5, 0.5);

  // Palm orientations in weapon space:
  // Right hand grips side/back of pistol grip or stock wrist; left hand cups underneath wood forend/handguard
  const rightHandWepRot: Vec3Tuple = isShotgun
    ? [-0.95, 0.18, -0.26]
    : [-1.05, 0.16, -0.22];
  const leftHandWepRot: Vec3Tuple = isShotgun
    ? [-0.28, 0.22, -1.32]
    : [-0.24, 0.2, -1.36];

  const rightElbowPole: Vec3Tuple = [-0.34, -0.88, -0.32];
  const leftElbowPole: Vec3Tuple = [0.24, -0.95, -0.14];

  // ============================================================================
  // 1. SHOTGUN FIRE + PUMP CYCLE
  // ============================================================================
  if (isShotgun && mode === 'fire_pump') {
    const k = samplePumpKeyframes(actionProgress);
    const moveRelax = clamp(absSpeed / 3.6, 0, 1);
    const stanceWeight = (1 - moveRelax * 0.85) * (0.94 - 0.14 * smooth01(actionProgress));
    const swayY = moveFactor * walkS * 0.025;
    const swayBob = moveFactor * walk2S * 0.008;
    const ejectAt = 0.42;
    const shellShouldEject = prevActionProgress < ejectAt && actionProgress >= ejectAt;

    return {
      wepScale,
      wepPos: [k.wepPos[0], k.wepPos[1] + swayBob, k.wepPos[2]],
      wepRot: [k.wepRot[0] + aimP * 0.86, k.wepRot[1] + swayY, k.wepRot[2]],
      pelvisOffset: k.pelvisOffset,
      pelvisRot: k.pelvisRot,
      spineRot: [k.spineRot[0] + aimP * 0.16, k.spineRot[1], k.spineRot[2]],
      chestRot: [k.chestRot[0] + aimP * 0.22, k.chestRot[1], k.chestRot[2]],
      headRot: [k.headRot[0] + aimP * 0.42, k.headRot[1], k.headRot[2]],
      stanceWeight,
      leftHipRot: k.leftHipRot,
      leftKneeRot: k.leftKneeRot,
      leftAnkleRot: [-k.leftHipRot[0] * 0.35 - k.leftKneeRot[0] * 0.4, 0, -0.04],
      rightHipRot: k.rightHipRot,
      rightKneeRot: k.rightKneeRot,
      rightAnkleRot: [-k.rightHipRot[0] * 0.35 - k.rightKneeRot[0] * 0.4, 0, 0.04],
      rightElbowPole: [-0.36, -0.86, -0.34],
      leftElbowPole: [0.22 + 0.1 * k.pumpBack, -0.94, -0.14 - 0.22 * k.pumpBack],
      rightHandWepRot,
      leftHandWepRot: [-0.28 - 0.16 * k.pumpBack, 0.22, -1.32],
      pumpBack: k.pumpBack,
      boltBack: 0,
      triggerPull: k.triggerPull,
      shellShouldEject,
    };
  }

  // ============================================================================
  // 2. RELOAD OVERLAYS (kept chest-coupled so IK hands track smoothly)
  // ============================================================================
  if (mode === 'reload') {
    const p = clamp(actionProgress, 0, 1);
    if (isShotgun) {
      // Cant shotgun sideways & dip muzzle slightly so bottom gate faces left loading hand
      const openW = p < 0.22 ? smooth01(p / 0.22) : p > 0.84 ? 1 - smooth01((p - 0.84) / 0.16) : 1;
      const shellFeedPulse =
        p > 0.22 && p < 0.64
          ? Math.abs(Math.sin(((p - 0.22) / 0.42) * Math.PI * 2))
          : 0;
      const rackStroke =
        p >= 0.64 && p < 0.86 ? Math.sin(((p - 0.64) / 0.22) * Math.PI) : 0;
      return {
        wepScale,
        wepPos: [
          -0.068 + 0.03 * openW,
          0.415 - 0.035 * openW - 0.012 * shellFeedPulse,
          0.205 + 0.02 * openW,
        ],
        wepRot: [
          -0.14 * openW + 0.14 * rackStroke,
          0.66 + 0.16 * openW,
          -0.54 * openW,
        ],
        pelvisOffset: [0, -0.018 * openW, 0],
        pelvisRot: [0.02, -0.04, 0],
        spineRot: [0.06 + 0.06 * openW, -0.18, 0.02],
        chestRot: [0.06 + 0.06 * openW - 0.025 * shellFeedPulse, -0.36, 0.03 * openW],
        headRot: [0.16 + 0.14 * openW, 0.42, -0.08],
        stanceWeight: 0.72 * (1 - moveFactor * 0.8),
        leftHipRot: [-0.2, 0.12, 0.06],
        leftKneeRot: [0.3, 0, 0],
        leftAnkleRot: [-0.08, 0, 0],
        rightHipRot: [0.22, -0.08, -0.05],
        rightKneeRot: [0.24, 0, 0],
        rightAnkleRot: [-0.06, 0, 0],
        rightElbowPole,
        leftElbowPole,
        rightHandWepRot,
        leftHandWepRot,
        pumpBack: rackStroke,
        boltBack: 0,
        triggerPull: 0,
        shellShouldEject: false,
      };
    } else {
      // AK-47 rock-and-lock reload: cant inboard, tilt slightly up, bump on mag seat, rack charging handle
      const tiltW = p < 0.22 ? smooth01(p / 0.22) : p > 0.86 ? 1 - smooth01((p - 0.86) / 0.14) : 1;
      const magSeatBump = p > 0.5 && p < 0.62 ? Math.sin(((p - 0.5) / 0.12) * Math.PI) : 0;
      const boltRack = p >= 0.62 && p < 0.85 ? Math.sin(((p - 0.62) / 0.23) * Math.PI) : 0;
      return {
        wepScale,
        wepPos: [
          -0.082 + 0.042 * tiltW,
          0.425 - 0.028 * tiltW + 0.018 * magSeatBump,
          0.205 - 0.015 * tiltW - 0.014 * boltRack,
        ],
        wepRot: [
          -0.12 * tiltW - 0.05 * magSeatBump + 0.08 * boltRack,
          0.62 + 0.24 * tiltW,
          -0.46 * tiltW,
        ],
        pelvisOffset: [0, -0.015 * tiltW, 0],
        pelvisRot: [0.02, -0.04, 0],
        spineRot: [0.05 + 0.05 * tiltW, -0.18, 0.02],
        chestRot: [0.06 + 0.04 * tiltW - 0.03 * magSeatBump, -0.34, 0.02],
        headRot: [0.14 + 0.12 * tiltW, 0.4, -0.07],
        stanceWeight: 0.72 * (1 - moveFactor * 0.8),
        leftHipRot: [-0.2, 0.12, 0.06],
        leftKneeRot: [0.3, 0, 0],
        leftAnkleRot: [-0.08, 0, 0],
        rightHipRot: [0.22, -0.08, -0.05],
        rightKneeRot: [0.24, 0, 0],
        rightAnkleRot: [-0.06, 0, 0],
        rightElbowPole,
        leftElbowPole,
        rightHandWepRot,
        leftHandWepRot,
        pumpBack: 0,
        boltBack: boltRack,
        triggerPull: 0,
        shellShouldEject: false,
      };
    }
  }

  // ============================================================================
  // 3. BLENDED IDLE / MOVE <-> AIM / FULL-AUTO FIRE (for BOTH Shotgun & AK-47)
  // ============================================================================
  const aW = smooth01(clamp(aimBlend, 0, 1));

  // --- Relaxed Patrol Idle & Dynamic Two-Handed Move ---
  const patrolWepPos: Vec3Tuple = isShotgun
    ? [
        -0.016 + breathSlow * 0.004 + walkS * 0.011 * moveFactor,
        0.312 + breath * 0.006 - walkBob * Math.abs(walkS) * 1.2,
        0.175 + moveFactor * 0.006,
      ]
    : [
        -0.016 + breathSlow * 0.004 + walkS * 0.012 * moveFactor,
        0.322 + breath * 0.0055 - walkBob * Math.abs(walkS) * 1.2,
        0.182 + moveFactor * 0.008,
      ];

  const patrolWepRot: Vec3Tuple = isShotgun
    ? [
        0.22 + breath * 0.018 + moveFactor * 0.06 + walkC * 0.024 * moveFactor,
        0.92 - walkS * 0.04 * moveFactor + clamp(turnRate * 0.04, -0.1, 0.1),
        -0.24 + breathSlow * 0.025 - walkS * 0.035 * moveFactor,
      ]
    : [
        0.21 + breath * 0.016 + moveFactor * 0.05 + walkC * 0.022 * moveFactor,
        0.86 - walkS * 0.04 * moveFactor + clamp(turnRate * 0.04, -0.1, 0.1),
        -0.2 + breathSlow * 0.02 - walkS * 0.03 * moveFactor,
      ];

  const patrolPelvisOff: Vec3Tuple = [
    (1 - moveFactor) * breathSlow * 0.01,
    (1 - moveFactor) * breath * 0.006,
    0,
  ];
  const patrolPelvisRot: Vec3Tuple = [0, -0.04 * (1 - moveFactor), (1 - moveFactor) * breathSlow * 0.016];
  const patrolSpineRot: Vec3Tuple = [
    0.02 + (1 - moveFactor) * breath * 0.008 + moveFactor * (0.05 + 0.08 * runFactor),
    -0.16 * (1 - moveFactor * 0.25) - walkS * 0.04 * moveFactor,
    -(1 - moveFactor) * breathSlow * 0.012,
  ];
  const patrolChestRot: Vec3Tuple = [
    0.02 + (1 - moveFactor) * breath * 0.007 + moveFactor * (0.04 + 0.06 * runFactor),
    -0.3 * (1 - moveFactor * 0.2) - walkS * 0.05 * moveFactor,
    0,
  ];
  const patrolHeadRot: Vec3Tuple = [
    0.02 + (1 - moveFactor) * breath * -0.01,
    0.38 * (1 - moveFactor * 0.35) + (1 - moveFactor) * scanYaw + clamp(turnRate * 0.08, -0.2, 0.2),
    (1 - moveFactor) * breathSlow * 0.025,
  ];

  // --- Combat Cheek-Weld Aim Stance (Shotgun & AK-47) ---
  // Notice: pelvisY + spineY + chestY + wepRot.y === 0, so world barrel aims dead-on +Z!
  //         spineX + chestX + wepRot.x === 0 when aimP=0, so world barrel is dead-level!
  const aimWepPosBase: Vec3Tuple = isShotgun
    ? [-0.088, 0.448 + breath * 0.0025 + walk2S * 0.005 * moveFactor, 0.194]
    : [-0.088, 0.452 + breath * 0.002 + walk2S * 0.005 * moveFactor, 0.2];
  const aimWepRotBase: Vec3Tuple = isShotgun
    ? [-0.06 + aimP * 0.86 + breath * 0.004, 0.7, -0.02]
    : [-0.07 + aimP * 0.86 + breath * 0.004, 0.64, -0.015];

  // Full-auto / burst AK-47 cyclic harmonics (kick back, muzzle climb, sustained lean)
  const autoKick = !isShotgun && mode === 'fire_auto' ? clamp(firePulse, 0, 1) : 0;
  const autoHeat = !isShotgun && mode === 'fire_auto' ? clamp(burstHeat, 0, 1) : 0;
  const autoVibPitch = autoHeat * (Math.sin(clockTime * 54) * 0.016 - 0.036);
  const autoVibYaw = autoHeat * Math.sin(clockTime * 41) * 0.014;
  const autoVibRoll = autoHeat * Math.cos(clockTime * 47) * 0.028;

  const aimWepPos: Vec3Tuple = [
    aimWepPosBase[0] + autoHeat * Math.sin(clockTime * 37) * 0.003,
    aimWepPosBase[1] + autoKick * 0.009 + autoHeat * 0.004,
    aimWepPosBase[2] - autoKick * 0.022 - autoHeat * 0.015,
  ];
  const aimWepRot: Vec3Tuple = [
    aimWepRotBase[0] - autoKick * 0.052 + autoVibPitch,
    aimWepRotBase[1] + autoVibYaw,
    aimWepRotBase[2] + autoKick * 0.038 + autoVibRoll,
  ];

  const aimPelvisOff: Vec3Tuple = [0, -0.015 - 0.008 * autoHeat, -0.006 * autoHeat];
  const aimPelvisRot: Vec3Tuple = [0.02, -0.06, 0];
  const aimSpineRot: Vec3Tuple = isShotgun
    ? [0.03 + aimP * 0.16, -0.22, 0.01]
    : [0.035 + aimP * 0.16 + 0.04 * autoHeat - 0.024 * autoKick, -0.2, 0.01];
  const aimChestRot: Vec3Tuple = isShotgun
    ? [0.03 + aimP * 0.22, -0.42, 0.02]
    : [0.035 + aimP * 0.22 + 0.05 * autoHeat - 0.036 * autoKick, -0.38 - 0.018 * autoKick, 0.015];
  const aimHeadRot: Vec3Tuple = isShotgun
    ? [0.11 + aimP * 0.42, 0.56, -0.09]
    : [0.1 + aimP * 0.42 - 0.02 * autoKick, 0.5, -0.085];

  const stanceWeight = aW * (1 - moveFactor * 0.88);

  return {
    wepScale,
    wepPos: lerp3(patrolWepPos, aimWepPos, aW),
    wepRot: lerp3(patrolWepRot, aimWepRot, aW),
    pelvisOffset: lerp3(patrolPelvisOff, aimPelvisOff, aW),
    pelvisRot: lerp3(patrolPelvisRot, aimPelvisRot, aW),
    spineRot: lerp3(patrolSpineRot, aimSpineRot, aW),
    chestRot: lerp3(patrolChestRot, aimChestRot, aW),
    headRot: lerp3(patrolHeadRot, aimHeadRot, aW),
    stanceWeight,
    leftHipRot: [-0.22, 0.14, 0.07],
    leftKneeRot: [0.34, 0, 0],
    leftAnkleRot: [-0.1, 0, -0.03],
    rightHipRot: [0.24, -0.1, -0.06],
    rightKneeRot: [0.26, 0, 0],
    rightAnkleRot: [-0.08, 0, 0.03],
    rightElbowPole,
    leftElbowPole,
    rightHandWepRot,
    leftHandWepRot,
    pumpBack: 0,
    boltBack: autoKick,
    triggerPull: autoKick > 0.1 || autoHeat > 0.1 ? 0.85 : 0,
    shellShouldEject: false,
  };
}
