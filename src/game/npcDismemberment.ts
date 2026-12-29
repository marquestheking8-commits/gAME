/**
 * Pure TypeScript NPC Dismemberment, Hit-Zone Classification, Wound States,
 * and Frame-by-Frame Hand-Crafted Trauma / Crawl / Limp / Arm-Clutch / Death Animations.
 *
 * Grounded in PS2 GTA III / Vice City / San Andreas combat choreography plus
 * responsive tactical wound reactions:
 *   - Low-power weapons (9mm, SMGs, melee bat/knife) NEVER sever limbs/head:
 *     instead they inflict leg limping, leg-crippled crawling, opposite-hand
 *     arm clutching, and multi-stage knee-drop deaths.
 *   - High-power weapons (Shotgun, Sawn-Off, Sniper, Revolver, AK-47, RPG,
 *     Grenade, Katana) blast off the struck limb or head with arterial blood
 *     fountains, severed chunk launches, blind headless knee-drops, stump
 *     clutching, or one-legged crawling.
 */

import type { JointPose } from './npcAnimPresets';

export type HitZone =
  | 'head'
  | 'torso'
  | 'left_arm'
  | 'right_arm'
  | 'left_leg'
  | 'right_leg';

export type WeaponPowerTier = 'low' | 'high';

export type LegWoundState = 'none' | 'limp' | 'crawl';

export type ArmWoundState = 'none' | 'clutch' | 'severed';

export type DetailedDeathStyle =
  | 'knee_drop_forward'
  | 'knee_drop_side'
  | 'spin_collapse'
  | 'headless_stagger_collapse'
  | 'supine_blast'
  | 'prone_blast';

export interface NpcTraumaState {
  headSevered: boolean;
  leftArmState: ArmWoundState;
  rightArmState: ArmWoundState;
  leftLegSevered: boolean;
  rightLegSevered: boolean;
  legWoundState: LegWoundState;
  woundedLegSide: 'left' | 'right' | null;
  legTrauma: number;
  armTraumaL: number;
  armTraumaR: number;
  crawlPhase: number;
  crawlBleedTimer: number;
  headlessStaggerTimer: number;
  bloodFountainTimer: number;
}

export function createInitialNpcTraumaState(): NpcTraumaState {
  return {
    headSevered: false,
    leftArmState: 'none',
    rightArmState: 'none',
    leftLegSevered: false,
    rightLegSevered: false,
    legWoundState: 'none',
    woundedLegSide: null,
    legTrauma: 0,
    armTraumaL: 0,
    armTraumaR: 0,
    crawlPhase: 0,
    crawlBleedTimer: 0,
    headlessStaggerTimer: 0,
    bloodFountainTimer: 0,
  };
}

const HIGH_POWER_WEAPONS = new Set<string>([
  'revolver',
  'shotgun',
  'sawnoff',
  'ak47',
  'sniper',
  'rpg',
  'grenade',
  'katana',
  'explosion',
]);

export function getWeaponPowerTier(weaponId: string): WeaponPowerTier {
  return HIGH_POWER_WEAPONS.has(weaponId) ? 'high' : 'low';
}

export function canWeaponDismemberZone(
  weaponId: string,
  zone: HitZone,
  damage: number,
  currentHp: number,
  zoneTraumaAfterHit: number
): boolean {
  if (getWeaponPowerTier(weaponId) !== 'high') return false;
  if (zone === 'torso') return false;
  // Heavy blast / precision / blade weapons sever cleanly on direct limb or head strike
  if (
    weaponId === 'shotgun' ||
    weaponId === 'sawnoff' ||
    weaponId === 'sniper' ||
    weaponId === 'rpg' ||
    weaponId === 'grenade' ||
    weaponId === 'explosion' ||
    weaponId === 'katana'
  ) {
    return true;
  }
  // Revolver (.357 Magnum) and AK-47 sever on high-damage/lethal or concentrated limb hits
  if (weaponId === 'revolver') {
    return damage >= 48 || currentHp <= damage || zoneTraumaAfterHit >= 42;
  }
  if (weaponId === 'ak47') {
    return currentHp <= damage || zoneTraumaAfterHit >= 55;
  }
  return false;
}

export interface ZoneBoneTargets {
  headY: number;
  chestY: number;
  leftArmX: number;
  leftArmY: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmY: number;
  rightArmZ: number;
  leftLegX: number;
  leftLegY: number;
  leftLegZ: number;
  rightLegX: number;
  rightLegY: number;
  rightLegZ: number;
}

/**
 * Classifies a 3D world-space impact point into an anatomical NPC hit zone
 * using the NPC's local coordinate frame (+Z forward, +Y up, +X left, -X right).
 */
