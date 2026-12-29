import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyZoneTraumaToNpc,
  canWeaponDismemberZone,
  classifyNpcHitZone,
  createInitialNpcTraumaState,
  evaluateArmClutchOverlay,
  evaluateCrawlPose,
  evaluateDetailedDeathPose,
  evaluateWoundedLimpOverlay,
  getWeaponPowerTier,
} from './npcDismemberment.ts';
import { evaluateLegacyPs2Locomotion } from './legacyPs2Movement.ts';

function assertPoseFinite(pose: Record<string, number>) {
  for (const [k, v] of Object.entries(pose)) {
    assert.ok(Number.isFinite(v), `Expected ${k} to be finite, got ${v}`);
  }
}

test('weapon power tiers separate low-power guns from high-power dismembering weapons', () => {
  for (const low of ['colt45', 'dual_colt45', 'micro_uzi', 'tec9', 'mac10', 'mp5', 'bat', 'knife']) {
    assert.equal(getWeaponPowerTier(low), 'low');
    assert.equal(canWeaponDismemberZone(low, 'head', 100, 100, 100), false);
    assert.equal(canWeaponDismemberZone(low, 'left_leg', 100, 100, 100), false);
    assert.equal(canWeaponDismemberZone(low, 'right_arm', 100, 100, 100), false);
  }
  for (const high of ['shotgun', 'sawnoff', 'sniper', 'rpg', 'grenade', 'katana', 'revolver']) {
    assert.equal(getWeaponPowerTier(high), 'high');
    assert.equal(canWeaponDismemberZone(high, 'head', 80, 100, 80), true);
    assert.equal(canWeaponDismemberZone(high, 'left_leg', 80, 100, 80), true);
  }
  assert.equal(canWeaponDismemberZone('shotgun', 'torso', 120, 100, 120), false);
});

test('classifyNpcHitZone accurately maps world coordinates to head, torso, arms, and legs', () => {
  // Standing NPC at origin facing +Z (yaw = 0, +X = left, -X = right)
  assert.equal(
    classifyNpcHitZone({
      impactWorldX: 0,
      impactWorldY: 1.56,
      impactWorldZ: 0,
      npcWorldX: 0,
      npcWorldY: 0,
      npcWorldZ: 0,
      npcYaw: 0,
    }),
    'head'
  );
  assert.equal(
    classifyNpcHitZone({
      impactWorldX: 0,
      impactWorldY: 1.15,
      impactWorldZ: 0.1,
      npcWorldX: 0,
      npcWorldY: 0,
      npcWorldZ: 0,
      npcYaw: 0,
    }),
    'torso'
  );
  assert.equal(
    classifyNpcHitZone({
      impactWorldX: 0.24,
      impactWorldY: 1.15,
      impactWorldZ: 0,
      npcWorldX: 0,
      npcWorldY: 0,
      npcWorldZ: 0,
      npcYaw: 0,
    }),
    'left_arm'
  );
  assert.equal(
    classifyNpcHitZone({
      impactWorldX: -0.24,
      impactWorldY: 1.15,
      impactWorldZ: 0,
      npcWorldX: 0,
      npcWorldY: 0,
      npcWorldZ: 0,
      npcYaw: 0,
    }),
    'right_arm'
  );
  assert.equal(
    classifyNpcHitZone({
      impactWorldX: 0.11,
      impactWorldY: 0.45,
      impactWorldZ: 0,
      npcWorldX: 0,
      npcWorldY: 0,
      npcWorldZ: 0,
      npcYaw: 0,
    }),
    'left_leg'
  );
  assert.equal(
    classifyNpcHitZone({
      impactWorldX: -0.11,
      impactWorldY: 0.45,
      impactWorldZ: 0,
      npcWorldX: 0,
      npcWorldY: 0,
      npcWorldZ: 0,
      npcYaw: 0,
    }),
    'right_leg'
  );
});

test('low-power gun inflicts leg limp then crawl without dismemberment, and arm clutch', () => {
  const trauma = createInitialNpcTraumaState();
  const firstLegHit = applyZoneTraumaToNpc(trauma, {
    zone: 'left_leg',
    weaponId: 'colt45',
    baseDamage: 24,
    currentHp: 100,
    hitLocalZ: 0.1,
    hitLocalX: 0.1,
    forceAirborne: false,
    npcId: 1,
  });
  assert.equal(firstLegHit.severedPart, null);
  assert.equal(firstLegHit.shouldEnterLimp, true);
  assert.equal(firstLegHit.shouldEnterCrawl, false);
  assert.equal(trauma.legWoundState, 'limp');

  // Additional leg shots tip into full belly crawl
  applyZoneTraumaToNpc(trauma, {
    zone: 'left_leg',
    weaponId: 'colt45',
    baseDamage: 28,
    currentHp: 80,
    hitLocalZ: 0.1,
    hitLocalX: 0.1,
    forceAirborne: false,
    npcId: 1,
  });
  const thirdHit = applyZoneTraumaToNpc(trauma, {
    zone: 'left_leg',
    weaponId: 'colt45',
    baseDamage: 28,
    currentHp: 60,
    hitLocalZ: 0.1,
    hitLocalX: 0.1,
    forceAirborne: false,
    npcId: 1,
  });
  assert.equal(thirdHit.severedPart, null);
  assert.equal(thirdHit.shouldEnterCrawl, true);
  assert.equal(trauma.legWoundState, 'crawl');

  // Arm hit on low power -> clutch without severing
  const armHit = applyZoneTraumaToNpc(trauma, {
    zone: 'right_arm',
    weaponId: 'micro_uzi',
    baseDamage: 18,
    currentHp: 50,
    hitLocalZ: 0.05,
    hitLocalX: -0.22,
    forceAirborne: false,
    npcId: 1,
  });
  assert.equal(armHit.severedPart, null);
  assert.equal(armHit.shouldClutchArm, 'right');
  assert.equal(trauma.rightArmState, 'clutch');
});

