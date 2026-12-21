import { kanji } from './rules.js?v=20261220';

const fullKanji = {
  K: '玉将',
  R: '飛車',
  B: '角行',
  G: '金将',
  S: '銀将',
  N: '桂馬',
  L: '香車',
  P: '歩兵',
  '+R': '龍王',
  '+B': '龍馬',
  '+S': '成銀',
  '+N': '成桂',
  '+L': '成香',
  '+P': 'と',
};

const file = '９８７６５４３２１',
  rank = '一二三四五六七八九';
const square = (i) => file[i % 9] + rank[Math.floor(i / 9)];
const player = (s) => (s === 1 ? '先手' : '後手');
const mark = (s) => (s === 1 ? '▲' : '△');
const name = (type, s, short = false) =>
  type === 'K' && s === 1 ? (short ? '王' : '王将') : (short ? kanji : fullKanji)[type];
function describe(st, m) {
  const t = m.drop || st.b[m.from].t;
  const code = mark(st.turn) + square(m.to) + name(t, st.turn, true) + (m.promote ? '成' : m.drop ? '打' : '');
  return { code, from: m.drop ? '持駒' : square(m.from), to: square(m.to), type: t };
}
export { square, player, mark, name, describe, file, rank };
