/**
 * Pure console controller input processing and mapping engine.
 * Decoupled from React and Three.js so it can be unit-tested deterministically.
 */

export type ControllerPreset = "modern" | "classic_ps2";
export type ControllerFamily = "playstation" | "xbox" | "nintendo" | "generic";

export interface ControllerSettings {
  preset: ControllerPreset;
  deadzone: number; // radial deadzone for analog sticks [0.04..0.35]
  lookSensitivity: number; // camera rotation speed multiplier [0.4..2.4]
  adsSensitivity: number; // ADS fine-aim multiplier relative to look [0.25..1.0]
  invertY: boolean;
  autoCenterCamera: boolean;
  rumbleEnabled: boolean;
  sprintToggle: boolean; // if true, L3/A/X taps toggle sprint smoothly
}

export const DEFAULT_CONTROLLER_SETTINGS: ControllerSettings = {
  preset: "modern",
  deadzone: 0.12,
  lookSensitivity: 1.0,
  adsSensitivity: 0.52,
  invertY: false,
  autoCenterCamera: true,
  rumbleEnabled: true,
  sprintToggle: true,
};

export interface ControllerGlyphs {
  family: ControllerFamily;
  shortName: string;
  south: string; // button 0 (Cross / A / B)
  east: string; // button 1 (Circle / B / A)
  west: string; // button 2 (Square / X / Y)
  north: string; // button 3 (Triangle / Y / X)
  l1: string; // button 4
  r1: string; // button 5
  l2: string; // button 6
  r2: string; // button 7
  select: string; // button 8
  start: string; // button 9
  l3: string; // button 10
  r3: string; // button 11
  dpadUp: string; // button 12
  dpadDown: string; // button 13
  dpadLeft: string; // button 14
  dpadRight: string; // button 15
}

export interface StickOutput {
  x: number;
  y: number;
  magnitude: number;
}

export interface RawGamepadLike {
  id?: string;
  connected?: boolean;
  mapping?: string;
  axes?: ArrayLike<number>;
  buttons?: ArrayLike<{ pressed?: boolean; value?: number } | null | undefined>;
}

export interface ControllerRuntimeState {
  prevButtons: Uint8Array;
  currButtons: Uint8Array;
  buttonValues: Float32Array;
  sprintToggled: boolean;
  driveBySideToggle: number; // -1 right, 0 none, 1 left (used for L1 smart drive-by)
  lastDriveBySide: number;
  idleRightStickTime: number;
  aimEntrySynced: boolean;
}

export const MAX_CONTROLLER_BUTTONS = 20;
export const TRIGGER_DEADZONE = 0.06;
export const TRIGGER_PRESS_THRESHOLD = 0.42;
export const TRIGGER_RELEASE_THRESHOLD = 0.25;
export const AUTO_CENTER_DELAY_S = 1.05;

export function createControllerRuntimeState(): ControllerRuntimeState {
  return {
    prevButtons: new Uint8Array(MAX_CONTROLLER_BUTTONS),
    currButtons: new Uint8Array(MAX_CONTROLLER_BUTTONS),
    buttonValues: new Float32Array(MAX_CONTROLLER_BUTTONS),
    sprintToggled: false,
    driveBySideToggle: 0,
    lastDriveBySide: 1,
    idleRightStickTime: 0,
    aimEntrySynced: false,
  };
}

export function resetControllerRuntimeState(state: ControllerRuntimeState): void {
  state.prevButtons.fill(0);
  state.currButtons.fill(0);
  state.buttonValues.fill(0);
  state.sprintToggled = false;
  state.driveBySideToggle = 0;
  state.idleRightStickTime = 0;
  state.aimEntrySynced = false;
}

export function detectControllerFamily(id?: string | null): ControllerFamily {
  if (!id || typeof id !== "string") return "generic";
  const lower = id.toLowerCase();
  if (
    lower.includes("dualsense") ||
    lower.includes("dualshock") ||
    lower.includes("playstation") ||
    lower.includes("sony") ||
    lower.includes("054c") ||
    lower.includes("ps4") ||
    lower.includes("ps5") ||
    lower.includes("ps3")
  ) {
    return "playstation";
  }
  if (
    lower.includes("xbox") ||
    lower.includes("xinput") ||
    lower.includes("microsoft") ||
    lower.includes("045e") ||
    lower.includes("x-box")
  ) {
    return "xbox";
  }
  if (
    lower.includes("nintendo") ||
    lower.includes("pro controller") ||
    lower.includes("joy-con") ||
    lower.includes("joycon") ||
    lower.includes("switch") ||
    lower.includes("057e")
  ) {
    return "nintendo";
  }
  return "generic";
}

