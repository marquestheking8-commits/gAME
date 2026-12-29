import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assignNpcWeaponKind,
  choosePostAimReaction,
  computeSmartEscapeHeading,
  evaluateGunshotProximityReaction,
  evaluatePlayerGunThreat,
  hasNpcLineOfSight2D,
  isFirearmWeapon,
  stepNpcGunReaction,
} from './npcReactions.ts';

test('assignNpcWeaponKind arms only a minority of NPCs (25%)', () => {
  const armed = Array.from({ length: 8 }, (_, i) => assignNpcWeaponKind(i)).filter(Boolean);
  assert.equal(armed.length, 2);
  assert.ok(armed.includes('colt45'));
  assert.ok(armed.includes('micro_uzi'));
});

test('isFirearmWeapon distinguishes guns from melee/throwables', () => {
  assert.equal(isFirearmWeapon('colt45'), true);
  assert.equal(isFirearmWeapon('revolver'), true);
  assert.equal(isFirearmWeapon('micro_uzi'), true);
  assert.equal(isFirearmWeapon('mp5'), true);
  assert.equal(isFirearmWeapon('shotgun'), true);
  assert.equal(isFirearmWeapon('ak47'), true);
  assert.equal(isFirearmWeapon('sniper'), true);
  assert.equal(isFirearmWeapon('rpg'), true);
  assert.equal(isFirearmWeapon('fist'), false);
  assert.equal(isFirearmWeapon('bat'), false);
  assert.equal(isFirearmWeapon('katana'), false);
  assert.equal(isFirearmWeapon('grenade'), false);
});

test('evaluatePlayerGunThreat requires aiming in front of NPC view cone with LOS', () => {
  const inFront = evaluatePlayerGunThreat({
    playerX: 0,
    playerZ: 0,
    playerAimDirX: 0,
    playerAimDirZ: 1,
    playerAiming: true,
    playerHasFirearm: true,
    npcX: 0,
    npcZ: 10,
    npcYaw: Math.PI,
    hasLineOfSight: true,
  });
  assert.equal(inFront.isThreatened, true);
  assert.equal(inFront.inNpcFov, true);
  assert.equal(inFront.inPlayerAim, true);

  const behindBack = evaluatePlayerGunThreat({
    playerX: 0,
    playerZ: 0,
    playerAimDirX: 0,
    playerAimDirZ: 1,
    playerAiming: true,
    playerHasFirearm: true,
    npcX: 0,
    npcZ: 10,
    npcYaw: 0,
    hasLineOfSight: true,
  });
  assert.equal(behindBack.inNpcFov, false);
  assert.equal(behindBack.isThreatened, false);

  const blocked = evaluatePlayerGunThreat({
    playerX: 0,
    playerZ: 0,
    playerAimDirX: 0,
    playerAimDirZ: 1,
    playerAiming: true,
    playerHasFirearm: true,
    npcX: 0,
    npcZ: 10,
    npcYaw: Math.PI,
    hasLineOfSight: false,
  });
  assert.equal(blocked.isThreatened, false);

  const melee = evaluatePlayerGunThreat({
    playerX: 0,
    playerZ: 0,
    playerAimDirX: 0,
    playerAimDirZ: 1,
    playerAiming: true,
    playerHasFirearm: false,
    npcX: 0,
    npcZ: 10,
    npcYaw: Math.PI,
    hasLineOfSight: true,
  });
  assert.equal(melee.isThreatened, false);
});

