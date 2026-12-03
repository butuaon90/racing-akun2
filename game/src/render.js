// Every pixel of Frost GP: the snowfield, the ice circuit, the cars and the
// interface. The camera holds the whole circuit, so one frame shows the track,
// the cars, the lap counter, the speed and the finish line together.

import { CAR, FIELD, FONT, LAPS, PALETTE, TRACK } from './config.js';
import { createRandom } from './random.js';
import { track } from './track.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_PAUSED, SCREEN_RACE, SCREEN_TITLE } from './world.js';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

function ordinal(place) {
  return place === 1 ? '1st' : place === 2 ? '2nd' : place === 3 ? '3rd' : `${place}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const decor = buildDecorations();

  function buildDecorations() {
    const random = createRandom(20261203);
    const specks = [];
    for (let i = 0; i < 260; i += 1) {
      specks.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 1 + random() * 2.2 });
    }
    const pines = [];
    const rocks = [];
    for (let i = 0; i < 90; i += 1) {
      const x = 24 + random() * (FIELD.width - 48);
      const y = 24 + random() * (FIELD.height - 48);
      const proj = track.project(x, y);
      if (Math.abs(proj.side) < TRACK.halfWidth + 52) continue;
      if (random() < 0.72) pines.push({ x, y, s: 0.8 + random() * 0.7, lean: (random() - 0.5) * 0.14 });
      else rocks.push({ x, y, s: 0.7 + random() * 0.8, rot: random() * TAU });
    }
    const lakes = [];
    for (let i = 0; i < 5; i += 1) {
      const x = 90 + random() * (FIELD.width - 180);
      const y = 90 + random() * (FIELD.height - 180);
      const proj = track.project(x, y);
      if (Math.abs(proj.side) < TRACK.halfWidth + 90) continue;
      lakes.push({ x, y, rx: 55 + random() * 60, ry: 34 + random() * 30, rot: random() * TAU });
    }
    return { specks, pines, rocks, lakes };
  }

  function pathThrough(points, close) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    if (close) ctx.closePath();
  }

  function drawSnowfield() {
    ctx.fillStyle = PALETTE.snow;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.lake;
    for (const lake of decor.lakes) {
      ctx.save();
      ctx.translate(lake.x, lake.y);
      ctx.rotate(lake.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, lake.rx, lake.ry, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = PALETTE.snowSpeck;
    for (const speck of decor.specks) {
      ctx.beginPath();
      ctx.arc(speck.x, speck.y, speck.r, 0, TAU);
      ctx.fill();
    }
    for (const rock of decor.rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(-13 * rock.s, 6 * rock.s);
      ctx.lineTo(-4 * rock.s, -8 * rock.s);
      ctx.lineTo(9 * rock.s, -4 * rock.s);
      ctx.lineTo(13 * rock.s, 7 * rock.s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const pine of decor.pines) {
      drawPine(pine.x, pine.y, pine.s, pine.lean);
    }
  }

  function drawPine(x, y, s, lean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    ctx.fillStyle = 'rgba(30, 45, 60, 0.18)';
    ctx.beginPath();
    ctx.ellipse(4 * s, 6 * s, 20 * s, 7 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(-3 * s, 8 * s, 6 * s, 12 * s);
    ctx.fillStyle = PALETTE.pine;
    for (let tier = 0; tier < 3; tier += 1) {
      const w = (26 - tier * 6) * s;
      const ty = (12 - tier * 16) * s;
      ctx.beginPath();
      ctx.moveTo(0, ty - 16 * s);
      ctx.lineTo(-w / 2, ty);
      ctx.lineTo(w / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(0, -4 * s);
    ctx.lineTo(-10 * s, 12 * s);
    ctx.lineTo(10 * s, 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eef4f8';
    ctx.beginPath();
    ctx.moveTo(0, -20 * s);
    ctx.lineTo(-5 * s, -8 * s);
    ctx.lineTo(5 * s, -8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTrack() {
    const pts = track.points;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // The bank: a dark edge, then the ice itself.
    ctx.strokeStyle = PALETTE.trackEdge;
    ctx.lineWidth = TRACK.halfWidth * 2 + 14;
    pathThrough(pts, true);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.trackIce;
    ctx.lineWidth = TRACK.halfWidth * 2;
    pathThrough(pts, true);
    ctx.stroke();
    // A glossy inner ribbon, offset toward the racing line's inside.
    ctx.strokeStyle = PALETTE.trackIceLight;
    ctx.lineWidth = TRACK.halfWidth * 2 - 44;
    ctx.globalAlpha = 0.55;
    pathThrough(pts, true);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Centre dashes, broken where the boost pads and ice patches live.
    ctx.strokeStyle = PALETTE.trackLine;
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 30]);
    ctx.globalAlpha = 0.8;
    pathThrough(pts, true);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    drawStartLine();
    drawZones();
  }

  function drawStartLine() {
    const at = track.pointAtDistance(0);
    const nx = Math.cos(at.heading + Math.PI / 2);
    const ny = Math.sin(at.heading + Math.PI / 2);
    const half = TRACK.halfWidth;
    const rows = 2;
    const cols = 8;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const along = -8 + r * 8;
        const across = -half + (c * 2 * half) / cols;
        const cx = at.x + Math.cos(at.heading) * along + nx * (across + half / cols);
        const cy = at.y + Math.sin(at.heading) * along + ny * (across + half / cols);
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f2f2f2' : PALETTE.startLine;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(at.heading);
        ctx.fillRect(-4, (-half / cols) * 0.9, 8, (2 * half) / cols * 0.9);
        ctx.restore();
      }
    }
  }

  function drawZones() {
    // Boost pads: glowing chevrons laid across the road.
    for (const zone of TRACK.boostZones) {
      const mid = (zone.from + zone.to) / 2;
      const at = track.pointAt(mid);
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(at.heading);
      ctx.fillStyle = PALETTE.boostGlow;
      roundRect(ctx, -34, -TRACK.halfWidth + 6, 68, TRACK.halfWidth * 2 - 12, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.boost;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(-12 + k * 20, -18);
        ctx.lineTo(2 + k * 20, 0);
        ctx.lineTo(-12 + k * 20, 18);
        ctx.lineTo(-2 + k * 20, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // Ice patches: bright, glassy ovals on the racing line.
    for (const zone of TRACK.iceZones) {
      const mid = (zone.from + zone.to) / 2;
      const at = track.pointAt(mid);
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(at.heading);
      ctx.fillStyle = 'rgba(240, 248, 252, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 70, TRACK.halfWidth - 8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // Red-and-white curbs on the two hardest corners.
    for (const f of [0.2, 0.56]) {
      const at = track.pointAt(f);
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(at.heading);
      for (let k = 0; k < 6; k += 1) {
        ctx.fillStyle = k % 2 === 0 ? PALETTE.curbA : PALETTE.curbB;
        ctx.fillRect(-40 + k * 14, -TRACK.halfWidth - 4, 14, 10);
        ctx.fillRect(-40 + k * 14, TRACK.halfWidth - 6, 14, 10);
      }
      ctx.restore();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(20, 30, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(2, 4, CAR.length / 2 + 2, CAR.width / 2 + 3, 0, 0, TAU);
    ctx.fill();
    // Body: a nose, a cabin, a spoiler, a stripe down the middle.
    ctx.fillStyle = car.style.color;
    roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    ctx.fill();
    ctx.fillStyle = car.style.stripe;
    ctx.fillRect(-CAR.length / 2 + 4, -2.5, CAR.length - 8, 5);
    // Windshield and rear window.
    ctx.fillStyle = '#1d2c3a';
    roundRect(ctx, 3, -CAR.width / 2 + 3, 8, CAR.width - 6, 3);
    ctx.fill();
    ctx.fillStyle = '#31465c';
    roundRect(ctx, -11, -CAR.width / 2 + 3, 5, CAR.width - 6, 2);
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = 'rgba(20, 30, 42, 0.85)';
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 + 1, 4, CAR.width - 2);
    // Headlights.
    ctx.fillStyle = '#fff6c9';
    ctx.fillRect(CAR.length / 2 - 2, -CAR.width / 2 + 2, 2, 4);
    ctx.fillRect(CAR.length / 2 - 2, CAR.width / 2 - 6, 2, 4);
    // Race number on the roof.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(-1, 0, 5.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#20262e';
    ctx.font = 'bold 8px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -1, 0.5);
    ctx.restore();
    if (isPlayer) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(car.x, car.y, CAR.radius + 5, 0, TAU);
      ctx.stroke();
    }
  }

  function drawPanel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(state, position, bestLap) {
    const player = state.player;
    const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * 0.62);
    ctx.textBaseline = 'alphabetic';
    // Lap + position, top left.
    drawPanel(16, 14, 218, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 44);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText(ordinal(position), 140, 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText('of 4 racers', 140, 64);
    // Speed + boost, top right.
    drawPanel(FIELD.width - 234, 14, 218, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`${speedKmh}`, FIELD.width - 78, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '14px ' + FONT;
    ctx.fillText('km/h', FIELD.width - 30, 46);
    ctx.fillStyle = player.boosting ? PALETTE.boost : '#5d7186';
    roundRect(ctx, FIELD.width - 218, 58, 186 * Math.max(0, player.boost), 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('BOOST [SPACE]', FIELD.width - 218, 74);
    // Time + best lap, bottom left.
    drawPanel(16, FIELD.height - 58, 250, 44);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 18px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(formatTime(state.raceTime), 30, FIELD.height - 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText(`Best lap ${formatTime(bestLap)}`, 130, FIELD.height - 30);
    drawMinimap(state);
    // Off-track and ice warnings, centre bottom.
    if (player.offTrack || player.onIce) {
      ctx.fillStyle = player.offTrack ? '#ffd9d4' : '#d8ecff';
      ctx.font = 'bold 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(player.offTrack ? 'OFF TRACK — SNOW SLOWS YOU DOWN' : 'ICE — EASY ON THE STEERING', FIELD.width / 2, FIELD.height - 66);
    }
  }

  function drawMinimap(state) {
    const w = 168;
    const h = 104;
    const x = FIELD.width - w - 16;
    const y = FIELD.height - h - 16;
    drawPanel(x, y, w, h);
    const sx = (w - 24) / FIELD.width;
    const sy = (h - 24) / FIELD.height;
    const s = Math.min(sx, sy);
    const ox = x + (w - FIELD.width * s) / 2;
    const oy = y + (h - FIELD.height * s) / 2;
    ctx.strokeStyle = 'rgba(238, 244, 248, 0.85)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    pathThrough(track.points.map((p) => ({ x: ox + p.x * s, y: oy + p.y * s })), true);
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.style.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * s, oy + car.y * s, car === state.player ? 5 : 4, 0, TAU);
      ctx.fill();
      if (car === state.player) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function drawTitle(state, bestLap) {
    ctx.fillStyle = 'rgba(16, 26, 38, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px ' + FONT;
    ctx.fillText('FROST GP', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.boost;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('A 3-LAP ICE RACE · 4 RACERS · ONE FROZEN LAKE', FIELD.width / 2, 292);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Arrows / WASD to drive · SPACE to boost · P to pause', FIELD.width / 2, 348);
    ctx.fillText('Hit the boost pads, mind the ice, and take the chequered flag first.', FIELD.width / 2, 376);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Press SPACE or click to race', FIELD.width / 2, 428);
    if (bestLap > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '15px ' + FONT;
      ctx.fillText(`Best lap ${formatTime(bestLap)}`, FIELD.width / 2, 462);
    }
  }

  function drawCountdown(state) {
    const n = Math.ceil(state.countdown);
    ctx.fillStyle = 'rgba(16, 26, 38, 0.25)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = n <= 0 ? '#7be3a0' : '#ffffff';
    ctx.font = 'bold 110px ' + FONT;
    ctx.fillText(n <= 0 ? 'GO!' : String(n), FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Lights out in a moment — hold your line through turn one.', FIELD.width / 2, 380);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16, 26, 38, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px ' + FONT;
    ctx.fillText('PAUSED', FIELD.width / 2, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Press P or SPACE to keep racing', FIELD.width / 2, 380);
  }

  function drawFinished(state, bestLap) {
    ctx.fillStyle = 'rgba(16, 26, 38, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    const playerResult = state.results.find((r) => r.isPlayer);
    const place = playerResult ? playerResult.place : 4;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText(place === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(place).toUpperCase()}`, FIELD.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px ' + FONT;
    ctx.fillText(`Race time ${formatTime(state.player.finishTime)} · Best lap ${formatTime(bestLap)}`, FIELD.width / 2, 252);
    // Standings.
    const top = 300;
    drawPanel(FIELD.width / 2 - 240, top, 480, 40 + state.results.length * 34);
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('POS', FIELD.width / 2 - 216, top + 26);
    ctx.fillText('RACER', FIELD.width / 2 - 150, top + 26);
    ctx.fillText('BEST LAP', FIELD.width / 2 + 110, top + 26);
    state.results.forEach((row, i) => {
      const y = top + 26 + (i + 1) * 34;
      ctx.fillStyle = row.isPlayer ? PALETTE.gold : PALETTE.text;
      ctx.font = (row.isPlayer ? 'bold ' : '') + '17px ' + FONT;
      ctx.fillText(ordinal(row.place), FIELD.width / 2 - 216, y);
      ctx.fillText(row.name, FIELD.width / 2 - 150, y);
      ctx.fillText(formatTime(row.bestLap), FIELD.width / 2 + 110, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '17px ' + FONT;
    ctx.fillText('Press SPACE or click to race again', FIELD.width / 2, top + 74 + state.results.length * 34);
  }

  function drawSpeedLines(state) {
    const speed = Math.hypot(state.player.vx, state.player.vy);
    if (speed < 330) return;
    const strength = Math.min(1, (speed - 330) / 200);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * strength})`;
    ctx.lineWidth = 2;
    const heading = Math.atan2(state.player.vy, state.player.vx);
    for (let i = 0; i < 10; i += 1) {
      const a = heading + Math.PI + (i - 5) * 0.22;
      const r0 = 210;
      const r1 = 260 + strength * 60;
      const cx = state.player.x;
      const cy = state.player.y;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  return {
    draw(state, screen, position, bestLap) {
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawSnowfield();
      drawTrack();
      // Skid marks under the cars, fading as they age.
      for (const skid of state.skids) {
        ctx.save();
        ctx.translate(skid.x, skid.y);
        ctx.rotate(skid.angle);
        ctx.fillStyle = PALETTE.skid;
        ctx.globalAlpha = Math.max(0, skid.life) * 0.8;
        ctx.fillRect(-10, -2, 20, 4);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      for (const spark of state.sparks) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = Math.max(0, spark.life * 2);
        ctx.fillRect(spark.x - 1.5, spark.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
      // The field, worst-placed first so the leader paints last.
      const order = [...state.cars].sort((a, b) => a.totalDistance - b.totalDistance);
      for (const car of order) drawCar(car, car === state.player);
      drawSpeedLines(state);
      if (screen === SCREEN_RACE || screen === SCREEN_PAUSED || screen === SCREEN_COUNTDOWN) {
        drawHud(state, position, bestLap);
      }
      if (screen === SCREEN_TITLE) drawTitle(state, bestLap);
      else if (screen === SCREEN_COUNTDOWN) drawCountdown(state);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_FINISHED) drawFinished(state, bestLap);
    },
  };
}
