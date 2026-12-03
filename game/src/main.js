// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, countdown,
// race, paused and results.
//
// ?seed=N fixes the desert and the race. ?shot=start|race|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOST, EVENT_COUNT, EVENT_FINISH, EVENT_LAP, playerCar } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const COUNTDOWN_MS = 3000;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world.state.track, createRandom(seed ^ 0x9e3779b9));
renderer.setBoostPads(world.state.boostPoints);
const audio = createAudio();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best lap then lasts this visit only.
  }
}

function inside(click, box) {
  return box && click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    const camera = cameraFor(world);
    renderer.draw(world, scene.screen, readBest(), camera);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Keep the player car centred, clamped to the desert's edges. */
function cameraFor(world) {
  const player = playerCar(world);
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  return { x, y };
}

let currentScreen = SCREEN_TITLE;

function runGame() {
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let button = null;

  function startRace() {
    world.reset();
    world.state.countdownMs = COUNTDOWN_MS;
    currentScreen = SCREEN_COUNT;
    audio.unlock();
    audio.countBeep(false);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    audio.unlock();
    if (input.action(ACTION_MUTE)) audio.toggleMute();
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (button && inside(click, button)) {
        if (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_OVER) startRace();
      }
    }
    if (currentScreen === SCREEN_TITLE) {
      if (input.action(ACTION_CONFIRM)) startRace();
    } else if (currentScreen === SCREEN_COUNT) {
      accumulator += elapsed;
      let events = 0;
      while (accumulator >= STEP) {
        events |= world.step(STEP, { steer: 0, throttle: false, brake: false, handbrake: false });
        accumulator -= STEP;
      }
      if (events & EVENT_COUNT) { currentScreen = SCREEN_PLAY; audio.countBeep(true); }
    } else if (currentScreen === SCREEN_PLAY) {
      if (input.action(ACTION_PAUSE)) { currentScreen = SCREEN_PAUSED; audio.engineOff(); }
      accumulator += elapsed;
      let events = 0;
      while (accumulator >= STEP) {
        events |= world.step(STEP, {
          steer: input.steer(),
          throttle: input.throttle(),
          brake: input.brake(),
          handbrake: input.handbrake(),
        });
        accumulator -= STEP;
      }
      if (events & EVENT_LAP) audio.lapChime();
      if (events & EVENT_BOOST) audio.boost();
      if (events & EVENT_FINISH) {
        audio.fanfare();
        audio.engineOff();
        const player = playerCar(world);
        if (player.bestLapMs > 0 && (best === 0 || player.bestLapMs < best)) {
          best = player.bestLapMs;
          saveBest(best);
        }
      }
      const player = playerCar(world);
      audio.engine(Math.min(1, Math.abs(player.speed) / 540), player.drift);
      if (world.state.over && input.action(ACTION_CONFIRM)) currentScreen = SCREEN_OVER;
    } else if (currentScreen === SCREEN_PAUSED) {
      if (input.action(ACTION_PAUSE) || input.action(ACTION_CONFIRM)) currentScreen = SCREEN_PLAY;
    } else if (currentScreen === SCREEN_OVER) {
      if (input.action(ACTION_CONFIRM)) startRace();
    }
    button = renderer.draw(world, currentScreen, best, cameraFor(world));
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Exposed for the screenshot driver and for play-testing in a console.
window.__emberMesa = {
  world,
  get screen() { return currentScreen; },
  get state() {
    const player = playerCar(world);
    return {
      screen: currentScreen,
      lap: player.lap,
      speedKmh: Math.round(Math.abs(player.speed) * 0.36),
      raceMs: world.state.raceMs,
      over: world.state.over,
    };
  },
};
