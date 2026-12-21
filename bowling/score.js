// Ten-pin scoring: unresolved strike/spare bonuses remain null.
export function totals(frames) {
  const rolls = frames.flat(),
    out = [];
  let cursor = 0,
    total = 0,
    known = true;
  for (let i = 0; i < frames.length && i < 10; i++) {
    const f = frames[i];
    if (i === 9) {
      const done = f.length >= 2 && (f[0] + f[1] < 10 || f.length === 3);
      if (!done) {
        out.push(null);
        break;
      }
      total += f.reduce((a, b) => a + b, 0);
      out.push(known ? total : null);
      break;
    }
    let add = null;
    if (f[0] === 10) {
      if (rolls.length > cursor + 2) add = 10 + rolls[cursor + 1] + rolls[cursor + 2];
      cursor++;
    } else {
      if (f.length >= 2) {
        if (f[0] + f[1] === 10) {
          if (rolls.length > cursor + 2) add = 10 + rolls[cursor + 2];
        } else add = f[0] + f[1];
      }
      cursor += f.length;
    }
    if (add === null) known = false;
    else total += add;
    out.push(known ? total : null);
  }
  return out;
}
export class Scorecard {
  constructor() {
    this.frames = [[]];
    this.splits = {};
    this.done = false;
  }
  get frame() {
    return this.frames.length - 1;
  }
  get current() {
    return this.frames.at(-1);
  }
  get needsFreshRack() {
    const f = this.current;
    // After X,0 the last delivery still plays the second rack, even
    // when no pins fell. Two deliveries summing to ten need not be a spare.
    return (
      !f.length || (this.frame === 9 && (f.at(-1) === 10 || (f.length === 2 && f[0] !== 10 && f[0] + f[1] === 10)))
    );
  }
  get remaining() {
    return this.needsFreshRack
      ? 10
      : 10 - this.current.slice(this.frame === 9 && this.current[0] === 10 ? 1 : 0).reduce((a, b) => a + b, 0);
  }
  add(pins) {
    if (this.done || !Number.isInteger(pins) || pins < 0 || pins > this.remaining)
      throw Error('Invalid pin count');
    const f = this.current;
    f.push(pins);
    if (this.frame < 9) {
      if (pins === 10 || f.length === 2) this.frames.push([]);
    } else if (f.length >= 2 && (f[0] + f[1] < 10 || f.length === 3)) this.done = true;
    return this.done;
  }
  get total() {
    return (
      totals(this.frames)
        .filter((n) => n !== null)
        .at(-1) || 0
    );
  }
}
export function swipeShot(samples, width, height) {
  if (samples.length < 3 || width <= 0 || height <= 0) return null;
  const first = samples[0],
    last = samples.at(-1),
    dy = first.y - last.y;
  if (dy < height * 0.1) return null;
  // The first half gives the initial line; the bend relative to that line gives side roll.
  // Locate the same 48% mark and 120 ms release window even when
  // events are delivered in batches or arrive at uneven intervals.
  const progress = dy * 0.48;
  const i = samples.findIndex((p) => first.y - p.y >= progress);
  const a = samples[i - 1],
    b = samples[i];
  const x = a.x + ((b.x - a.x) * (first.y - progress - a.y)) / (b.y - a.y);
  const initial = (x - first.x) / progress;
  const bend = (last.x - first.x - initial * dy) / width;
  const j = samples.findIndex((p) => last.t - p.t <= 120);
  let release = samples[j];
  if (j > 0) {
    const previous = samples[j - 1];
    const t = last.t - 120;
    const f = (t - previous.t) / (release.t - previous.t);
    release = { x: previous.x + (release.x - previous.x) * f, y: previous.y + (release.y - previous.y) * f, t };
  }
  const speed = Math.hypot(last.x - release.x, last.y - release.y) / Math.max(32, last.t - release.t) / height;
  if (speed < 0.00032) return null;
  return {
    angle: Math.max(-0.11, Math.min(0.11, initial * 0.13)),
    spin: Math.max(-1, Math.min(1, bend * 5)),
    speed: Math.max(5.2, Math.min(9.6, 5 + speed * 1500)),
  };
}

export function isSplit(ids) {
  const up = new Set(ids);
  if (up.has(1) || up.size < 2) return false;
  const rows = [[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]];
  // The missing pin can lie along a diagonal too, as in the 3–10
  // and 2–7 challenges. This is a score-sheet mark only.
  for (const row of [...rows, [2, 4, 7], [2, 5, 9], [3, 5, 8], [3, 6, 10]]) {
    const occupied = row.map((id, i) => (up.has(id) ? i : -1)).filter((i) => i >= 0);
    if (occupied.length > 1 && occupied.at(-1) - occupied[0] + 1 > occupied.length) return true;
  }
  for (let r = 0; r < 3; r++)
    for (let c = 0; c <= r; c++)
      if (!up.has(rows[r][c]) && up.has(rows[r + 1][c]) && up.has(rows[r + 1][c + 1])) return true;
  return false;
}
