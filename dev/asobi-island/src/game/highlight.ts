import type { Challenge, MatchResult } from './state';

export interface Comeback {
  /** Rank by visible score at half time. Tied seats share the higher rank. */
  from: number;
  /** First frame to play, including a little of the approach to the pass. */
  start: number;
}

const step = 6;

/**
 * One row per tenth of a second. Only the final event is attached to the
 * podium. No live scores or private choices enter room messages or saves.
 */
export class ScoreTrail {
  private rows: number[][] = [];
  reset() {
    this.rows.length = 0;
  }
  sample(frame: number, scores: number[]) {
    if (frame % step === 0) this.rows[frame / step - 1] = scores.slice();
  }
  finish(event: Challenge, result: MatchResult, frames: number): Comeback | undefined {
    const { players, teams } = event;
    if (teams || players.length < 2) return;
    const winner = result.order.find((id) => players.includes(id));
    if (winner === undefined) return;
    const others = players.filter((id) => id !== winner);
    if (others.some((id) => result.scores[id] >= result.scores[winner])) return;
    // Some games can end well before the clock runs down.
    const half = Math.floor(frames / (step * 2)) - 1;
    const at = this.rows[half];
    if (!at) return;
    const from = 1 + others.filter((id) => at[id] > at[winner]).length;
    if (from === 1) return;
    // Look back for the last deficit, then past any shared lead. Seek to
    // three seconds before first taking the lead after that deficit.
    let lead = frames;
    for (let i = this.rows.length - 1; i >= half; i--) {
      const sample = this.rows[i],
        high = Math.max(...others.map((id) => sample[id]));
      if (sample[winner] < high) break;
      if (sample[winner] > high) lead = (i + 1) * step;
    }
    return { from, start: Math.max(0, lead - 180) };
  }
}
