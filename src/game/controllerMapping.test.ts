import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONTROLLER_SETTINGS,
  applyRadialStickCurve,
  applyTriggerDeadzone,
  createControllerRuntimeState,
  detectControllerFamily,
  getActiveBindingSummary,
  getControllerGlyphs,
  isReloadableWeapon,
  pollControllerFrame,
  type RawGamepadLike,
} from './controllerMapping';

function makePad(overrides: Partial<RawGamepadLike> & { pressedButtons?: Record<number, number | boolean> } = {}): RawGamepadLike {
  const buttons = Array.from({ length: 16 }, (_, i) => {
    const val = overrides.pressedButtons?.[i];
    if (typeof val === 'number') {
      return { pressed: val > 0.5, value: val };
    }
    return { pressed: val === true, value: val === true ? 1 : 0 };
  });
  return {
    id: overrides.id ?? 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
    connected: overrides.connected ?? true,
    axes: overrides.axes ?? [0, 0, 0, 0],
    buttons,
  };
}

test('detectControllerFamily identifies PlayStation, Xbox, Nintendo, and generic pads', () => {
  assert.equal(detectControllerFamily('DualSense Wireless Controller (054c)'), 'playstation');
  assert.equal(detectControllerFamily('Sony Interactive Entertainment DualShock 4'), 'playstation');
  assert.equal(detectControllerFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)'), 'xbox');
  assert.equal(detectControllerFamily('Nintendo Switch Pro Controller (057e)'), 'nintendo');
  assert.equal(detectControllerFamily('Generic USB Joystick'), 'generic');
  assert.equal(getControllerGlyphs('playstation').r2, 'R2');
  assert.equal(getControllerGlyphs('xbox').r2, 'RT');
  assert.equal(getControllerGlyphs('nintendo').r2, 'ZR');
});

test('applyRadialStickCurve eliminates drift and scales diagonally without snapping', () => {
  const idle = applyRadialStickCurve(0.06, 0.06, 0.12, 1.85);
  assert.equal(idle.magnitude, 0);
  assert.equal(idle.x, 0);
  assert.equal(idle.y, 0);

  const diag = applyRadialStickCurve(0.5, 0.5, 0.12, 1.0);
  assert.ok(diag.magnitude > 0.6 && diag.magnitude < 0.72);
  assert.ok(Math.abs(diag.x - diag.y) < 1e-6);

  const full = applyRadialStickCurve(0.8, 0.8, 0.12, 1.85);
  assert.ok(Math.abs(full.magnitude - 1) < 1e-6);
});

test('analog trigger deadzone removes spring noise and preserves smooth throttle range', () => {
  assert.equal(applyTriggerDeadzone(0.04), 0);
  assert.equal(applyTriggerDeadzone(0.06), 0);
  const mid = applyTriggerDeadzone(0.53);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(applyTriggerDeadzone(1.0), 1);
});

test('trigger hysteresis prevents edge chatter on R2 fire button', () => {
  const state = createControllerRuntimeState();
  const s = { ...DEFAULT_CONTROLLER_SETTINGS, preset: 'modern' as const };

  // Slightly below press threshold (0.42) -> not firing
  let frame = pollControllerFrame(makePad({ pressedButtons: { 7: 0.38 } }), state, s, false, 1 / 60);
  assert.equal(frame.fireHeld, false);
  assert.equal(frame.fireJustPressed, false);

  // Pull past 0.42 -> fires once
  frame = pollControllerFrame(makePad({ pressedButtons: { 7: 0.48 } }), state, s, false, 1 / 60);
  assert.equal(frame.fireHeld, true);
  assert.equal(frame.fireJustPressed, true);

  // Slight release to 0.30 (above 0.25 release threshold) -> stays held, no re-trigger
  frame = pollControllerFrame(makePad({ pressedButtons: { 7: 0.3 } }), state, s, false, 1 / 60);
  assert.equal(frame.fireHeld, true);
  assert.equal(frame.fireJustPressed, false);

  // Release below 0.25 -> drops cleanly
  frame = pollControllerFrame(makePad({ pressedButtons: { 7: 0.18 } }), state, s, false, 1 / 60);
  assert.equal(frame.fireHeld, false);
  assert.equal(frame.fireJustPressed, false);
});

