import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDoorDamageStep,
  computePanelDamageStep,
} from './vehicleDamage.ts';

test('single massive hit on intact bumper transitions to damaged (1), never detached (3)', () => {
  const res = computePanelDamageStep('front_bumper', 0, 100, 180, true);
  assert.equal(res.nextState, 1);
  assert.equal(res.detachedNow, false);
  assert.ok(res.nextHp > 0);
});

test('bumper progresses cleanly 0 -> 1 -> 2 -> 3 across repeated heavy impacts', () => {
  const s1 = computePanelDamageStep('front_bumper', 0, 100, 60, true);
  assert.equal(s1.nextState, 1);
  assert.equal(s1.detachedNow, false);

  const s2 = computePanelDamageStep('front_bumper', s1.nextState, s1.nextHp, 60, true);
  assert.equal(s2.nextState, 2);
  assert.equal(s2.detachedNow, false);

  const s3 = computePanelDamageStep('front_bumper', s2.nextState, s2.nextHp, 60, true);
  assert.equal(s3.nextState, 3);
  assert.equal(s3.detachedNow, true);
  assert.equal(s3.nextHp, 0);
});

test('windshield and quarter panels never detach (never become state 3 / invisible)', () => {
  for (const key of [
    'windshield',
    'front_left_panel',
    'front_right_panel',
    'rear_left_panel',
    'rear_right_panel',
  ]) {
    let state: 0 | 1 | 2 | 3 = 0;
    let hp = 100;
    for (let i = 0; i < 6; i++) {
      const step = computePanelDamageStep(key, state, hp, 90, true);
      state = step.nextState;
      hp = step.nextHp;
      assert.equal(step.detachedNow, false, `${key} should never detach`);
      assert.notEqual(state, 3, `${key} must never reach state 3`);
    }
    assert.equal(state, 2);
  }
});

test('door/bonnet/boot never skip damaged (1) or dangling (2) states on heavy impact', () => {
  const s1 = computeDoorDamageStep(0, 100, 200, true);
  assert.equal(s1.nextState, 1);
  assert.equal(s1.detachedNow, false);

  const s2 = computeDoorDamageStep(s1.nextState, s1.nextHp, 200, true);
  assert.equal(s2.nextState, 2);
  assert.equal(s2.detachedNow, false);

  const s3 = computeDoorDamageStep(s2.nextState, s2.nextHp, 200, true);
  assert.equal(s3.nextState, 3);
  assert.equal(s3.detachedNow, true);
});

test('light impacts (bullets) leave detachable parts visibly damaged without detaching', () => {
  let state: 0 | 1 | 2 | 3 = 0;
  let hp = 100;
  for (let i = 0; i < 8; i++) {
    const step = computePanelDamageStep('rear_bumper', state, hp, 28, false);
    state = step.nextState;
    hp = step.nextHp;
    assert.equal(step.detachedNow, false);
    assert.ok(state === 0 || state === 1 || state === 2);
  }
  assert.equal(state, 2);
});
