// Compact sentinel board. Search owns every array it writes. No game state,
// network, shared caches, or storage are needed in the analysis worker.
const cells = Array.from({ length: 64 }, (_, i) => 11 + 10 * (i >> 3) + (i & 7));
const cellId = new Uint8Array(100);
cells.forEach((p, i) => { cellId[p] = i; });
const ray = [-11, -10, -9, -1, 1, 9, 10, 11];
const cornerFor = new Int8Array(100);
const weight = new Int8Array(100);
const quadrant = new Int8Array(100);
const octant = [110, -29, 16, 5, -50, -5, -4, 7, 1, 0];
for (const p of cells) {
  const r = Math.floor(p / 10), c = p % 10;
  cornerFor[p] = (r < 5 ? 10 : 80) + (c < 5 ? 1 : 8);
  quadrant[p] = 1 << ((r > 4 ? 2 : 0) + (c > 4 ? 1 : 0));
  const a = Math.min(r - 1, 8 - r), b = Math.min(c - 1, 8 - c);
  weight[p] = octant[[0, 4, 7, 9][Math.min(a, b)] + Math.max(a, b) - Math.min(a, b)];
}

function encode(board) {
  const b = new Int8Array(100).fill(2);
  for (let i = 0; i < 64; i++) b[cells[i]] = board[i];
  return b;
}

function can(b, p, s) {
  for (let k = 0; k < 8; k++) {
    const step = ray[k];
    let v = p + step;
    if (b[v] !== -s) continue;
    do { v += step; } while (b[v] === -s);
    if (b[v] === s) return true;
  }
  return false;
}

// One reusable flip buffer for each ply. Include every direction in which
// the local rules would flip an opponent, including the final edge square.
function make(b, p, s, buffer) {
  let n = 0;
  b[p] = s;
  for (let k = 0; k < 8; k++) {
    const step = ray[k];
    let v = p + step;
    if (b[v] !== -s) continue;
    do { v += step; } while (b[v] === -s);
    if (b[v] !== s) continue;
    for (v -= step; v !== p; v -= step) {
      b[v] = s;
      buffer[n++] = v;
    }
  }
  return n;
}

function unmake(b, p, s, buffer, n) {
  b[p] = 0;
  for (let k = 0; k < n; k++) b[buffer[k]] = -s;
}

// Permanent edge stones connected to an occupied corner. Count a complete
// edge only once. A filled corner also removes the former X/C-square risk.
function edges(b) {
  let net = 0;
  for (const [start, end, step] of edgeLines) {
    let i = start + step;
    if (b[start]) {
      net += b[start];
      while (i < end && b[i] === b[start]) { net += b[start]; i += step; }
    }
    if (b[end]) {
      for (let j = end - step; j >= i && b[j] === b[end]; j -= step) net += b[end];
    }
  }
  // The left/top edges start at the same corner. Normalize that contribution.
  return net + b[88] - b[11];
}
const edgeLines = [[11, 18, 1], [81, 88, 1], [11, 81, 10], [18, 88, 10]];
const win = 10000;
function terminal(diff) {
  return Math.sign(diff) * win + diff;
}
function value(b, empty, diff, report) {
  let position = 0, front = 0, black = 0, white = 0;
  let potential = 0, cornerThreat = 0, owned = 0;
  for (let k = 0; k < 64; k++) {
    const p = cells[k], s = b[p];
    if (s) {
      let w = weight[p];
      if (w < -10 && b[cornerFor[p]]) w = 4;
      if (w === 110) owned += s;
      position += w * s;
      for (let d = 0; d < 8; d++) {
        if (!b[p + ray[d]]) { front += s; break; }
      }
    } else {
      const x = +can(b, p, 1), y = +can(b, p, -1);
      black += x;
      white += y;
      if (p === cornerFor[p]) cornerThreat += x - y;
      let adj = 0;
      for (let d = 0; d < 8 && adj !== 3; d++) {
        const a = b[p + ray[d]];
        if (a === -1) adj |= 1;
        if (a === 1) adj |= 2;
      }
      if (adj !== 3 && adj) potential += adj === 1 ? 1 : -1;
    }
  }
  const stable = edges(b);
  if (report) Object.assign(report, { black, white, stable, front, owned, cornerThreat });
  if (!black && !white) return terminal(diff);
  const mobility = (black - white) * (empty < 12 ? 10 : 16);
  const pressure = potential * 5 - front * 5 + mobility + cornerThreat * 66;
  const stones = diff * (empty <= 7 ? 22 : empty < 12 ? 8 : empty < 20 ? 2 : 0);
  return position + pressure + stable * (empty < 14 ? 31 : 23) + stones;
}

export function describe(board) {
  const empty = board.filter(x => !x).length;
  const diff = board.reduce((a, b) => a + b, 0);
  const report = { empty, diff };
  report.score = value(encode(board), empty, diff, report);
  return report;
}

