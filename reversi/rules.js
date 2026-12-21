// Black is +1 and moves first. The online protocol instead uses seat 0.
// Keep search parameters and the game rules identical in both JS threads.
const dirs = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
  at = (r, c) => r * 8 + c,
  inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
function initial() {
  let b = Array(64).fill(0);
  b[27] = -1;
  b[28] = 1;
  b[35] = 1;
  b[36] = -1;
  return b;
}
function flips(b, i, s) {
  if (b[i] !== 0) return [];
  let r = i >> 3,
    c = i % 8,
    out = [];
  for (const [dr, dc] of dirs) {
    let rr = r + dr,
      cc = c + dc,
      line = [];
    while (inside(rr, cc) && b[at(rr, cc)] === -s) {
      line.push(at(rr, cc));
      rr += dr;
      cc += dc;
    }
    if (line.length && inside(rr, cc) && b[at(rr, cc)] === s) out.push(...line);
  }
  return out;
}
function legal(b, s) {
  const a = [];
  for (let i = 0; i < 64; i++)
    if (b[i] === 0) {
      let f = flips(b, i, s);
      if (f.length) a.push({ i, f });
    }
  return a;
}
function move(b, m, s) {
  let a = b.slice();
  a[m.i] = s;
  for (const j of m.f) a[j] = s;
  return a;
}
function counts(b) {
  return [b.filter((x) => x === 1).length, b.filter((x) => x === -1).length];
}
const weights = [
  120, -30, 18, 8, 8, 18, -30, 120, -30, -55, -4, -4, -4, -4, -55, -30, 18, -4, 6, 2, 2, 6, -4, 18, 8, -4, 2, 1, 1,
  2, -4, 8, 8, -4, 2, 1, 1, 2, -4, 8, 18, -4, 6, 2, 2, 6, -4, 18, -30, -55, -4, -4, -4, -4, -55, -30, 120, -30, 18,
  8, 8, 18, -30, 120,
];
const levels = Array.from({ length: 20 }, (_, i) => ({
  level: i + 1,
  depth: i < 5 ? 1 : i < 9 ? 2 : i < 12 ? 3 : i < 15 ? 4 : i < 17 ? 5 : i === 17 ? 6 : i === 18 ? 7 : 9,
  noise: [0, 180, 135, 100, 70, 48, 35, 25, 18, 13, 9, 6, 4, 2.5, 1.5, 0.8, 0.4, 0.15, 0, 0][i],
  budget: [0, 0, 0, 0, 0, 15, 22, 30, 42, 55, 68, 85, 105, 125, 150, 180, 215, 260, 320, 420][i],
}));
function profile(level) {
  return levels[Math.max(0, Math.min(19, (Number(level) || 10) - 1))];
}
function levelLabel(n) {
  return n <= 4 ? '入門' : n <= 8 ? '初級' : n <= 12 ? '中級' : n <= 16 ? '上級' : n <= 19 ? '達人' : '最高難度';
}
function evaluate(b, s) {
  const [black, white] = counts(b),
    diff = (black - white) * s,
    empty = 64 - black - white;
  let position = 0,
    front = 0,
    stable = 0;
  const secured = new Set();
  for (const [corner, dr, dc] of [
    [0, 1, 1],
    [7, 1, -1],
    [56, -1, 1],
    [63, -1, -1],
  ]) {
    const v = b[corner];
    if (!v) continue;
    let r = corner >> 3,
      c = corner % 8;
    for (let i = 0; i < 8 && b[at(r + dr * i, c)] === v; i++) secured.add(at(r + dr * i, c));
    for (let i = 0; i < 8 && b[at(r, c + dc * i)] === v; i++) secured.add(at(r, c + dc * i));
  }
  for (const i of secured) stable += b[i] * s;
  for (let i = 0; i < 64; i++) {
    let w = weights[i];
    if (w < -10) {
      const r = i >> 3,
        c = i % 8,
        corner = at(r < 4 ? 0 : 7, c < 4 ? 0 : 7);
      if (b[corner] === b[i] && b[i]) w = 8;
    }
    position += w * b[i] * s;
    if (
      b[i] &&
      dirs.some(([dr, dc]) => inside((i >> 3) + dr, (i % 8) + dc) && !b[at((i >> 3) + dr, (i % 8) + dc)])
    )
      front += b[i] * s;
  }
  let a = legal(b, s).length,
    o = legal(b, -s).length;
  if (!a && !o) return diff === 0 ? 0 : Math.sign(diff) * 100000 + diff * 100;
  return (
    position +
    (a - o) * (empty > 15 ? 15 : 8) -
    front * 4 +
    stable * 24 +
    diff * (empty < 12 ? 12 : empty < 22 ? 3 : 0.15)
  );
}
const SEARCH_LIMIT = Symbol('limit');
function search(b, s, depth, alpha, beta, ctx) {
  if (++ctx.nodes > ctx.maxNodes || ((ctx.nodes & 31) === 0 && performance.now() > ctx.deadline))
    throw SEARCH_LIMIT;
  let a = legal(b, s);
  if (!a.length) {
    if (!legal(b, -s).length) return evaluate(b, s);
    return -search(b, -s, depth, -beta, -alpha, ctx);
  }
  if (depth <= 0) return evaluate(b, s);
  a.sort((x, y) => weights[y.i] - weights[x.i]);
  let best = -Infinity;
  for (const q of a) {
    const v = -search(move(b, q, s), -s, depth - 1, -beta, -alpha, ctx);
    best = Math.max(best, v);
    alpha = Math.max(alpha, v);
    if (alpha >= beta) break;
  }
  return best;
}
function choose(b, s, level) {
  let a = legal(b, s);
  if (!a.length) return null;
  const p = profile(level);
  if (p.level === 1) return a[Math.floor(Math.random() * a.length)];
  const empty = b.filter((x) => !x).length;
  let scored = a.map((q) => ({ q, v: evaluate(move(b, q, s), s), noise: (Math.random() * 2 - 1) * p.noise }));
  let depth = p.depth;
  if (p.level >= 15 && empty <= 12) depth = Math.min(empty, depth + 2);
  if (p.level === 20 && empty <= 12) depth = empty;
  const ctx = {
    nodes: 0,
    maxNodes: Math.max(160, Math.round(p.budget * 70)),
    deadline: performance.now() + p.budget,
  };
  for (let d = 2; d <= depth; d++) {
    try {
      const next = [];
      for (const row of [...scored].sort((x, y) => y.v - x.v)) {
        let v = -search(move(b, row.q, s), -s, d - 1, -Infinity, Infinity, ctx);
        next.push({ ...row, v });
      }
      scored = next;
    } catch (e) {
      if (e !== SEARCH_LIMIT) throw e;
      break;
    }
  }
  scored.sort((x, y) => y.v + y.noise - (x.v + x.noise));
  return scored[0].q;
}

export { initial, flips, legal, move, counts, levelLabel, profile, choose };
