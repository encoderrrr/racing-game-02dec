# Ember Mesa Rally

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![game](https://img.shields.io/badge/game-racing-orange)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[Enter the bounty on make.fun](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down arcade racer that plays offline in a desktop
browser from its own static files — no build step, no network requests, no
external assets. All art is drawn on canvas and all sound is synthesized
with WebAudio.

## The game

Three laps around the **Mesa Loop**, a desert circuit cut through sand,
cacti and red rock. You race five AI rivals — Sable, Cobalt, Juniper,
Orchid and Ember — each with its own colour, pace and racing line. Brake
early for the hairpin, drift through the S-curves, stay on the asphalt
(the sand slows you down) and hit the orange boost pads for a burst of
speed. First over the checkered line wins.

- **Lap counter, speed readout, position and race time** on the HUD, plus
  a live minimap of the whole circuit
- **Countdown start** (3-2-1-GO), pause, results screen with the full
  standings and best lap
- **Drift** with skid marks and sparks (Space), **boost pads**, off-track
  slowdown, rubber-banding AI that stays close for the whole race
- **Synthesized sound**: an engine hum that follows your speed, skid
  hiss, countdown beeps, lap chime and finish fanfare (M mutes)

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Steer, accelerate, brake / reverse |
| Space | Handbrake drift |
| Enter | Start / restart |
| P | Pause |
| M | Mute |
| Mouse | Click START RACE / RACE AGAIN |

## Play it

Serve `game/` with any static server and open `index.html`, or run
`node serve.ts` and open http://localhost:8080.

## Layout

- `game/index.html` — the page and its canvas
- `game/src/config.js` — track points, drivers, tuning
- `game/src/track.js` — the circuit spline and lap geometry
- `game/src/world.js` — car physics, AI, laps and race state
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the frozen screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — the make.fun entry program (Node 22)
