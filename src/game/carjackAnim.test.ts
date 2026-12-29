import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAR_EXIT_DURATION,
  CARJACK_DURATION_EMPTY,
  CARJACK_DURATION_OCCUPIED,
  sampleCarjackAnimation,
} from './carjackAnim';

test('occupied carjack advances through door_open -> pull_out -> enter_seat -> close_door', () => {
  assert.equal(sampleCarjackAnimation('occupied', 0.1, 0).phase, 'door_open');
  assert.equal(sampleCarjackAnimation('occupied', 0.85, 0.8).phase, 'pull_out');
  assert.equal(sampleCarjackAnimation('occupied', 1.85, 1.8).phase, 'enter_seat');
  assert.equal(sampleCarjackAnimation('occupied', 2.55, 2.5).phase, 'close_door');
});

test('occupied carjack opens door wide, fires victim release once, and slams door shut cleanly', () => {
  const open = sampleCarjackAnimation('occupied', 0.52, 0.5);
  assert.ok(open.pose.doorOpen > 1.05, 'driver door must swing wide open');

  const release = sampleCarjackAnimation('occupied', 1.2, 1.15);
  assert.equal(release.victimShouldRelease, true, 'must trigger victim eject release');
  const afterRelease = sampleCarjackAnimation('occupied', 1.26, 1.22);
  assert.equal(afterRelease.victimShouldRelease, false, 'release triggers only once');

  const slam = sampleCarjackAnimation('occupied', 2.74, 2.66);
  assert.equal(slam.doorSlammed, true, 'door slam trigger fires once at close');
  const end = sampleCarjackAnimation('occupied', CARJACK_DURATION_OCCUPIED, 2.84);
  assert.equal(end.pose.doorOpen, 0, 'door finishes fully closed');
  assert.equal(end.pose.rootNorm[0], 0, 'player finishes centered in driver seat');
  assert.equal(end.pose.rootNorm[1], 0, 'player finishes at seat height');
});

test('step-in lifts right leg high over sill and ducks head under roofline', () => {
  const stepIn = sampleCarjackAnimation('occupied', 1.74, 1.72);
  assert.ok(stepIn.pose.rightHipRot[0] < -1.0, 'right hip lifts high over sill');
  assert.ok(stepIn.pose.rightKneeRot[0] > 1.2, 'right knee bends sharply over sill');
  assert.ok(stepIn.pose.chestRot[0] > 0.2, 'chest leans/ducks under roofline');
  assert.ok(stepIn.pose.headRot[0] > 0.2, 'head ducks under roofline');
});

test('empty car entry skips pull_out and closes smoothly at end', () => {
  const phases = new Set<string>();
  for (let t = 0; t <= CARJACK_DURATION_EMPTY; t += 0.05) {
    phases.add(sampleCarjackAnimation('empty', t, Math.max(0, t - 0.05)).phase);
  }
  assert.ok(phases.has('door_open'));
  assert.ok(!phases.has('pull_out'));
  assert.ok(phases.has('enter_seat'));
  assert.ok(phases.has('close_door'));
  const end = sampleCarjackAnimation('empty', CARJACK_DURATION_EMPTY, 1.7);
  assert.equal(end.pose.doorOpen, 0);
  assert.equal(end.leftHandOnWheelBlend, 1);
});

test('car exit swings driver door open and moves player smoothly from seat to outside standing', () => {
  const start = sampleCarjackAnimation('exit', 0, 0);
  const mid = sampleCarjackAnimation('exit', 0.54, 0.5);
  const end = sampleCarjackAnimation('exit', CAR_EXIT_DURATION, 1.0);
  assert.equal(start.pose.rootNorm[0], 0);
  assert.ok(mid.pose.doorOpen > 0.9, 'door opens wide during exit');
  assert.ok(end.pose.rootNorm[0] > 0.95, 'player steps well outside driver door');
  assert.ok(end.pose.rootNorm[1] > 0.95, 'player stands upright on pavement');
});

test('all interpolated joint values remain finite across full carjack timeline', () => {
  for (let t = 0; t <= CARJACK_DURATION_OCCUPIED; t += 0.02) {
    const s = sampleCarjackAnimation('occupied', t, Math.max(0, t - 0.02));
    for (const key of Object.keys(s.pose) as Array<keyof typeof s.pose>) {
      const val = s.pose[key];
      if (Array.isArray(val)) {
        for (const n of val) assert.ok(Number.isFinite(n), `${key} must be finite at t=${t}`);
      } else if (typeof val === 'number') {
        assert.ok(Number.isFinite(val), `${key} must be finite at t=${t}`);
      }
    }
  }
});
