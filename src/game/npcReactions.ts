/**
 * Pure GTA San Andreas-style NPC gun-aim reaction & armed combat state logic.
 * Decoupled from Three.js so FOV checks, retreat decisions, and armed weapon
 * state transitions can be unit tested directly with node:test.
 */

export type NpcWeaponKind = 'colt45' | 'micro_uzi' | null;

export type NpcMindState =
  | 'STROLL'
  | 'PAUSE_LOOK'
  | 'CURIOUS_GLANCE'
  | 'SIDESTEP'
  | 'HANDS_UP'
  | 'CAUTIOUS_RETREAT'
  | 'PANIC_FLEE'
  | 'SHAKEN_WALK'
  | 'COWER'
  | 'ARMED_DRAW'
  | 'ARMED_AIM'
  | 'ARMED_SHOOT'
  | 'ARMED_RELOAD';

export const FIREARM_WEAPON_IDS = new Set<string>([
  'colt45',
  'dual_colt45',
  'revolver',
  'micro_uzi',
  'dual_micro_uzi',
  'tec9',
  'mac10',
  'mp5',
  'shotgun',
  'sawnoff',
  'ak47',
  'sniper',
  'rpg',
]);

export function isFirearmWeapon(weaponId: string): boolean {
  return FIREARM_WEAPON_IDS.has(weaponId);
}

/**
 * Only a minority of street NPCs carry concealed firearms (2 of 8 = 25% in base pool),
 * matching classic GTA San Andreas where most pedestrians are unarmed, while extra
 * gangster spawns beyond the base pool can also pack street heat.
 */
export function assignNpcWeaponKind(
  npcIndex: number,
  archetype?: 'woman' | 'gangster' | 'civilian'
): NpcWeaponKind {
  if (npcIndex === 1) return 'colt45';
  if (npcIndex === 5) return 'micro_uzi';
  if (npcIndex >= 8 && archetype === 'gangster') {
    return npcIndex % 2 === 0 ? 'colt45' : 'micro_uzi';
  }
  return null;
}

export function getNpcWeaponProfile(kind: NpcWeaponKind): {
  magSize: number;
  fireCooldown: number;
  reloadDuration: number;
  drawDuration: number;
  standoffDuration: number;
  engageRange: number;
  burstLength: number;
} {
  if (kind === 'micro_uzi') {
    return {
      magSize: 20,
      fireCooldown: 0.11,
      reloadDuration: 1.55,
      drawDuration: 0.34,
      standoffDuration: 0.72,
      engageRange: 20,
      burstLength: 5,
    };
  }
  // colt45 / default pistol
  return {
    magSize: 12,
    fireCooldown: 0.36,
    reloadDuration: 1.45,
    drawDuration: 0.38,
    standoffDuration: 0.9,
    engageRange: 22,
    burstLength: 3,
  };
}

export interface GunThreatEvalInput {
  playerX: number;
  playerZ: number;
  playerAimDirX: number;
  playerAimDirZ: number;
  playerAiming: boolean;
  playerHasFirearm: boolean;
  npcX: number;
  npcZ: number;
  npcYaw: number;
  hasLineOfSight: boolean;
  maxDetectDist?: number;
  npcFovHalfAngleRad?: number;
  aimConeHalfAngleRad?: number;
  aimRayRadius?: number;
}

export interface GunThreatEvalResult {
  isThreatened: boolean;
  inNpcFov: boolean;
  inPlayerAim: boolean;
  distance: number;
}

/**
 * Determines whether the player is pointing a firearm directly at an NPC
 * AND standing within the NPC's forward field of view with line of sight.
 */
