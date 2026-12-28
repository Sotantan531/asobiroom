import { decide } from './cpu.ts'
import type { Game } from './rules.ts'

self.onmessage = ({ data }: MessageEvent<{ id: number; game: Game; level: number }>) => {
  const { id, game, level } = data
  self.postMessage({ id, ...decide(game, level) })
}