test('modern on-foot mapping routes L2 aim, R2 fire, Circle reload, Square jump, L1/R1 weapon cycle', () => {
  const state = createControllerRuntimeState();
  const s = { ...DEFAULT_CONTROLLER_SETTINGS, preset: 'modern' as const };

  const frame = pollControllerFrame(
    makePad({
      axes: [0, -0.8, 0.5, 0],
      pressedButtons: { 6: 0.9, 7: 0.85, 1: true, 2: true, 5: true, 9: true },
    }),
    state,
    s,
    false,
    1 / 60
  );

  assert.equal(frame.aimHeld, true);
  assert.equal(frame.fireHeld, true);
  assert.equal(frame.fireJustPressed, true);
  assert.equal(frame.reloadJustPressed, true);
  assert.equal(frame.jumpJustPressed, true);
  assert.equal(frame.weaponCycleDir, 1);
  assert.equal(frame.pauseJustPressed, true);
  assert.ok(frame.throttle > 0.6);
  // ADS lowers camera yaw speed compared to hip-fire
  const hipState = createControllerRuntimeState();
  const hipFrame = pollControllerFrame(
    makePad({ axes: [0, 0, 0.5, 0] }),
    hipState,
    s,
    false,
    1 / 60
  );
  assert.ok(Math.abs(frame.camYawVel) < Math.abs(hipFrame.camYawVel));
});

test('modern vehicle mapping uses analog R2/L2 gas & brake, R1 handbrake, L1 smart drive-by', () => {
  const state = createControllerRuntimeState();
  const s = { ...DEFAULT_CONTROLLER_SETTINGS, preset: 'modern' as const };

  const drive = pollControllerFrame(
    makePad({
      axes: [-0.7, 0, 0, 0],
      pressedButtons: { 7: 0.55, 6: 0, 5: true },
    }),
    state,
    s,
    true,
    1 / 60
  );
  assert.ok(drive.throttle > 0.45 && drive.throttle < 0.6);
  assert.ok(drive.steer > 0.5); // negative LX -> positive steer (turn left)
  assert.equal(drive.handbrake, true);

  const driveBy = pollControllerFrame(
    makePad({
      axes: [0, 0, 0.8, 0],
      pressedButtons: { 4: true },
    }),
    state,
    s,
    true,
    1 / 60
  );
  assert.equal(driveBy.lookSide, -1); // right stick right -> aim right side (-1)
  assert.equal(driveBy.fireHeld, true);
  assert.equal(driveBy.fireJustPressed, true);
});

test('classic PS2 preset keeps Cross/Square drive and L2+R2 look behind', () => {
  const state = createControllerRuntimeState();
  const s = { ...DEFAULT_CONTROLLER_SETTINGS, preset: 'classic_ps2' as const };

  const frame = pollControllerFrame(
    makePad({
      pressedButtons: { 0: true, 6: 1.0, 7: 1.0, 13: true },
    }),
    state,
    s,
    true,
    1 / 60
  );
  assert.equal(frame.throttle, 1);
  assert.equal(frame.lookBehind, true);
  assert.equal(frame.lookSide, 0);
  assert.equal(frame.flipVehicleJustPressed, true);
});

test('sprint toggle activates on L3 while moving and cancels when idle', () => {
  const state = createControllerRuntimeState();
  const s = { ...DEFAULT_CONTROLLER_SETTINGS, preset: 'modern' as const, sprintToggle: true };

  let f = pollControllerFrame(makePad({ axes: [0, -0.9, 0, 0], pressedButtons: { 10: true } }), state, s, false, 1 / 60);
  assert.equal(f.sprint, true);

  f = pollControllerFrame(makePad({ axes: [0, -0.9, 0, 0] }), state, s, false, 1 / 60);
  assert.equal(f.sprint, true);

  f = pollControllerFrame(makePad({ axes: [0, 0, 0, 0] }), state, s, false, 1 / 60);
  assert.equal(f.sprint, false);
});

test('camera auto-center engages after right-stick idle delay when moving', () => {
  const state = createControllerRuntimeState();
  const s = { ...DEFAULT_CONTROLLER_SETTINGS, autoCenterCamera: true };

  let f = pollControllerFrame(makePad({ axes: [0, -0.8, 0, 0] }), state, s, false, 0.1);
  assert.equal(f.autoCenterActive, false);

  for (let i = 0; i < 11; i++) {
    f = pollControllerFrame(makePad({ axes: [0, -0.8, 0, 0] }), state, s, false, 0.1);
  }
  assert.equal(f.autoCenterActive, true);

  f = pollControllerFrame(makePad({ axes: [0, -0.8, 0.4, 0] }), state, s, false, 0.016);
  assert.equal(f.autoCenterActive, false);
});

test('mp5 is recognized as reloadable and binding summaries match presets', () => {
  assert.equal(isReloadableWeapon('mp5'), true);
  assert.equal(isReloadableWeapon('ak47'), true);
  assert.equal(isReloadableWeapon('fist'), false);
  assert.ok(getActiveBindingSummary('modern', 'xbox', false).some((b) => b.keys.includes('LT')));
  assert.ok(getActiveBindingSummary('classic_ps2', 'playstation', true).some((b) => b.keys.includes('L2 + R2')));
});