export function evaluatePlayerGunThreat(
  input: GunThreatEvalInput
): GunThreatEvalResult {
  const {
    playerX,
    playerZ,
    playerAimDirX,
    playerAimDirZ,
    playerAiming,
    playerHasFirearm,
    npcX,
    npcZ,
    npcYaw,
    hasLineOfSight,
    maxDetectDist = 18.5,
    npcFovHalfAngleRad = (68 * Math.PI) / 180,
    aimConeHalfAngleRad = (17 * Math.PI) / 180,
    aimRayRadius = 2.05,
  } = input;

  const toNpcX = npcX - playerX;
  const toNpcZ = npcZ - playerZ;
  const dist = Math.hypot(toNpcX, toNpcZ);

  if (!playerAiming || !playerHasFirearm || !hasLineOfSight || dist < 0.05 || dist > maxDetectDist) {
    return { isThreatened: false, inNpcFov: false, inPlayerAim: false, distance: dist };
  }

  // Player-to-NPC unit vector
  const dirToNpcX = toNpcX / dist;
  const dirToNpcZ = toNpcZ / dist;

  // NPC forward vector uses city sandbox yaw convention: (sin(yaw), cos(yaw))
  const npcFwdX = Math.sin(npcYaw);
  const npcFwdZ = Math.cos(npcYaw);

  // NPC-to-player unit vector is opposite of player-to-NPC
  const npcToPlayerDot = npcFwdX * -dirToNpcX + npcFwdZ * -dirToNpcZ;
  const inNpcFov = npcToPlayerDot >= Math.cos(npcFovHalfAngleRad);

  // Check player's aim ray against NPC
  const aimLen = Math.hypot(playerAimDirX, playerAimDirZ) || 1;
  const normAimX = playerAimDirX / aimLen;
  const normAimZ = playerAimDirZ / aimLen;
  const forwardProj = toNpcX * normAimX + toNpcZ * normAimZ;
  const aimDot = dirToNpcX * normAimX + dirToNpcZ * normAimZ;
  const perpDist = Math.abs(toNpcX * normAimZ - toNpcZ * normAimX);

  const inPlayerAim =
    forwardProj > 0.25 &&
    (aimDot >= Math.cos(aimConeHalfAngleRad) || perpDist <= aimRayRadius);

  return {
    isThreatened: inNpcFov && inPlayerAim,
    inNpcFov,
    inPlayerAim,
    distance: dist,
  };
}

export interface GunshotProximityInput {
  shotOriginX: number;
  shotOriginY: number;
  shotOriginZ: number;
  shotEndX: number;
  shotEndY: number;
  shotEndZ: number;
  npcX: number;
  npcY: number;
  npcZ: number;
  weaponId: string;
  hasLineOfSight: boolean;
  nearMissRadius?: number;
}

export interface GunshotProximityResult {
  startled: boolean;
  nearMiss: boolean;
  audiblePanic: boolean;
  rayDistToNpc: number;
  shooterDistToNpc: number;
}

/**
 * Evaluates whether a fired shot passes dangerously close to an NPC (bullet whiz / near miss)
 * or fires within audible street panic distance, ensuring NPCs react immediately when you
 * shoot near them.
 */
