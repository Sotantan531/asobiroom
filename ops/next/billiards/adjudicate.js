// Rule evaluation is independent from the camera, replay, editor and UI.
export const families=[
  {kind:'line',name:'まっすぐな一打',tip:'手球、1番、ポケットを一直線に。必要以上の強打はスクラッチのもと。'},
  {kind:'cut',name:'厚みを読む',tip:'1番と穴を結んだ線上、1番の後ろに空想の球を置き、その中心を狙う。'},
  {kind:'draw',name:'バックスピン',tip:'手球の下を突く引き球。近い配置では控えめの回転でもよく戻る。'},
  {kind:'follow',name:'フォロースルー',tip:'上を突いて手球を前に送る。止めたい位置から逆算して力を加減する。'},
  {kind:'combo',name:'コンビネーション',tip:'2番から逆算。1番が2番に当たる時の位置を先に決めてから構える。'},
  {kind:'bank',name:'バンクショット',tip:'1番をクッションに当て、跳ね返りで狙う。反射の角度は速度と横回転で変わる。'},
  {kind:'kick',name:'クッション先行',tip:'先に手球をクッションへ。当てに行く場所をレールの白い目印で覚えよう。'},
  {kind:'english',name:'ひねりと反射',tip:'横の打点を30%以上ずらしてから手球をクッションへ。角度の開き方を見比べよう。'},
  {kind:'curve',name:'カーブショット',tip:'14〜33°の傾きと50%以上の横回転で2番を避ける。手球は打点をずらした側へ曲がる。'},
  {kind:'jump',name:'ジャンプショット',tip:'40°以上にキューを立てて強めに突く。2番の上を通り、着地後に1番を狙う。'},
];
export const family=kind=>families.find(c=>c.kind===kind);
export const letter=pocket=>'ABCDEF'[pocket];
export function headline(level) {
  return level.id?String(level.id).padStart(3,'0')+'　'+family(level.kind).name:'マイテーブル';
}
export function goal(level) {
  const dest=(level.kind==='combo'?2:1)+'番 → '+letter(level.pocket);
  const rule={
    line:'',cut:'',draw:'引き球で手球を円内へ',follow:'押し球で手球を円内へ',
    combo:'最初に1番',bank:'1番を反射',kick:'先に手球を反射',
    english:'横30%以上で手球を反射',curve:'横50%以上・傾き14〜33°',jump:'2番を飛び越す',
  }[level.kind];
  return [dest,rule].filter(Boolean).join(' ・ ');
}
export function description(layout) {
  const kind=layout.kind;
  const ball=kind==='combo'?2:1;
  const condition={
    draw:'手球の下を突き、青い円で止める。',follow:'手球の上を突き、青い円で止める。',
    combo:'手球から1番、1番から2番の順に当てる。',
    bank:'1番をレールで1回以上反射させる。',
    kick:'1番に触れる前に、手球をレールで反射させる。',
    english:'左右の打点を30%以上ずらし、1番より先に手球をレールで反射させる。',
    curve:'左右の打点を50%以上ずらし、傾き14〜33°で2番に触れず曲げる。',
    jump:'2番に触れずその上を通過する。',
  }[kind]||'';
  return '最初に当てる球は1番。'+ball+'番を '+letter(layout.pocket)+' に入れる。'+condition+'手球の落下、場外は失敗。';
}
export function judge(layout,shot,log,cue) {
  const {kind,zone,pocket}=layout;
  const fail=why=>({cleared:false,why});
  if(log.miss.length) return fail('球が台の外へ。傾きや強さを下げよう。');
  if(cue.pocketed)return fail('スクラッチ。手球の残る位置も考えよう。');
  if(log.timeout)return fail('時間内に球が止まりませんでした。');
  if(!log.firstHit)return fail('1番に届かず。強さと角度を見直そう。');
  if(log.firstHit!==1)return fail('最初に当たったのは'+log.firstHit+'番。1番を狙おう。');
  if(kind==='combo'&&!log.hits.some(h=>h.a+h.b===3 && h.a*h.b===2))return fail('1番を2番に当てよう。');
  if(kind==='bank'&&!log.banks.some(b=>b.side!=='jaw' && b.id===1))return fail('1番をレールで反射させよう。');
  if(['kick','english'].includes(kind)&&!log.banks.some(b=>b.side!=='jaw'&&!b.id&&!b.after))return fail('1番より先に手球をクッションへ。');
  if(kind==='english'&&Math.abs(shot.x)<29.999)return fail('左右の打点を30%以上ずらそう。');
  if(kind==='curve'&&(shot.lift<14||shot.lift>33||Math.abs(shot.x)<49.999))
    return fail('傾き14〜33°で、左右の打点を50%以上ずらそう。');
  if(kind==='jump'&&!log.jumped.includes(2))return fail('2番の真上を飛び越そう。');
  if(['jump','curve'].includes(kind)&&log.hits.some(h=>h.a===2||h.b===2))return fail('2番に触れてしまった。');
  const object=kind==='combo'?2:1;
  const pot=log.pocketed.find(e=>e.id===object);
  if(!pot)return fail(object+'番を '+letter(pocket)+' に落とそう。');
  if(pot.pocket!==pocket)return fail(letter(pot.pocket)+' にポケット。狙いは '+letter(pocket)+' 。');
  if(kind==='draw' && shot.y>=0)return fail('下の打点でバックスピンをかけよう。');
  if(kind==='follow' && shot.y<=0)return fail('上の打点で前へ押し出そう。');
  if(zone) {
    const delta=Math.hypot(cue.x-zone[0],cue.z-zone[1])-zone[2];
    if(delta>0) return fail('手球を円内へ。あと'+Math.max(.1,Math.round(delta*500)/10)+' cm');
  }
  return {cleared:true,why:'条件達成'};
}
