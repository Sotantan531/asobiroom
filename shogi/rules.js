// Sente is +1. Positive row indices advance towards the bottom of the
// recorded position, independent of the player's seat and camera.
const inside = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9,
  idx = (r, c) => r * 9 + c,
  rc = (i) => [Math.floor(i / 9), i % 9],
  types = ['R', 'B', 'G', 'S', 'N', 'L', 'P'],
  kanji = {
    K: '玉',
    R: '飛',
    B: '角',
    G: '金',
    S: '銀',
    N: '桂',
    L: '香',
    P: '歩',
    '+R': '龍',
    '+B': '馬',
    '+S': '全',
    '+N': '圭',
    '+L': '杏',
    '+P': 'と',
  },
  value = {
    K: 20000,
    R: 1000,
    B: 900,
    G: 590,
    S: 510,
    N: 340,
    L: 280,
    P: 100,
    '+R': 1430,
    '+B': 1320,
    '+S': 600,
    '+N': 600,
    '+L': 600,
    '+P': 610,
  },
  base = (t) => t.replace('+', ''),
  signIndex = (s) => (s === 1 ? 0 : 1),
  promotable = (t) => ['R', 'B', 'S', 'N', 'L', 'P'].includes(t);
function initial() {
  const b = Array(81).fill(null),
    h = [{}, {}];
  for (const s of [1, -1]) {
    let row = s === 1 ? 8 : 0;
    ['L', 'N', 'S', 'G', 'K', 'G', 'S', 'N', 'L'].forEach((t, c) => (b[idx(row, c)] = { t, s }));
    b[idx(s === 1 ? 7 : 1, s === 1 ? 1 : 7)] = { t: 'B', s };
    b[idx(s === 1 ? 7 : 1, s === 1 ? 7 : 1)] = { t: 'R', s };
    for (let c = 0; c < 9; c++) b[idx(s === 1 ? 6 : 2, c)] = { t: 'P', s };
    for (const t of types) h[signIndex(s)][t] = 0;
  }
  return { b, h, turn: 1 };
}
const stepsGold = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, 0],
  ],
  stepsKing = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
  straight = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ],
  diagonal = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
function destinations(b, from) {
  const p = b[from];
  if (!p) return [];
  const [r, c] = rc(from),
    s = p.s;
  let out = [];
  function scan(arr, slide = false) {
    for (const [dr, dc] of arr) {
      let rr = r + dr * s,
        cc = c + dc * s;
      while (inside(rr, cc)) {
        let j = idx(rr, cc),
          q = b[j];
        if (q?.s === s) break;
        out.push(j);
        if (q || !slide) break;
        rr += dr * s;
        cc += dc * s;
      }
    }
  }
  switch (p.t) {
    case 'K':
      scan(stepsKing);
      break;
    case 'G':
    case '+S':
    case '+N':
    case '+L':
    case '+P':
      scan(stepsGold);
      break;
    case 'S':
      scan([
        [-1, -1],
        [-1, 0],
        [-1, 1],
        [1, -1],
        [1, 1],
      ]);
      break;
    case 'N':
      scan([
        [-2, -1],
        [-2, 1],
      ]);
      break;
    case 'L':
      scan([[-1, 0]], true);
      break;
    case 'P':
      scan([[-1, 0]]);
      break;
    case 'R':
      scan(straight, true);
      break;
    case 'B':
      scan(diagonal, true);
      break;
    case '+R':
      scan(straight, true);
      scan(diagonal);
      break;
    case '+B':
      scan(diagonal, true);
      scan(straight);
      break;
  }
  return out;
}
function inCheck(b, s) {
  const k = b.findIndex((p) => p?.s === s && p.t === 'K');
  if (k < 0) return true;
  for (let i = 0; i < 81; i++) if (b[i]?.s === -s && destinations(b, i).includes(k)) return true;
  return false;
}
const zone = (r, s) => (s === 1 ? r <= 2 : r >= 6);
function forced(t, r, s) {
  return ((t === 'P' || t === 'L') && (s === 1 ? r === 0 : r === 8)) || (t === 'N' && (s === 1 ? r <= 1 : r >= 7));
}
function apply(st, m) {
  let b = st.b.slice(),
    h = st.h.map((a) => ({ ...a })),
    s = st.turn;
  if (m.drop) {
    h[signIndex(s)][m.drop]--;
    b[m.to] = { t: m.drop, s };
  } else {
    let p = b[m.from],
      q = b[m.to];
    if (q) h[signIndex(s)][base(q.t)]++;
    b[m.from] = null;
    b[m.to] = { t: m.promote ? '+' + p.t : p.t, s };
  }
  return { b, h, turn: -s };
}
function legal(st, checkPawnMate = true, early = false) {
  const { b, h, turn: s } = st,
    out = [];
  function add(m) {
    let next = apply(st, m);
    if (inCheck(next.b, s)) return false;
    if (checkPawnMate && m.drop === 'P' && inCheck(next.b, -s) && !legal(next, false, true).length) return false;
    out.push(m);
    return early;
  }
  for (let from = 0; from < 81; from++) {
    const p = b[from];
    if (p?.s !== s) continue;
    for (const to of destinations(b, from)) {
      if (b[to]?.t === 'K') continue;
      const can = promotable(p.t) && (zone(rc(from)[0], s) || zone(rc(to)[0], s)),
        must = forced(p.t, rc(to)[0], s);
      if (!must && add({ from, to, promote: false })) return out;
      if (can && add({ from, to, promote: true })) return out;
    }
  }
  for (const t of types) {
    if (!h[signIndex(s)][t]) continue;
    for (let to = 0; to < 81; to++) {
      if (b[to]) continue;
      let [r, c] = rc(to);
      if (forced(t, r, s)) continue;
      if (t === 'P' && b.some((p, i) => p?.t === 'P' && p.s === s && i % 9 === c)) continue;
      if (add({ drop: t, to, promote: false })) return out;
    }
  }
  return out;
}
function signature(st) {
  return (
    st.turn +
    '|' +
    st.b.map((p) => (p ? p.s + ':' + p.t : '_')).join(',') +
    '|' +
    st.h.map((h) => types.map((t) => h[t]).join(',')).join('|')
  );
}
function repetition(states) {
  let key = signature(states.at(-1).st),
    hits = [];
  for (let i = 0; i < states.length; i++) if (signature(states[i].st) === key) hits.push(i);
  if (hits.length < 4) return null;
  let start = hits.at(-4);
  for (const s of [1, -1]) {
    let a = states.slice(start + 1).filter((x) => x.mover === s);
    if (a.length && a.every((x) => x.check)) return { winner: -s, reason: '連続王手の千日手' };
  }
  return { winner: 0, reason: '千日手（同一局面4回）' };
}
const cpuProfiles = Array.from({ length: 20 }, (_, i) => ({
  n: i + 1,
  depth: i < 5 ? 1 : i < 12 ? 2 : i < 17 ? 3 : 4,
  noise: [0, 390, 300, 230, 170, 120, 90, 68, 48, 35, 25, 18, 12, 8, 5, 3, 1, 0, 0, 0][i],
  budget: i < 5 ? 0 : 45 + (i - 5) * 27,
  width: i < 5 ? 8 : Math.min(30, 9 + i),
}));
const levelName = (n) =>
  n <= 4 ? '入門' : n <= 8 ? '初級' : n <= 12 ? '中級' : n <= 16 ? '上級' : n <= 19 ? '達人' : '最高難度';