test('unarmed NPC raises hands when aimed at, then books it or retreats cautiously on lower', () => {
  const heldUp = stepNpcGunReaction({
    mindState: 'STROLL',
    mindTimer: 2,
    weaponKind: null,
    isThreatenedByGun: true,
    wasShotRecently: false,
    distanceToPlayer: 7,
    hasLineOfSight: true,
    npcId: 1,
    clockTime: 10,
    dt: 0.016,
    ammoInMag: 0,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(heldUp.mindState, 'HANDS_UP');
  assert.equal(heldUp.handsUpActive, true);
  assert.equal(heldUp.shouldDrawWeapon, false);

  const lowered = stepNpcGunReaction({
    mindState: 'HANDS_UP',
    mindTimer: 0.3,
    weaponKind: null,
    isThreatenedByGun: false,
    wasShotRecently: false,
    distanceToPlayer: 7,
    hasLineOfSight: true,
    npcId: 1,
    clockTime: 10,
    dt: 0.016,
    ammoInMag: 0,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.ok(lowered.mindState === 'PANIC_FLEE' || lowered.mindState === 'CAUTIOUS_RETREAT');

  const outcomes = new Set<string>();
  for (let id = 1; id <= 8; id++) {
    for (let t = 0; t < 6; t++) outcomes.add(choosePostAimReaction(id, t));
  }
  assert.ok(outcomes.has('PANIC_FLEE'));
  assert.ok(outcomes.has('CAUTIOUS_RETREAT'));
});

test('armed NPC draws, aims, fires, and reloads when threatened by player gun', () => {
  const s1 = stepNpcGunReaction({
    mindState: 'STROLL',
    mindTimer: 2,
    weaponKind: 'colt45',
    isThreatenedByGun: true,
    wasShotRecently: false,
    distanceToPlayer: 9,
    hasLineOfSight: true,
    npcId: 2,
    clockTime: 5,
    dt: 0.016,
    ammoInMag: 12,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(s1.mindState, 'ARMED_DRAW');
  assert.equal(s1.shouldDrawWeapon, true);
  assert.equal(s1.handsUpActive, false);

  const s2 = stepNpcGunReaction({
    mindState: 'ARMED_DRAW',
    mindTimer: 2,
    weaponKind: 'colt45',
    isThreatenedByGun: true,
    wasShotRecently: false,
    distanceToPlayer: 9,
    hasLineOfSight: true,
    npcId: 2,
    clockTime: 5.5,
    dt: 0.4,
    ammoInMag: 12,
    armedStateTimer: 0.35,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(s2.mindState, 'ARMED_AIM');
  assert.equal(s2.shouldDrawWeapon, true);

  const s3 = stepNpcGunReaction({
    mindState: 'ARMED_AIM',
    mindTimer: 2,
    weaponKind: 'colt45',
    isThreatenedByGun: true,
    wasShotRecently: false,
    distanceToPlayer: 9,
    hasLineOfSight: true,
    npcId: 2,
    clockTime: 6.5,
    dt: 0.1,
    ammoInMag: 12,
    armedStateTimer: 0.05,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(s3.mindState, 'ARMED_SHOOT');
  assert.equal(s3.shouldFireShot, true);

  const s4 = stepNpcGunReaction({
    mindState: 'ARMED_SHOOT',
    mindTimer: 2,
    weaponKind: 'colt45',
    isThreatenedByGun: true,
    wasShotRecently: false,
    distanceToPlayer: 9,
    hasLineOfSight: true,
    npcId: 2,
    clockTime: 8,
    dt: 0.1,
    ammoInMag: 0,
    armedStateTimer: 0.1,
    hostileToPlayer: true,
    postAimCooldown: 0,
  });
  assert.equal(s4.mindState, 'ARMED_RELOAD');
  assert.equal(s4.shouldStartReload, true);
});

test('hasNpcLineOfSight2D detects building obstruction cleanly', () => {
  const building = [{ minX: -2, maxX: 2, minZ: 4, maxZ: 8 }];
  assert.equal(hasNpcLineOfSight2D(0, 0, 0, 12, building), false);
  assert.equal(hasNpcLineOfSight2D(5, 0, 5, 12, building), true);
});

test('evaluateGunshotProximityReaction startles NPCs on near-miss bullet or close gunshot', () => {
  const nearMiss = evaluateGunshotProximityReaction({
    shotOriginX: 0,
    shotOriginY: 1.4,
    shotOriginZ: 0,
    shotEndX: 0,
    shotEndY: 1.4,
    shotEndZ: 40,
    npcX: 2.2,
    npcY: 0,
    npcZ: 32,
    weaponId: 'sniper',
    hasLineOfSight: true,
  });
  assert.equal(nearMiss.nearMiss, true);
  assert.equal(nearMiss.startled, true);

  const farQuiet = evaluateGunshotProximityReaction({
    shotOriginX: 0,
    shotOriginY: 1.4,
    shotOriginZ: 0,
    shotEndX: 30,
    shotEndY: 1.4,
    shotEndZ: 0,
    npcX: -45,
    npcY: 0,
    npcZ: 0,
    weaponId: 'colt45',
    hasLineOfSight: true,
  });
  assert.equal(farQuiet.startled, false);
});

test('computeSmartEscapeHeading turns along walls instead of slamming head-on and flags tight corners', () => {
  // Threat is at (0, -10), NPC at (0, 0), huge wall sits ahead at z >= 1.5
  const escape = computeSmartEscapeHeading({
    npcX: 0,
    npcZ: 0,
    threatX: 0,
    threatZ: -10,
    turnBias: 1,
    probeFeeler: (_x, _z, dirX, dirZ) => (dirZ > 0.35 ? 0.12 : 1.0),
  });
  assert.equal(escape.isCornered, false);
  // Chosen direction should avoid blocked +Z (dirZ <= 0.35)
  assert.ok(Math.cos(escape.heading) <= 0.36);

  const trapped = computeSmartEscapeHeading({
    npcX: 0,
    npcZ: 0,
    threatX: 0,
    threatZ: -10,
    turnBias: 1,
    probeFeeler: () => 0.18,
  });
  assert.equal(trapped.isCornered, true);
});

test('panicked NPCs flee on near shots, cower if cornered, and cool down to SHAKEN_WALK not abrupt STROLL', () => {
  const panic = stepNpcGunReaction({
    mindState: 'STROLL',
    mindTimer: 2,
    weaponKind: null,
    isThreatenedByGun: false,
    wasShotRecently: false,
    hasShotNear: true,
    distanceToPlayer: 12,
    hasLineOfSight: true,
    npcId: 3,
    clockTime: 4,
    dt: 0.016,
    ammoInMag: 0,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(panic.mindState, 'PANIC_FLEE');

  // If shooter is still close & visible when timer drops to 0, NEVER snap back to STROLL
  const stillVisible = stepNpcGunReaction({
    mindState: 'PANIC_FLEE',
    mindTimer: 0.01,
    weaponKind: null,
    isThreatenedByGun: false,
    wasShotRecently: false,
    distanceToPlayer: 10,
    hasLineOfSight: true,
    npcId: 3,
    clockTime: 8,
    dt: 0.02,
    ammoInMag: 0,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(stillVisible.mindState, 'PANIC_FLEE');

  // Far and out of sight -> transitions into SHAKEN_WALK before eventual STROLL
  const shaken = stepNpcGunReaction({
    mindState: 'PANIC_FLEE',
    mindTimer: 0.01,
    weaponKind: null,
    isThreatenedByGun: false,
    wasShotRecently: false,
    distanceToPlayer: 24,
    hasLineOfSight: false,
    npcId: 3,
    clockTime: 12,
    dt: 0.02,
    ammoInMag: 0,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(shaken.mindState, 'SHAKEN_WALK');

  // Cornered close -> COWER
  const cower = stepNpcGunReaction({
    mindState: 'PANIC_FLEE',
    mindTimer: 2,
    weaponKind: null,
    isThreatenedByGun: false,
    wasShotRecently: false,
    isCornered: true,
    distanceToPlayer: 6,
    hasLineOfSight: true,
    npcId: 3,
    clockTime: 6,
    dt: 0.016,
    ammoInMag: 0,
    armedStateTimer: 0,
    hostileToPlayer: false,
    postAimCooldown: 0,
  });
  assert.equal(cower.mindState, 'COWER');
});
