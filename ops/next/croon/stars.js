import {integer} from './mechanics.js';
import {drive,relay,course} from './drive.js';

// A chart entry lists the actual shafts in play order. Boards may begin
// lower than level 1, but a successful shot always feeds the adjacent deck.
export const signs=[
  ['おひつじ座',[[0,0,1,1]],'公転ピンに当てて赤い穴へ。最初はそのまま「発射」を試そう。'],
  ['おうし座',[[1,0,0,-1]],'赤い穴の前を振り子が横切ります。端で折り返す頃を狙って。'],
  ['ふたご座',[[2,1,1,1]],'向かい合うピストン。内へ縮む時に当たると中央へ押されます。'],
  ['かに座',[[3,0,0,1]],'2基の送風機。輪を通ると銀玉の速さが変わります。'],
  ['しし座',[[4,2,1,-1]],'赤が引き、青が押す磁石。3段目の赤い穴は奥側です。'],
  ['おとめ座',[[5,1,1,1]],'風車の先で赤い穴の縁へ。傾きを手前にして試そう。'],
  ['てんびん座',[[2,0,0,1],[1,1,2,1]],'1段突破で次へ。残りの銀玉を2枚の皿で分け合います。'],
  ['さそり座',[[4,1,0,-1],[3,2,1,1]],'磁石から噴流へ。向きが変わるので、回転方向を見直して。'],
  ['いて座',[[0,0,2,-1],[5,1,1,-1],[3,2,2,1]],'全3段。初速を抑えて送風を生かすのも手です。'],
  ['やぎ座',[[2,0,1,-1],[4,1,2,1],[1,2,0,-1]],'最終段は奥側で振り子が動きます。弾く角度に注目。'],
  ['みずがめ座',[[3,0,2,-1],[0,1,0,1],[4,2,1,1]],'逆回転の噴流から公転ピン、奥の赤穴を狙う磁石へ。'],
  ['うお座',[[5,0,1,-1],[1,1,0,1],[2,2,2,-1]],'最後は高速ピストン。歯をひとつずらして動きを比べよう。']
];
export const machines=['公転ピン','振り子','双ピストン','噴流','双極磁石','三枚羽根'];
export const speeds=['低速','標準','高速'];
export const test='clock-bench';
export const titles=['銀の月','琥珀の太陽','蒼い彗星','紅の星雲','白夜の星'];
export const tints=['#f5f6fc','#ffd164','#48e7ff','#ff699a','#bd9bff'];
export const awards=[0,3,6,12,36];
export function clockFace(n){
  if(!integer(n,0,11))throw RangeError('Unknown sign');
  return {...chart(n),name:signs[n][0],mode:'clock-star-'+(n+1),type:'star',id:n,seed:422319+n*2153};
}
function chart(n){
  return {boards:signs[n][1].map(([kind,s,speed,dir])=>({kind,s,speed,dir}))};
}
export function bench(kind,s,speed,dir){
  if(!integer(kind,0,5)||!integer(s,0,2)||!integer(speed,0,2)||![1,-1].includes(dir))throw RangeError('Bench');
  const seed=1+kind+6*(s+3*(speed+(dir<0?3:0)));
  return {mode:test,seed,type:'bench',name:'試し打ち',boards:[{kind,s,speed,dir}]};
}
export function cup(mode,seed,room=false){
  const name=mode===relay?'協力リレー':room?'星時計対戦':'星時計の月例杯';
  return {...course(mode,seed),name};
}
export function describe(b){
  return (b.s+1)+'段 '+machines[b.kind]+' '+speeds[b.speed]+
    (b.kind===1?(b.dir===1?'・正送り':'・逆送り'):b.dir===1?'・右回り':'・左回り');
}
export function parameters(spec){
  const params={v:1};
  if(spec.type==='star')params.sign=spec.id;
  else if(spec.type==='bench')Object.assign(params,spec.boards[0]);
  return params;
}
export function request(d){
  if(!d||d.params?.v!==1||d.mode===relay||d.better!=='high')return;
  try{
    const p=d.params;
    const spec=d.mode===test?bench(p.kind,p.s,p.speed,p.dir):
      d.mode===drive?cup(drive,d.seed):clockFace(p.sign);
    if(spec.mode!==d.mode||spec.seed!==d.seed||!integer(d.score,0,900*spec.boards.length+900))return;
    return {...spec,target:d.score};
  }catch{}
}
export function result(run,connection){
  const {spec,score,won,stars}=run;
  const mode=connection&&spec.mode===drive?'clock-match':spec.mode;
  return {mode,label:spec.name,unit:'点',score,won,better:'high',highlight:stars===3,
    ...(connection?{id:connection.id}:{})};
}
