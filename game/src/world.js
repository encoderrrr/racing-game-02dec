// The race itself: car physics, the AI field, laps, positions, boost pads and
// the countdown. Fixed 1/60 s steps, fully deterministic from the seed.
import { BOOST_FRACTIONS, BOOST_RADIUS, BOOST_SECONDS, CAR, DRIVERS, LAPS, STEP, TRACK_HALF } from './config.js';
import { buildTrack, nearestSample, onTrack, pointAt } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BOOST = 4;
export const EVENT_COUNT = 8;

const MAX_SPEED = 540;
const OFFTRACK_MAX = 230;
const KMH = 0.36; // world units/s -> km/h shown on the speedo

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function makeCar(driver, index, track) {
  // Grid: two columns behind the start line, player at the back of the field.
  const row = Math.floor(index / 2);
  const col = index % 2;
  const back = pointAt(track, track.length - 210 - row * 186);
  const side = (col === 0 ? -1 : 1) * (TRACK_HALF * 0.45);
  const nx = Math.cos(back.angle + Math.PI / 2);
  const ny = Math.sin(back.angle + Math.PI / 2);
  return {
    driver, index,
    x: back.x + nx * side, y: back.y + ny * side,
    angle: back.angle, speed: 0,
    sample: 0, lap: 1, progress: 0, finished: false, finishMs: 0,
    boost: 0, drift: false, offTrack: false, skid: 0,
    lapStartMs: 0, lastLapMs: 0, bestLapMs: 0,
  };
}

