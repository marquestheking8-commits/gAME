import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LEGACY_PS2_RUN_SPEED,
  LEGACY_PS2_SLOW_SPEED,
  LEGACY_PS2_SPRINT_SPEED,
  advanceLegacyPs2WalkPhase,
  computeLegacyPs2MoveSpeed,
  computeLegacyPs2StrideFreq,
  evaluateLegacyPs2Locomotion,
} from './legacyPs2Movement';

test('legacy PS2 speed tiers and stride frequencies match the classic HTML build', () => {
  assert.equal(computeLegacyPs2MoveSpeed({ sprint: false, slow: true }), LEGACY_PS2_SLOW_SPEED);
  assert.equal(computeLegacyPs2MoveSpeed({ sprint: false, slow: false }), LEGACY_PS2_RUN_SPEED);
  assert.equal(computeLegacyPs2MoveSpeed({ sprint: true, slow: false }), LEGACY_PS2_SPRINT_SPEED);

  assert.ok(Math.abs(computeLegacyPs2StrideFreq(3.6) - 2.05) < 1e-6);
  assert.ok(Math.abs(computeLegacyPs2StrideFreq(8.4) - 1.48) < 1e-6);
});

test('legacy PS2 walkPhase advances cleanly while moving and decays smoothly on stop', () => {
  const movingPhase = advanceLegacyPs2WalkPhase({
    currentPhase: 1.0,
    speed: 5.8,
    absSpeed: 5.8,
    dt: 0.016,
    aiming: false,
    moving: true,
  });
  assert.ok(movingPhase > 1.0);

  // Stopping after running a long distance (e.g. phase = 40.0) wraps before decaying so legs settle smoothly
  const settled = advanceLegacyPs2WalkPhase({
    currentPhase: 40.0,
    speed: 0,
    absSpeed: 0,
    dt: 0.05,
    aiming: false,
    moving: false,
  });
  assert.ok(Math.abs(settled) <= Math.PI * 0.65);

  const aimMoving = advanceLegacyPs2WalkPhase({
    currentPhase: 0,
    speed: 3.8,
    absSpeed: 3.8,
    dt: 0.1,
    aiming: true,
    moving: true,
  });
  assert.ok(Math.abs(aimMoving - 3.8 * 0.1 * 2.05) < 1e-6);
});

test('evaluateLegacyPs2Locomotion matches classic PS2 idle, walk, sprint, and turn banking poses', () => {
  const idle = evaluateLegacyPs2Locomotion(0, 0, 0, 0.7);
  assert.ok(idle.pelvisY > 0.87 && idle.pelvisY < 0.89);
  assert.equal(idle.lHipX, 0);
  assert.equal(idle.rHipX, 0);
  assert.ok(Math.abs(idle.lKneeX - 0.04) < 1e-6);

  const runSwing = evaluateLegacyPs2Locomotion(5.8, Math.PI * 0.5, 0, 1.0);
  const sprintSwing = evaluateLegacyPs2Locomotion(8.4, Math.PI * 0.5, 0, 1.0);
  assert.ok(Math.abs(sprintSwing.lHipX) > Math.abs(runSwing.lHipX));
  assert.ok(sprintSwing.spinePitch > runSwing.spinePitch);
  assert.ok(sprintSwing.pelvisY > 0.88, 'double-step peak should drive lively vertical bounce');
  assert.ok(sprintSwing.rElbX < runSwing.rElbX, 'sprint bends elbows tighter like classic PS2 run');

  // Turning left while running banks spine inward
  const banking = evaluateLegacyPs2Locomotion(6.5, 0, 2.55, 0.2);
  assert.ok(banking.spineRoll < -0.05);
  assert.ok(banking.headYaw > 0.1);
});