test('high-power weapon blasts legs, arms, or head and activates arterial blood fountain', () => {
  const traumaHead = createInitialNpcTraumaState();
  const headBlast = applyZoneTraumaToNpc(traumaHead, {
    zone: 'head',
    weaponId: 'sniper',
    baseDamage: 95,
    currentHp: 100,
    hitLocalZ: 0.1,
    hitLocalX: 0,
    forceAirborne: false,
    npcId: 2,
  });
  assert.equal(headBlast.severedPart, 'head');
  assert.equal(headBlast.shouldKillImmediately, true);
  assert.equal(headBlast.recommendedDeathStyle, 'headless_stagger_collapse');
  assert.ok(traumaHead.bloodFountainTimer > 1.5);

  const traumaLeg = createInitialNpcTraumaState();
  const legBlast = applyZoneTraumaToNpc(traumaLeg, {
    zone: 'right_leg',
    weaponId: 'shotgun',
    baseDamage: 85,
    currentHp: 100,
    hitLocalZ: 0.1,
    hitLocalX: -0.1,
    forceAirborne: false,
    npcId: 3,
  });
  assert.equal(legBlast.severedPart, 'right_leg');
  assert.equal(legBlast.shouldEnterCrawl, true);
  assert.equal(traumaLeg.rightLegSevered, true);

  const traumaArm = createInitialNpcTraumaState();
  const armBlast = applyZoneTraumaToNpc(traumaArm, {
    zone: 'left_arm',
    weaponId: 'katana',
    baseDamage: 70,
    currentHp: 100,
    hitLocalZ: 0.1,
    hitLocalX: 0.25,
    forceAirborne: false,
    npcId: 4,
  });
  assert.equal(armBlast.severedPart, 'left_arm');
  assert.equal(traumaArm.leftArmState, 'severed');
});

test('wounded limp, arm clutch, crawl, and knee-drop death poses are finite and articulated', () => {
  const base = evaluateLegacyPs2Locomotion(2.2, 0.8, 0, 1.0);
  const limp = evaluateWoundedLimpOverlay(base, 'left', 0.8, 2.2, 1.0);
  assertPoseFinite(limp as unknown as Record<string, number>);
  assert.ok(limp.pelvisY < base.pelvisY);

  const clutchIntact = evaluateArmClutchOverlay(base, 'left', false, 1.0, 1);
  assertPoseFinite(clutchIntact as unknown as Record<string, number>);
  assert.ok(clutchIntact.rElbX < -1.0);

  const clutchSevered = evaluateArmClutchOverlay(base, 'right', true, 1.0, 1);
  assertPoseFinite(clutchSevered as unknown as Record<string, number>);
  assert.ok(clutchSevered.lElbX < -1.4);

  const crawl = evaluateCrawlPose(1.2, true, false, false, false, 0.3, 2.0);
  assert.ok(crawl.rootPitch > 1.2);
  assertPoseFinite(crawl.pose as unknown as Record<string, number>);

  // Verify knee-drop actually drops pelvis to ~0.45m at midpoint before flattening
  const kneeMid = evaluateDetailedDeathPose({
    style: 'knee_drop_forward',
    progress: 0.56,
    sideSign: 1,
    headTurn: 0.2,
    armSpreadL: 0.5,
    armSpreadR: 0.5,
    kneeBendL: 0.5,
    kneeBendR: 0.5,
    hitVerticalPos: 0,
  });
  assert.ok(kneeMid.pose.pelvisY < 0.52, `Expected knees near ground, got pelvisY=${kneeMid.pose.pelvisY}`);
  assert.ok(kneeMid.pose.lKneeX > 1.3);
  assertPoseFinite(kneeMid.pose as unknown as Record<string, number>);

  for (const style of [
    'knee_drop_forward',
    'knee_drop_side',
    'spin_collapse',
    'headless_stagger_collapse',
    'supine_blast',
    'prone_blast',
  ] as const) {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const sample = evaluateDetailedDeathPose({
        style,
        progress: p,
        sideSign: -1,
        headTurn: -0.25,
        armSpreadL: 0.6,
        armSpreadR: 0.6,
        kneeBendL: 0.7,
        kneeBendR: 0.4,
        hitVerticalPos: 0,
      });
      assert.ok(Number.isFinite(sample.rootPitch));
      assert.ok(Number.isFinite(sample.rootHeightOffset));
      assertPoseFinite(sample.pose as unknown as Record<string, number>);
    }
  }
});
