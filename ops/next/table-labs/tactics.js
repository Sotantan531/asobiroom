import {tactics} from './tactic-book.js';

const ids={
  checkers:'checkers','kingdom-wars':'kingdom','diamond-game':'diamond','marble-push':'marble',
  'labyrinth-duel':'labyrinth','gravity-balance':'gravity'
};
export function tasks(slug,game) {
  const key=ids[slug];
  return tactics[key].map((item,i)=>{
    const {proof,moves,norm,off,gain}=item;
    const init=()=>moves.reduce((p,q)=>game.play(p,q),game.initial());
    const num=(i+1)+'　';
    let title,note,target,retry;
    switch(key){
      case 'checkers':
        title=proof.length+'連続取り';
        note='取りは必須です。1回の手番で'+proof.length+'枚すべてを同じ駒で取りましょう。';
        retry=(p,q,t)=>t.king?'キングになると連続取りが止まります。別の駒の取りも確認。':
          t.chain>=0?'この後の取りが足りません。初手と着地後の進む向きを確認しましょう。':
          'そこでは連続取りが止まります。次も跳べる位置を探しましょう。';
        break;
      case 'kingdom':
        title=proof.length===1?'次の一撃':'2回の攻撃';
        note=proof.length===1?'この手で敵の城を取ります。跳び越しと砲の射程を確認しましょう。':
          '相手がどう応じても、次の自分の手で城が取れる一手を探しましょう。';
        retry=(p,q,t)=>game.actions(t).some(([,j])=>Math.abs(t.b[j])===4)
          ?'先にこちらの城を取られます。相手の攻撃を止める手が必要です。':'相手に守る余地があります。複数の攻め筋を調べましょう。';
        break;
      case 'diamond':
        target=proof.at(-1)[1];
        title=proof.length+'回で到着';
        note=game.notation(proof[0][0]).replace(/^(.)/,'$1行')+'番の駒を'+proof.length+'回連続で跳ばせ、金の輪（'+game.notation(target)+'）へ。番号は左から数えます。';
        retry=(p,q,t)=>q[1]===game.end?'終了する前に金の輪まで跳び切りましょう。':
          !t.jump?'隣への移動では手番が終わります。必ず駒を一つ跳び越します。':'そこからは金の輪に間に合いません。次の足場を見て選びましょう。';
        break;
      case 'marble':
        title=off?'盤外へ押し出す':'3対2';
        note=off?'先頭の駒を選び、相手の駒を1個盤外へ押し出しましょう。':
          '味方3個が並んだ列の先頭を選び、相手2個を同時に動かしましょう。';
        retry=(p,q,t)=>t.opp.length?t.own.length+'対'+t.opp.length+'です。他の向きでも押せるか調べましょう。':
          'これは単独の移動です。相手と隣接した先頭の味方を選びます。';
        break;
      case 'labyrinth':
        title='相手を＋'+gain+'歩';
        note='壁を1枚。自分の道は延ばさず、相手の最短距離だけ'+gain+'歩延ばします。駒を除いた歩数で比較します。';
        retry=(p,q,t)=>q<81?'下の選択欄で横か縦の壁に切り替えましょう。':
          '自分は＋'+(t.length[p.turn]-p.length[p.turn])+'歩、相手は＋'+(t.length[t.turn]-p.length[t.turn])+'歩。壁の端の抜け道を確認。';
        break;
      case 'gravity':
        title=norm?'限界ぴったり':'水平に戻す';
        note=norm?'重さと置く場所を選び、負荷をちょうど15にしましょう。15を超えると失敗です。':
          '重さと置く場所を選び、負荷を0に。手前・奥と左右の力を打ち消しましょう。';
        retry=(p,q,t)=>'横方向は'+(t.x>0?'右':'左')+Math.abs(t.x)+'、奥行きは'+(t.z>0?'手前':'奥')+
          Math.abs(t.z)+'。負荷は'+t.norm.toFixed(2)+'になります。';
        break;
    }
    return {title:num+title,note,proof,init,retry,target,strict:true};
  });
}
