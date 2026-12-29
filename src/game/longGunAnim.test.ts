import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AK47_SCALE,
  SHOTGUN_SCALE,
  sampleLongGunAnimation,
  type LongGunId,
  type LongGunMode,
  type LongGunPose,
} from './longGunAnim';

function assertPoseFinite(pose: LongGunPose, label: string) {
  const vecs = [
    pose.wepPos,
    pose.wepRot,
    pose.pelvisOffset,
    pose.pelvisRot,
    pose.spineRot,
    pose.chestRot,
    pose.headRot,
    pose.leftHipRot,
    pose.leftKneeRot,
    pose.leftAnkleRot,
    pose.rightHipRot,
    pose.rightKneeRot,
    pose.rightAnkleRot,
    pose.rightElbowPole,
    pose.leftElbowPole,
    pose.rightHandWepRot,
    pose.leftHandWepRot,
  ];
  for (const v of vecs) {
    assert.equal(v.length, 3, `${label}: vec length 3`);
    for (const n of v) {
      assert.equal(Number.isFinite(n), true, `${label}: non-finite number ${n}`);
    }
  }
  assert.equal(Number.isFinite(pose.wepScale) && pose.wepScale > 0.5, true);
  assert.equal(Number.isFinite(pose.stanceWeight) && pose.stanceWeight >= 0 && pose.stanceWeight <= 1, true);
  assert.equal(Number.isFinite(pose.pumpBack) && pose.pumpBack >= 0, true);
  assert.equal(Number.isFinite(pose.boltBack) && pose.boltBack >= 0, true);
  assert.equal(Number.isFinite(pose.triggerPull) && pose.triggerPull >= 0, true);
}

test('all weapon modes produce finite, scaled poses', () => {
  const weapons: LongGunId[] = ['shotgun', 'ak47'];
  const modes: LongGunMode[] = ['idle', 'move', 'aim', 'fire_pump', 'fire_auto', 'reload'];
  for (const weapon of weapons) {
    for (const mode of modes) {
      for (const p of [0, 0.25, 0.5, 0.75, 1]) {
        const pose = sampleLongGunAnimation({
          weapon,
          mode,
          clockTime: 1.5 + p,
          walkPhase: p * Math.PI * 2,
          absSpeed: mode === 'move' ? 4.8 : 0,
          turnRate: 0.2,
          aimVerticalPitch: 0.1,
          aimBlend: mode === 'aim' || mode === 'fire_auto' ? 1 : 0,
          actionProgress: p,
          prevActionProgress: Math.max(0, p - 0.05),
          burstHeat: mode === 'fire_auto' ? 0.65 : 0,
          firePulse: mode === 'fire_auto' ? 0.8 : 0,
        });
        assertPoseFinite(pose, `${weapon}/${mode}@${p}`);
        assert.equal(pose.wepScale, weapon === 'shotgun' ? SHOTGUN_SCALE : AK47_SCALE);
      }
    }
  }
});

test('shotgun idle low-ready differs cleanly from level cheek-weld aim', () => {
  const idle = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'idle',
    clockTime: 0.8,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 0,
    actionProgress: 0,
    prevActionProgress: 0,
    burstHeat: 0,
    firePulse: 0,
  });
  const aim = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'aim',
    clockTime: 0.8,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0,
    prevActionProgress: 0,
    burstHeat: 0,
    firePulse: 0,
  });

  // Low-ready hangs significantly lower and more across-body than cheek-weld aim
  assert.equal(aim.wepPos[1] - idle.wepPos[1] > 0.1, true);
  assert.equal(idle.wepRot[0] > 0.15, true);
  assert.equal(idle.stanceWeight, 0);
  assert.equal(aim.stanceWeight > 0.9, true);

  // Sum of upper-body yaws + weapon yaw cancels near zero so barrel aims straight forward
  const aimNetYaw = aim.pelvisRot[1] + aim.spineRot[1] + aim.chestRot[1] + aim.wepRot[1];
  assert.equal(Math.abs(aimNetYaw) < 0.02, true);
});

