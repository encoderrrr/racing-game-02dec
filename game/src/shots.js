// The screenshot scenes behind ?shot=start|race|finish. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, the
// player car driven by the same autopilot as the AI field, so the frame is
// what a short game really looks like and the same seed always gives the same
// frame.
import { LAPS, STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const RACE_SECONDS = 26;
const FINISH_LIMIT_SECONDS = 420;
const SAMPLE = STEP;

/**
 * Set `world` to the named scene (start, race or finish; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const { state } = world;
  if (name !== 'race' && name !== 'finish') {
    // The grid, engine off: the title screen draws over it.
    state.countdownMs = 3000;
    return { screen: SCREEN_TITLE };
  }
  // Countdown, then race with the autopilot driving the player car too.
  state.countdownMs = 0;
  state.started = true;
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : RACE_SECONDS;
  let finished = false;
  for (let t = 0; t < limit; t += SAMPLE) {
    const player = state.cars[0];
    const steer = world.autopilotSteer(player, 260 + Math.abs(player.speed) * 1.2);
    const braking = world.cornerBrake(player);
    const input = { steer, throttle: !braking, brake: braking, handbrake: false };
    const events = world.step(SAMPLE, input);
    if (events & EVENT_FINISH) { finished = true; break; }
    if (name === 'race' && state.raceMs > 24000) break;
  }
  if (name === 'finish' && finished) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}

export { LAPS };