const limit = Symbol('budget');
const infinity = 20000;
const lower = 1, upper = -1, exact = 0;

// Iterative deepening with fail-soft alpha-beta, hash ordering, parity
// ordering, and principal variation search. A timeout discards the partial
// iteration. A key is the entire board plus turn, never a lossy hash.
export function analyse(board, side, { depth = 5, ms = 160, multi = true, maxNodes = 600000 } = {}) {
  const deadline = performance.now() + ms;
  const b = encode(board);
  const vacancies = cells.filter(p => !b[p]);
  const span = Math.min(vacancies.length, Math.max(1, depth));
  const baseDiff = board.reduce((a, v) => a + v, 0);
  const table = new Map();
  const stack = Array.from({length: span + 1}, () => ({
    flips: new Uint8Array(64),
    order: new Int16Array(64),
    picks: new Uint8Array(64),
  }));
  const root = vacancies.filter(p => can(b, p, side));
  let nodes = 0;
  const parity = vacancies.reduce((mask, p) => mask ^ quadrant[p], 0);

  function minimax(s, ply, d, alpha, beta, passed, diff, odds) {
    if (++nodes > maxNodes || ((nodes & 127) === 0 && performance.now() > deadline)) throw limit;
    const empty = vacancies.length - ply;
    if (!empty) return terminal(s * diff);
    if (!d) return s * value(b, empty, diff);
    const start = alpha;
    // String comparison is exact also for the opponent's -1 (0xffff).
    const key = d >= 3 ? String.fromCharCode(s, ...b) : '';
    const prior = key && table.get(key);
    if (prior && prior.d >= d && (prior.bound === exact ||
        (prior.bound === lower && prior.v >= beta) || (prior.bound === upper && prior.v <= alpha)))
      return prior.v;
    const { flips, picks, order } = stack[ply];
    let count = 0;
    for (let k = 0; k < vacancies.length; k++) {
      const p = vacancies[k];
      if (b[p] || !can(b, p, s)) continue;
      let w = weight[p];
      if (w < -10 && b[cornerFor[p]]) w = 8;
      if (empty <= 14 && (odds & quadrant[p])) w += 32;
      if (prior && prior.at === p) w += 2000;
      let j = count++;
      while (j && order[j - 1] < w) {
        order[j] = order[j - 1];
        picks[j] = picks[j - 1];
        j--;
      }
      order[j] = w;
      picks[j] = p;
    }
    if (!count) {
      if (passed) return terminal(s * diff);
      return -minimax(-s, ply, d, -beta, -alpha, true, diff, odds);
    }
    let best = -infinity, at = 0;
    for (let i = 0; i < count; i++) {
      const p = picks[i], n = make(b, p, s, flips);
      const next = diff + s * (1 + 2 * n), rest = odds ^ quadrant[p];
      let v = -minimax(-s, ply + 1, d - 1, i ? -alpha - 1 : -beta, -alpha, false, next, rest);
      if (i && v > alpha && v < beta)
        v = -minimax(-s, ply + 1, d - 1, -beta, -alpha, false, next, rest);
      unmake(b, p, s, flips, n);
      if (v > best) { best = v; at = p; }
      alpha = Math.max(best, alpha);
      if (alpha >= beta) break;
    }
    if (key && table.size < 16384)
      table.set(key, { d, v: best, at, bound: best <= start ? upper : best >= beta ? lower : exact });
    return best;
  }

  let done = 0, result = root.map(p => ({ p, v: weight[p] }));
  for (let d = 1; d <= span && root.length; d++) {
    let alpha = -infinity;
    const next = [];
    try {
      for (const { p } of result) {
        const buf = stack[0].flips;
        const n = make(b, p, side, buf);
        const diff = baseDiff + side * (1 + 2 * n);
        const v = -minimax(-side, 1, d - 1, -infinity, multi ? infinity : -alpha, false, diff, parity ^ quadrant[p]);
        unmake(b, p, side, buf, n);
        next.push({ p, v });
        alpha = Math.max(v, alpha);
      }
    } catch (error) {
      if (error !== limit) throw error;
      break;
    }
    result = next.sort((a, b) => b.v - a.v);
    done = d;
    if (performance.now() > deadline) break;
  }
  const solved = done === vacancies.length && !!root.length;
  const rows = (multi ? result : result.slice(0, 1)).map(({ p, v }) => ({
    i: cellId[p], v, margin: solved ? v - Math.sign(v) * win : null,
  }));
  return { rows, depth: done, solved, nodes };
}

// Preserve the existing entry and intermediate levels. High levels use the
// original per-level time allowance, with longer exact endgame targets.
export function strongest(board, turn, level, ms) {
  const empty = board.filter(x => !x).length;
  const depth = empty <= level - 6 ? empty : level - 10;
  return analyse(board, turn, { depth, ms, multi: false }).rows[0]?.i;
}
