import type { Input, MiniSim } from '../contracts';
import { cap, seats } from './random';
import type { TrialRun } from './trials';

export type KeyRow = (Input | null)[];
export type Change = [number, number, number];
export interface Tape {
  frames: number;
  changes: Change[];
}
export const encode = (r: Input | null): number => {
  if (!r) return -1;
  const x = Math.round(cap(r.x, -1, 1) * 20) + 20,
    y = Math.round(cap(r.y, -1, 1) * 20) + 20;
  return x + (y << 6) + (+r.a << 12) + (+r.b << 13);
};
export const validCode = (v: number) =>
  Number.isInteger(v) && v >= 0 && v < 16384 && (v & 63) <= 40 && ((v >> 6) & 63) <= 40;
export const decode = (v: number): Input | null => {
  if (!validCode(v)) return null;
  return { x: ((v & 63) - 20) / 20, y: (((v >> 6) & 63) - 20) / 20, a: !!(v & 4096), b: !!(v & 8192) };
};
export class Recorder {
  data: Tape = { frames: 0, changes: [] };
  prev = [-1, -1, -1, -1];
  append(row: KeyRow) {
    for (const i of seats) {
      const code = encode(row[i]);
      if (this.prev[i] !== code) {
        this.prev[i] = code;
        this.data.changes.push([this.data.frames, i, code]);
      }
    }
    this.data.frames++;
  }
  seek(go: MiniSim | TrialRun, level: number, source: Tape, from = 0, afterTick?: (frame: number) => void) {
    if (
      !Number.isSafeInteger(source.frames) ||
      source.frames < 0 ||
      source.frames > 60 * 180 ||
      source.changes.length > 4 * source.frames
    )
      throw Error('記録が不正です');
    let change = 0;
    const row: KeyRow = [null, null, null, null];
    for (let t = 0; t < source.frames; t++) {
      while (change < source.changes.length && source.changes[change][0] === t) {
        const [, i, value] = source.changes[change++];
        if (i < 0 || i > 3 || !Number.isInteger(i) || (value !== -1 && !validCode(value)))
          throw Error('記録が不正です');
        row[i] = decode(value);
      }
      if (t < from) continue;
      if (go.done) throw Error('終了後の入力が含まれています');
      go.tick(row, level);
      afterTick?.(t + 1);
    }
    if (change !== source.changes.length) throw Error('順序の不正な記録です');
    this.prev = row.map(encode);
    this.data = { frames: source.frames, changes: source.changes.slice() };
    return row;
  }
}