function evalPos(st, side) {
  let n = 0;
  const kings = [1, -1].map((s) => st.b.findIndex((p) => p?.s === s && p.t === 'K'));
  for (let i = 0; i < 81; i++) {
    let p = st.b[i];
    if (!p) continue;
    let [r, c] = rc(i),
      progress = p.s === 1 ? 8 - r : r,
      bonus = 0;
    if (p.t !== 'K') {
      bonus = progress * (p.t === 'P' ? 7 : 3) + (4 - Math.abs(c - 4)) * 4;
      const [kr, kc] = rc(kings[signIndex(p.s)]);
      if (['G', 'S'].includes(p.t) && Math.max(Math.abs(r - kr), Math.abs(c - kc)) <= 2) bonus += 35;
      if (p.t === 'R' || p.t === 'B' || p.t === '+R' || p.t === '+B') bonus += destinations(st.b, i).length * 5;
    } else {
      bonus = (p.s === 1 ? r : 8 - r) * 8;
    }
    n += p.s * side * (value[p.t] + bonus);
  }
  for (const s of [1, -1]) for (const t of types) n += s * side * st.h[signIndex(s)][t] * value[t] * 0.98;
  if (inCheck(st.b, -side)) n += 42;
  if (inCheck(st.b, side)) n -= 42;
  return n;
}
function order(st, m) {
  return (
    (st.b[m.to] ? value[st.b[m.to].t] * 5 - (m.from == null ? 0 : value[st.b[m.from].t] * 0.12) : 0) +
    (m.promote ? 320 : 0) -
    (m.drop ? 15 : 0)
  );
}
const LIMIT = Symbol('search limit');
function negamax(st, d, a, b, ctx, ply) {
  if (++ctx.nodes > ctx.max || performance.now() > ctx.end) throw LIMIT;
  if (d === 0) {
    if (inCheck(st.b, st.turn) && !legal(st, true, true).length) return -100000 + ply;
    return evalPos(st, st.turn);
  }
  const ms = legal(st);
  if (!ms.length) return -100000 + ply;
  ms.sort((x, y) => order(st, y) - order(st, x));
  let best = -Infinity;
  for (const m of ms) {
    const v = -negamax(apply(st, m), d - 1, -b, -a, ctx, ply + 1);
    best = Math.max(best, v);
    a = Math.max(a, v);
    if (a >= b) break;
  }
  return best;
}
function cpuChoose(st, level) {
  const ms = legal(st);
  if (!ms.length) return null;
  const p = cpuProfiles[Math.max(0, Math.min(19, (Number(level) || 10) - 1))];
  if (p.n === 1) return ms[Math.floor(Math.random() * ms.length)];
  const s = st.turn;
  let scored = ms
    .map((m) => ({ m, v: evalPos(apply(st, m), s), noise: (Math.random() * 2 - 1) * p.noise }))
    .sort((a, b) => b.v - a.v);
  let candidates = scored.slice(0, p.width);
  const ctx = { nodes: 0, max: Math.max(200, p.budget * 15), end: performance.now() + p.budget };
  for (let d = 2; d <= p.depth; d++) {
    try {
      let next = [];
      for (const row of candidates) {
        const v = -negamax(apply(st, row.m), d - 1, -Infinity, Infinity, ctx, 1);
        next.push({ ...row, v });
      }
      candidates = next.sort((a, b) => b.v - a.v);
    } catch (e) {
      if (e !== LIMIT) throw e;
      break;
    }
  }
  return candidates.sort((a, b) => b.v + b.noise - (a.v + a.noise))[0].m;
}

export {
  initial,
  legal,
  apply,
  signature,
  repetition,
  inCheck,
  destinations,
  cpuChoose,
  cpuProfiles,
  kanji,
  base,
  types,
  idx,
  rc,
  signIndex,
  forced,
  zone,
  levelName,
};
