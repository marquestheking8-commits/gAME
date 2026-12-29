/**
 * Pure vehicle damage progression logic.
 * Ensures panels, doors, bumpers, hoods, and trunks transition cleanly through
 * visible damaged (1) and dangling (2) states before detaching (3), instead of
 * jumping straight from intact (0) to detached/invisible (3) on a single hit.
 */

export type DamagePartState = 0 | 1 | 2 | 3;

export const DETACHABLE_PANELS = new Set<string>([
  'front_bumper',
  'rear_bumper',
]);

export interface DamageTransitionInput {
  currentState: DamagePartState;
  currentHp: number;
  damageAmount: number;
  isHeavyImpact: boolean;
  canDetach: boolean;
  /** Thresholds tuned to match PS2-era arcade durability while guaranteeing visible stages. */
  damagedHpThreshold?: number;
  danglingHpThreshold?: number;
  /** Optional per-hit HP cap so a single crash doesn't drain 100 → 0 immediately. */
  maxSingleHitDamage?: number;
}

export interface DamageTransitionResult {
  nextState: DamagePartState;
  nextHp: number;
  detachedNow: boolean;
}

export function stepPartDamageState(
  input: DamageTransitionInput
): DamageTransitionResult {
  const {
    currentState,
    currentHp,
    damageAmount,
    isHeavyImpact,
    canDetach,
    damagedHpThreshold = 70,
    danglingHpThreshold = 32,
    maxSingleHitDamage = 48,
  } = input;

  if (currentState === 3 || !Number.isFinite(damageAmount) || damageAmount <= 0) {
    return { nextState: currentState, nextHp: currentHp, detachedNow: false };
  }

  const clampedDamage = Math.min(damageAmount, maxSingleHitDamage);
  const nextHp = Math.max(0, currentHp - clampedDamage);

  if (currentState === 0) {
    // First visible transition is always state 1 (damaged), never dangling or detached.
    const nextState: DamagePartState =
      nextHp < damagedHpThreshold || isHeavyImpact ? 1 : 0;
    return { nextState, nextHp, detachedNow: false };
  }

  if (currentState === 1) {
    // Second visible transition is state 2 (dangling/severe), never jumping straight to 3.
    const nextState: DamagePartState =
      (nextHp < danglingHpThreshold && isHeavyImpact) || nextHp <= 0 ? 2 : 1;
    return { nextState, nextHp, detachedNow: false };
  }

  // currentState === 2
  if (canDetach && nextHp <= 0 && isHeavyImpact) {
    return { nextState: 3, nextHp: 0, detachedNow: true };
  }

  return { nextState: 2, nextHp, detachedNow: false };
}

export function computePanelDamageStep(
  key: string,
  currentState: DamagePartState,
  currentHp: number,
  damageAmount: number,
  isHeavyImpact: boolean
): DamageTransitionResult {
  return stepPartDamageState({
    currentState,
    currentHp,
    damageAmount,
    isHeavyImpact,
    canDetach: DETACHABLE_PANELS.has(key),
    damagedHpThreshold: 68,
    danglingHpThreshold: 26,
    maxSingleHitDamage: 48,
  });
}

export function computeDoorDamageStep(
  currentState: DamagePartState,
  currentHp: number,
  damageAmount: number,
  isHeavyImpact: boolean
): DamageTransitionResult {
  return stepPartDamageState({
    currentState,
    currentHp,
    damageAmount,
    isHeavyImpact,
    canDetach: true,
    damagedHpThreshold: 70,
    danglingHpThreshold: 28,
    maxSingleHitDamage: 48,
  });
}
