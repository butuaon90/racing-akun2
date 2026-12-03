// The circuit: a closed loop through control points, smoothed with Catmull-Rom and
// sampled into a centreline. The track answers the questions the race needs: how far
// along the lap a point is, how far it sits from the centre, and how sharp the road
// ahead is. All of it is pure geometry over the sampled points.

import { TRACK } from './config.js';

/** Control points of the loop: a long start straight, a hairpin, an S-curve, a sweeper. */
const CONTROL = [
  { x: 640, y: 108 },
  { x: 890, y: 100 },
  { x: 1075, y: 148 },
  { x: 1152, y: 262 },
  { x: 1092, y: 382 },
  { x: 1122, y: 498 },
  { x: 1002, y: 600 },
  { x: 800, y: 616 },
  { x: 642, y: 578 },
  { x: 472, y: 616 },
  { x: 282, y: 600 },
  { x: 160, y: 498 },
  { x: 130, y: 368 },
  { x: 182, y: 240 },
  { x: 300, y: 148 },
  { x: 468, y: 102 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCentreline() {
  const points = [];
  const count = CONTROL.length;
  const per = Math.floor(TRACK.samples / count);
  for (let i = 0; i < count; i += 1) {
    const p0 = CONTROL[(i - 1 + count) % count];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % count];
    const p3 = CONTROL[(i + 2) % count];
    for (let k = 0; k < per; k += 1) points.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  return points;
}

const points = buildCentreline();
const count = points.length;

// Cumulative distance along the loop, and the heading of each segment.
const dist = new Array(count + 1);
dist[0] = 0;
for (let i = 0; i < count; i += 1) {
  const a = points[i];
  const b = points[(i + 1) % count];
  dist[i + 1] = dist[i] + Math.hypot(b.x - a.x, b.y - a.y);
}
const LAP_LENGTH = dist[count];
const headings = new Array(count);
for (let i = 0; i < count; i += 1) {
  const a = points[i];
  const b = points[(i + 1) % count];
  headings[i] = Math.atan2(b.y - a.y, b.x - a.x);
}

// Curvature ahead of each sample, as the largest heading change over a lookahead.
const curve = new Array(count);
for (let i = 0; i < count; i += 1) {
  let worst = 0;
  for (let k = 1; k <= 12; k += 1) {
    let d = headings[(i + k) % count] - headings[i];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    worst = Math.max(worst, Math.abs(d) / k);
  }
  curve[i] = worst;
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return { d: Math.hypot(px - cx, py - cy), t, cx, cy };
}

export const track = {
  points,
  count,
  lapLength: LAP_LENGTH,
  headings,
  curve,

  /** The centreline point at lap fraction `f` (0..1, wraps). */
  pointAt(f) {
    const target = ((f % 1) + 1) % 1 * LAP_LENGTH;
    return this.pointAtDistance(target);
  },

  /** The centreline point `distance` along the lap (wraps). */
  pointAtDistance(distance) {
    let d = ((distance % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (dist[mid + 1] < d) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.min(lo, count - 1);
    const a = points[i];
    const b = points[(i + 1) % count];
    const seg = dist[i + 1] - dist[i] || 1;
    const t = (d - dist[i]) / seg;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, heading: headings[i], index: i };
  },

  /**
   * Project a world point onto the centreline, searching near `hintIndex` first and
   * the whole loop when there is no hint. Returns lap distance, lateral offset
   * (positive to the left of travel) and the nearest sample index.
   */
  project(px, py, hintIndex) {
    let best = null;
    const consider = (i) => {
      const a = points[i];
      const b = points[(i + 1) % count];
      const hit = segmentDistance(px, py, a.x, a.y, b.x, b.y);
      if (best === null || hit.d < best.d) {
        const segLen = dist[i + 1] - dist[i] || 1;
        const along = dist[i] + hit.t * segLen;
        const side = (px - hit.cx) * -Math.sin(headings[i]) + (py - hit.cy) * Math.cos(headings[i]);
        best = { d: hit.d, along, side, index: i };
      }
    };
    if (hintIndex !== undefined) {
      for (let k = -6; k <= 6; k += 1) consider((hintIndex + k + count) % count);
      if (best !== null && best.d < TRACK.halfWidth + 60) return best;
    }
    for (let i = 0; i < count; i += 2) consider(i);
    // Refine around the coarse winner with its neighbours.
    const winner = best.index;
    for (let k = -2; k <= 2; k += 1) consider((winner + k + count) % count);
    return best;
  },

  /** True when lap fraction `f` sits inside any of the `zones` (each {from, to}). */
  inZones(f, zones) {
    const wrapped = ((f % 1) + 1) % 1;
    return zones.some((z) => wrapped >= z.from && wrapped <= z.to);
  },

  /** The sharpest bend within `ahead` world units past lap distance `d`. */
  curveAhead(d, ahead) {
    const start = this.pointAtDistance(d).index;
    const steps = Math.ceil((ahead / LAP_LENGTH) * count);
    let worst = 0;
    for (let k = 0; k <= steps; k += 1) worst = Math.max(worst, curve[(start + k) % count]);
    return worst;
  },
};
