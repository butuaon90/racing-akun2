// The screenshot scenes behind ?shot=grid|race|boost|finish. Every scene replays the
// real rules from a fresh world, steered by the same line-following driver the
// rivals use, for a fixed number of steps — so each frame is a moment a real race
// reaches, and the same seed always stages the same frame.
//
//   grid   — the field parked on the starting grid under the title screen
//   race   — mid-race, lap three, the player leading the pack
//   boost  — the player flat out over a boost pad, speed lines showing
//   finish — the chequered flag: the full three laps, driven to a win

import { STEP } from './config.js';
import { driveRival } from './racers.js';
import { SCREEN_FINISHED, SCREEN_RACE, SCREEN_TITLE } from './world.js';

/** The player's honest pace, and the quicker pace that wins the staged finish. */
const RACE_PACE = { maxSpeed: 430, accel: 330, grip: 6.5 };
const WINNING_PACE = { maxSpeed: 470, accel: 360, grip: 6.5 };

const RACE_SECONDS = 34;
const BOOST_LIMIT_SECONDS = 150;
const FINISH_LIMIT_SECONDS = 420;

function steerPlayer(world, pace) {
  const player = world.state.player;
  return driveRival(player, pace, player.totalDistance, STEP);
}

function driveFor(world, pace, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(steerPlayer(world, pace));
    if (world.state.screen === SCREEN_FINISHED) return;
  }
}

function bestLap(world) {
  const times = world.state.player.lapTimes;
  return times.length > 0 ? Math.min(...times) : 0;
}

function stageRace(world) {
  world.startRace();
  driveFor(world, RACE_PACE, RACE_SECONDS);
  return { screen: SCREEN_RACE, best: bestLap(world) };
}

function stageBoost(world) {
  world.startRace();
  const steps = Math.floor(BOOST_LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(steerPlayer(world, RACE_PACE));
    const player = world.state.player;
    if (player.onBoost && Math.hypot(player.vx, player.vy) > 380) break;
    if (world.state.screen === SCREEN_FINISHED) break;
  }
  return { screen: world.state.screen, best: bestLap(world) };
}

function stageFinish(world) {
  world.startRace();
  driveFor(world, WINNING_PACE, FINISH_LIMIT_SECONDS);
  return { screen: world.state.screen, best: bestLap(world) };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * lap to show. Any other name stages the starting grid.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'race') return stageRace(world);
  if (name === 'boost') return stageBoost(world);
  if (name === 'finish') return stageFinish(world);
  return { screen: SCREEN_TITLE, best: 0 };
}
