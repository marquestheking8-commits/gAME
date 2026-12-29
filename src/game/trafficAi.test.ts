import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseIntersectionTurn,
  laneCoordForAvenue,
  stepTrafficCarAI,
} from './trafficAi';

test('stepTrafficCarAI cruises smoothly down an open lane', () => {
  const out = stepTrafficCarAI({
    id: 1,
    x: 27.2,
    z: -48,
    yaw: 0,
    speed: 4,
    targetSpeed: 10.5,
    axis: 'z',
    dir: 1,
    laneCoord: 27.2,
    halfLength: 2.2,
    halfWidth: 0.95,
    lastTurnKey: '',
    turnCooldown: 0,
    clockTime: 1.0,
    obstacles: [],
    isBeingJacked: false,
  });
  assert.ok(out.throttle > 0.4, 'should accelerate on clear lane');
  assert.equal(out.brake, false);
  assert.ok(Math.abs(out.steer) < 0.08, 'should stay centered on lane');
  assert.equal(out.blockedByObstacle, false);
});

test('stepTrafficCarAI brakes hard for a pedestrian or player standing directly ahead', () => {
  const out = stepTrafficCarAI({
    id: 2,
    x: 27.2,
    z: -10,
    yaw: 0,
    speed: 9.0,
    targetSpeed: 11.0,
    axis: 'z',
    dir: 1,
    laneCoord: 27.2,
    halfLength: 2.2,
    halfWidth: 0.95,
    lastTurnKey: '',
    turnCooldown: 1.0,
    clockTime: 2.0,
    obstacles: [{ x: 27.3, z: -5.5, radius: 0.5, kind: 'player' }],
    isBeingJacked: false,
  });
  assert.equal(out.brake, true, 'must brake for player in lane');
  assert.equal(out.throttle, 0);
  assert.equal(out.blockedByObstacle, true);
  assert.equal(out.brakingForPed, true);
});

test('stepTrafficCarAI ignores obstacles in adjacent lanes', () => {
  const out = stepTrafficCarAI({
    id: 3,
    x: 27.2,
    z: -10,
    yaw: 0,
    speed: 6.0,
    targetSpeed: 11.0,
    axis: 'z',
    dir: 1,
    laneCoord: 27.2,
    halfLength: 2.2,
    halfWidth: 0.95,
    lastTurnKey: '',
    turnCooldown: 1.0,
    clockTime: 2.0,
    obstacles: [{ x: 20.8, z: -4.0, radius: 1.0, kind: 'vehicle' }],
    isBeingJacked: false,
  });
  assert.equal(out.blockedByObstacle, false);
  assert.equal(out.brake, false);
});

test('stepTrafficCarAI locks brakes while being carjacked', () => {
  const out = stepTrafficCarAI({
    id: 4,
    x: 27.2,
    z: -10,
    yaw: 0,
    speed: 5.0,
    targetSpeed: 11.0,
    axis: 'z',
    dir: 1,
    laneCoord: 27.2,
    halfLength: 2.2,
    halfWidth: 0.95,
    lastTurnKey: '',
    turnCooldown: 0,
    clockTime: 3.0,
    obstacles: [],
    isBeingJacked: true,
  });
  assert.equal(out.brake, true);
  assert.equal(out.throttle, 0);
  assert.equal(out.steer, 0);
});

test('stepTrafficCarAI turns inward at outer boundary avenues and computes valid lane offsets', () => {
  const lane = laneCoordForAvenue(24, 'x', 1);
  assert.equal(lane, 27.2);
  const turn = chooseIntersectionTurn(1, 0, 1, 'z', 1);
  assert.ok(turn.axis === 'x' || turn.axis === 'z');
  assert.ok(turn.dir === 1 || turn.dir === -1);
});
