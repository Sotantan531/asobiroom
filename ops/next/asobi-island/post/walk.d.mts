import type { District } from './flight.mjs';
export function spots(
  area: District,
  index: number,
): { tile: number; name: string; clue: string; reply: string; choices: number[]; lower: number; upper: number };
export function satchel(
  io: Pick<Storage, 'getItem' | 'setItem'>,
  prefix: string,
): {
  give(area: District, index: number, place: number, day?: number): boolean;
  list(area: District): boolean[];
  readonly temporary: boolean;
};