export function evaluateGunshotProximityReaction(
  input: GunshotProximityInput
): GunshotProximityResult {
  const {
    shotOriginX,
    shotOriginY,
    shotOriginZ,
    shotEndX,
    shotEndY,
    shotEndZ,
    npcX,
    npcY,
    npcZ,
    weaponId,
    hasLineOfSight,
    nearMissRadius = 3.8,
  } = input;

  const shooterDistToNpc = Math.hypot(npcX - shotOriginX, npcZ - shotOriginZ);
  const loudRadius =
    weaponId === 'shotgun' ||
    weaponId === 'sawnoff' ||
    weaponId === 'sniper' ||
    weaponId === 'rpg' ||
    weaponId === 'ak47'
      ? 34
      : 25;

  // Closest distance from 3D bullet segment to NPC torso center (npcY + 1.0)
  const sx = shotEndX - shotOriginX;
  const sy = shotEndY - shotOriginY;
  const sz = shotEndZ - shotOriginZ;
  const segLenSq = sx * sx + sy * sy + sz * sz;
  let t = 0;
  if (segLenSq > 1e-6) {
    t =
      ((npcX - shotOriginX) * sx +
        (npcY + 1.0 - shotOriginY) * sy +
        (npcZ - shotOriginZ) * sz) /
      segLenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const cx = shotOriginX + sx * t;
  const cy = shotOriginY + sy * t;
  const cz = shotOriginZ + sz * t;
  const rayDistToNpc = Math.hypot(npcX - cx, npcY + 1.0 - cy, npcZ - cz);

  const nearMiss = t > 0.01 && rayDistToNpc <= nearMissRadius;
  const audibleRadius = hasLineOfSight ? loudRadius : loudRadius * 0.62;
  const audiblePanic = shooterDistToNpc <= audibleRadius;

  return {
    startled: nearMiss || audiblePanic,
    nearMiss,
    audiblePanic,
    rayDistToNpc,
    shooterDistToNpc,
  };
}

export interface SmartEscapeHeadingResult {
  heading: number;
  bestClearance: number;
  isCornered: boolean;
}

/**
 * Multi-ray obstacle-avoiding escape steering:
 * Samples candidate directions fanning out from the ideal away-from-threat vector
 * (`0, ±30°, ±60°, ±90°, ±120°, ±150°, 180°`), scoring wall clearance + escape
 * progress so panicked NPCs glide around building corners and alleys instead of
 * running headfirst into walls. Flags `isCornered` when trapped in a tight pocket.
 */
export function computeSmartEscapeHeading(input: {
  npcX: number;
  npcZ: number;
  threatX: number;
  threatZ: number;
  turnBias: number;
  currentHeading?: number;
  probeFeeler: (x: number, z: number, dirX: number, dirZ: number) => number;
}): SmartEscapeHeadingResult {
  const { npcX, npcZ, threatX, threatZ, turnBias, currentHeading, probeFeeler } = input;
  const awayX = npcX - threatX;
  const awayZ = npcZ - threatZ;
  const awayHeading =
    Math.hypot(awayX, awayZ) > 0.05 ? Math.atan2(awayX, awayZ) : currentHeading ?? 0;

  const s = turnBias >= 0 ? 1 : -1;
  const degToRad = Math.PI / 180;
  const offsetsDeg = [
    0,
    s * 28,
    -s * 28,
    s * 56,
    -s * 56,
    s * 86,
    -s * 86,
    s * 116,
    -s * 116,
    s * 146,
    -s * 146,
    180,
  ];

  let bestHeading = awayHeading;
  let bestScore = -Infinity;
  let bestClearance = 0;
  let forwardConeMaxClearance = 0;

  for (let i = 0; i < offsetsDeg.length; i++) {
    const offRad = offsetsDeg[i] * degToRad;
    const h = awayHeading + offRad;
    const dx = Math.sin(h);
    const dz = Math.cos(h);
    const clearance = Math.max(0, Math.min(1, probeFeeler(npcX, npcZ, dx, dz)));
    const awayAlign = Math.cos(offRad); // 1 straight away, 0 tangent, -1 toward threat

    if (Math.abs(offsetsDeg[i]) <= 60 && clearance > forwardConeMaxClearance) {
      forwardConeMaxClearance = clearance;
    }

    // Small hysteresis bonus for keeping smooth heading continuity when equally clear
    let continuityBonus = 0;
    if (currentHeading !== undefined) {
      continuityBonus = Math.cos(h - currentHeading) * 0.14;
    }

    // Heavy clearance preference so NPCs don't slam into walls + strong escape alignment
    const wallPenalty = clearance < 0.45 ? (0.45 - clearance) * 2.2 : 0;
    const score = clearance * 1.45 + awayAlign * 0.65 + continuityBonus - wallPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestHeading = h;
      bestClearance = clearance;
    }
  }

  const isCornered = forwardConeMaxClearance < 0.36 && bestClearance < 0.52;
  return {
    heading: bestHeading,
    bestClearance,
    isCornered,
  };
}

/**
 * Deterministic-yet-varied choice when the player lowers their weapon on an
 * unarmed NPC who had their hands raised: either sprint away ("book it") or
 * back away cautiously with hands still raised.
 */
export function choosePostAimReaction(
  npcId: number,
  seedTick: number
): 'PANIC_FLEE' | 'CAUTIOUS_RETREAT' {
  const hash = Math.abs((npcId * 31 + Math.floor(seedTick) * 17 + 7) % 10);
  // Roughly 50/50 split between sprinting away and backing away cautiously
  return hash < 5 ? 'PANIC_FLEE' : 'CAUTIOUS_RETREAT';
}

export interface NpcReactionStepInput {
  mindState: NpcMindState;
  mindTimer: number;
  weaponKind: NpcWeaponKind;
  isThreatenedByGun: boolean;
  wasShotRecently: boolean;
  distanceToPlayer: number;
  hasLineOfSight: boolean;
  npcId: number;
  clockTime: number;
  dt: number;
  ammoInMag: number;
  armedStateTimer: number;
  hostileToPlayer: boolean;
  postAimCooldown: number;
  hasShotNear?: boolean;
  isCornered?: boolean;
  isWoundedLeg?: boolean;
  isCrawling?: boolean;
}

export interface NpcReactionStepOutput {
  mindState: NpcMindState;
  mindTimer: number;
  armedStateTimer: number;
  hostileToPlayer: boolean;
  postAimCooldown: number;
  shouldDrawWeapon: boolean;
  shouldFireShot: boolean;
  shouldStartReload: boolean;
  handsUpActive: boolean;
}

/**
 * Steps the GTA SA gun-reaction & advanced panic state machine for one NPC.
 */
