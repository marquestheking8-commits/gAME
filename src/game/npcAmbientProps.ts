/**
 * Pure TypeScript Urbanize / Busy-Pedestrians-Style Ambient NPC Activities
 * & Hand-Crafted Frame-by-Frame Prop Animations:
 *   - `phone`: Holding detailed PS2 cell phone to ear (`phone_in` -> `phone_talk` -> screen glance)
 *   - `handbag`: Carrying sculpted purse hooked over forearm or swinging at hip
 *   - `smoking`: Holding lit cigarette at waist/chest, raising to lips for drag, glowing ember, exhaling smoke
 *   - `drinking`: Carrying street soda can / coffee cup, raising to lips with gentle head tilt sip
 *   - `eating`: Carrying street burger/wrap, raising to mouth with bite & chew head motion
 */

import type { JointPose } from './npcAnimPresets';
import type { NpcArchetype } from './npcGenerator';

export type NpcAmbientActivity =
  | 'none'
  | 'phone'
  | 'handbag'
  | 'smoking'
  | 'drinking'
  | 'eating';

export function assignNpcAmbientActivity(
  npcIndex: number,
  archetype: NpcArchetype,
  hasWeapon: boolean
): NpcAmbientActivity {
  // Armed gangsters can still smoke or check a phone before combat, or stay hands-free
  const mod = (npcIndex * 7 + 3) % 10;
  if (archetype === 'woman') {
    if (mod < 3) return 'handbag';
    if (mod < 6) return 'phone';
    if (mod < 8) return 'drinking';
    if (mod === 8) return 'smoking';
    return 'none';
  }
  if (archetype === 'gangster') {
    if (hasWeapon && mod > 5) return 'none';
    if (mod < 4) return 'smoking';
    if (mod < 7) return 'phone';
    if (mod === 7) return 'drinking';
    return 'none';
  }
  // civilian
  if (mod < 2) return 'phone';
  if (mod < 4) return 'smoking';
  if (mod < 6) return 'drinking';
  if (mod < 8) return 'eating';
  return 'none';
}

