// Mesa Loop geometry: the centreline is a closed Catmull-Rom spline through the
// control points, sampled densely once. Everything about a car's place in the
// race (lap, position, off-track, boost pads) is answered from those samples.
import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

/** One Catmull-Rom point between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build the sampled centreline: points with heading and distance along the lap,
 * plus the total lap length. Sample 0 is the start/finish line.
 */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  let length = 0;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT);
      const prev = samples[samples.length - 1];
      if (prev) length += Math.hypot(x - prev.x, y - prev.y);
      samples.push({ x, y, angle: 0, s: length });
    }
  }
  // Close the loop: the last sample joins sample 0.
  length += Math.hypot(samples[0].x - samples[samples.length - 1].x, samples[0].y - samples[samples.length - 1].y);
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return { samples, length, count: samples.length };
}

/** The point `distance` along the lap from the start line (wraps around). */
export function pointAt(track, distance) {
  const d = ((distance % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = track.samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].s <= d) lo = mid;
    else hi = mid - 1;
  }
  return track.samples[lo];
}

/**
 * Nearest centreline sample to (x, y), searching a window around `hint` first
 * and falling back to a full scan when the car jumped further than the window.
 */
export function nearestSample(track, x, y, hint) {
  const { samples, count } = track;
  let best = hint;
  let bestD = Infinity;
  const window = 90;
  for (let off = -window; off <= window; off += 1) {
    const i = (((hint + off) % count) + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 40000) {
    for (let i = 0; i < count; i += 1) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

/** True when (x, y) is on the asphalt, with a little grace at the edge. */
export function onTrack(track, x, y, hint) {
  const near = nearestSample(track, x, y, hint);
  return { on: near.distance <= TRACK_WIDTH / 2 + 6, near };
}
