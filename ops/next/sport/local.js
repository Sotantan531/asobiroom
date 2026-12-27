// Authenticated DEV only. Leave any legacy pending records intact. No
// storage event, automatic publish or background retry is registered.
export function addPublishControl(input){
  if(!input)return;
  const label=input.closest('label');
  if(label)label.textContent='月間リーグには結果画面から任意で参加できます。';
}
export function entry(options){
  const league=window.AsobiNext;
  if(league?.game!==options.game)throw Error('種目を確認してください。');
  return league.league(options);
}
export function bowlingGate(card){
  return entry({game:'bowling',mode:'standard',label:'ボウリング・13 lb ／ ハウス・補助なし',
    score:card?.total,unit:'点',proof:card?.frames.map(f=>[...f]),
    proofLabel:'全10フレームの倒した本数を照合します。投球履歴はサーバーに保存しません。'});
}
export function battingGate(mode,entryData){
  const proof=entryData?.shots.map(s=>[['normal','silver','gold','diamond'].indexOf(s.rarity),s.distance,s.bases]);
  return entry({game:'homerun-impact',mode,label:'ホームラン・'+(mode==='hard'?'ハード':'ノーマル'),
    score:entryData?.score,unit:'pt',proof,proofLabel:'10球の種類、飛距離、塁打数を照合します。打球履歴はサーバーに保存しません。'});
}