export function stepNpcGunReaction(
  input: NpcReactionStepInput
): NpcReactionStepOutput {
  const {
    weaponKind,
    isThreatenedByGun,
    wasShotRecently,
    distanceToPlayer,
    hasLineOfSight,
    npcId,
    clockTime,
    dt,
    ammoInMag,
    hasShotNear = false,
    isCornered = false,
    isWoundedLeg = false,
    isCrawling = false,
  } = input;

  let mindState = input.mindState;
  let mindTimer = Math.max(0, input.mindTimer - dt);
  let armedStateTimer = Math.max(0, input.armedStateTimer - dt);
  let hostileToPlayer = input.hostileToPlayer;
  let postAimCooldown = Math.max(0, input.postAimCooldown - dt);

  let shouldFireShot = false;
  let shouldStartReload = false;

  const isArmed = weaponKind !== null && !isCrawling;

  // --- UNARMED (OR LEG-CRIPPLED) NPCs ---
  if (!isArmed) {
    if (isCrawling) {
      // Crawling NPCs always panic-crawl away unless dead
      mindState = 'PANIC_FLEE';
      mindTimer = Math.max(mindTimer, 2.0);
    } else if (hasShotNear || wasShotRecently) {
      // Shooting near or hitting an unarmed NPC makes them immediately flee (or cower if cornered close)
      if (isCornered && distanceToPlayer < 8.5) {
        mindState = 'COWER';
        mindTimer = Math.max(mindTimer, 3.2);
      } else {
        mindState = 'PANIC_FLEE';
        mindTimer = Math.max(mindTimer, 7.2);
      }
      postAimCooldown = 1.8;
    } else if (isThreatenedByGun) {
      if (distanceToPlayer < 2.1 && mindState === 'HANDS_UP') {
        mindState = 'PANIC_FLEE';
        mindTimer = 6.5;
        postAimCooldown = 1.6;
      } else if (mindState !== 'PANIC_FLEE' && mindState !== 'COWER') {
        mindState = 'HANDS_UP';
        mindTimer = Math.max(mindTimer, 0.35);
        postAimCooldown = 0.2;
      } else if (mindState === 'PANIC_FLEE') {
        mindTimer = Math.max(mindTimer, 5.0);
      }
    } else if (mindState === 'HANDS_UP') {
      const choice = choosePostAimReaction(npcId, clockTime * 2.7);
      mindState = choice;
      mindTimer = choice === 'PANIC_FLEE' ? 6.8 : 2.8 + (npcId % 3) * 0.45;
    } else if (mindState === 'CAUTIOUS_RETREAT') {
      if (distanceToPlayer > 18.5 && !hasLineOfSight) {
        mindState = 'SHAKEN_WALK';
        mindTimer = 5.0;
      } else if (mindTimer <= 0) {
        if (distanceToPlayer < 11.5 || hasLineOfSight) {
          mindState = 'PANIC_FLEE';
          mindTimer = 6.0;
        } else {
          mindState = 'SHAKEN_WALK';
          mindTimer = 4.6;
        }
      }
    } else if (mindState === 'COWER') {
      if (!isCornered && distanceToPlayer > 5.0) {
        mindState = 'PANIC_FLEE';
        mindTimer = 6.2;
      } else if (distanceToPlayer > 22 && !hasLineOfSight && mindTimer <= 0) {
        mindState = 'SHAKEN_WALK';
        mindTimer = 5.0;
      }
    } else if (mindState === 'PANIC_FLEE') {
      if (isCornered && distanceToPlayer < 8.5) {
        mindState = 'COWER';
        mindTimer = 2.8;
      } else if (distanceToPlayer < 14 && hasLineOfSight) {
        // Never abruptly act normal while shooter is still close or watching!
        mindTimer = Math.max(mindTimer, 2.2);
      } else if (mindTimer <= 0 && (distanceToPlayer > 26 || (distanceToPlayer > 19 && !hasLineOfSight))) {
        mindState = 'SHAKEN_WALK';
        mindTimer = 5.4;
      }
    } else if (mindState === 'SHAKEN_WALK') {
      if (isWoundedLeg) {
        mindTimer = Math.max(mindTimer, 2.5);
      } else if (mindTimer <= 0 && (distanceToPlayer > 26 || !hasLineOfSight)) {
        mindState = 'STROLL';
        mindTimer = 3.2;
      }
    }

    return {
      mindState,
      mindTimer,
      armedStateTimer: 0,
      hostileToPlayer: false,
      postAimCooldown,
      shouldDrawWeapon: false,
      shouldFireShot: false,
      shouldStartReload: false,
      handsUpActive: mindState === 'HANDS_UP' || mindState === 'CAUTIOUS_RETREAT',
    };
  }

  // --- ARMED NPCs ---
  const profile = getNpcWeaponProfile(weaponKind);

  if (wasShotRecently || hasShotNear) {
    hostileToPlayer = true;
  }

  const shouldEngage =
    isThreatenedByGun ||
    (hostileToPlayer && hasLineOfSight && distanceToPlayer <= profile.engageRange);

  if (shouldEngage) {
    if (
      mindState !== 'ARMED_DRAW' &&
      mindState !== 'ARMED_AIM' &&
      mindState !== 'ARMED_SHOOT' &&
      mindState !== 'ARMED_RELOAD'
    ) {
      mindState = 'ARMED_DRAW';
      armedStateTimer = profile.drawDuration;
      mindTimer = Math.max(3.0, profile.drawDuration + profile.standoffDuration);
    } else if (mindState === 'ARMED_DRAW' && armedStateTimer <= 0) {
      mindState = 'ARMED_AIM';
      armedStateTimer = wasShotRecently || hasShotNear ? 0.14 : profile.standoffDuration;
      mindTimer = 3.4;
    } else if (mindState === 'ARMED_RELOAD') {
      if (armedStateTimer <= 0) {
        mindState = 'ARMED_AIM';
        armedStateTimer = 0.25;
      }
    } else if (mindState === 'ARMED_AIM') {
      mindTimer = Math.max(mindTimer, 2.4);
      if (ammoInMag <= 0) {
        mindState = 'ARMED_RELOAD';
        armedStateTimer = profile.reloadDuration;
        shouldStartReload = true;
      } else if (armedStateTimer <= 0 && hasLineOfSight && distanceToPlayer <= profile.engageRange) {
        hostileToPlayer = true;
        mindState = 'ARMED_SHOOT';
        armedStateTimer = profile.fireCooldown;
        shouldFireShot = true;
      }
    } else if (mindState === 'ARMED_SHOOT') {
      mindTimer = Math.max(mindTimer, 2.4);
      if (ammoInMag <= 0) {
        mindState = 'ARMED_RELOAD';
        armedStateTimer = profile.reloadDuration;
        shouldStartReload = true;
      } else if (!hasLineOfSight || distanceToPlayer > profile.engageRange) {
        mindState = 'ARMED_AIM';
        armedStateTimer = 0.6;
      } else if (armedStateTimer <= 0) {
        armedStateTimer = profile.fireCooldown;
        shouldFireShot = true;
      }
    }
  } else {
    if (
      mindState === 'ARMED_DRAW' ||
      mindState === 'ARMED_AIM' ||
      mindState === 'ARMED_SHOOT' ||
      mindState === 'ARMED_RELOAD'
    ) {
      if (mindState === 'ARMED_RELOAD' && armedStateTimer > 0) {
        // Finish reload animation smoothly
      } else if (mindTimer <= 0 || distanceToPlayer > profile.engageRange + 6) {
        mindState = isWoundedLeg ? 'SHAKEN_WALK' : 'STROLL';
        mindTimer = 3.2;
        hostileToPlayer = false;
        armedStateTimer = 0;
      } else {
        mindState = 'ARMED_AIM';
        armedStateTimer = Math.max(armedStateTimer, 0.8);
      }
    }
  }

  const shouldDrawWeapon =
    mindState === 'ARMED_DRAW' ||
    mindState === 'ARMED_AIM' ||
    mindState === 'ARMED_SHOOT' ||
    mindState === 'ARMED_RELOAD';

  return {
    mindState,
    mindTimer,
    armedStateTimer,
    hostileToPlayer,
    postAimCooldown,
    shouldDrawWeapon,
    shouldFireShot,
    shouldStartReload,
    handsUpActive: false,
  };
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Fast 2D slab raycast checking if any building collider blocks line of sight
 * between point A and point B.
 */
export function hasNpcLineOfSight2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  colliders: readonly AabbCollider[]
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return true;
  const invDx = Math.abs(dx) < 1e-6 ? 0 : 1 / dx;
  const invDz = Math.abs(dz) < 1e-6 ? 0 : 1 / dz;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    let tMin = 0.02;
    let tMax = 0.98;

    if (invDx === 0) {
      if (ax < c.minX || ax > c.maxX) continue;
    } else {
      let t1 = (c.minX - ax) * invDx;
      let t2 = (c.maxX - ax) * invDx;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    if (invDz === 0) {
      if (az < c.minZ || az > c.maxZ) continue;
    } else {
      let t1 = (c.minZ - az) * invDz;
      let t2 = (c.maxZ - az) * invDz;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    if (tMin <= tMax) return false;
  }
  return true;
}