export function createWorld(random) {
  const track = buildTrack();
  const boostPoints = BOOST_FRACTIONS.map((f) => pointAt(track, f * track.length));
  const state = {
    track, boostPoints,
    cars: DRIVERS.map((d, i) => makeCar(d, i, track)),
    raceMs: 0, countdownMs: 0, started: false, over: false,
    skids: [], sparks: [], dust: [],
    seed: random,
  };
  // Fresh grid: recompute each car's nearest sample so laps count from the line.
  for (const car of state.cars) {
    const near = nearestSample(track, car.x, car.y, 0);
    car.sample = near.index;
    car.progress = track.samples[near.index].s - track.length; // behind the line
  }
  return { state, step, reset, autopilotSteer, cornerBrake };

  function reset() {
    const fresh = createWorld(random);
    Object.assign(state, fresh.state);
    state.cars = fresh.state.cars;
  }

  /** AI steering for a car: aim at a point ahead on the racing line. */
  function autopilotSteer(car, lookahead) {
    // Off the asphalt, aim back at the centreline first instead of ahead.
    const near = nearestSample(track, car.x, car.y, car.sample);
    const target = near.distance > TRACK_HALF
      ? track.samples[near.index]
      : pointAt(track, track.samples[car.sample].s + lookahead);
    const want = Math.atan2(target.y - car.y, target.x - car.x);
    const diff = angleDiff(want, car.angle);
    return Math.max(-1, Math.min(1, diff * 2.2));
  }

  /** How sharply the track bends ahead: used to brake early for corners. */
  function bendAhead(car, metres) {
    const a0 = track.samples[car.sample].angle;
    const a1 = pointAt(track, track.samples[car.sample].s + metres).angle;
    return Math.abs(angleDiff(a1, a0));
  }

  /** True when the corner ahead is sharp enough to be worth braking for. */
  function cornerBrake(car) {
    return bendAhead(car, 780) > 1.05 && Math.abs(car.speed) > 420;
  }

  function driveCar(car, dt, steer, throttle, brake, handbrake) {
    let top = (car.boost > 0 ? MAX_SPEED * 1.28 : MAX_SPEED) * car.driver.speed;
    // The sand is a wall of its own: off the asphalt the car cannot go fast.
    if (car.offTrack) top = Math.min(top, OFFTRACK_MAX);
    if (throttle) car.speed += CAR.accel * dt;
    if (brake) car.speed -= (car.speed > 0 ? CAR.brake : CAR.accel * 0.7) * dt;
    if (!throttle && !brake) car.speed -= Math.sign(car.speed) * 90 * dt;
    // Sand drag: the mesa punishes cutting corners.
    car.speed -= car.speed * (car.offTrack ? 0.55 : 0.12) * dt;
    if (car.speed > top) car.speed = top;
    if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
    if (Math.abs(car.speed) < 4 && !throttle && !brake) car.speed = 0;

    const grip = car.offTrack ? 0.55 : 1;
    const speedFactor = Math.min(1, Math.abs(car.speed) / 170);
    let turn = 2.7 * speedFactor * grip;
    car.drift = handbrake && Math.abs(car.speed) > 200;
    if (car.drift) turn *= 1.65;
    car.angle += steer * turn * dt * Math.sign(car.speed || 1);
    if (car.drift) {
      // A drift slides sideways a little and leaves a mark.
      const slide = car.speed * 0.22 * dt;
      car.x += Math.cos(car.angle + Math.PI / 2) * steer * slide;
      car.y += Math.sin(car.angle + Math.PI / 2) * steer * slide;
      car.skid = 1;
      state.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
      if (state.skids.length > 220) state.skids.splice(0, state.skids.length - 220);
      if (Math.random() < 0.6) {
        state.sparks.push({ x: car.x, y: car.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.35 });
      }
    } else {
      car.skid = 0;
    }
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
    if (car.boost > 0) car.boost -= dt;
  }

  function updateProgress(car) {
    const near = nearestSample(track, car.x, car.y, car.sample);
    const prev = car.sample;
    car.sample = near.index;
    const s = track.samples[near.index].s;
    let delta = near.index - prev;
    if (delta < -track.count / 2) delta += track.count; // crossed the line forward
    if (delta > track.count / 2) delta -= track.count; // crossed it backwards
    car.progress += (delta / track.count) * track.length;
    const trackCheck = onTrack(track, car.x, car.y, car.sample);
    car.offTrack = !trackCheck.on;
    // Boost pads: a ring on the asphalt that fires once per pass.
    if (!car.offTrack && car.boost <= 0) {
      for (const pad of boostPoints) {
        if (Math.hypot(car.x - pad.x, car.y - pad.y) < BOOST_RADIUS) {
          car.boost = BOOST_SECONDS;
          car.speed += 130;
          return EVENT_BOOST;
        }
      }
    }
    return 0;
  }

  /**
   * One fixed step. `playerInput` is { steer, throttle, brake, handbrake } for
   * the human car; the AI drives the rest. Returns an event bitmask.
   */
  function step(dt, playerInput) {
    let events = 0;
    if (!state.started) {
      state.countdownMs -= dt * 1000;
      if (state.countdownMs <= 0) { state.started = true; events |= EVENT_COUNT; }
      return events;
    }
    if (state.over) return events;
    state.raceMs += dt * 1000;
    for (const car of state.cars) {
      if (car.finished) continue;
      let steer; let throttle; let brake; let handbrake = false;
      if (car.index === 0) {
        ({ steer, throttle, brake, handbrake } = playerInput);
      } else {
        const look = 260 + Math.abs(car.speed) * 1.2;
        steer = autopilotSteer(car, look);
        // Rubber-band: a rival falling behind stops braking for corners.
        const catchingUp = car.progress < state.cars[0].progress - 1200;
        const wantSlow = !catchingUp && cornerBrake(car);
        throttle = !wantSlow;
        brake = wantSlow;
      }
      driveCar(car, dt, steer, throttle, brake, handbrake);
      events |= updateProgress(car);
      const lapDone = Math.floor(car.progress / track.length) + 1;
      if (lapDone > car.lap && !car.finished) {
        car.lastLapMs = state.raceMs - car.lapStartMs;
        car.lapStartMs = state.raceMs;
        if (car.bestLapMs === 0 || car.lastLapMs < car.bestLapMs) car.bestLapMs = car.lastLapMs;
        car.lap = lapDone;
        if (car.index === 0) events |= EVENT_LAP;
        if (car.lap > LAPS) {
          car.finished = true;
          car.finishMs = state.raceMs;
          if (car.index === 0) { events |= EVENT_FINISH; state.over = true; }
        }
      }
    }
    // Fade the marks and sparks.
    for (const skid of state.skids) skid.life -= dt * 0.08;
    state.skids = state.skids.filter((s) => s.life > 0);
    for (const spark of state.sparks) {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
    }
    state.sparks = state.sparks.filter((s) => s.life > 0);
    return events;
  }

  /** Standings by total progress, best first. */
  function standings() {
    return [...state.cars].sort((a, b) => b.progress - a.progress);
  }
}

export { MAX_SPEED, KMH };
export function raceStandings(world) {
  return [...world.state.cars].sort((a, b) => b.progress - a.progress);
}
export function playerCar(world) { return world.state.cars[0]; }
export function playerPosition(world) {
  return raceStandings(world).findIndex((c) => c.index === 0) + 1;
}
export function formatMs(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const rem = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}
