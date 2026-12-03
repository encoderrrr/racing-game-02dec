// Ember Mesa Rally: every number that tunes the game lives here, so the track,
// the cars and the race rules can be read at a glance. Nothing here names a
// commercial game: the circuit, the drivers and the colours are invented.
export const VIEW = { width: 1280, height: 720 };
export const LAPS = 3;
export const STEP = 1 / 60;

/** The desert the circuit is drawn on (world units, y down). */
export const WORLD = { width: 7800, height: 5400 };

/** Control points of the Mesa Loop centreline, in order around the lap. */
export const TRACK_POINTS = [
  [1260, 2700], [1410, 1680], [2280, 1080], [3630, 900], [4830, 1140],
  [5730, 1800], [6180, 2700], [5730, 3630], [4560, 4080], [3330, 3930],
  [2460, 4380], [1530, 3930],
];
export const TRACK_WIDTH = 118;
export const TRACK_HALF = TRACK_WIDTH / 2;

/** Where the boost pads sit, as fractions of one lap around the loop. */
export const BOOST_FRACTIONS = [0.22, 0.58];
export const BOOST_RADIUS = 46;
export const BOOST_SECONDS = 1.4;

/** The six drivers. The first is the player; the rest are the AI field. */
export const DRIVERS = [
  { name: 'YOU', color: '#ffd23f', trim: '#7a5c00', speed: 1.0, skill: 1.0 },
  { name: 'SABLE', color: '#e63946', trim: '#6d1420', speed: 0.985, skill: 0.97 },
  { name: 'COBALT', color: '#4361ee', trim: '#1c2f7a', speed: 0.975, skill: 0.95 },
  { name: 'JUNIPER', color: '#2ec4b6', trim: '#0f5a52', speed: 0.965, skill: 0.93 },
  { name: 'ORCHID', color: '#b5179e', trim: '#57104e', speed: 0.955, skill: 0.91 },
  { name: 'EMBER', color: '#fb8500', trim: '#7a3d00', speed: 0.945, skill: 0.89 },
];

export const CAR = { length: 44, width: 22, accel: 430, brake: 760, reverseMax: 160 };
export const BEST_KEY = 'ember-mesa-rally-best-ms';
