// Everything the player sees: the mesa desert, the loop, the cars, the HUD and
// every screen. The HUD is drawn on the canvas so the screenshots carry the
// lap counter, the speedo and the position by themselves.
import { CAR, DRIVERS, LAPS, TRACK_HALF, TRACK_WIDTH, VIEW, WORLD } from './config.js';
import { KMH, MAX_SPEED, formatMs, playerPosition, raceStandings } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNT = 'count';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SAND = '#d9a05f';
const SAND_DARK = '#c98d4b';
const ASPHALT = '#3c414d';
const ASPHALT_INNER = '#464c5a';

/** Desert dressing placed once per seed: cacti, rocks and tufts, all off-track. */
function makeDecor(random, track) {
  const items = [];
  const { samples } = track;
  function clearOfTrack(x, y) {
    for (let i = 0; i < samples.length; i += 14) {
      if (Math.hypot(samples[i].x - x, samples[i].y - y) < TRACK_HALF + 90) return false;
    }
    return true;
  }
  for (let i = 0; i < 260; i += 1) {
    const x = 60 + random() * (WORLD.width - 120);
    const y = 60 + random() * (WORLD.height - 120);
    if (!clearOfTrack(x, y)) continue;
    const roll = random();
    items.push({
      x, y,
      kind: roll < 0.4 ? 'cactus' : roll < 0.75 ? 'rock' : 'tuft',
      size: 10 + random() * 22,
      shade: random(),
    });
  }
  // Speckles on the sand so the ground is not a flat fill.
  const dots = [];
  for (let i = 0; i < 900; i += 1) {
    dots.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 1 + random() * 2.5 });
  }
  return { items, dots };
}

