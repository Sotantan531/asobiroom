import type { Match } from '../game/state';
import type { GameSpec } from '../mini/catalog';
import type { District } from './flight.mjs';
export type Imprint = { id: number; won: boolean; joint: boolean; pair: boolean; remote: boolean };
export type Cover = Imprint & { played: boolean; day: number };

export interface EventSource {
  state: Match;
  before?: string;
  online: boolean;
  self: number;
  live?: number[];
  official: boolean;
  playback: boolean;
  demo: boolean;
  practice: boolean;
  reload: boolean;
}
export function orderOfDay(games: GameSpec[], area: District, day?: number): GameSpec;
export function dispatchEvent(meta: EventSource): Imprint | null;

export function jst(ms?: number): number;
export interface Stamps {
  game(id: number): Omit<Cover, 'id'>;
  stamp(event: Imprint, day?: number): boolean;
  read<T>(id: string, valid: (data: unknown) => data is T): T | null;
  write<T>(id: string, data: T, valid: (data: unknown) => data is T): boolean;
  readonly temporary: boolean;
}
export function stampBook(
  io: Pick<Storage, 'getItem' | 'setItem'>,
  prefix: string,
  legacy: (id: number) => { score: number; wins?: number } | null | false,
): Stamps;