export interface AmbientActivityEvalResult {
  pose: JointPose;
  /** Emissive intensity [0..1] for cigarette ember / phone screen */
  propGlow: number;
  /** True on frames where a cigarette tip drag wisp should emit */
  emitCigSmoke: boolean;
  /** True at the start of exhale phase for mouth smoke puff */
  emitExhaleSmoke: boolean;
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
 * Applies handcrafted frame-by-frame ambient prop animations cleanly onto the
 * NPC's locomotion JointPose (preserving leg stride and non-carrying arm).
 */
export function evaluateNpcAmbientActivityOverlay(
  basePose: JointPose,
  activity: NpcAmbientActivity,
  clockTime: number,
  npcSeed: number,
  blend = 1,
  prevClockTime?: number
): AmbientActivityEvalResult {
  const out: JointPose = { ...basePose };
  const b = clamp(blend, 0, 1);
  if (activity === 'none' || b <= 1e-3) {
    return { pose: out, propGlow: 0, emitCigSmoke: false, emitExhaleSmoke: false };
  }

  const t = clockTime + npcSeed * 1.37;
  let propGlow = 0.25;
  let emitCigSmoke = false;
  let emitExhaleSmoke = false;

  if (activity === 'phone') {
    // 8.5s cycle: 0..0.72 talk at ear with subtle head nods; 0.72..0.90 glance down at screen; 0.90..1.0 return to ear
    const cyc = ((t % 8.5) + 8.5) % 8.5 / 8.5;
    let talkWeight = 1;
    let glanceDown = 0;
    if (cyc >= 0.72 && cyc < 0.88) {
      glanceDown = Math.sin(((cyc - 0.72) / 0.16) * Math.PI);
      talkWeight = 1 - glanceDown * 0.85;
    }
    const earNod = Math.sin(t * 3.1) * 0.045;
    const talkTurn = Math.sin(t * 1.45) * 0.06;

    // Right hand holds phone cleanly against right ear (-X side)
    const shX = lerp(-0.88, -1.32, talkWeight) + 0.18 * glanceDown;
    const shY = lerp(-0.18, -0.34, talkWeight);
    const shZ = lerp(-0.12, -0.26, talkWeight);
    const elbX = lerp(-1.12, -1.96, talkWeight);
    const elbY = lerp(0.1, 0.28, talkWeight);
    const handX = lerp(-0.15, 0.12, talkWeight);
    const handZ = lerp(0, -0.36, talkWeight);

    out.rShX = lerp(out.rShX, shX, b);
    out.rShY = lerp(out.rShY, shY, b);
    out.rShZ = lerp(out.rShZ, shZ, b);
    out.rElbX = lerp(out.rElbX, elbX, b);
    out.rElbY = lerp(out.rElbY, elbY, b);
    out.rHandX = lerp(out.rHandX, handX, b);
    out.rHandZ = lerp(out.rHandZ, handZ, b);

    // Subtle expressive gesture with free left hand when talking
    const gesture = Math.max(0, Math.sin(t * 1.9)) * 0.25 * talkWeight;
    out.lShX = lerp(out.lShX, out.lShX - gesture * 0.85, b);
    out.lElbX = lerp(out.lElbX, out.lElbX - gesture * 1.15, b);

    out.headPitch = lerp(out.headPitch, out.headPitch + earNod + 0.28 * glanceDown, b);
    out.headYaw = lerp(out.headYaw, out.headYaw + talkTurn, b);
    out.headRoll = lerp(out.headRoll, -0.075 * talkWeight, b);
    propGlow = 0.65 + 0.35 * glanceDown;
  } else if (activity === 'handbag') {
    // Classic female handbag pose: left arm carries purse hooked over forearm near hip/ribs,
    // subtle wrist balance & soft walk sway
    const sway = Math.sin(t * 2.2) * 0.035;
    out.lShX = lerp(out.lShX, -0.18 + sway * 0.5, b);
    out.lShY = lerp(out.lShY, 0.08, b);
    out.lShZ = lerp(out.lShZ, 0.21, b);
    out.lElbX = lerp(out.lElbX, -0.82 + sway, b);
    out.lElbY = lerp(out.lElbY, -0.14, b);
    out.lHandX = lerp(out.lHandX, 0.14, b);
    out.lHandZ = lerp(out.lHandZ, 0.08, b);
  } else if (activity === 'smoking') {
    // GTA SA M_smk_loop -> M_smk_drag cycle (6.4s):
    // 0.00..0.48: cigarette held relaxed at waist/chest height
    // 0.48..0.60: lift cigarette smoothly to lips
    // 0.60..0.73: drag hold (ember brightens + smoke wisp)
    // 0.73..0.86: lower arm back down
    // 0.86..1.00: exhale head tilt back slightly + smoke exhale puff
    const period = 6.4;
    const cyc = (((t % period) + period) % period) / period;
    const prevT = (prevClockTime ?? clockTime - 0.016) + npcSeed * 1.37;
    const prevCyc = (((prevT % period) + period) % period) / period;

    let lift = 0;
    let drag = 0;
    let exhale = 0;
    if (cyc >= 0.48 && cyc < 0.6) {
      lift = smooth01((cyc - 0.48) / 0.12);
    } else if (cyc >= 0.6 && cyc < 0.73) {
      lift = 1;
      drag = Math.sin(((cyc - 0.6) / 0.13) * Math.PI);
    } else if (cyc >= 0.73 && cyc < 0.86) {
      lift = 1 - smooth01((cyc - 0.73) / 0.13);
    } else if (cyc >= 0.86) {
      exhale = Math.sin(((cyc - 0.86) / 0.14) * Math.PI);
    }

    // Idle relaxed carry vs mouth drag pose on right arm
    const restShX = -0.34 + Math.sin(t * 1.8) * 0.04;
    const restElbX = -0.88;
    const restShZ = -0.14;

    out.rShX = lerp(out.rShX, lerp(restShX, -1.24, lift), b);
    out.rShY = lerp(out.rShY, lerp(0.14, 0.44, lift), b);
    out.rShZ = lerp(out.rShZ, lerp(restShZ, 0.08, lift), b);
    out.rElbX = lerp(out.rElbX, lerp(restElbX, -1.94, lift), b);
    out.rElbY = lerp(out.rElbY, lerp(-0.12, -0.26, lift), b);
    out.rHandX = lerp(out.rHandX, lerp(0.12, -0.18, lift), b);

    out.headPitch = lerp(out.headPitch, out.headPitch + 0.1 * lift - 0.14 * exhale, b);
    out.headYaw = lerp(out.headYaw, out.headYaw - 0.08 * lift + 0.09 * exhale, b);

    propGlow = 0.32 + 0.68 * drag;
    emitCigSmoke = Math.floor(t * 3.5) !== Math.floor(prevT * 3.5);
    emitExhaleSmoke = prevCyc < 0.86 && cyc >= 0.86;
  } else if (activity === 'drinking') {
    // 7.2s cycle: carry drink at chest/hip -> lift to lips & tilt head back for sip -> lower
    const period = 7.2;
    const cyc = (((t % period) + period) % period) / period;
    let sip = 0;
    if (cyc >= 0.55 && cyc < 0.68) {
      sip = smooth01((cyc - 0.55) / 0.13);
    } else if (cyc >= 0.68 && cyc < 0.82) {
      sip = 1;
    } else if (cyc >= 0.82 && cyc < 0.94) {
      sip = 1 - smooth01((cyc - 0.82) / 0.12);
    }

    const tiltHold = cyc >= 0.68 && cyc < 0.82 ? Math.sin(((cyc - 0.68) / 0.14) * Math.PI) : 0;

    out.rShX = lerp(out.rShX, lerp(-0.42, -1.26, sip), b);
    out.rShY = lerp(out.rShY, lerp(0.16, 0.42, sip), b);
    out.rShZ = lerp(out.rShZ, lerp(-0.12, 0.06, sip), b);
    out.rElbX = lerp(out.rElbX, lerp(-1.12, -1.86, sip), b);
    out.rHandX = lerp(out.rHandX, -0.35 * tiltHold, b);
    out.headPitch = lerp(out.headPitch, out.headPitch - 0.24 * tiltHold, b);
  } else if (activity === 'eating') {
    // 6.8s cycle: hold snack near chest -> raise to mouth -> 2 chew nods -> lower
    const period = 6.8;
    const cyc = (((t % period) + period) % period) / period;
    let bite = 0;
    let chew = 0;
    if (cyc >= 0.46 && cyc < 0.58) {
      bite = smooth01((cyc - 0.46) / 0.12);
    } else if (cyc >= 0.58 && cyc < 0.7) {
      bite = 1;
    } else if (cyc >= 0.7 && cyc < 0.82) {
      bite = 1 - smooth01((cyc - 0.7) / 0.12);
      chew = Math.sin(((cyc - 0.7) / 0.12) * Math.PI * 2) * 0.06;
    } else if (cyc >= 0.82) {
      chew = Math.sin(((cyc - 0.82) / 0.18) * Math.PI * 3) * 0.05;
    }

    out.rShX = lerp(out.rShX, lerp(-0.48, -1.18, bite), b);
    out.rShY = lerp(out.rShY, lerp(0.22, 0.46, bite), b);
    out.rShZ = lerp(out.rShZ, lerp(-0.12, 0.08, bite), b);
    out.rElbX = lerp(out.rElbX, lerp(-1.28, -1.88, bite), b);
    out.headPitch = lerp(out.headPitch, out.headPitch + 0.14 * bite + chew, b);
  }

  return {
    pose: out,
    propGlow,
    emitCigSmoke,
    emitExhaleSmoke,
  };
}