export function getControllerGlyphs(family: ControllerFamily): ControllerGlyphs {
  switch (family) {
    case "playstation":
      return {
        family,
        shortName: "PlayStation",
        south: "✕",
        east: "○",
        west: "□",
        north: "△",
        l1: "L1",
        r1: "R1",
        l2: "L2",
        r2: "R2",
        select: "Share",
        start: "Options",
        l3: "L3",
        r3: "R3",
        dpadUp: "D-Up",
        dpadDown: "D-Down",
        dpadLeft: "D-Left",
        dpadRight: "D-Right",
      };
    case "xbox":
      return {
        family,
        shortName: "Xbox",
        south: "A",
        east: "B",
        west: "X",
        north: "Y",
        l1: "LB",
        r1: "RB",
        l2: "LT",
        r2: "RT",
        select: "View",
        start: "Menu",
        l3: "LS",
        r3: "RS",
        dpadUp: "D-Up",
        dpadDown: "D-Down",
        dpadLeft: "D-Left",
        dpadRight: "D-Right",
      };
    case "nintendo":
      return {
        family,
        shortName: "Nintendo",
        south: "B",
        east: "A",
        west: "Y",
        north: "X",
        l1: "L",
        r1: "R",
        l2: "ZL",
        r2: "ZR",
        select: "-",
        start: "+",
        l3: "L3",
        r3: "R3",
        dpadUp: "D-Up",
        dpadDown: "D-Down",
        dpadLeft: "D-Left",
        dpadRight: "D-Right",
      };
    default:
      return {
        family: "generic",
        shortName: "Controller",
        south: "A / ✕",
        east: "B / ○",
        west: "X / □",
        north: "Y / △",
        l1: "LB/L1",
        r1: "RB/R1",
        l2: "LT/L2",
        r2: "RT/R2",
        select: "Select",
        start: "Start",
        l3: "L3",
        r3: "R3",
        dpadUp: "D-Up",
        dpadDown: "D-Down",
        dpadLeft: "D-Left",
        dpadRight: "D-Right",
      };
  }
}

export function clampUnit(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(-1, Math.min(1, val));
}

export function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(1, val));
}

/**
 * Radial deadzone + power response curve so diagonals never snap or drift,
 * and micro-movements stay silky while full tilt always reaches magnitude 1.0.
 */
export function applyRadialStickCurve(
  rawX: number,
  rawY: number,
  deadzone: number,
  exponent: number
): StickOutput {
  const x = clampUnit(rawX);
  const y = clampUnit(rawY);
  const dz = Math.max(0.02, Math.min(0.45, Number.isFinite(deadzone) ? deadzone : 0.12));
  const exp = Math.max(1.0, Math.min(3.0, Number.isFinite(exponent) ? exponent : 1.0));
  const mag = Math.hypot(x, y);
  if (mag <= dz) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const normalized = Math.min(1, (mag - dz) / (1 - dz));
  const curved = Math.pow(normalized, exp);
  const scale = curved / mag;
  return {
    x: x * scale,
    y: y * scale,
    magnitude: curved,
  };
}

/**
 * Remaps an analog trigger [0..1] removing resting spring noise near 0.
 */
export function applyTriggerDeadzone(raw: number, deadzone = TRIGGER_DEADZONE): number {
  const v = clamp01(raw);
  const dz = Math.max(0, Math.min(0.3, deadzone));
  if (v <= dz) return 0;
  return clamp01((v - dz) / (1 - dz));
}

/**
 * Reads digital button state with hysteresis for analog triggers (6 & 7)
 * so holding near the threshold never causes chatter or double-fires.
 */
function resolveButtonPressed(
  index: number,
  rawPressed: boolean,
  rawValue: number,
  wasPressed: boolean
): number {
  if (index === 6 || index === 7) {
    const threshold = wasPressed ? TRIGGER_RELEASE_THRESHOLD : TRIGGER_PRESS_THRESHOLD;
    return rawValue >= threshold || (rawPressed && rawValue > 0.2) ? 1 : 0;
  }
  return rawPressed || rawValue > 0.5 ? 1 : 0;
}

