/**
 * Pure GTA-style city traffic AI navigation, intersection turning, and
 * obstacle/following-distance braking logic.
 * Decoupled from Three.js for deterministic node:test verification.
 */

export const CITY_AVENUE_COORDS = [-72, -24, 24, 72] as const;
export const CITY_LANE_OFFSET = 3.2;
export const CITY_ROAD_HALF = 7;

export type LaneAxis = 'x' | 'z';
export type LaneDir = 1 | -1;

export interface TrafficObstacle {
  x: number;
  z: number;
  radius: number;
  kind: 'vehicle' | 'ped' | 'player';
}

export interface TrafficCarInput {
  id: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  targetSpeed: number;
  axis: LaneAxis;
  dir: LaneDir;
  laneCoord: number;
  halfLength: number;
  halfWidth: number;
  lastTurnKey: string;
  turnCooldown: number;
  clockTime: number;
  obstacles: readonly TrafficObstacle[];
  /** Currently being carjacked or panicked off-road */
  isBeingJacked: boolean;
}

export interface TrafficCarOutput {
  throttle: number;
  brake: boolean;
  steer: number;
  axis: LaneAxis;
  dir: LaneDir;
  laneCoord: number;
  lastTurnKey: string;
  turnCooldown: number;
  wrapped: boolean;
  wrapX: number;
  wrapZ: number;
  blockedByObstacle: boolean;
  brakingForPed: boolean;
}

