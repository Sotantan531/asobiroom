import {paths} from './dice-paths.js';

export function die(){
  const u=new Uint8Array(1);
  do crypto.getRandomValues(u);while(u[0]>=252);
  return 1+u[0]%6;
}
// The RNG owns the outcome. Rotate each precomputed rigid-body throw by
// a symmetry of the cube so the settled physical face has that many pips.
export function toss({T,body,j,n,variation,spin,tween,impact}){
  const path=paths[(variation*7+j*5+n*3)%paths.length];
  const {keys,hit,axis}=path;
  const end=keys.length-1;
  const frame=q=>new T.Quaternion(...q.slice(3).map(x=>x*.0001)).normalize();
  const fix=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...axis));
  const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),j?0:Math.PI);
  const at=i=>frame(keys[i]).multiply(fix).premultiply(turn);
  const moving=spin?keys.map((_,i)=>at(i)):null;
  const sample=t=>{
    const k=t*end,i=Math.floor(k),f=k-i,h=Math.min(end,i+1);
    const p=keys[i],q=keys[h],s=j?1:-1;
    body.position.set(s*(p[0]+(q[0]-p[0])*f)*.0001,(p[1]+(q[1]-p[1])*f)*.0001,s*(p[2]+(q[2]-p[2])*f)*.0001);
    if(moving)body.quaternion.copy(moving[i]).slerp(moving[h],f);
    else body.quaternion.copy(at(end));
  };
  if(spin){
    body.userData.movingFrame=true;
    const duration=Math.min(910,Math.round(end*24.5));
    impact([j?2.5:-2.5,.41,0],{kind:'tap',delay:Math.round(duration*hit/end),amount:n});
    tween(duration,sample);
  }else sample(1);
}

export const openings=[
  ['3・1　5ポイントを作る',[[0,3,1],[1,7,4,3],[1,5,4,1]],[
    '白は数字が小さい方へ進みます。2個の駒で同じ地点を守りましょう。',
    '3と1の出目。8から3つ、6から1つ進むと、同じ5に届きます。',
    '先に8の駒を5へ。ここで1個では相手にヒットされます。',
    '6の駒を重ねて5を防御。相手がバーから戻るときもここに着地できません。']],
  ['6・1　連続した壁',[[0,6,1],[1,12,6,6],[1,7,6,1]],[
    '自陣のすぐ外、7ポイントを固めます。',
    '6を大きく使うと、遠くの13から7まで一気に進めます。',
    '7に1個。次は隣の8から仲間を呼びます。',
    '6・7・8に連続して駒が2個以上あり、相手の着地先を減らせます。']],
  ['4・2　内側を閉じる',[[0,4,2],[1,7,3,4],[1,5,3,2]],[
    '自陣の4ポイントを作ります。','8と6の二つの山から同じ場所を狙えます。',
    '8から4へ。次の狙いは2を使ってこの駒を守ること。','6からも4へ。相手の侵入先を一つ閉じました。']],
  ['5・3　奥の拠点',[[0,5,3],[1,7,2,5],[1,5,2,3]],[
    '強い拠点は相手の進行を妨げます。','5と3。長い方を先に使ってみましょう。',
    '8から3に進めました。','6から3に重ねて安定。5ポイントを開けている点も確認しましょう。']],
  ['6・5　後方から脱出',[[0,6,5],[1,23,17,6],[1,17,12,5]],[
    '後方の24にある2個の駒に注目。','合計11。1個の駒に2回使えば13まで届きます。',
    '24から18へ。1回進むごとに着地点が合法である必要があります。','13の味方に合流。残りの24の駒が孤立した点には注意しましょう。']],
  ['6・6　4回の使い方',[[0,6,6],[1,23,17,6],[1,23,17,6],[1,12,6,6],[1,12,6,6]],[
    'ゾロ目では同じ目を4回使います。','24から2個を前線へ出せます。','まず1個を18へ。','2個目を重ねて守りました。',
    '残り2回で7ポイントも固めます。','24ピップ進めながら二つの拠点を作りました。']],
  ['ヒットとバーからの復帰',[[0,2,1],[1,23,21,2],[1,5,4,1],[0,5,2],[1,16,21,5],[1,11,13,2],[0,1,4],[1,-1,23,1]],[
    '1個しかない駒はブロット。次の手番で取られる場合があります。','白が2と1を振りました。',
    '24から22に進んで1個になりました。','6から5も単独です。ここで黒の手番へ。',
    '黒の5で17から22に届きます。','白をヒット。白の駒がバーへ移りました。','黒が2を使い、白の手番です。',
    '白は他の駒を動かす前にバーの駒を戻す必要があります。','1の目で24から復帰できました。次は残り4を使います。']],
].map(([title,proof,notes])=>({title,proof,notes}));