export interface ControllerFrameAction {
  connected: boolean;
  family: ControllerFamily;
  preset: ControllerPreset;
  // Processed analog sticks
  moveX: number; // left stick X (-1 left, +1 right)
  moveY: number; // left stick Y (-1 up/fwd, +1 down/back)
  moveMagnitude: number;
  lookX: number; // right stick X (-1 left, +1 right)
  lookY: number; // right stick Y (-1 up, +1 down; respects invertY)
  // Camera yaw/pitch angular velocities in rad/s (already scaled by sensitivity & ADS)
  camYawVel: number;
  camPitchVel: number;
  // Analog triggers [0..1]
  l2Analog: number;
  r2Analog: number;
  // Unified movement / vehicle axes
  throttle: number; // -1..+1 (analog on vehicle modern!)
  steer: number; // -1..+1 (+1 left, -1 right — matches game engine sign convention!)
  sprint: boolean;
  handbrake: boolean;
  // Actions (on foot & vehicle)
  aimHeld: boolean;
  fireHeld: boolean;
  fireJustPressed: boolean;
  reloadJustPressed: boolean;
  jumpJustPressed: boolean;
  enterExitJustPressed: boolean;
  weaponCycleDir: -1 | 0 | 1;
  quickDrawToggleJustPressed: boolean;
  hornJustPressed: boolean;
  flipVehicleJustPressed: boolean;
  cameraDistanceJustPressed: boolean;
  recenterCameraJustPressed: boolean;
  pauseJustPressed: boolean;
  // Vehicle look / drive-by state
  lookSide: -1 | 0 | 1; // +1 left, -1 right (matches game engine convention)
  lookBehind: boolean;
  autoCenterActive: boolean;
  // Raw button states for live UI visualizer
  buttons: ReadonlyArray<number>;
  buttonValues: ReadonlyArray<number>;
}

const EMPTY_BUTTONS = Object.freeze(new Array<number>(MAX_CONTROLLER_BUTTONS).fill(0));
const EMPTY_VALUES = Object.freeze(new Array<number>(MAX_CONTROLLER_BUTTONS).fill(0));

export function createEmptyControllerAction(
  preset: ControllerPreset = "modern"
): ControllerFrameAction {
  return {
    connected: false,
    family: "generic",
    preset,
    moveX: 0,
    moveY: 0,
    moveMagnitude: 0,
    lookX: 0,
    lookY: 0,
    camYawVel: 0,
    camPitchVel: 0,
    l2Analog: 0,
    r2Analog: 0,
    throttle: 0,
    steer: 0,
    sprint: false,
    handbrake: false,
    aimHeld: false,
    fireHeld: false,
    fireJustPressed: false,
    reloadJustPressed: false,
    jumpJustPressed: false,
    enterExitJustPressed: false,
    weaponCycleDir: 0,
    quickDrawToggleJustPressed: false,
    hornJustPressed: false,
    flipVehicleJustPressed: false,
    cameraDistanceJustPressed: false,
    recenterCameraJustPressed: false,
    pauseJustPressed: false,
    lookSide: 0,
    lookBehind: false,
    autoCenterActive: false,
    buttons: EMPTY_BUTTONS,
    buttonValues: EMPTY_VALUES,
  };
}