test('shotgun fire_pump keyframe blast, inward roll, full pump yank, and single eject trigger', () => {
  const start = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'fire_pump',
    clockTime: 2.0,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.0,
    prevActionProgress: 0.0,
    burstHeat: 0,
    firePulse: 0,
  });
  const blast = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'fire_pump',
    clockTime: 2.07,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.07,
    prevActionProgress: 0.04,
    burstHeat: 0,
    firePulse: 0,
  });
  const ejectEdge = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'fire_pump',
    clockTime: 2.43,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.43,
    prevActionProgress: 0.40,
    burstHeat: 0,
    firePulse: 0,
  });
  const pumpPeak = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'fire_pump',
    clockTime: 2.42,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.42,
    prevActionProgress: 0.42,
    burstHeat: 0,
    firePulse: 0,
  });
  const recovered = sampleLongGunAnimation({
    weapon: 'shotgun',
    mode: 'fire_pump',
    clockTime: 3.0,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 1.0,
    prevActionProgress: 0.98,
    burstHeat: 0,
    firePulse: 0,
  });

  // Crisp PS2 GTA blast punches straight back into shoulder pocket without wobbly over-lean
  assert.equal(blast.wepPos[2] <= start.wepPos[2] - 0.03, true);
  assert.equal(blast.wepRot[0] < start.wepRot[0] - 0.1, true);
  assert.equal(blast.chestRot[0] < start.chestRot[0] - 0.05, true);
  assert.equal(blast.rightKneeRot[0] > start.rightKneeRot[0] + 0.06, true);

  // Zero lateral hip wobble anywhere in the fire & pump cycle
  for (let p = 0; p <= 1; p += 0.05) {
    const sample = sampleLongGunAnimation({
      weapon: 'shotgun',
      mode: 'fire_pump',
      clockTime: 2.0 + p,
      walkPhase: 0,
      absSpeed: 0,
      turnRate: 0,
      aimVerticalPitch: 0,
      aimBlend: 1,
      actionProgress: p,
      prevActionProgress: Math.max(0, p - 0.05),
      burstHeat: 0,
      firePulse: 0,
    });
    assert.equal(Math.abs(sample.pelvisOffset[0]) < 1e-6, true);
    assert.equal(sample.wepRot[0] <= 0.01, true);
  }

  // Shell ejection edge fires strictly once crossing 0.42
  assert.equal(ejectEdge.shellShouldEject, true);
  assert.equal(pumpPeak.shellShouldEject, false);

  // Peak pump keeps barrel steady & controlled while racking forend 100% rearward
  assert.equal(pumpPeak.wepRot[2] <= -0.12 && pumpPeak.wepRot[2] >= -0.22, true);
  assert.equal(pumpPeak.pumpBack >= 0.95, true);

  // Clean recovery to cheek weld
  assert.equal(recovered.pumpBack, 0);
  const netYaw = recovered.pelvisRot[1] + recovered.spineRot[1] + recovered.chestRot[1] + recovered.wepRot[1];
  assert.equal(Math.abs(netYaw) < 0.02, true);
});

test('ak47 fire_auto drives bolt carrier and cyclic recoil while reload racks bolt', () => {
  const autoShot = sampleLongGunAnimation({
    weapon: 'ak47',
    mode: 'fire_auto',
    clockTime: 1.25,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0,
    prevActionProgress: 0,
    burstHeat: 0.85,
    firePulse: 0.9,
  });
  const idleAk = sampleLongGunAnimation({
    weapon: 'ak47',
    mode: 'aim',
    clockTime: 1.25,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0,
    prevActionProgress: 0,
    burstHeat: 0,
    firePulse: 0,
  });
  const reloadRack = sampleLongGunAnimation({
    weapon: 'ak47',
    mode: 'reload',
    clockTime: 1.5,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0.735,
    prevActionProgress: 0.71,
    burstHeat: 0,
    firePulse: 0,
  });

  assert.equal(autoShot.boltBack, 0.9);
  assert.equal(autoShot.wepPos[2] < idleAk.wepPos[2], true);
  assert.equal(reloadRack.boltBack > 0.9, true);
  assert.equal(reloadRack.wepRot[2] < -0.35, true);
});

test('stanceWeight yields to movement speed cleanly', () => {
  const stillAim = sampleLongGunAnimation({
    weapon: 'ak47',
    mode: 'aim',
    clockTime: 0.5,
    walkPhase: 0,
    absSpeed: 0,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0,
    prevActionProgress: 0,
    burstHeat: 0,
    firePulse: 0,
  });
  const movingAim = sampleLongGunAnimation({
    weapon: 'ak47',
    mode: 'aim',
    clockTime: 0.5,
    walkPhase: 1.2,
    absSpeed: 3.6,
    turnRate: 0,
    aimVerticalPitch: 0,
    aimBlend: 1,
    actionProgress: 0,
    prevActionProgress: 0,
    burstHeat: 0,
    firePulse: 0,
  });

  assert.equal(stillAim.stanceWeight > 0.9, true);
  assert.equal(movingAim.stanceWeight < 0.2, true);
});
