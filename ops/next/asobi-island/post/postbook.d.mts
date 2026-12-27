import type { GameSpec } from '../mini/catalog';
import type { Flight, Route, District } from './flight.mjs';
import type { Cover, Stamps } from './stamps.mjs';
export type { Cover } from './stamps.mjs';
export type Best = {
  day: number;
  seed: number;
  score: number;
  stars: number;
  tick: number;
  hits: number;
  perfect: number;
  trace: number[];
};
export type Progress = {
  area: District;
  stamps: number;
  joint: number;
  pair: number;
  stars: number[];
  trips: number;
  marks: Cover[];
  level: number;
  task: GameSpec;
  posted: boolean;
  daily: Best | null;
};

export function extend(storage: Stamps): Pick<Stamps, 'game' | 'stamp' | 'temporary'> & {
  best(route: Route): Best | null;
  deliver(run: Flight): boolean;
  progress(area: District, games: GameSpec[], day?: number): Progress;
};