export function pollControllerFrame(
  pad: RawGamepadLike | null | undefined,
  state: ControllerRuntimeState,
  settings: ControllerSettings,
  inVehicle: boolean,
  dt: number
): ControllerFrameAction {
  if (!pad || pad.connected === false) {
    resetControllerRuntimeState(state);
    return createEmptyControllerAction(settings.preset);
  }

  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 1 / 60;
  const family = detectControllerFamily(pad.id);
  const preset = settings.preset;

  // Read buttons + analog values with trigger hysteresis
  const buttons = pad.buttons;
  const btnCount =
    buttons && typeof buttons.length === "number"
      ? Math.min(buttons.length, MAX_CONTROLLER_BUTTONS)
      : 0;

  for (let i = 0; i < MAX_CONTROLLER_BUTTONS; i++) {
    let rawPressed = false;
    let rawVal = 0;
    if (i < btnCount) {
      const b = buttons?.[i];
      if (b) {
        rawPressed = b.pressed === true;
        rawVal = typeof b.value === "number" && Number.isFinite(b.value) ? clamp01(b.value) : rawPressed ? 1 : 0;
      }
    }
    const resolvedVal = i === 6 || i === 7 ? applyTriggerDeadzone(rawVal) : rawVal;
    state.buttonValues[i] = resolvedVal;
    state.currButtons[i] = resolveButtonPressed(i, rawPressed, rawVal, state.prevButtons[i] === 1);
  }

  const held = (idx: number) => state.currButtons[idx] === 1;
  const justPressed = (idx: number) => state.currButtons[idx] === 1 && state.prevButtons[idx] === 0;

  const l2Analog = state.buttonValues[6];
  const r2Analog = state.buttonValues[7];

  // Read sticks with true radial deadzones and tailored curves
  const axes = pad.axes;
  const axesLen = axes && typeof axes.length === "number" ? axes.length : 0;
  const rawLX = axes && axesLen > 0 ? Number(axes[0]) || 0 : 0;
  const rawLY = axes && axesLen > 1 ? Number(axes[1]) || 0 : 0;
  const rawRX = axes && axesLen > 2 ? Number(axes[2]) || 0 : 0;
  const rawRY = axes && axesLen > 3 ? Number(axes[3]) || 0 : 0;

  // Left stick: smooth 1.25 curve for effortless creeping and full-lock driving
  const leftStick = applyRadialStickCurve(rawLX, rawLY, settings.deadzone, 1.25);
  // Right stick: 1.85 curve for precise micro-aim and fast wide camera turns
  const rightStick = applyRadialStickCurve(rawRX, rawRY, settings.deadzone, 1.85);
  const lookY = settings.invertY ? -rightStick.y : rightStick.y;

  // Button aliases (standard W3C Gamepad API layout)
  const btnSouth = held(0); // Cross / A
  const btnEast = held(1); // Circle / B
  const btnWest = held(2); // Square / X
  const btnNorthJP = justPressed(3); // Triangle / Y
  const btnSouthJP = justPressed(0);
  const btnEastJP = justPressed(1);
  const btnWestJP = justPressed(2);
  const btnL1 = held(4);
  const btnR1 = held(5);
  const btnL1JP = justPressed(4);
  const btnR1JP = justPressed(5);
  const btnL2 = held(6);
  const btnR2 = held(7);
  const btnL2JP = justPressed(6);
  const btnR2JP = justPressed(7);
  const btnSelectJP = justPressed(8);
  const btnStartJP = justPressed(9);
  const btnL3JP = justPressed(10);
  const btnR3 = held(11);
  const btnR3JP = justPressed(11);
  const dUpJP = justPressed(12);
  const dDownJP = justPressed(13);
  const dLeft = held(14);
  const dRight = held(15);
  const dDown = held(13);
  const dLeftJP = justPressed(14);
  const dRightJP = justPressed(15);

  // Track idle right-stick time for optional auto-centering camera
  if (rightStick.magnitude > 0.04) {
    state.idleRightStickTime = 0;
  } else {
    state.idleRightStickTime += safeDt;
  }

  let throttle = 0;
  // Game engine convention: positive steer = turn LEFT, negative steer = turn RIGHT
  const steer = -leftStick.x;
  let sprint = false;
  let handbrake = false;
  let aimHeld = false;
  let fireHeld = false;
  let fireJustPressed = false;
  let reloadJustPressed = false;
  let jumpJustPressed = false;
  let weaponCycleDir: -1 | 0 | 1 = 0;
  let quickDrawToggleJustPressed = false;
  let hornJustPressed = false;
  let flipVehicleJustPressed = false;
  let cameraDistanceJustPressed = false;
  let recenterCameraJustPressed = false;
  let lookSide: -1 | 0 | 1 = 0;
  let lookBehind = false;

  const enterExitJustPressed = btnNorthJP;
  const pauseJustPressed = btnStartJP;

  if (preset === "modern") {
    // ── MODERN CONSOLE (GTA IV / V inspired) ────────────────────────────────
    if (!inVehicle) {
      throttle = -leftStick.y;
      aimHeld = btnL2;
      fireHeld = btnR2;
      fireJustPressed = btnR2JP;
      jumpJustPressed = btnWestJP;
      reloadJustPressed = btnEastJP;
      recenterCameraJustPressed = btnR3JP;
      cameraDistanceJustPressed = btnSelectJP || dDownJP;
      quickDrawToggleJustPressed = dUpJP;

      if (btnL1JP || dLeftJP) weaponCycleDir = -1;
      else if (btnR1JP || dRightJP) weaponCycleDir = 1;

      if (settings.sprintToggle) {
        if (btnL3JP) {
          state.sprintToggled = !state.sprintToggled;
        }
        if (leftStick.magnitude < 0.12) {
          state.sprintToggled = false;
        }
        sprint = btnSouth || (state.sprintToggled && leftStick.magnitude >= 0.12);
      } else {
        sprint = btnSouth;
      }
      state.driveBySideToggle = 0;
    } else {
      // Truly analog throttle & brake using R2 / L2 triggers!
      throttle = clampUnit(r2Analog - l2Analog);
      // Handbrake on R1 (primary) or South/A/Cross (thumb fallback)
      handbrake = btnR1 || btnSouth;
      hornJustPressed = btnL3JP;
      flipVehicleJustPressed = btnWestJP;
      cameraDistanceJustPressed = btnSelectJP || dUpJP;
      lookBehind = dDown || btnR3;
      recenterCameraJustPressed = btnR3JP && !lookBehind;

      // Drive-by aiming & firing:
      // Hold D-Pad Left/Right to lean out manually, OR hold L1 to smart-aim & fire out the side!
      if (dLeft && !dRight) {
        lookSide = 1;
        state.lastDriveBySide = 1;
      } else if (dRight && !dLeft) {
        lookSide = -1;
        state.lastDriveBySide = -1;
      } else if (btnL1) {
        if (rightStick.x < -0.35) {
          state.lastDriveBySide = 1;
        } else if (rightStick.x > 0.35) {
          state.lastDriveBySide = -1;
        }
        lookSide = (state.lastDriveBySide >= 0 ? 1 : -1) as -1 | 1;
      } else {
        lookSide = 0;
      }

      if (lookBehind) {
        lookSide = 0;
      }

      if (lookSide !== 0) {
        // When leaning out (via D-Pad or L1), L1 or Circle/B fires and Square/X reloads (never flips car!)
        fireHeld = btnL1 || btnEast;
        fireJustPressed = btnL1JP || btnEastJP;
        reloadJustPressed = btnWestJP;
        flipVehicleJustPressed = false;
      } else if (btnEastJP) {
        // Convenient honk on Circle/B when not leaning
        hornJustPressed = true;
      }
      state.sprintToggled = false;
    }
  } else {
    // ── CLASSIC PS2 (GTA III / Vice City / San Andreas inspired) ─────────────
    if (!inVehicle) {
      throttle = -leftStick.y;
      aimHeld = btnR1;
      fireHeld = btnEast || (btnR1 && btnR2);
      fireJustPressed = btnEastJP || (btnR1 && btnR2JP);
      jumpJustPressed = btnWestJP;
      reloadJustPressed = dDownJP;
      recenterCameraJustPressed = btnL1JP;
      cameraDistanceJustPressed = btnSelectJP || btnR3JP || dUpJP;
      quickDrawToggleJustPressed = false;

      if (!btnR1 && (btnL2JP || dLeftJP)) weaponCycleDir = -1;
      else if (!btnR1 && (btnR2JP || dRightJP)) weaponCycleDir = 1;

      if (settings.sprintToggle) {
        if (btnL3JP) state.sprintToggled = !state.sprintToggled;
        if (leftStick.magnitude < 0.12) state.sprintToggled = false;
        sprint = btnSouth || (state.sprintToggled && leftStick.magnitude >= 0.12);
      } else {
        sprint = btnSouth;
      }
      state.driveBySideToggle = 0;
    } else {
      throttle = (btnSouth ? 1 : 0) - (btnWest ? 1 : 0);
      handbrake = btnR1;
      hornJustPressed = btnL1JP || btnL3JP;
      flipVehicleJustPressed = dDownJP;
      cameraDistanceJustPressed = btnSelectJP || btnR3JP || dUpJP;

      if (btnL2 && btnR2) {
        lookBehind = true;
        lookSide = 0;
      } else if (btnL2 || dLeft) {
        lookBehind = false;
        lookSide = 1;
        state.lastDriveBySide = 1;
      } else if (btnR2 || dRight) {
        lookBehind = false;
        lookSide = -1;
        state.lastDriveBySide = -1;
      } else {
        lookBehind = false;
        lookSide = 0;
      }

      if (lookSide !== 0) {
        fireHeld = btnEast;
        fireJustPressed = btnEastJP;
        if (dDownJP) {
          reloadJustPressed = true;
          flipVehicleJustPressed = false;
        }
      } else if (btnEastJP) {
        hornJustPressed = true;
      }
      state.sprintToggled = false;
    }
  }

  // Camera angular velocities with ADS fine-aim scaling
  const baseYawSpeed = inVehicle ? 2.15 : 2.65;
  const basePitchSpeed = inVehicle ? 1.25 : 1.55;
  const modeMult = aimHeld && !inVehicle ? settings.adsSensitivity : 1.0;
  const camYawVel = -rightStick.x * baseYawSpeed * settings.lookSensitivity * modeMult;
  const camPitchVel = lookY * basePitchSpeed * settings.lookSensitivity * modeMult;

  const movingForAutoCenter = inVehicle
    ? Math.abs(throttle) > 0.15 || Math.abs(steer) > 0.2
    : leftStick.magnitude > 0.25 && !aimHeld;
  const autoCenterActive =
    settings.autoCenterCamera &&
    !lookBehind &&
    lookSide === 0 &&
    !aimHeld &&
    movingForAutoCenter &&
    state.idleRightStickTime >= AUTO_CENTER_DELAY_S;

  // Snapshot previous button states for next frame's edge detection
  state.prevButtons.set(state.currButtons);

  return {
    connected: true,
    family,
    preset,
    moveX: leftStick.x,
    moveY: leftStick.y,
    moveMagnitude: leftStick.magnitude,
    lookX: rightStick.x,
    lookY,
    camYawVel,
    camPitchVel,
    l2Analog,
    r2Analog,
    throttle,
    steer,
    sprint,
    handbrake,
    aimHeld,
    fireHeld,
    fireJustPressed,
    reloadJustPressed,
    jumpJustPressed,
    enterExitJustPressed,
    weaponCycleDir,
    quickDrawToggleJustPressed,
    hornJustPressed,
    flipVehicleJustPressed,
    cameraDistanceJustPressed,
    recenterCameraJustPressed,
    pauseJustPressed,
    lookSide,
    lookBehind,
    autoCenterActive,
    buttons: Array.from(state.currButtons),
    buttonValues: Array.from(state.buttonValues),
  };
}