export function classifyNpcHitZone(input: {
  impactWorldX: number;
  impactWorldY: number;
  impactWorldZ: number;
  npcWorldX: number;
  npcWorldY: number;
  npcWorldZ: number;
  npcYaw: number;
  /** Optional true world positions of key bones when available */
  bones?: Partial<ZoneBoneTargets>;
}): HitZone {
  const {
    impactWorldX,
    impactWorldY,
    impactWorldZ,
    npcWorldX,
    npcWorldY,
    npcWorldZ,
    npcYaw,
  } = input;

  const dx = impactWorldX - npcWorldX;
  const dy = impactWorldY - npcWorldY;
  const dz = impactWorldZ - npcWorldZ;

  // Convert world offset into NPC local space (+X = character left, +Z = forward)
  const sinY = Math.sin(npcYaw);
  const cosY = Math.cos(npcYaw);
  const localX = dx * cosY - dz * sinY;

  // 1. Head zone (neck/skull above ~1.42m standing height)
  if (dy >= 1.41) {
    return 'head';
  }

  // 2. Leg zone (below pelvis ~0.86m)
  if (dy < 0.86) {
    return localX >= 0 ? 'left_leg' : 'right_leg';
  }

  // 3. Upper body (0.86m .. 1.41m): distinguish arms vs central torso
  // Shoulder sockets are at +/- 0.24m X, arms hang/swing outside +/- 0.145m
  if (Math.abs(localX) >= 0.145) {
    return localX >= 0 ? 'left_arm' : 'right_arm';
  }

  return 'torso';
}

export interface HitTraumaResult {
  zone: HitZone;
  powerTier: WeaponPowerTier;
  severedPart: 'head' | 'left_arm' | 'right_arm' | 'left_leg' | 'right_leg' | null;
  damageMultiplier: number;
  shouldKillImmediately: boolean;
  shouldEnterCrawl: boolean;
  shouldEnterLimp: boolean;
  shouldClutchArm: 'left' | 'right' | null;
  recommendedDeathStyle: DetailedDeathStyle;
}

/**
 * Evaluates anatomical trauma, dismemberment, wound states (limp/crawl/arm-clutch),
 * and detailed PS2 death selection for a single hit on an NPC.
 */
