// The race itself: the grid, the countdown, the laps, the finish and the numbers
// around them. The world owns every car and advances them in fixed steps; the
// renderer and the screens read this state and nothing else.

import { CAR, COUNTDOWN, LAPS, PLAYER_STYLE, RIVALS, STEP } from './config.js';
import { createCar, stepCar } from './physics.js';
import { driveRival, positionOf } from './racers.js';
import { track } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISHED = 'finished';

export const EVENT_FINISH = 1;

/** A fresh race: the player starts at the back of the grid, rivals ahead. */
export function createWorld(random) {
  const cars = [];
  // Rivals take the front slots, the player the back: the chase is the game.
  RIVALS.forEach((style, i) => cars.push(createCar(style, i)));
  cars.push(createCar(PLAYER_STYLE, RIVALS.length));
  const player = cars[cars.length - 1];
  const state = {
    cars,
    player,
    screen: SCREEN_TITLE,
    countdown: 0,
    raceTime: 0,
    events: 0,
    skids: [],
    sparks: [],
    message: '',
    messageTime: 0,
    bestLap: 0,
    results: [],
    random,
  };
  return {
    state,
    reset() {
      const fresh = createWorld(random);
      state.cars = fresh.state.cars;
      state.player = fresh.state.player;
      state.screen = SCREEN_TITLE;
      state.countdown = 0;
      state.raceTime = 0;
      state.events = 0;
      state.skids = [];
      state.sparks = [];
      state.message = '';
      state.messageTime = 0;
      state.results = [];
      for (const car of state.cars) {
        car.lapStart = 0;
      }
    },
    startRace() {
      for (const car of state.cars) {
        car.lapStart = 0;
        car.lapTimes = [];
        car.finished = false;
        car.lap = 1;
        car.checkpoints = 0;
      }
      state.raceTime = 0;
      state.countdown = COUNTDOWN;
      state.screen = SCREEN_COUNTDOWN;
      state.results = [];
    },
    /** Advance the world one fixed step. `drive` steers the player; rivals drive themselves. */
    step(drive) {
      let events = 0;
      if (state.screen === SCREEN_COUNTDOWN) {
        state.countdown -= STEP;
        if (state.countdown <= 0) {
          state.screen = SCREEN_RACE;
          state.raceTime = 0;
          for (const car of state.cars) car.lapStart = 0;
        }
        return 0;
      }
      if (state.screen !== SCREEN_RACE) return 0;
      state.raceTime += STEP;

      const player = state.player;
      stepCar(player, STEP, drive, { maxSpeed: CAR.maxSpeed, accel: CAR.accel, grip: CAR.gripRoad }, state.raceTime);
      for (let i = 0; i < state.cars.length - 1; i += 1) {
        const rival = state.cars[i];
        const tune = RIVALS[i];
        const input = driveRival(rival, tune, player.totalDistance, STEP);
        stepCar(rival, STEP, input, tune, state.raceTime);
      }
      separateCars(state.cars);

      // Skid marks where a car is really sliding, and sparks off the snowbank.
      for (const car of state.cars) {
        if (car.slide > 90 && car.speed > 140) {
          state.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
        }
        if (car.spin > 0 && Math.random() < 0.4) {
          state.sparks.push({ x: car.x, y: car.y, vx: (random() - 0.5) * 160, vy: (random() - 0.5) * 160, life: 0.5 });
        }
      }
      if (state.skids.length > 420) state.skids.splice(0, state.skids.length - 420);
      for (const skid of state.skids) skid.life -= STEP * 0.05;
      for (const spark of state.sparks) {
        spark.x += spark.vx * STEP;
        spark.y += spark.vy * STEP;
        spark.life -= STEP;
      }
      state.sparks = state.sparks.filter((s) => s.life > 0);
      state.skids = state.skids.filter((s) => s.life > 0);

      // Lap banners and the finish: crossing the line with every lap done ends it.
      if (player.lap > LAPS && !player.finished) {
        player.finished = true;
        player.finishTime = state.raceTime;
        const order = [...state.cars].sort((a, b) => b.totalDistance - a.totalDistance);
        state.results = order.map((car, i) => ({
          name: car.style.name,
          place: i + 1,
          time: car === player ? player.finishTime : null,
          bestLap: car.lapTimes.length > 0 ? Math.min(...car.lapTimes) : 0,
          isPlayer: car === player,
        }));
        state.screen = SCREEN_FINISHED;
        events |= EVENT_FINISH;
      }
      const playerLap = player.lapTimes.length;
      if (playerLap > 0) {
        const best = Math.min(...player.lapTimes);
        if (state.bestLap === 0 || best < state.bestLap) state.bestLap = best;
      }
      if (state.messageTime > 0) state.messageTime -= STEP;
      return events;
    },
  };
}

/** Push overlapping cars apart so they cannot drive through each other. */
function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR.radius * 2 - 4;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const swap = (a.vx * nx + a.vy * ny) * 0.4;
        a.vx -= nx * swap;
        a.vy -= ny * swap;
        b.vx += nx * swap;
        b.vy += ny * swap;
      }
    }
  }
}

/** The player's current standing, 1-based. */
export function playerPosition(state) {
  return positionOf(state.cars, state.player);
}

/** The player's best lap so far, in seconds (0 when none). */
export function playerBestLap(state) {
  if (state.bestLap > 0) return state.bestLap;
  if (state.player.lapTimes.length === 0) return 0;
  return Math.min(...state.player.lapTimes);
}

export { track };
