import type { Motion } from '../../src/contracts.ts';

/** Seconds captured in each editable action. Interactive playback always uses the live IK. */
export const clipSeconds = {
  idle: 3.3,
  walk: 0.72,
  run: 0.49,
  turn: 1,
  stop: 0.65,
  jump: 0.55,
  land: 0.31,
  trip: 0.55,
  stand: 0.6,
  slide: 1,
  hit: 0.63,
  fall: 1.5,
  swim: 1.5,
  tired: 1.8,
  ride: 2.27,
  roll: 2.28,
  punch: 0.55,
  item: 0.74,
  open: 0.82,
  surprise: 1.1,
  scared: 1.25,
  happy: 1.26,
  angry: 1.23,
  sad: 1.45,
  cheer: 1.96,
  clap: 1.98,
  win: 2.13,
  lose: 1.8,
} satisfies Record<Motion, number>;
export const allMotions = Object.keys(clipSeconds) as Motion[];
