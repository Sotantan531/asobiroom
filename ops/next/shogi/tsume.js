import { initial, legal, inCheck } from '../../shogi/rules.js?v=20261220';
import { errorAt, root, step, stock } from './record.js';
import { lessons } from './puzzles.js';
export { lessons };

export function composition(row) {
  const st=initial();
  st.b.fill(null);
  for(const [i,s,t] of row.board) st.b[i]={s,t};
  st.h[0][row.hand]=1;
  // Official tsume convention: all remaining non-kings are held by Gote.
  const {K,...remaining}=stock(st);
  st.h[1]=remaining;
  const err=errorAt(st);
  if(K||err||inCheck(st.b,1))throw Error('Invalid puzzle '+err);
  return st;
}
export function lessonPath(row) {
  const line=[root(composition(row))];
  for(const raw of row.path){
    const st=line.at(-1).st;
    const m=legal(st).find(q=>
      q.to===Number(raw.slice(2,4))&&q.promote===(raw[4]==='+')&&
      (raw[1]==='*'?q.drop===raw[0]:q.from===Number(raw.slice(0,2))));
    if(!m)throw Error('Invalid solution '+raw);
    line.push(step(st,m));
  }
  return line;
}
export function lessonReason(st,m) {
  const {st:after,check}=step(st,m);
  if(!check)return '王手が続きません。相手の玉に直接利かせる手を探しましょう。';
  const defences=legal(after);
  const capture=defences.some(r=>r.to===m.to);
  if(capture)return '王手した駒を取られてしまいます。玉の逃げ場と味方の利きを確認しましょう。';
  if(defences.some(r=>r.drop))return '持駒で合駒ができます。相手の玉に近い王手も考えましょう。';
  return 'その王手では詰みが延びるか、玉が逃げられます。別の王手を探しましょう。';
}