export function createRenderer(canvas, track, random) {
  const ctx = canvas.getContext('2d');
  const decor = makeDecor(random, track);
  const path = new Path2D();
  for (let i = 0; i < track.samples.length; i += 1) {
    const s = track.samples[i];
    if (i === 0) path.moveTo(s.x, s.y);
    else path.lineTo(s.x, s.y);
  }
  path.closePath();

  function drawTrack(camera) {
    ctx.save();
    ctx.fillStyle = SAND;
    ctx.fillRect(camera.x - 40, camera.y - 40, VIEW.width + 80, VIEW.height + 80);
    ctx.fillStyle = 'rgba(120, 70, 20, 0.16)';
    for (const d of decor.dots) {
      if (d.x < camera.x - 10 || d.x > camera.x + VIEW.width + 10 || d.y < camera.y - 10 || d.y > camera.y + VIEW.height + 10) continue;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const item of decor.items) {
      if (item.x < camera.x - 60 || item.x > camera.x + VIEW.width + 60 || item.y < camera.y - 60 || item.y > camera.y + VIEW.height + 60) continue;
      drawDecor(item);
    }
    // Asphalt: a wide dark stroke, then a narrower inner one for depth.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2e323c';
    ctx.lineWidth = TRACK_WIDTH + 14;
    ctx.stroke(path);
    ctx.strokeStyle = ASPHALT;
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke(path);
    ctx.strokeStyle = ASPHALT_INNER;
    ctx.lineWidth = TRACK_WIDTH - 26;
    ctx.stroke(path);
    // Red-and-white curbs on the edge.
    ctx.setLineDash([26, 26]);
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 7;
    ctx.stroke(path);
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineDashOffset = 26;
    ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // Dashed centre line.
    ctx.setLineDash([30, 34]);
    ctx.strokeStyle = 'rgba(248, 249, 250, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke(path);
    ctx.setLineDash([]);
    drawBoostPads();
    drawStartLine();
    ctx.restore();
  }

  function drawDecor(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    if (item.kind === 'cactus') {
      ctx.fillStyle = item.shade > 0.5 ? '#2f7d32' : '#388e3c';
      ctx.fillRect(-4, -item.size, 8, item.size);
      ctx.fillRect(-item.size * 0.55, -item.size * 0.55, 7, item.size * 0.3);
      ctx.fillRect(item.size * 0.55 - 7, -item.size * 0.75, 7, item.size * 0.3);
    } else if (item.kind === 'rock') {
      ctx.fillStyle = item.shade > 0.5 ? '#8d6e63' : '#a1887f';
      ctx.beginPath();
      ctx.ellipse(0, 0, item.size * 0.7, item.size * 0.45, item.shade, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7a9e4b';
      ctx.lineWidth = 2;
      for (let a = -0.6; a <= 0.6; a += 0.3) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.sin(a) * item.size * 0.5, -item.size * 0.6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawStartLine() {
    const s0 = track.samples[0];
    const s1 = track.samples[6];
    const dx = s1.x - s0.x;
    const dy = s1.y - s0.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const cell = 11;
    for (let row = -2; row < 2; row += 1) {
      for (let i = 0; i < Math.floor(TRACK_WIDTH / cell); i += 1) {
        const across = -TRACK_WIDTH / 2 + i * cell;
        const along = row * cell;
        ctx.fillStyle = (row + i) % 2 === 0 ? '#f8f9fa' : '#111111';
        ctx.fillRect(s0.x + ux * along + nx * across, s0.y + uy * along + ny * across, cell, cell);
      }
    }
  }

  function drawBoostPads() {
    // Set by the caller through the shared pads list on the world state.
    for (const pad of drawBoostPads.pads ?? []) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = 'rgba(255, 176, 32, 0.92)';
      for (let i = -1; i <= 1; i += 1) {
        const y = i * 30;
        ctx.beginPath();
        ctx.moveTo(-16, y - 12);
        ctx.lineTo(8, y);
        ctx.lineTo(-16, y + 12);
        ctx.lineTo(-4, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 5, CAR.length * 0.55, CAR.width * 0.62, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-CAR.length / 2 - 4, -CAR.width / 2 - 4, CAR.length + 8, CAR.width + 8, 9);
      ctx.stroke();
    }
    // Body.
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    ctx.fillStyle = car.driver.trim;
    ctx.fillRect(-CAR.length / 2 + 4, -CAR.width / 2 + 2, 6, CAR.width - 4);
    // Cockpit and roof.
    ctx.fillStyle = '#1b263b';
    ctx.beginPath();
    ctx.roundRect(-6, -CAR.width / 2 + 4, 14, CAR.width - 8, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(2, -CAR.width / 2 + 5, 3, CAR.width - 10);
    // Spoiler, headlights, number.
    ctx.fillStyle = car.driver.trim;
    ctx.fillRect(-CAR.length / 2 - 3, -CAR.width / 2 - 1, 4, CAR.width + 2);
    ctx.fillStyle = '#fff8c4';
    ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 3, 3, 4);
    ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 7, 3, 4);
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.index + 1), -CAR.length / 2 + 12, 0);
    ctx.restore();
  }

  function drawSkids(world) {
    ctx.save();
    for (const skid of world.state.skids) {
      ctx.globalAlpha = Math.max(0, skid.life * 0.4);
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(skid.x - Math.cos(skid.angle) * 16, skid.y - Math.sin(skid.angle) * 16);
      ctx.lineTo(skid.x + Math.cos(skid.angle) * 16, skid.y + Math.sin(skid.angle) * 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSparks(world) {
    ctx.save();
    for (const spark of world.state.sparks) {
      ctx.globalAlpha = Math.max(0, spark.life * 2.5);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.x - spark.vx * 0.03, spark.y - spark.vy * 0.03);
      ctx.stroke();
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(12, 16, 24, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHud(world, screen) {
    const player = world.state.cars[0];
    const pos = playerPosition(world);
    const speedKmh = Math.round(Math.abs(player.speed) * KMH);
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Lap + position + time, top left.
    panel(16, 14, 250, 96);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} / ${DRIVERS.length}`, 30, 78);
    ctx.fillStyle = '#b8c0cc';
    ctx.font = '16px sans-serif';
    ctx.fillText(`TIME ${formatMs(world.state.raceMs)}`, 30, 100);
    // Speed, bottom centre: big, off the road.
    const barW = 260;
    panel(VIEW.width / 2 - barW / 2 - 10, VIEW.height - 74, barW + 20, 60);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${speedKmh}`, VIEW.width / 2, VIEW.height - 34);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('km/h', VIEW.width / 2 + 62, VIEW.height - 34);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(VIEW.width / 2 - barW / 2, VIEW.height - 26, barW, 6);
    ctx.fillStyle = player.boost > 0 ? '#ffb020' : '#2ec4b6';
    ctx.fillRect(VIEW.width / 2 - barW / 2, VIEW.height - 26, barW * Math.min(1, Math.abs(player.speed) / MAX_SPEED), 6);
    if (player.boost > 0) {
      ctx.fillStyle = '#ffb020';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('BOOST!', VIEW.width / 2, VIEW.height - 84);
    }
    // Best lap + minimap, top right.
    panel(VIEW.width - 236, 14, 220, 96);
    ctx.fillStyle = '#b8c0cc';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`BEST LAP ${formatMs(player.bestLapMs)}`, VIEW.width - 222, 40);
    ctx.fillText(`LAST LAP ${formatMs(player.lastLapMs)}`, VIEW.width - 222, 62);
    ctx.fillStyle = player.offTrack ? '#ff6b6b' : '#2ec4b6';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW!' : 'ON THE ASPHALT', VIEW.width - 222, 100);
    drawMinimap(world);
    // Countdown or finish banner.
    if (screen === SCREEN_COUNT) {
      const n = Math.ceil(world.state.countdownMs / 1000);
      ctx.fillStyle = 'rgba(12,16,24,0.45)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 150px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.max(1, n)), VIEW.width / 2, VIEW.height / 2 + 50);
    }
    if (world.state.over && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(12,16,24,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 72px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH!', VIEW.width / 2, VIEW.height / 2 - 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`You finished ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} — press Enter for the results`, VIEW.width / 2, VIEW.height / 2 + 40);
    }
    ctx.restore();
  }

  function drawMinimap(world) {
    const mw = 200;
    const mh = 132;
    const mx = VIEW.width - 226;
    const my = 122;
    panel(mx - 10, my - 10, mw + 20, mh + 20);
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, my, mw, mh);
    ctx.clip();
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < track.samples.length; i += 8) {
      const s = track.samples[i];
      const px = mx + s.x * sx;
      const py = my + s.y * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    // Start line tick.
    const s0 = track.samples[0];
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx + s0.x * sx - 4, my + s0.y * sy);
    ctx.lineTo(mx + s0.x * sx + 4, my + s0.y * sy);
    ctx.stroke();
    for (const car of world.state.cars) {
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car.index === 0 ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.index === 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawTitle(world, bestMs) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 4, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('EMBER MESA', VIEW.width / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('RALLY', VIEW.width / 2, 300);
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('3 laps around the Mesa Loop — 6 cars, boost pads, no mercy', VIEW.width / 2, 350);
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '20px sans-serif';
    ctx.fillText('Arrows / WASD to drive   •   Space to drift   •   P pause   •   M mute', VIEW.width / 2, 400);
    ctx.fillText('Stay on the asphalt. Hit the orange pads for a boost. First over the line wins.', VIEW.width / 2, 432);
    if (bestMs > 0) {
      ctx.fillStyle = '#2ec4b6';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`Your best lap: ${formatMs(bestMs)}`, VIEW.width / 2, 466);
    }
    // Start button (also clickable).
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 170, 500, 340, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('START RACE', VIEW.width / 2, 542);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.fillText('or press Enter', VIEW.width / 2, 600);
    ctx.restore();
    return { x: VIEW.width / 2 - 170, y: 500, w: 340, h: 64 };
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,24,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '22px sans-serif';
    ctx.fillText('Press P or Enter to keep racing', VIEW.width / 2, VIEW.height / 2 + 44);
    ctx.restore();
  }

  function drawResults(world, bestMs) {
    const order = raceStandings(world);
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,24,0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('RACE RESULTS', VIEW.width / 2, 110);
    const player = world.state.cars[0];
    const pos = playerPosition(world);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`You finished ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} of ${DRIVERS.length}  •  Best lap ${formatMs(player.bestLapMs || bestMs)}`, VIEW.width / 2, 152);
    ctx.textAlign = 'left';
    const rows = order.map((car, i) => ({
      place: i + 1,
      name: car.driver.name,
      color: car.driver.color,
      time: car.finished ? formatMs(car.finishMs) : `LAP ${Math.min(car.lap, LAPS)}/${LAPS}`,
    }));
    rows.forEach((row, i) => {
      const y = 200 + i * 46;
      panel(VIEW.width / 2 - 260, y, 520, 38);
      ctx.fillStyle = row.color;
      ctx.beginPath();
      ctx.arc(VIEW.width / 2 - 232, y + 19, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`${row.place}.  ${row.name}`, VIEW.width / 2 - 212, y + 26);
      ctx.textAlign = 'right';
      ctx.fillText(row.time, VIEW.width / 2 + 236, y + 26);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 170, 500, 340, 60, 12);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('RACE AGAIN', VIEW.width / 2, 538);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.fillText('or press Enter', VIEW.width / 2, 596);
    ctx.restore();
    return { x: VIEW.width / 2 - 170, y: 500, w: 340, h: 60 };
  }

  function draw(world, screen, bestMs, camera) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    drawTrack(camera);
    drawSkids(world);
    for (const car of raceStandings(world).slice().reverse()) drawCar(car, car.index === 0);
    drawSparks(world);
    ctx.restore();
    if (screen === SCREEN_TITLE) return drawTitle(world, bestMs);
    if (screen === SCREEN_PAUSED) { drawHud(world, screen); drawPaused(); return null; }
    if (screen === SCREEN_OVER) return drawResults(world, bestMs);
    drawHud(world, screen);
    return null;
  }

  return { draw, setBoostPads(pads) { drawBoostPads.pads = pads; } };
}