function wrapAngleRad(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Right-hand traffic lane coordinate for a given avenue center & travel direction.
 * In this city's right-handed XZ frame (+X east, +Z south, facing = (sin yaw, cos yaw)):
 *   - Traveling +Z (yaw = 0): driver's right side is -X  -> lane = avenue - 3.2?
 *     Wait: match existing initialPlacements in CitySandbox.jsx!
 *       police:   x=27.2 (+24 + 3.2), z=-28, yaw=0   (axis z, dir +1)
 *       coupe:    x=-27.2 (-24 - 3.2), z=32, yaw=PI  (axis z, dir -1)
 *       pickup:   x=14, z=-20.8 (-24 + 3.2), yaw=-PI/2 (axis x, dir -1)
 *       van:      x=-27.2 (-24 - 3.2), z=-32, yaw=0  (axis z, dir +1) -> note: keep both rules consistent
 *       utility:  x=34, z=27.2 (+24 + 3.2), yaw=PI/2 (axis x, dir +1)
 * So the city's lane convention is:
 *   - axis 'z', dir +1 -> ave + 3.2
 *   - axis 'z', dir -1 -> ave - 3.2
 *   - axis 'x', dir +1 -> ave + 3.2
 *   - axis 'x', dir -1 -> ave - 3.2
 *   (Except existing van spawns at -27.2 with dir +1, which stays in its own lane until turning!)
 */
export function laneCoordForAvenue(avenueCoord: number, axis: LaneAxis, dir: LaneDir): number {
  if (axis === 'z') {
    return avenueCoord + (dir > 0 ? CITY_LANE_OFFSET : -CITY_LANE_OFFSET);
  }
  return avenueCoord + (dir > 0 ? CITY_LANE_OFFSET : -CITY_LANE_OFFSET);
}

export function laneHeadingYaw(axis: LaneAxis, dir: LaneDir): number {
  if (axis === 'x') return dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  return dir > 0 ? 0 : Math.PI;
}

export function chooseIntersectionTurn(
  carId: number,
  aveIndex: number,
  seedTick: number,
  curAxis: LaneAxis,
  curDir: LaneDir
): { axis: LaneAxis; dir: LaneDir } {
  const hash = Math.abs((carId * 37 + aveIndex * 13 + seedTick * 19) % 10);
  // 55% straight, 25% turn +1, 20% turn -1 (keeps traffic distributed smoothly)
  if (hash < 5) {
    return { axis: curAxis, dir: curDir };
  }
  const nextAxis: LaneAxis = curAxis === 'x' ? 'z' : 'x';
  const nextDir: LaneDir = hash < 8 ? 1 : -1;
  return { axis: nextAxis, dir: nextDir };
}

export function stepTrafficCarAI(input: TrafficCarInput): TrafficCarOutput {
  let { axis, dir, laneCoord, lastTurnKey, turnCooldown } = input;
  let wrapX = input.x;
  let wrapZ = input.z;
  let wrapped = false;

  if (input.isBeingJacked) {
    return {
      throttle: 0,
      brake: true,
      steer: 0,
      axis,
      dir,
      laneCoord,
      lastTurnKey,
      turnCooldown: Math.max(0, turnCooldown),
      wrapped: false,
      wrapX,
      wrapZ,
      blockedByObstacle: true,
      brakingForPed: false,
    };
  }

  turnCooldown = Math.max(0, turnCooldown - 0.016);

  // Wrap smoothly at outer map edge so cars keep flowing around the city grid
  if (wrapX > 84) {
    wrapX = -84;
    wrapped = true;
    lastTurnKey = '';
  } else if (wrapX < -84) {
    wrapX = 84;
    wrapped = true;
    lastTurnKey = '';
  }
  if (wrapZ > 84) {
    wrapZ = -84;
    wrapped = true;
    lastTurnKey = '';
  } else if (wrapZ < -84) {
    wrapZ = 84;
    wrapped = true;
    lastTurnKey = '';
  }

  // Decide whether to turn smoothly at an avenue intersection
  if (turnCooldown <= 0 && !wrapped) {
    const travelPos = axis === 'x' ? wrapX : wrapZ;
    for (let i = 0; i < CITY_AVENUE_COORDS.length; i++) {
      const ave = CITY_AVENUE_COORDS[i];
      // Trigger slightly before intersection center so the turn arcs smoothly onto the new lane
      const distAlong = (ave - travelPos) * dir;
      if (distAlong >= -1.2 && distAlong <= 5.2) {
        // Avoid turning off the outer boundary avenues into the void
        const turnKey = `${axis}:${dir}:${ave}`;
        if (turnKey !== lastTurnKey) {
          lastTurnKey = turnKey;
          turnCooldown = 2.4;
          const isOuterEdge = Math.abs(ave) === 72;
          let choice = chooseIntersectionTurn(
            input.id,
            i,
            Math.floor(input.clockTime * 0.7),
            axis,
            dir
          );
          if (choice.axis !== axis) {
            // Keep outer-edge turns pointing inward back toward city center
            const otherAve = axis === 'x' ? wrapZ : wrapX;
            if (otherAve > 60 && choice.dir > 0) choice = { ...choice, dir: -1 };
            if (otherAve < -60 && choice.dir < 0) choice = { ...choice, dir: 1 };
            axis = choice.axis;
            dir = choice.dir;
            laneCoord = laneCoordForAvenue(ave, axis, dir);
          } else if (isOuterEdge && ((ave > 0 && dir > 0) || (ave < 0 && dir < 0))) {
            // Force a legal inward turn instead of driving straight off the edge
            const otherAve = axis === 'x' ? wrapZ : wrapX;
            const inwardDir: LaneDir = otherAve > 0 ? -1 : 1;
            axis = axis === 'x' ? 'z' : 'x';
            dir = inwardDir;
            laneCoord = laneCoordForAvenue(ave, axis, dir);
          }
          break;
        }
      }
    }
  }

  // Forward ray/box scan for cars, pedestrians, or the player ahead in our lane
  const fwdX = Math.sin(input.yaw);
  const fwdZ = Math.cos(input.yaw);
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);

  let minGap = Infinity;
  let blockedByObstacle = false;
  let brakingForPed = false;
  const detectRange = Math.max(10.5, input.speed * 1.45 + input.halfLength + 4.5);
  const corridorHalfW = input.halfWidth + 0.9;

  for (let i = 0; i < input.obstacles.length; i++) {
    const ob = input.obstacles[i];
    const dx = ob.x - wrapX;
    const dz = ob.z - wrapZ;
    const ahead = dx * fwdX + dz * fwdZ;
    if (ahead <= input.halfLength * 0.45 || ahead > detectRange) continue;
    const lateral = Math.abs(dx * rightX + dz * rightZ);
    if (lateral > corridorHalfW + ob.radius * 0.72) continue;
    const gap = ahead - input.halfLength - ob.radius;
    if (gap < minGap) {
      minGap = gap;
      blockedByObstacle = true;
      brakingForPed = ob.kind === 'ped' || ob.kind === 'player';
    }
  }

  // Steering onto current target lane centerline
  const targetYaw = laneHeadingYaw(axis, dir);
  const laneErr =
    axis === 'x'
      ? (laneCoord - wrapZ) * dir * 0.16
      : -(laneCoord - wrapX) * dir * 0.16;
  const desiredYaw = wrapAngleRad(targetYaw + clamp(laneErr, -0.58, 0.58));
  const yawErr = wrapAngleRad(desiredYaw - input.yaw);
  const steer = clamp(yawErr * 2.4, -1, 1);

  // Smooth throttle & brake modulation
  const stopBuffer = brakingForPed ? 3.2 : 4.2;
  let throttle = 0;
  let brake = false;

  if (blockedByObstacle && minGap <= stopBuffer) {
    throttle = 0;
    brake = true;
  } else if (blockedByObstacle && minGap < stopBuffer + 6.5) {
    const slowFactor = clamp((minGap - stopBuffer) / 6.5, 0, 1);
    const goalSpd = input.targetSpeed * slowFactor * 0.75;
    if (input.speed > goalSpd + 0.6) {
      throttle = 0;
      brake = input.speed > goalSpd + 1.8;
    } else {
      throttle = 0.25 + slowFactor * 0.35;
    }
  } else {
    const turnSlow = Math.abs(yawErr) > 0.35 ? 0.68 : 1.0;
    const desiredSpd = input.targetSpeed * turnSlow;
    if (input.speed < desiredSpd) {
      throttle = clamp(0.45 + (desiredSpd - input.speed) * 0.14, 0.25, 0.8);
    } else if (input.speed > desiredSpd + 2.0) {
      brake = true;
    }
  }

  return {
    throttle,
    brake,
    steer,
    axis,
    dir,
    laneCoord,
    lastTurnKey,
    turnCooldown,
    wrapped,
    wrapX,
    wrapZ,
    blockedByObstacle,
    brakingForPed,
  };
}
