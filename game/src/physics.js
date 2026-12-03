// One car's motion: a velocity vector that chases the heading. On road the grip pulls
// the velocity onto the heading quickly; on ice it lags, so the car slides; in snow
// it drags hard. Steering turns the heading; the throttle works along it.

import { CAR, TRACK } from './config.js';
import { track } from './track.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** A fresh car state, parked on the grid behind the start line. */
export function createCar(style, gridSlot) {
  const start = track.pointAtDistance(-34 - gridSlot * 30);
  const side = gridSlot % 2 === 0 ? -26 : 26;
  const nx = Math.cos(start.heading + Math.PI / 2) * side;
  const ny = Math.sin(start.heading + Math.PI / 2) * side;
  return {
    style,
    number: gridSlot + 1,
    x: start.x + nx,
    y: start.y + ny,
    angle: start.heading,
    vx: 0,
    vy: 0,
    speed: 0,
    slide: 0,
    boost: 1,
    boosting: false,
    lap: 1,
    lapDistance: -34 - gridSlot * 30,
    totalDistance: -34 - gridSlot * 30,
    checkpoints: 0,
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    offTrack: false,
    onIce: false,
    onBoost: false,
    trackIndex: start.index,
    spin: 0,
  };
}

/**
 * Advance one car by `dt`. `drive` is { throttle: -1..1, steer: -1..1, boost: bool }.
 * Returns nothing; the car is updated in place.
 */
export function stepCar(car, dt, drive, tune, raceTime) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;

  let vf = car.vx * fx + car.vy * fy;
  let vr = car.vx * rx + car.vy * ry;

  // Where the car sits relative to the road decides its grip and drag.
  const proj = track.project(car.x, car.y, car.trackIndex);
  car.trackIndex = proj.index;
  const lateral = Math.abs(proj.side);
  car.offTrack = lateral > TRACK.halfWidth;
  const fraction = proj.along / track.lapLength;
  car.onIce = track.inZones(fraction, TRACK.iceZones);
  car.onBoost = track.inZones(fraction, TRACK.boostZones) && !car.offTrack;

  let grip = tune.grip;
  if (car.onIce) grip = Math.min(grip, CAR.gripIce);
  if (car.offTrack) grip = CAR.gripSnow;

  // Steering: sharper at speed, useless standing still.
  const steerAuthority = clamp(Math.abs(vf) / 120, 0, 1) * (vf >= 0 ? 1 : -1);
  car.angle += drive.steer * CAR.steerRate * steerAuthority * dt * (1 - clamp(Math.abs(vf) / 900, 0, 0.45));

  // Throttle along the heading, drag against it, and the snowbank's heavy drag.
  const top = drive.boost && car.boost > 0 ? CAR.boostMax : tune.maxSpeed;
  if (drive.throttle > 0) {
    const push = tune.accel * drive.throttle + (car.onBoost ? CAR.boostAccel : 0);
    vf += push * dt;
  } else if (drive.throttle < 0) {
    vf += tune.accel * 0.55 * drive.throttle * dt;
    if (vf > 0) vf -= CAR.brake * dt * Math.min(1, -drive.throttle);
  }
  const drag = car.offTrack ? CAR.offTrackDrag : CAR.drag;
  vf -= vf * drag * dt;
  if (vf > top) vf = Math.max(top, vf - 260 * dt);
  if (vf < -CAR.reverseSpeed) vf = -CAR.reverseSpeed;
  if (car.offTrack && vf > CAR.offTrackMax) vf = Math.max(CAR.offTrackMax, vf - 420 * dt);

  // The grip pulls sideways velocity back toward the heading; ice keeps the slide.
  vr -= vr * Math.min(1, grip * dt);
  car.slide = Math.abs(vr);

  // Boost meter: spent while boosting, refilled slowly and at checkpoints.
  car.boosting = drive.boost && car.boost > 0 && drive.throttle > 0;
  if (car.boosting) car.boost = Math.max(0, car.boost - CAR.boostDrain * dt);
  else car.boost = Math.min(1, car.boost + CAR.boostRegen * dt);

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nrx = -nfy;
  const nry = nfx;
  car.vx = nfx * vf + nrx * vr;
  car.vy = nfy * vf + nry * vr;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // The snowbank: past the wall, shove the car back onto the road and bleed speed.
  const after = track.project(car.x, car.y, car.trackIndex);
  car.trackIndex = after.index;
  if (Math.abs(after.side) > TRACK.halfWidth + TRACK.wallExtra) {
    const push = Math.abs(after.side) - (TRACK.halfWidth + TRACK.wallExtra);
    const inward = after.side > 0 ? -1 : 1;
    const ix = -Math.sin(headingsOf(after.index)) * inward;
    const iy = Math.cos(headingsOf(after.index)) * inward;
    car.x += ix * push;
    car.y += iy * push;
    car.vx *= 0.55;
    car.vy *= 0.55;
    car.spin = 0.35;
  }
  if (car.spin > 0) car.spin = Math.max(0, car.spin - dt);

  // Lap progress from the centreline projection, counting distance travelled.
  const prev = car.lapDistance;
  let along = after.along;
  let delta = along - prev;
  if (delta < -track.lapLength / 2) delta += track.lapLength;
  if (delta > track.lapLength / 2) delta -= track.lapLength;
  car.lapDistance = along;
  car.totalDistance += delta;

  // Checkpoints in order, then the line: a lap counts only with every checkpoint.
  const checkpoint = TRACK.checkpoints[car.checkpoints];
  if (checkpoint !== undefined) {
    const was = prev / track.lapLength;
    const now = along / track.lapLength;
    const crossed = was < checkpoint && now >= checkpoint;
    if (crossed) {
      car.checkpoints += 1;
      car.boost = Math.min(1, car.boost + 0.25);
    }
  }
  if (car.checkpoints >= TRACK.checkpoints.length && prev > track.lapLength * 0.9 && along < track.lapLength * 0.1) {
    car.lapTimes.push(raceTime - car.lapStart);
    car.lapStart = raceTime;
    car.checkpoints = 0;
    car.lap += 1;
  }
}

function headingsOf(index) {
  return track.headings[index];
}
