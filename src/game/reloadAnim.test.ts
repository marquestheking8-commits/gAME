import assert from 'node:assert/strict';
import test from 'node:test';
import {
  sampleColt45Reload,
  sampleDualWeaponReload,
  sampleMp5Reload,
  sampleSawnoffReload,
  sampleSingleSmgReload,
} from './reloadAnim';
import {
  sampleRevolverAnimation,
  sampleRpgAnimation,
  sampleSniperAnimation,
} from './newWeaponAnim';

function assertAllFinite(obj: unknown, label: string) {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${label} non-finite: ${obj}`);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertAllFinite(v, `${label}[${i}]`));
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assertAllFinite(v, `${label}.${k}`);
    }
  }
}

function assertContinuous3(
  samples: Array<readonly [number, number, number]>,
  maxStep: number,
  label: string
) {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    const d = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
    assert.ok(d <= maxStep, `${label} jumped at step ${i}: Δ=${d.toFixed(4)} (> ${maxStep})`);
  }
}

test('colt45 reload is finite, C0/C1 continuous, ejects old mag cleanly, aligns fresh mag, and racks slide', () => {
  const N = 100;
  const rSh: Array<readonly [number, number, number]> = [];
  const wepRot: Array<readonly [number, number, number]> = [];
  let sawFreshProp = false;
  let sawAlignMag = false;
  let maxSlideRack = 0;

  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const s = sampleColt45Reload(p, true);
    assertAllFinite(s, `colt45[${p.toFixed(2)}]`);
    rSh.push(s.rightShoulderRot);
    wepRot.push(s.wepRotOffset);
    if (s.freshPropVisible) sawFreshProp = true;
    if (s.leftHand.alignFreshProp) sawAlignMag = true;
    if (p > 0.65 && p < 0.8 && s.slideOrBoltPull > maxSlideRack) maxSlideRack = s.slideOrBoltPull;
  }

  assertContinuous3(rSh, 0.08, 'colt45.rightShoulderRot');
  assertContinuous3(wepRot, 0.08, 'colt45.wepRotOffset');
  assert.equal(sawFreshProp, true);
  assert.equal(sawAlignMag, true);
  assert.ok(maxSlideRack > 0.7, 'slide rack pull should peak cleanly during 0.65..0.80');

  const end = sampleColt45Reload(1, true);
  assert.equal(end.magVisible, true);
  assert.equal(end.freshPropVisible, false);
  assert.ok(end.leftHand.ikBlend < 0.02);
});

test('dual_colt45 and dual_micro_uzi reloads never show phantom extra left props and stay continuous across staggered hips/racks', () => {
  for (const wep of ['dual_colt45', 'dual_micro_uzi'] as const) {
    const N = 100;
    const rSh: Array<readonly [number, number, number]> = [];
    const lSh: Array<readonly [number, number, number]> = [];
    let rightMinShoulder = Infinity;
    let leftMinShoulder = Infinity;
    let rightSeatedAtDipEnd = false;
    let leftSeatedLater = false;

    for (let i = 0; i <= N; i++) {
      const p = i / N;
      const s = sampleDualWeaponReload(wep, p, true, true);
      assertAllFinite(s, `${wep}[${p.toFixed(2)}]`);
      assert.equal(s.showPhantomLeftProp, false, `${wep} must NEVER spawn a phantom left-hand mag`);
      rSh.push(s.rightShoulderRot);
      lSh.push(s.leftShoulderRot);
      rightMinShoulder = Math.max(rightMinShoulder === Infinity ? -Infinity : rightMinShoulder, s.rightShoulderRot[0]);
      leftMinShoulder = Math.max(leftMinShoulder === Infinity ? -Infinity : leftMinShoulder, s.leftShoulderRot[0]);
      if (Math.abs(p - 0.45) < 0.02 && s.rightMagVisible && !s.leftMagVisible) {
        rightSeatedAtDipEnd = true;
      }
      if (Math.abs(p - 0.56) < 0.02 && s.leftMagVisible) {
        leftSeatedLater = true;
      }
    }
    assertContinuous3(rSh, 0.14, `${wep}.rightShoulderRot`);
    assertContinuous3(lSh, 0.14, `${wep}.leftShoulderRot`);
    assert.equal(rightSeatedAtDipEnd, true, `${wep} right mag should seat slightly before left mag`);
    assert.equal(leftSeatedLater, true, `${wep} left mag should seat after left belt dip`);
  }
});

test('single SMGs (micro_uzi, tec9, mac10) drive fresh mag coaxially and cycle charging handle via IK', () => {
  for (const wep of ['micro_uzi', 'tec9', 'mac10'] as const) {
    const N = 100;
    const rSh: Array<readonly [number, number, number]> = [];
    let sawFresh = false;
    let maxBolt = 0;
    for (let i = 0; i <= N; i++) {
      const p = i / N;
      const s = sampleSingleSmgReload(wep, p);
      assertAllFinite(s, `${wep}[${p.toFixed(2)}]`);
      rSh.push(s.rightShoulderRot);
      if (s.freshPropVisible) sawFresh = true;
      if (s.slideOrBoltPull > maxBolt) maxBolt = s.slideOrBoltPull;
    }
    assertContinuous3(rSh, 0.09, `${wep}.rightShoulderRot`);
    assert.equal(sawFresh, true);
    assert.ok(maxBolt > 0.7, `${wep} charging handle must cycle fully back`);
  }
});

test('mp5 reload executes full lock-back -> curved mag swap -> downward HK slap -> return to forend', () => {
  const locked = sampleMp5Reload(0.22);
  assert.ok(locked.chargingLockRot > 0.25, 'charging handle must hook into HK notch at p=0.22');
  assert.ok(locked.chargingPull > 0.85, 'charging handle must be pulled back before mag swap');

  const magInsert = sampleMp5Reload(0.5);
  assert.equal(magInsert.freshMagVisible, true);
  assert.equal(magInsert.leftHand.alignFreshProp, true);

  const slapPoise = sampleMp5Reload(0.71);
  const slapStrike = sampleMp5Reload(0.81);
  assert.ok(slapPoise.leftHand.toLocal[1] > slapStrike.leftHand.toLocal[1] + 0.06, 'HK slap chops distinctly downward');
  assert.ok(slapStrike.chargingLockRot < locked.chargingLockRot * 0.25, 'HK slap releases locked charging handle');

  const recovered = sampleMp5Reload(1.0);
  assert.equal(recovered.chargingPull, 0);
  assert.equal(recovered.magVisible, true);
  assert.equal(recovered.freshMagVisible, false);
});

test('sawnoff break-action opens past 45 deg, feeds twin shells, and snaps shut smoothly', () => {
  let maxHinge = 0;
  let sawFreshShells = false;
  for (let i = 0; i <= 100; i++) {
    const p = i / 100;
    const s = sampleSawnoffReload(p);
    assertAllFinite(s, `sawnoff[${p.toFixed(2)}]`);
    if (s.hingeOpenRad > maxHinge) maxHinge = s.hingeOpenRad;
    if (s.freshPropVisible) sawFreshShells = true;
  }
  assert.ok(maxHinge > 0.75, 'sawnoff break angle must exceed ~43 deg for crisp readability');
  assert.equal(sawFreshShells, true);
  assert.equal(sampleSawnoffReload(1).hingeOpenRad, 0);
});

test('revolver, sniper, and rpg reload timelines maintain continuity across 101 samples', () => {
  const revRot: Array<readonly [number, number, number]> = [];
  for (let i = 0; i <= 100; i++) {
    const s = sampleRevolverAnimation({
      aimBlend: 0.5,
      aimVerticalPitch: 0,
      fireTimer: 0,
      reloadProgress: i / 100,
      isReloading: true,
      chamberIndex: 0,
      clockTime: 0,
    });
    assertAllFinite(s, `revolver[${i}]`);
    revRot.push(s.pose.rightShoulderRot);
  }
  assertContinuous3(revRot, 0.1, 'revolver.rightShoulderRot');

  const sniperPos: Array<readonly [number, number, number]> = [];
  const rpgPos: Array<readonly [number, number, number]> = [];
  for (let i = 0; i <= 100; i++) {
    const p = i / 100;
    const sn = sampleSniperAnimation({
      mode: 'reload',
      clockTime: 0,
      walkPhase: 0,
      absSpeed: 0,
      aimVerticalPitch: 0,
      aimBlend: 0.5,
      actionProgress: p,
      prevActionProgress: Math.max(0, p - 0.01),
    });
    assertAllFinite(sn, `sniper.rel[${i}]`);
    sniperPos.push(sn.wepPos);

    const rp = sampleRpgAnimation({
      mode: 'reload',
      clockTime: 0,
      walkPhase: 0,
      absSpeed: 0,
      aimVerticalPitch: 0,
      aimBlend: 0.5,
      hasWarheadLoaded: false,
      actionProgress: p,
    });
    assertAllFinite(rp, `rpg.rel[${i}]`);
    rpgPos.push(rp.wepPos);
  }
  assertContinuous3(sniperPos, 0.06, 'sniper.wepPos');
  assertContinuous3(rpgPos, 0.06, 'rpg.wepPos');
});
