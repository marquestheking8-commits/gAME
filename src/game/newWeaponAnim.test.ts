import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RPG_BLAST_RADIUS,
  RPG_WARHEAD_INSERT_START_Z,
  RPG_WARHEAD_SEATED_Z,
  computeRpgBlastFalloff,
  sampleKnifeAnimation,
  sampleRevolverAnimation,
  sampleRpgAnimation,
  sampleSniperAnimation,
  sampleSniperScopeSway,
} from './newWeaponAnim';

function assertFiniteNumbers(obj: unknown, label: string) {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${label} was non-finite (${obj})`);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertFiniteNumbers(v, `${label}[${i}]`));
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assertFiniteNumbers(v, `${label}.${k}`);
    }
  }
}

test('knife 3-hit combo produces finite expressive swings, distinct hit windows, and visible slash ribbon', () => {
  const idle = sampleKnifeAnimation({
    attackProgress: 0,
    isAttacking: false,
    comboStep: 0,
    absSpeed: 0,
    walkPhase: 0,
    clockTime: 0.4,
  });
  assertFiniteNumbers(idle, 'knife.idle');
  assert.equal(idle.ribbonOpacity, 0);
  assert.equal(idle.hitActive, false);

  const peaks: number[] = [];
  for (let step = 0; step < 3; step++) {
    let sawHit = false;
    let maxRibbon = 0;
    let minYaw = Infinity;
    let maxYaw = -Infinity;
    for (let i = 0; i <= 20; i++) {
      const p = sampleKnifeAnimation({
        attackProgress: i / 20,
        isAttacking: true,
        comboStep: step,
        absSpeed: 1.5,
        walkPhase: 1.2,
        clockTime: 0.5,
      });
      assertFiniteNumbers(p, `knife.step${step}`);
      if (p.hitActive) sawHit = true;
      if (p.ribbonOpacity > maxRibbon) maxRibbon = p.ribbonOpacity;
      minYaw = Math.min(minYaw, p.chestYawDelta);
      maxYaw = Math.max(maxYaw, p.chestYawDelta);
    }
    assert.ok(sawHit, `knife step ${step} should trigger hit window`);
    assert.ok(maxRibbon > 0.35, `knife step ${step} should illuminate slash ribbon`);
    peaks.push(maxYaw - minYaw);
  }
  // Every slash drives noticeable torso twist (straight stab step 2 trades yaw for forward lunge)
  assert.ok(peaks.every((span, idx) => span > (idx === 2 ? 0.35 : 0.45)));
});

test('revolver advances cylinder cleanly by 60 deg per chamber, kicks on fire, and swings crane with speedloader on reload', () => {
  const c0 = sampleRevolverAnimation({
    aimBlend: 1,
    aimVerticalPitch: 0,
    fireTimer: 0,
    reloadProgress: 0,
    isReloading: false,
    chamberIndex: 0,
    clockTime: 0,
  });
  const c1 = sampleRevolverAnimation({
    aimBlend: 1,
    aimVerticalPitch: 0,
    fireTimer: 0,
    reloadProgress: 0,
    isReloading: false,
    chamberIndex: 1,
    clockTime: 0,
  });
  assert.ok(Math.abs((c1.cylinderAngle - c0.cylinderAngle) - Math.PI / 3) < 1e-5);

  const firing = sampleRevolverAnimation({
    aimBlend: 1,
    aimVerticalPitch: 0,
    fireTimer: 0.34,
    reloadProgress: 0,
    isReloading: false,
    chamberIndex: 1,
    clockTime: 0,
  });
  assertFiniteNumbers(firing, 'revolver.fire');
  assert.ok(firing.pose.wepRotOffset[0] < -0.1, 'revolver should pitch upward sharply on shot');
  assert.ok(firing.pose.hammerAngle < -0.1, 'revolver hammer should cycle during firing');

  const reloadOpen = sampleRevolverAnimation({
    aimBlend: 0,
    aimVerticalPitch: 0,
    fireTimer: 0,
    reloadProgress: 0.65,
    isReloading: true,
    chamberIndex: 2,
    clockTime: 0,
  });
  assertFiniteNumbers(reloadOpen, 'revolver.reload');
  assert.ok(reloadOpen.pose.craneSwingAngle < -1.1, 'crane should swing LEFT (-Z -> +X) cleanly clear of frame');
  assert.equal(reloadOpen.pose.leftSpeedloaderVisible, true, 'hand-held speedloader should appear during carry & insert');
  assert.equal(reloadOpen.pose.speedloaderVisible, false, 'legacy crane-mounted floating speedloader stays hidden');
  assert.equal(reloadOpen.pose.alignSpeedloader, true, 'speedloader aligns coaxially into swung-out cylinder');
  const reloadDump = sampleRevolverAnimation({
    aimBlend: 0,
    aimVerticalPitch: 0,
    fireTimer: 0,
    reloadProgress: 0.3,
    isReloading: true,
    chamberIndex: 2,
    clockTime: 0,
  });
  assert.equal(reloadDump.pose.shellsDumpActive, true, 'spent brass should dump during tilt-up');
});

test('sniper rifle tracks zero world yaw when aiming, cycles bolt with right-hand IK, swaps mag with left-hand IK, and produces smooth scope sway', () => {
  const aim = sampleSniperAnimation({
    mode: 'aim',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0,
    prevActionProgress: 0,
  });
  assertFiniteNumbers(aim, 'sniper.aim');
  const totalYaw = aim.pelvisRot[1] + aim.spineRot[1] + aim.chestRot[1] + aim.wepRot[1];
  assert.ok(Math.abs(totalYaw) < 0.02, `sniper aim world yaw should cancel cleanly, got ${totalYaw}`);

  const boltMid = sampleSniperAnimation({
    mode: 'fire_bolt',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.56,
    prevActionProgress: 0.48,
  });
  assert.ok(boltMid.boltLiftAngle > 0.8, 'bolt handle must lift up before pull');
  assert.ok(boltMid.boltBack > 0.8, 'bolt must pull rearward to eject casing');
  assert.equal(boltMid.rightHandMode, 'bolt', 'right hand IK must grab bolt knob');
  assert.ok(boltMid.rightHandIkBlend > 0.9, 'right hand IK blend active on bolt knob');
  assert.equal(boltMid.shellShouldEject, true, 'casing should eject crossing progress 0.52');

  const boltClosed = sampleSniperAnimation({
    mode: 'fire_bolt',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.99,
    prevActionProgress: 0.95,
  });
  assert.ok(Math.abs(boltClosed.boltLiftAngle) < 0.05);
  assert.ok(Math.abs(boltClosed.boltBack) < 0.05);

  const sniperRelMagCarry = sampleSniperAnimation({
    mode: 'reload',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.44,
    prevActionProgress: 0.4,
  });
  assert.equal(sniperRelMagCarry.leftHandFreshMagVisible, true);
  assert.equal(sniperRelMagCarry.magVisible, false);
  assert.equal(sniperRelMagCarry.leftHandMode, 'mag_approach');

  const sniperRelBolt = sampleSniperAnimation({
    mode: 'reload',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.78,
    prevActionProgress: 0.74,
  });
  assert.equal(sniperRelBolt.magVisible, true);
  assert.equal(sniperRelBolt.rightHandMode, 'bolt');
  assert.ok(sniperRelBolt.boltBack > 0.6);

  const swayStill = sampleSniperScopeSway(1.2, 0);
  const swayMoving = sampleSniperScopeSway(1.2, 4.0);
  assertFiniteNumbers(swayStill, 'sniper.swayStill');
  assert.ok(Math.hypot(swayMoving.x, swayMoving.y) > Math.hypot(swayStill.x, swayStill.y));
});

test('rpg shoulder mounts, hides warhead on fire, drives warhead in via left-hand IK on reload, and computes monotonic blast falloff', () => {
  const loaded = sampleRpgAnimation({
    mode: 'aim',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    hasWarheadLoaded: true,
    actionProgress: 0,
  });
  assertFiniteNumbers(loaded, 'rpg.aim');
  assert.equal(loaded.warheadVisible, true);
  assert.equal(loaded.warheadZ, RPG_WARHEAD_SEATED_Z);

  const fired = sampleRpgAnimation({
    mode: 'fire',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    hasWarheadLoaded: false,
    actionProgress: 0.1,
  });
  assert.equal(fired.warheadVisible, false, 'warhead must disappear immediately after launch');
  assert.ok(fired.wepPos[2] < loaded.wepPos[2], 'launcher should kick back on firing');

  const relStart = sampleRpgAnimation({
    mode: 'reload',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 0,
    hasWarheadLoaded: false,
    actionProgress: 0.3,
  });
  const relPush = sampleRpgAnimation({
    mode: 'reload',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 0,
    hasWarheadLoaded: false,
    actionProgress: 0.56,
  });
  const relEnd = sampleRpgAnimation({
    mode: 'reload',
    clockTime: 0,
    walkPhase: 0,
    absSpeed: 0,
    aimVerticalPitch: 0,
    aimBlend: 0,
    hasWarheadLoaded: false,
    actionProgress: 0.78,
  });
  assert.equal(relStart.warheadVisible, true);
  assert.equal(relPush.leftHandMode, 'warhead_push');
  assert.ok(relStart.warheadZ > relEnd.warheadZ && relStart.warheadZ <= RPG_WARHEAD_INSERT_START_Z + 0.01);
  assert.ok(Math.abs(relEnd.warheadZ - RPG_WARHEAD_SEATED_Z) < 0.01);

  assert.equal(computeRpgBlastFalloff(0), 1);
  assert.ok(computeRpgBlastFalloff(RPG_BLAST_RADIUS * 0.5) < 1);
  assert.ok(computeRpgBlastFalloff(RPG_BLAST_RADIUS * 0.5) > 0.3);
  assert.equal(computeRpgBlastFalloff(RPG_BLAST_RADIUS + 0.1), 0);
});
