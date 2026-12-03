// Every tuning number and colour for Frost GP, in one place. The world is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. All speeds are in world units per second.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Laps in a race, and the cars on the grid (the player plus three rivals). */
export const LAPS = 3;
export const RACER_COUNT = 4;

/** The car: length along its heading, width across it. */
export const CAR = {
  length: 34,
  width: 17,
  radius: 15,
  maxSpeed: 430,
  reverseSpeed: 130,
  accel: 330,
  brake: 520,
  drag: 0.55,
  offTrackDrag: 3.2,
  offTrackMax: 150,
  steerRate: 2.9,
  gripRoad: 6.5,
  gripIce: 2.4,
  gripSnow: 8.0,
  boostAccel: 420,
  boostMax: 560,
  boostDrain: 0.5,
  boostRegen: 0.12,
};

/** The track: sampled centreline, width, and the special zones along it. */
export const TRACK = {
  halfWidth: 62,
  samples: 360,
  wallExtra: 26,
  boostZones: [
    { from: 0.1, to: 0.15 },
    { from: 0.44, to: 0.485 },
    { from: 0.79, to: 0.835 },
  ],
  iceZones: [
    { from: 0.29, to: 0.37 },
    { from: 0.61, to: 0.7 },
  ],
  checkpoints: [0.25, 0.5, 0.75],
};

/** Countdown seconds before the green light. */
export const COUNTDOWN = 3;

/** Rivals: each has its own colour, name, pace and nerve, so the field stays close. */
export const RIVALS = [
  { name: 'Sable', color: '#e5534b', stripe: '#ffd9d4', maxSpeed: 396, accel: 315, grip: 5.6, nerve: 0.92 },
  { name: 'Boreal', color: '#4f9cf7', stripe: '#d8ecff', maxSpeed: 404, accel: 322, grip: 5.9, nerve: 0.97 },
  { name: 'Pine', color: '#43b581', stripe: '#dcf5e6', maxSpeed: 388, accel: 308, grip: 5.3, nerve: 0.88 },
];

export const PLAYER_STYLE = { name: 'You', color: '#f2c94c', stripe: '#fff7d6' };

export const PALETTE = {
  snow: '#dfe9f2',
  snowSpeck: '#cdd9e4',
  lake: '#bcd6e8',
  pine: '#2e6b4f',
  pineDark: '#24573f',
  trunk: '#6b4a2f',
  rock: '#9aa7b2',
  trackEdge: '#33506b',
  trackIce: '#7fa8c9',
  trackIceLight: '#a8c8de',
  trackLine: '#eef4f8',
  curbA: '#e5534b',
  curbB: '#f2f2f2',
  startLine: '#20262e',
  boost: '#37e0d8',
  boostGlow: 'rgba(55, 224, 216, 0.35)',
  panel: 'rgba(18, 28, 40, 0.82)',
  text: '#f2f5f8',
  muted: '#aeb9c6',
  gold: '#f2c94c',
  skid: 'rgba(40, 52, 66, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'frost-gp.best-lap';