export function applyZoneTraumaToNpc(
  trauma: NpcTraumaState,
  input: {
    zone: HitZone;
    weaponId: string;
    baseDamage: number;
    currentHp: number;
    hitLocalZ: number;
    hitLocalX: number;
    forceAirborne: boolean;
    npcId: number;
  }
): HitTraumaResult {
  const { zone, weaponId, baseDamage, currentHp, hitLocalZ, hitLocalX, forceAirborne, npcId } =
    input;
  const powerTier = getWeaponPowerTier(weaponId);

  let zoneMult = 1.0;
  if (zone === 'head') zoneMult = 2.15;
  else if (zone === 'left_leg' || zone === 'right_leg') zoneMult = 0.78;
  else if (zone === 'left_arm' || zone === 'right_arm') zoneMult = 0.82;

  const estDamage = Math.max(1, Math.round(baseDamage * zoneMult));

  let severedPart: HitTraumaResult['severedPart'] = null;
  let shouldKillImmediately = false;
  let shouldEnterCrawl = trauma.legWoundState === 'crawl';
  let shouldEnterLimp = trauma.legWoundState === 'limp';
  let shouldClutchArm: 'left' | 'right' | null = null;

  if (zone === 'head') {
    if (canWeaponDismemberZone(weaponId, 'head', estDamage, currentHp, estDamage)) {
      trauma.headSevered = true;
      trauma.bloodFountainTimer = Math.max(trauma.bloodFountainTimer, 2.25);
      trauma.headlessStaggerTimer = 0.95;
      severedPart = 'head';
      shouldKillImmediately = true;
    }
  } else if (zone === 'left_arm') {
    trauma.armTraumaL += estDamage;
    if (
      trauma.leftArmState !== 'severed' &&
      canWeaponDismemberZone(weaponId, 'left_arm', estDamage, currentHp, trauma.armTraumaL)
    ) {
      trauma.leftArmState = 'severed';
      trauma.bloodFountainTimer = Math.max(trauma.bloodFountainTimer, 1.9);
      severedPart = 'left_arm';
      shouldClutchArm = 'left';
    } else if (trauma.leftArmState === 'none') {
      trauma.leftArmState = 'clutch';
      shouldClutchArm = 'left';
    }
  } else if (zone === 'right_arm') {
    trauma.armTraumaR += estDamage;
    if (
      trauma.rightArmState !== 'severed' &&
      canWeaponDismemberZone(weaponId, 'right_arm', estDamage, currentHp, trauma.armTraumaR)
    ) {
      trauma.rightArmState = 'severed';
      trauma.bloodFountainTimer = Math.max(trauma.bloodFountainTimer, 1.9);
      severedPart = 'right_arm';
      shouldClutchArm = 'right';
    } else if (trauma.rightArmState === 'none') {
      trauma.rightArmState = 'clutch';
      shouldClutchArm = 'right';
    }
  } else if (zone === 'left_leg' || zone === 'right_leg') {
    const legSide = zone === 'left_leg' ? 'left' : 'right';
    trauma.legTrauma += estDamage;
    trauma.woundedLegSide = trauma.woundedLegSide || legSide;

    const alreadySevered =
      legSide === 'left' ? trauma.leftLegSevered : trauma.rightLegSevered;
    if (
      !alreadySevered &&
      canWeaponDismemberZone(weaponId, zone, estDamage, currentHp, trauma.legTrauma)
    ) {
      if (legSide === 'left') trauma.leftLegSevered = true;
      else trauma.rightLegSevered = true;
      trauma.legWoundState = 'crawl';
      trauma.crawlBleedTimer = Math.max(trauma.crawlBleedTimer, 6.2);
      trauma.bloodFountainTimer = Math.max(trauma.bloodFountainTimer, 2.0);
      severedPart = zone;
      shouldEnterCrawl = true;
      shouldEnterLimp = false;
    } else if (trauma.legWoundState !== 'crawl') {
      // Low-power gun or non-severing hit: moderate damage -> limp, heavy/repeated leg trauma -> crawl
      if (trauma.legTrauma >= 52 || (trauma.woundedLegSide !== legSide && trauma.legTrauma >= 34)) {
        trauma.legWoundState = 'crawl';
        trauma.crawlBleedTimer = Math.max(trauma.crawlBleedTimer, 5.5);
        shouldEnterCrawl = true;
        shouldEnterLimp = false;
      } else {
        trauma.legWoundState = 'limp';
        shouldEnterLimp = true;
      }
    }
  }

  // Pick realistic GTA PS2-style death animation based on trauma & impact
  let recommendedDeathStyle: DetailedDeathStyle;
  if (trauma.headSevered) {
    recommendedDeathStyle = 'headless_stagger_collapse';
  } else if (forceAirborne || powerTier === 'high' && (weaponId === 'rpg' || weaponId === 'grenade' || weaponId === 'shotgun' || weaponId === 'sawnoff')) {
    recommendedDeathStyle = hitLocalZ <= 0.15 ? 'supine_blast' : 'prone_blast';
  } else if (zone === 'torso' || zone === 'head' || trauma.legWoundState === 'limp') {
    const mod = (npcId + Math.round(trauma.legTrauma)) % 3;
    if (Math.abs(hitLocalX) > 0.55) {
      recommendedDeathStyle = mod === 0 ? 'spin_collapse' : 'knee_drop_side';
    } else {
      recommendedDeathStyle = mod === 2 ? 'knee_drop_side' : 'knee_drop_forward';
    }
  } else {
    recommendedDeathStyle = hitLocalZ <= 0.12 ? 'supine_blast' : 'prone_blast';
  }

  return {
    zone,
    powerTier,
    severedPart,
    damageMultiplier: zoneMult,
    shouldKillImmediately,
    shouldEnterCrawl,
    shouldEnterLimp,
    shouldClutchArm,
    recommendedDeathStyle,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Hand-crafted asymmetric wounded-leg LIMP overlay.
 * Modulates a base locomotion JointPose so the wounded leg takes short, hesitant
 * stiff steps, pelvis dips sharply onto the good leg while hiking the hurt hip,
 * and the wounded-side hand drops defensively toward the hurt thigh/hip.
 */
export function evaluateWoundedLimpOverlay(
  basePose: JointPose,
  woundedLeg: 'left' | 'right',
  phase: number,
  speed: number,
  clockTime: number
): JointPose {
  const out: JointPose = { ...basePose };
  const moveMix = clamp(speed / 1.1, 0, 1);
  const wSign = woundedLeg === 'left' ? 1 : -1;
  // Gait beat peaking when weight shifts onto wounded leg (sin(phase) > 0 -> left forward)
  const rawBeat = woundedLeg === 'left' ? Math.sin(phase) : -Math.sin(phase);
  const hurtLoad = clamp(rawBeat * 0.5 + 0.5, 0, 1) * moveMix;

  // Favor injured leg: drop pelvis on hurt load, tilt torso away to unweight it
  out.pelvisY = Math.max(0.76, out.pelvisY - 0.045 - 0.048 * hurtLoad);
  out.pelvisRoll += -wSign * (0.095 + 0.085 * hurtLoad);
  out.spinePitch += 0.14 + 0.06 * hurtLoad;
  out.spineRoll += wSign * (0.08 + 0.09 * hurtLoad);
  out.chestPitch += 0.08;
  out.chestRoll += wSign * 0.06;
  out.headPitch -= 0.12;
  out.headYaw += Math.sin(clockTime * 2.4) * 0.08;

  if (woundedLeg === 'left') {
    out.lHipX = out.lHipX * 0.42 - 0.12;
    out.lHipZ = 0.08;
    out.lKneeX = Math.max(0.28, out.lKneeX * 0.55 + 0.28);
    out.lAnkleX = clamp(-out.lHipX * 0.35 - out.lKneeX * 0.3, -0.35, 0.45);
    out.rKneeX = Math.max(0.14, out.rKneeX + 0.1 * hurtLoad);
    // Left hand drops to guard wounded left hip/thigh
    out.lShX = lerp(out.lShX, -0.36, 0.85);
    out.lShY = 0.22;
    out.lShZ = 0.14;
    out.lElbX = -0.95;
  } else {
    out.rHipX = out.rHipX * 0.42 - 0.12;
    out.rHipZ = -0.08;
    out.rKneeX = Math.max(0.28, out.rKneeX * 0.55 + 0.28);
    out.rAnkleX = clamp(-out.rHipX * 0.35 - out.rKneeX * 0.3, -0.35, 0.45);
    out.lKneeX = Math.max(0.14, out.lKneeX + 0.1 * hurtLoad);
    // Right hand drops to guard wounded right hip/thigh
    out.rShX = lerp(out.rShX, -0.36, 0.85);
    out.rShY = -0.22;
    out.rShZ = -0.14;
    out.rElbX = -0.95;
  }

  return out;
}

/**
 * Hand-crafted GTA PS2 arm-clutch / severed-stump-clutch overlay.
 * - Intact wounded arm: injured elbow tucked across lower ribs, opposite hand
 *   reaches across torso to cradle/hold the hurt forearm tightly.
 * - Severed arm: remaining shoulder stump jerks upward/outward trembling, while
 *   surviving hand presses tight against the bleeding shoulder stump.
 */
export function evaluateArmClutchOverlay(
  basePose: JointPose,
  injuredSide: 'left' | 'right',
  isSevered: boolean,
  clockTime: number,
  blend = 1
): JointPose {
  const out: JointPose = { ...basePose };
  const b = clamp(blend, 0, 1);
  if (b <= 1e-3) return out;

  const sideSign = injuredSide === 'left' ? 1 : -1;
  const shiver = Math.sin(clockTime * 11.5) * 0.032;

  out.spinePitch = lerp(out.spinePitch, out.spinePitch + 0.16, b);
  out.chestPitch = lerp(out.chestPitch, out.chestPitch + 0.14, b);
  out.chestYaw = lerp(out.chestYaw, -sideSign * 0.22, b);
  out.chestRoll = lerp(out.chestRoll, -sideSign * 0.11, b);
  out.headPitch = lerp(out.headPitch, 0.14, b);
  out.headYaw = lerp(out.headYaw, sideSign * 0.24, b);

  if (injuredSide === 'left') {
    if (isSevered) {
      // Left arm blown off -> left shoulder stump pulls back/up, right hand grabs left shoulder
      out.lShX = lerp(out.lShX, 0.24 + shiver, b);
      out.lShY = lerp(out.lShY, 0, b);
      out.lShZ = lerp(out.lShZ, 0.42 + shiver, b);
      out.lElbX = lerp(out.lElbX, -0.35, b);

      out.rShX = lerp(out.rShX, -1.18 + shiver, b);
      out.rShY = lerp(out.rShY, 0.72, b);
      out.rShZ = lerp(out.rShZ, 0.22, b);
      out.rElbX = lerp(out.rElbX, -1.78, b);
      out.rElbY = lerp(out.rElbY, 0.24, b);
    } else {
      // Left arm wounded -> left arm cradles across stomach/chest, right hand holds left forearm
      out.lShX = lerp(out.lShX, -0.46 + shiver, b);
      out.lShY = lerp(out.lShY, -0.48, b);
      out.lShZ = lerp(out.lShZ, -0.14, b);
      out.lElbX = lerp(out.lElbX, -1.56, b);
      out.lElbY = lerp(out.lElbY, -0.25, b);

      out.rShX = lerp(out.rShX, -0.82 + shiver * 0.5, b);
      out.rShY = lerp(out.rShY, 0.64, b);
      out.rShZ = lerp(out.rShZ, 0.14, b);
      out.rElbX = lerp(out.rElbX, -1.42, b);
    }
  } else {
    if (isSevered) {
      // Right arm blown off -> right shoulder stump recoils, left hand presses onto right shoulder
      out.rShX = lerp(out.rShX, 0.24 + shiver, b);
      out.rShY = lerp(out.rShY, 0, b);
      out.rShZ = lerp(out.rShZ, -0.42 - shiver, b);
      out.rElbX = lerp(out.rElbX, -0.35, b);

      out.lShX = lerp(out.lShX, -1.18 + shiver, b);
      out.lShY = lerp(out.lShY, -0.72, b);
      out.lShZ = lerp(out.lShZ, -0.22, b);
      out.lElbX = lerp(out.lElbX, -1.78, b);
      out.lElbY = lerp(out.lElbY, -0.24, b);
    } else {
      // Right arm wounded -> right arm tucks tight across ribs, left hand clutches right forearm
      out.rShX = lerp(out.rShX, -0.46 + shiver, b);
      out.rShY = lerp(out.rShY, 0.48, b);
      out.rShZ = lerp(out.rShZ, 0.14, b);
      out.rElbX = lerp(out.rElbX, -1.56, b);
      out.rElbY = lerp(out.rElbY, 0.25, b);

      out.lShX = lerp(out.lShX, -0.82 + shiver * 0.5, b);
      out.lShY = lerp(out.lShY, -0.64, b);
      out.lShZ = lerp(out.lShZ, -0.14, b);
      out.lElbX = lerp(out.lElbX, -1.42, b);
    }
  }

  return out;
}

export interface CrawlPoseSample {
  rootPitch: number;
  rootRoll: number;
  rootHeight: number;
  pose: JointPose;
  /** True during the forceful pull stroke so ground speed surges realistically */
  pullSurge: number;
}

/**
 * Hand-crafted frame-by-frame belly/forearm CRAWL animation.
 * Used when an NPC's leg is blasted off or crippled by leg trauma:
 *   - Root pitches forward ~1.36 rad (+X) so belly faces ground and head faces +Z.
 *   - Alternating forearm pull cycle: reach hand ahead onto pavement -> plant elbow/palm ->
 *     pull torso forward while surviving leg pushes weakly and stump trails.
 *   - Head lifts (`headPitch = -0.88`) and glances back over shoulder in panic.
 */
export function evaluateCrawlPose(
  crawlPhase: number,
  leftLegSevered: boolean,
  rightLegSevered: boolean,
  leftArmSevered: boolean,
  rightArmSevered: boolean,
  lookBackYaw: number,
  clockTime: number
): CrawlPoseSample {
  const s = Math.sin(crawlPhase);
  const c = Math.cos(crawlPhase);
  const lReach = clamp(s, 0, 1);
  const lPull = clamp(-s, 0, 1);
  const rReach = clamp(-s, 0, 1);
  const rPull = clamp(s, 0, 1);

  const lActive = !leftArmSevered;
  const rActive = !rightArmSevered;

  // In +1.36 rad forward-pitched root:
  //   shoulderX = -2.35 points arm forward along +Z (ahead of head toward ground);
  //   shoulderX = -0.85 pulls arm down/back toward chest/ribs.
  const lArmX = lActive
    ? lerp(-0.92, -2.32, smooth01(lReach)) + 0.14 * lPull
    : 0.15;
  const rArmX = rActive
    ? lerp(-0.92, -2.32, smooth01(rReach)) + 0.14 * rPull
    : 0.15;

  const lArmZ = lActive ? 0.34 + 0.16 * Math.max(0, c) : 0.25;
  const rArmZ = rActive ? -0.34 - 0.16 * Math.max(0, -c) : -0.25;
  const lElbX = lActive ? lerp(-1.42, -0.58, smooth01(lReach)) : -0.3;
  const rElbX = rActive ? lerp(-1.42, -0.58, smooth01(rReach)) : -0.3;

  // Surviving leg bends & pushes weakly against pavement
  const lHipX = leftLegSevered ? 0.08 : -0.18 - 0.24 * rPull;
  const lKneeX = leftLegSevered ? 0.12 : 0.34 + 0.56 * rPull;
  const rHipX = rightLegSevered ? 0.08 : -0.18 - 0.24 * lPull;
  const rKneeX = rightLegSevered ? 0.12 : 0.34 + 0.56 * lPull;

  const pullSurge = Math.max(lActive ? lPull : 0, rActive ? rPull : 0);

  const pose: JointPose = {
    pelvisY: 0.88,
    pelvisX: 0,
    pelvisZ: 0,
    pelvisPitch: 0,
    pelvisYaw: s * 0.16,
    pelvisRoll: c * 0.11,
    spinePitch: -0.14 - 0.05 * pullSurge,
    spineYaw: -s * 0.18,
    spineRoll: -c * 0.08,
    chestPitch: -0.22 - 0.06 * pullSurge,
    chestYaw: -s * 0.22,
    chestRoll: -c * 0.06,
    headPitch: -0.82 + Math.sin(clockTime * 3.8) * 0.08,
    headYaw: clamp(lookBackYaw, -0.85, 0.85),
    headRoll: c * 0.1,
    lHipX,
    lHipY: leftLegSevered ? 0 : 0.14,
    lHipZ: leftLegSevered ? 0.08 : 0.18,
    lKneeX,
    lAnkleX: 0.65,
    rHipX,
    rHipY: rightLegSevered ? 0 : -0.14,
    rHipZ: rightLegSevered ? -0.08 : -0.18,
    rKneeX,
    rAnkleX: 0.65,
    lShX: lArmX,
    lShY: lActive ? 0.22 : 0,
    lShZ: lArmZ,
    lElbX,
    lElbY: 0,
    lElbZ: 0,
    lHandX: 0,
    lHandZ: 0,
    rShX: rArmX,
    rShY: rActive ? -0.22 : 0,
    rShZ: rArmZ,
    rElbX,
    rElbY: 0,
    rElbZ: 0,
    rHandX: 0,
    rHandZ: 0,
  };

  return {
    rootPitch: 1.38 + 0.04 * pullSurge,
    rootRoll: c * 0.09,
    rootHeight: 0.19 + 0.025 * Math.abs(s),
    pose,
    pullSurge,
  };
}

export interface DetailedDeathSample {
  rootHeightOffset: number;
  rootPitch: number;
  rootRoll: number;
  rootYawOffset: number;
  pose: JointPose;
}

/**
 * Hand-crafted frame-by-frame PS2 GTA death choreography:
 *   - `knee_drop_forward`: Stagger back clutching chest/throat -> hard drop onto
 *     both knees on pavement (`0.22..0.55`) -> brief agonized gasp sway (`0.55..0.70`) ->
 *     pitch forward face-first onto asphalt with arm sprawl & bounce (`0.70..1.0`).
 *   - `knee_drop_side`: Drop to one knee clutching gut -> side sprawl onto hip/shoulder.
 *   - `spin_collapse`: 115-deg spin buckling through knees onto shoulder/back.
 *   - `headless_stagger_collapse`: Blindly takes 2 flailing steps clutching at neck
 *     stump (`0.0..0.46`), collapses onto knees (`0.46..0.72`), drops flat (`0.72..1.0`).
 *   - `supine_blast` / `prone_blast`: Heavy airborne / shotgun blast collapse.
 */
export function evaluateDetailedDeathPose(input: {
  style: DetailedDeathStyle;
  progress: number;
  sideSign: number;
  headTurn: number;
  armSpreadL: number;
  armSpreadR: number;
  kneeBendL: number;
  kneeBendR: number;
  hitVerticalPos: number;
}): DetailedDeathSample {
  const u = clamp(input.progress, 0, 1);
  const s = input.sideSign >= 0 ? 1 : -1;

  // Base neutral pose
  const p: JointPose = {
    pelvisY: 0.88,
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

  if (input.style === 'knee_drop_forward') {
    // Stage 1 (0..0.24): recoil stagger & grab chest
    // Stage 2 (0.24..0.56): drop sharply onto both knees, knees touching y=0
    // Stage 3 (0.56..0.72): agonized sway on knees, head hangs
    // Stage 4 (0.72..1.0): pitch forward onto pavement + impact bounce
    const st1 = smooth01(u / 0.24);
    const kneeDrop = smooth01((u - 0.18) / 0.36);
    const gaspSway = u > 0.52 && u < 0.78 ? Math.sin(((u - 0.52) / 0.26) * Math.PI) : 0;
    const facePlant = smooth01((u - 0.66) / 0.34);
    const bounce =
      u > 0.88 ? Math.sin(((u - 0.88) / 0.12) * Math.PI) * 0.04 : 0;

    // On knees: thigh length 0.39 + hip offset 0.04 -> pelvisY ~ 0.44 keeps kneeCaps on y=0!
    const kneelPelvisY = lerp(0.88, 0.45, kneeDrop);
    p.pelvisY = lerp(kneelPelvisY, 0.84, facePlant);

    // Legs bend to ~1.62 rad at knee while hip swings slightly back (-0.08) so shins trail flat behind
    const kneelHip = -0.14 * kneeDrop;
    const kneelKnee = 1.62 * kneeDrop;
    p.lHipX = lerp(kneelHip, -0.12, facePlant);
    p.rHipX = lerp(kneelHip, -0.22, facePlant);
    p.lHipZ = 0.14 * kneeDrop + 0.08 * facePlant;
    p.rHipZ = -0.14 * kneeDrop - 0.08 * facePlant;
    p.lKneeX = lerp(kneelKnee, 0.48, facePlant);
    p.rKneeX = lerp(kneelKnee, 0.24, facePlant);
    p.lAnkleX = 0.78 * kneeDrop;
    p.rAnkleX = 0.78 * kneeDrop;

    // Torso hunches forward while clutching chest on knees, then relaxes flat
    p.spinePitch = 0.34 * kneeDrop * (1 - facePlant) + 0.05 * facePlant;
    p.chestPitch = 0.28 * kneeDrop * (1 - facePlant) - 0.04 * facePlant;
    p.chestYaw = s * 0.16 * gaspSway + s * 0.08 * facePlant;
    p.headPitch = -0.16 * st1 + 0.32 * kneeDrop * (1 - facePlant) - 0.24 * facePlant;
    p.headYaw = input.headTurn * facePlant;

    // Hands clutch chest/gut on knees, then sprawl out forward/sideways as body hits asphalt
    const clutchEnv = st1 * (1 - facePlant);
    p.lShX = lerp(-1.05 * clutchEnv, -1.78, facePlant);
    p.lShY = lerp(-0.42 * clutchEnv, -0.25, facePlant);
    p.lShZ = lerp(-0.14 * clutchEnv, 0.56, facePlant);
    p.lElbX = lerp(-1.55 * clutchEnv, -0.78, facePlant);

    p.rShX = lerp(-1.08 * clutchEnv, -1.62, facePlant);
    p.rShY = lerp(0.42 * clutchEnv, 0.25, facePlant);
    p.rShZ = lerp(0.14 * clutchEnv, -0.56, facePlant);
    p.rElbX = lerp(-1.58 * clutchEnv, -0.68, facePlant);

    // Pitch root forward cleanly onto chest at facePlant
    const rootPitch =
      -0.14 * st1 * (1 - kneeDrop) +
      0.16 * kneeDrop * (1 - facePlant) +
      (Math.PI * 0.5) * facePlant;
    const rootHeightOffset =
      0.02 +
      0.15 * facePlant +
      bounce +
      input.hitVerticalPos;

    return {
      rootHeightOffset,
      rootPitch,
      rootRoll: s * (0.09 * gaspSway + 0.16 * facePlant),
      rootYawOffset: s * 0.18 * facePlant,
      pose: p,
    };
  }

  if (input.style === 'knee_drop_side') {
    const st1 = smooth01(u / 0.24);
    const drop = smooth01((u - 0.16) / 0.36);
    const topple = smooth01((u - 0.56) / 0.44);
    const bounce =
      u > 0.86 ? Math.sin(((u - 0.86) / 0.14) * Math.PI) * 0.04 : 0;

    // Asymmetric one-knee drop: hurt side knee down, other foot braced
    p.pelvisY = lerp(lerp(0.88, 0.49, drop), 0.82, topple);
    p.lHipX = lerp(s > 0 ? -0.18 * drop : -0.82 * drop, -0.45, topple);
    p.rHipX = lerp(s > 0 ? -0.82 * drop : -0.18 * drop, -0.15, topple);
    p.lKneeX = lerp(s > 0 ? 1.55 * drop : 1.38 * drop, input.kneeBendL, topple);
    p.rKneeX = lerp(s > 0 ? 1.38 * drop : 1.55 * drop, input.kneeBendR, topple);
    p.lHipZ = 0.16 * Math.max(drop, topple);
    p.rHipZ = -0.16 * Math.max(drop, topple);

    const clutch = st1 * (1 - topple * 0.7);
    p.spinePitch = 0.26 * clutch;
    p.spineRoll = s * 0.24 * topple;
    p.chestPitch = 0.22 * clutch;
    p.chestYaw = -s * 0.28 * drop;
    p.headPitch = 0.24 * drop * (1 - topple);
    p.headYaw = input.headTurn * topple;

    p.lShX = lerp(-0.92 * clutch, -0.45, topple);
    p.lShZ = lerp(-0.1 * clutch, input.armSpreadL * 0.75, topple);
    p.lElbX = lerp(-1.45 * clutch, -0.65, topple);
    p.rShX = lerp(-0.92 * clutch, -0.45, topple);
    p.rShZ = lerp(0.1 * clutch, -input.armSpreadR * 0.75, topple);
    p.rElbX = lerp(-1.45 * clutch, -0.65, topple);

    return {
      rootHeightOffset: 0.025 + 0.16 * topple + bounce + input.hitVerticalPos,
      rootPitch: 0.18 * drop * (1 - topple) + (Math.PI * 0.48) * topple,
      rootRoll: s * (0.28 * drop + 0.85 * topple),
      rootYawOffset: s * 0.42 * topple,
      pose: p,
    };
  }

  if (input.style === 'spin_collapse') {
    const spin = smooth01(u / 0.55);
    const fall = smooth01((u - 0.35) / 0.65);
    const buckle = Math.sin(fall * Math.PI) * 0.48;
    p.pelvisY = 0.88 - buckle * 0.32;
    p.spinePitch = -0.15 * spin + 0.1 * fall;
    p.chestYaw = s * 0.38 * spin;
    p.headYaw = input.headTurn * fall;
    p.lHipX = -0.48 * fall;
    p.rHipX = -0.22 * fall;
    p.lKneeX = input.kneeBendL * fall + buckle;
    p.rKneeX = input.kneeBendR * fall + buckle * 0.7;
    p.lShX = -0.55 * fall;
    p.lShZ = input.armSpreadL * fall;
    p.lElbX = -0.75 * fall;
    p.rShX = -0.45 * fall;
    p.rShZ = -input.armSpreadR * fall;
    p.rElbX = -0.65 * fall;

    return {
      rootHeightOffset: 0.025 + 0.17 * fall + input.hitVerticalPos,
      rootPitch: -(Math.PI * 0.5) * fall,
      rootRoll: s * 0.28 * fall,
      rootYawOffset: s * 1.95 * spin,
      pose: p,
    };
  }

  if (input.style === 'headless_stagger_collapse') {
    // 0..0.46: headless blind stagger 2 steps, hands reaching wildly toward neck stump
    // 0.46..0.74: collapse straight onto knees
    // 0.74..1.0: pitch forward flat
    const stag = clamp(u / 0.46, 0, 1);
    const kneel = smooth01((u - 0.42) / 0.3);
    const fall = smooth01((u - 0.7) / 0.3);
    const stagStep = Math.sin(stag * Math.PI * 3.0);

    p.pelvisY = lerp(lerp(0.88, 0.46, kneel), 0.84, fall);
    p.spinePitch = -0.22 * (1 - kneel) + 0.28 * kneel * (1 - fall);
    p.spineRoll = s * 0.14 * stagStep * (1 - kneel);
    p.chestPitch = -0.18 * (1 - kneel) + 0.22 * kneel * (1 - fall);
    p.chestYaw = 0.22 * stagStep * (1 - fall);

    // Hands reach up toward neck stump while staggering, then sprawl forward on fall
    p.lShX = lerp(-1.55 + 0.22 * stagStep, -1.78, fall);
    p.lShY = lerp(-0.35, -0.22, fall);
    p.lShZ = lerp(0.28, 0.62, fall);
    p.lElbX = lerp(-1.72, -0.68, fall);

    p.rShX = lerp(-1.55 - 0.22 * stagStep, -1.68, fall);
    p.rShY = lerp(0.35, 0.22, fall);
    p.rShZ = lerp(-0.28, -0.62, fall);
    p.rElbX = lerp(-1.72, -0.64, fall);

    p.lHipX = lerp(0.45 * stagStep, -0.16, Math.max(kneel, fall));
    p.rHipX = lerp(-0.45 * stagStep, -0.16, Math.max(kneel, fall));
    p.lKneeX = lerp(Math.max(0.15, 0.52 * Math.abs(stagStep)), lerp(1.62, 0.38, fall), kneel);
    p.rKneeX = lerp(Math.max(0.15, 0.52 * Math.abs(stagStep)), lerp(1.62, 0.24, fall), kneel);

    return {
      rootHeightOffset: 0.02 + 0.155 * fall + input.hitVerticalPos,
      rootPitch: -0.14 * (1 - kneel) + (Math.PI * 0.5) * fall,
      rootRoll: s * (0.14 * stagStep * (1 - fall) + 0.12 * fall),
      rootYawOffset: s * 0.26 * stag * (1 - fall),
      pose: p,
    };
  }

  // Fallback supine_blast / prone_blast
  const isSupine = input.style === 'supine_blast';
  const st1 = smooth01(u / 0.22);
  const st2 = smooth01((u - 0.18) / 0.54);
  const st3 = smooth01((u - 0.72) / 0.28);
  const bounce =
    u > 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.045 * (1 - st3 * 0.6) : 0;
  const fallPitch = isSupine ? -Math.PI * 0.5 : Math.PI * 0.5;
  const recoil = isSupine ? -0.24 : 0.28;
  const currentPitch =
    recoil * st1 * (1 - st2) + fallPitch * st2 + (isSupine ? 0.06 : -0.06) * bounce;
  const buckle = Math.sin(st2 * Math.PI) * 0.62;

  p.pelvisY = 0.88 - Math.sin(st2 * Math.PI) * 0.22 + st2 * 0.02;
  p.pelvisRoll = s * 0.08 * st2;
  p.spinePitch = (isSupine ? -0.18 : 0.26) * st1 * (1 - st2);
  p.chestPitch = (isSupine ? -0.14 : 0.22) * st1 * (1 - st2);
  p.headYaw = input.headTurn * st2;
  p.lShX = (isSupine ? -0.28 : -1.85) * st2;
  p.lShZ = (isSupine ? input.armSpreadL : 0.62) * st2;
  p.lElbX = (isSupine ? -0.68 : -0.92) * st2;
  p.rShX = (isSupine ? -0.22 : -1.62) * st2;
  p.rShZ = (isSupine ? -input.armSpreadR : -0.58) * st2;
  p.rElbX = (isSupine ? -0.54 : -0.78) * st2;
  p.lHipX = -(input.kneeBendL * 0.68 * st2 + buckle);
  p.rHipX = -(input.kneeBendR * 0.52 * st2 + buckle * 0.72);
  p.lKneeX = input.kneeBendL * st2 + buckle;
  p.rKneeX = input.kneeBendR * st2 + buckle * 0.85;

  return {
    rootHeightOffset:
      0.02 +
      (isSupine ? 0.175 : 0.168) * Math.abs(Math.sin(currentPitch)) +
      bounce +
      input.hitVerticalPos,
    rootPitch: currentPitch,
    rootRoll: s * 0.18 * st2,
    rootYawOffset: 0,
    pose: p,
  };
}
