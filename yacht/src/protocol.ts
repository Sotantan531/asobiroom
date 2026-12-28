import type { Game } from './rules.ts'
export type EventData =
  | { kind: 'throw'; seed: number; strength: number }
  | { kind: 'commit' | 'toggle'; index: number }
export type Snapshot = {
  seq: number
  match: string
  seat: number
  names: string[]
  connected: boolean[]
  game: Game | null
  event?: EventData
  ready: boolean[]
  error?: string
  joined?: boolean
}
export type Standing = { name: string; score: number }
