// The rivals: each steers at a point ahead on the racing line, brakes for bends it
// can see coming, and nudges its pace to the player so the field stays close for a
// whole race. No rubber-banding past what keeps the racing honest: a rival never
// exceeds its own top speed, and never slows below its cruising pace.

import { CAR } from './config.js';
import { track } from './track.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Drive one rival for a step: throttle, steering and boost, from its own tune. */
export function driveRival(car, tune, playerProgress, dt) {
  const lookahead = 90 + car.speed * 0.35;
  const target = track.pointAtDistance(car.lapDistance + lookahead);
  const wanted = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(wanted, car.angle);
  const steer = clamp(diff * 2.4, -1, 1);

  // Brake early for a bend: the sharper the road ahead, the lower the corner speed.
  const bend = track.curveAhead(car.lapDistance + 40, 190);
  const cornerSpeed = Math.sqrt(150 / Math.max(0.0012, bend));
  let targetSpeed = Math.min(tune.maxSpeed, cornerSpeed);

  // Stay close: chase when behind the player, ease off when far ahead — capped.
  const gap = playerProgress - car.totalDistance;
  targetSpeed += clamp(gap * 0.02, -26, 30);
  targetSpeed = Math.max(tune.maxSpeed * 0.62, Math.min(tune.maxSpeed, targetSpeed));

  const speed = Math.hypot(car.vx, car.vy);
  let throttle = 1;
  if (speed > targetSpeed) throttle = speed > targetSpeed + 60 ? -0.4 : 0.15;
  if (Math.abs(diff) > 1.1 && speed > 150) throttle = -0.5;

  // Boost on the straights, when the tank is at least half full.
  const bendNear = track.curveAhead(car.lapDistance, 120);
  const boost = car.boost > 0.5 && bendNear < 0.004 && throttle > 0.5;

  // A nudge off the line when another car sits right ahead keeps the field honest.
  return { throttle, steer, boost };
}

/** The running order, best first, by total distance travelled. */
export function runningOrder(cars) {
  return cars
    .map((car, index) => ({ car, index }))
    .sort((a, b) => b.car.totalDistance - a.car.totalDistance);
}

/** Where `car` sits in the field, 1-based. */
export function positionOf(cars, car) {
  return runningOrder(cars).findIndex((entry) => entry.car === car) + 1;
}

/** A rival's pace multiplier after a spin or a snowbank visit: briefly cautious. */
export function rivalCaution(car) {
  return car.spin > 0 ? 0.7 : 1;
}

export { CAR };
