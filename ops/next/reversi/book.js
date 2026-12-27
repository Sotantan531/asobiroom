import { initial, move, legal, flips, counts } from '../../reversi/rules.js?v=20261220';
import { coord, sideName } from '../../reversi/motion.js?v=20261220';
import { describe, analyse } from './engine.js';
import { alphabet, lessons } from './puzzles.js';

const corners = [0, 7, 56, 63];
export const origin = () => ({ board:initial(), turn:1, i:-1, prev:0, f:[], pass:0 });
export function step(state, i) {
  const { board, turn } = state;
  if (!turn || !Number.isInteger(i) || i < 0 || i > 63) return null;
  const f = flips(board, i, turn);
  if (!f.length) return null;
  const next = move(board, { i, f }, turn);
  const side = legal(next, -turn).length ? -turn : legal(next, turn).length ? turn : 0;
  return { i, prev:turn, board:next, turn:side, pass:side === turn ? -turn : 0, f };
}
export function replay(moves) {
  if (!Array.isArray(moves) || moves.length > 60) return null;
  const line = [origin()];
  for (const i of moves) {
    const state = step(line.at(-1), i);
    if (!state) return null;
    line.push(state);
  }
  return line;
}

export function valid(record) {
  return ['cpu', 'local', 'online', 'study'].includes(record.kind) &&
    (record.kind !== 'cpu' ||
     (Number.isInteger(record.level) && record.level >= 1 && record.level <= 20 && [1,-1].includes(record.player))) &&
    Array.isArray(record.moves) && record.moves.length > 0 && !!replay(record.moves);
}
export function title(record) {
  return record.kind === 'cpu' ? 'CPU Lv.' + record.level + '・自分は' + sideName(record.player)
    : { local:'2人対戦', online:'オンライン', study:'研究譜' }[record.kind];
}
export function label(state, ply) {
  return !ply ? '初期配置' : ply + '手目　' + sideName(state.prev) + ' ' + coord(state.i) +
    (state.pass ? '・' + sideName(state.pass) + 'パス' : '');
}
export function lineText(line) {
  return line.slice(1).map((state,i) => label(state,i+1).replace('　',' ') + '　' + state.f.length + '枚返し').join('\n');
}
export function lesson(day) {
  const n = day % lessons.length;
  const state = replay([...lessons[n]].map(c => alphabet.indexOf(c))).at(-1);
  const answer = analyse(state.board, state.turn, { depth:7, ms:Infinity });
  if (!answer.solved) throw Error('Invalid lesson');
  return { n, total:lessons.length, state, answer };
}
export function proof(state, first) {
  const result = [state,step(state,first)];
  while (result.at(-1).turn) {
    const prev = result.at(-1);
    const response = analyse(prev.board, prev.turn, { depth:7, ms:Infinity, multi:false });
    result.push(step(prev,response.rows[0].i));
  }
  return result;
}
export function series(line) {
  return line.map(state => {
    const { score } = describe(state.board);
    return !state.turn ? Math.sign(score) : Math.tanh(score / 310);
  });
}
export function swings(line, values, side) {
  return line.slice(1).map((state,j) => ({
    i:j+1, side:state.prev, change:(values[j+1]-values[j])*state.prev,
  })).filter(r => !side || r.side === side)
      .sort((a,b) => a.change-b.change);
}
export function advantage(state, n) {
  if (!state.turn) {
    const [b,w] = counts(state.board);
    return b === w ? '引き分け' : (b>w ? '黒' : '白') + 'の' + Math.abs(b-w) + '石勝ち';
  }
  return Math.abs(n) <= .14 ? 'ほぼ互角' : (n>0?'黒':'白') + (Math.abs(n)>.64?'優勢':'やや有利');
}
function why(before, after, alt) {
  const replies = s => legal(s.board, -before.turn);
  const reply = replies(after), other = replies(alt);
  const exposed = reply.find(m=>corners.includes(m.i) && !other.some(x=>x.i===m.i));
  if (exposed) return coord(after.i)+'では、返せない角の'+coord(exposed.i)+'を相手に渡します。';
  if (corners.includes(alt.i)) return '角は一度取ると返されず、辺の石も守りやすくなります。';
  if (alt.pass) return '相手の置き場をなくして、続けて打てます。';
  if (reply.length>other.length) return '相手の選択肢を'+reply.length+'か所から'+other.length+'か所に絞れます。';
  const actual = describe(after.board), suggested = describe(alt.board);
  if ((suggested.stable - actual.stable) * before.turn > 0)
    return '角から同じ色が続く辺の石を、より多く確保できます。';
  if ((actual.front - suggested.front) * before.turn > 0)
    return '空きマスに接する自分の石が減り、挟まれるきっかけを抑えられます。';
  if (after.f.length > alt.f.length) return '目先の枚数を抑えて、次に相手の石を挟む準備ができます。';
  return '盤上で別の手を試し、続く相手の手と辺の形を比べてみましょう。';
}
export const margin = n => n === 0 ? '引き分け' : Math.abs(n) + '石差で' + (n>0?'勝ち':'負け');

export function review(before, after, result) {
  const recommended = result.rows[0];
  const played = result.rows.find(x=>x.i===after.i);
  if (!played || !result.depth) return '盤上で別の着手も試せます。';
  const tied = recommended.v === played.v;
  const alt = step(before,recommended.i);
  const intro = result.solved ? '終局まで読むと' : result.depth+'手読みの目安';
  if (tied) {
    const reason = result.solved ? '双方最善なら'+margin(played.margin)+'。'
      : corners.includes(after.i) ? 'この角は、もう返されません。'
      : after.pass ? '相手をパスに追い込みました。'
      : '相手の次の選択肢は'+legal(after.board,-before.turn).length+'か所です。';
    return (result.rows.length===1?'唯一の着手':'好手')+' '+coord(after.i)+'。'+intro+'。'+reason;
  }
  const gap = recommended.v-played.v;
  const headline = gap >= 62 || (result.solved && gap>=4) ? '見直し候補' : '別案';
  const comparison = result.solved
    ? coord(after.i)+'は'+margin(played.margin)+'、'+coord(recommended.i)+'なら'+margin(recommended.margin)+'。'
    : '候補は'+coord(recommended.i)+'。';
  return headline+'・'+intro+'。'+comparison+why(before,after,alt);
}

export function feedback(state, answer, i) {
  const best = answer.rows[0];
  const m = answer.rows.find(x=>x.i===i);
  const chosen = step(state,i);
  if (best.i === i) {
    const reply = legal(chosen.board,-state.turn);
    const reason = chosen.pass ? '相手はパスです。続けて打てます。' :
      corners.includes(i) ? '角を拠点に辺を固めます。' :
      '相手の応手は'+reply.length+'通り。最善の応酬を再生できます。';
    return '正解！ '+coord(i)+'なら'+margin(m.margin)+'。'+reason;
  }
  const corner = legal(chosen.board,-state.turn).find(x=>corners.includes(x.i));
  return coord(i)+'は双方最善で'+margin(m.margin)+'。'+
    (corner?'相手が角の'+coord(corner.i)+'を取れます。':'残る空きマスと最後に打つ色に注目。');
}