/**
 * Triggers dual-rumble haptic feedback if supported and enabled.
 */
export function triggerGamepadRumble(
  pad: Gamepad | null | undefined,
  enabled: boolean,
  weakMagnitude: number,
  strongMagnitude: number,
  durationMs: number
): void {
  if (!enabled || !pad) return;
  try {
    const actuator = (
      pad as Gamepad & {
        vibrationActuator?: {
          playEffect?: (
            type: string,
            params: {
              startDelay: number;
              duration: number;
              weakMagnitude: number;
              strongMagnitude: number;
            }
          ) => Promise<unknown>;
        };
      }
    ).vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== "function") return;
    const duration = Math.max(20, Math.min(800, Math.round(durationMs)));
    void actuator
      .playEffect("dual-rumble", {
        startDelay: 0,
        duration,
        weakMagnitude: clamp01(weakMagnitude),
        strongMagnitude: clamp01(strongMagnitude),
      })
      .catch(() => {});
  } catch {
    // Ignore unsupported hardware vibration failures
  }
}

export function getActiveBindingSummary(
  preset: ControllerPreset,
  family: ControllerFamily,
  inVehicle: boolean
): Array<{ group: string; keys: string; action: string }> {
  const g = getControllerGlyphs(family);
  if (preset === "modern") {
    if (inVehicle) {
      return [
        { group: "Drive", keys: `${g.r2} / ${g.l2}`, action: "Analog Gas / Brake" },
        { group: "Drive", keys: `${g.r1} / ${g.south}`, action: "Handbrake / Drift" },
        { group: "Drive", keys: "L-Stick", action: "Steer" },
        { group: "Drive", keys: g.north, action: "Exit Vehicle" },
        { group: "Drive-By", keys: `${g.l1} (Hold)`, action: "Smart Drive-By Fire" },
        { group: "Drive-By", keys: `${g.dpadLeft} / ${g.dpadRight}`, action: "Lean Left / Right" },
        { group: "Drive-By", keys: g.east, action: "Fire (Lean) / Horn" },
        { group: "Camera", keys: "R-Stick", action: "Free Look" },
        { group: "Camera", keys: `${g.dpadDown} / ${g.r3}`, action: "Look Behind" },
        { group: "Camera", keys: `${g.dpadUp} / ${g.select}`, action: "Camera Distance" },
        { group: "Utility", keys: g.west, action: "Flip Car Upright" },
        { group: "Utility", keys: g.l3, action: "Horn & Flash" },
        { group: "Utility", keys: g.start, action: "Pause / Resume" },
      ];
    }
    return [
      { group: "Combat", keys: `${g.l2} (Hold)`, action: "Aim Over Shoulder" },
      { group: "Combat", keys: g.r2, action: "Fire / Swing / Throw" },
      { group: "Combat", keys: g.east, action: "Reload" },
      { group: "Combat", keys: `${g.l1} / ${g.r1}`, action: "Prev / Next Weapon" },
      { group: "Combat", keys: `${g.dpadLeft} / ${g.dpadRight}`, action: "Quick-Cycle Weapon" },
      { group: "Combat", keys: g.dpadUp, action: "Swap Gun / Melee" },
      { group: "Move", keys: "L-Stick", action: "Move / Strafe (ADS)" },
      { group: "Move", keys: `${g.south} / ${g.l3}`, action: "Sprint / Toggle Sprint" },
      { group: "Move", keys: g.west, action: "Jump" },
      { group: "Move", keys: g.north, action: "Enter Vehicle" },
      { group: "Camera", keys: "R-Stick", action: "Camera / Fine Aim" },
      { group: "Camera", keys: g.r3, action: "Recenter Behind" },
      { group: "Camera", keys: `${g.dpadDown} / ${g.select}`, action: "Camera Distance" },
      { group: "Utility", keys: g.start, action: "Pause / Resume" },
    ];
  }

  // Classic PS2 preset
  if (inVehicle) {
    return [
      { group: "Drive", keys: g.south, action: "Accelerate" },
      { group: "Drive", keys: g.west, action: "Brake / Reverse" },
      { group: "Drive", keys: g.r1, action: "Handbrake" },
      { group: "Drive", keys: "L-Stick", action: "Steer" },
      { group: "Drive", keys: g.north, action: "Exit Vehicle" },
      { group: "Drive-By", keys: `${g.l2} / ${g.r2}`, action: "Look Left / Right" },
      { group: "Drive-By", keys: `${g.l2} + ${g.r2}`, action: "Look Behind" },
      { group: "Drive-By", keys: g.east, action: "Drive-By Fire / Horn" },
      { group: "Utility", keys: `${g.l1} / ${g.l3}`, action: "Horn & Flash" },
      { group: "Utility", keys: g.dpadDown, action: "Reload / Flip Upright" },
      { group: "Camera", keys: `${g.r3} / ${g.select}`, action: "Camera Distance" },
      { group: "Utility", keys: g.start, action: "Pause / Resume" },
    ];
  }
  return [
    { group: "Combat", keys: `${g.r1} (Hold)`, action: "Aim / Target Lock" },
    { group: "Combat", keys: `${g.east} / ${g.r1}+${g.r2}`, action: "Fire / Swing / Throw" },
    { group: "Combat", keys: `${g.l2} / ${g.r2}`, action: "Prev / Next Weapon" },
    { group: "Combat", keys: g.dpadDown, action: "Reload" },
    { group: "Move", keys: "L-Stick", action: "Move / Strafe" },
    { group: "Move", keys: `${g.south} / ${g.l3}`, action: "Sprint / Toggle Sprint" },
    { group: "Move", keys: g.west, action: "Jump" },
    { group: "Move", keys: g.north, action: "Enter Vehicle" },
    { group: "Camera", keys: "R-Stick", action: "Camera / Fine Aim" },
    { group: "Camera", keys: g.l1, action: "Recenter Behind" },
    { group: "Camera", keys: `${g.r3} / ${g.select}`, action: "Camera Distance" },
    { group: "Utility", keys: g.start, action: "Pause / Resume" },
  ];
}

export const RELOADABLE_WEAPONS: ReadonlySet<string> = new Set([
  "colt45",
  "dual_colt45",
  "revolver",
  "micro_uzi",
  "dual_micro_uzi",
  "tec9",
  "mac10",
  "mp5",
  "shotgun",
  "sawnoff",
  "ak47",
  "sniper",
  "rpg",
]);

export function isReloadableWeapon(weaponId: string): boolean {
  return RELOADABLE_WEAPONS.has(weaponId);
}
