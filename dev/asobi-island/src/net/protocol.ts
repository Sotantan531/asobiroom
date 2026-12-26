import type { Config, Decision, Match } from '../game/state';
import type { Tape } from '../game/tape';

// The server and every seat must simulate the same game and scoring rules.
export const protocol = 2;
export const validRoom = /^[A-Z2-9]{6}$/;
export const roomModes = ['adventure', 'free', 'five', 'ten', 'king', 'survival'] as const;

export interface Lobby {
  code: string;
  host: number;
  members: { seat: number; live: boolean; ready: boolean }[];
  config: Config;
}

export interface Frame {
  type: 'frame';
  roundId: number;
  state?: Match;
  seq: number;
  ticks: number;
  until: number | null;
  votes: number[];
  from: number;
  tape?: Tape;
}
export type EventData =
  | { type: 'welcome'; seat: number; ticket: string; code: string }
  | { type: 'lobby'; lobby: Lobby; playing: boolean }
  | { type: 'error'; text: string; fatal: boolean }
  | { type: 'pong' }
  | Frame;
export type Command =
  | { type: 'hello'; protocol: number; ticket?: string }
  | { type: 'hero'; hero: number }
  | { type: 'config'; config: Config }
  | { type: 'start' | 'ready' | 'rematch' | 'ping' | 'leave' | 'sync' }
  | { type: 'input'; seq: number; roundId: number; value: number }
  | { type: 'act'; seq: number; roundId: number; decision: Decision };
