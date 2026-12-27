// A single lever controls two machines. The dial of the second die is
// geared to the first in 24 equal divisions. Gearing sets the initial
// phase only. Each carriage then follows its own path, period and wind.
import {ok,program} from './gauge.js';
export const dies=[
  // line A, line B, gear ratio, index offset in divisions
  [0,1,1,-4,'直交','縦と横を同じ向きに送る。最初はこのまま2台へ投入してみよう。'],
  [2,3,-1,0,'逆転','逆向きの2台。左を先に開いて手前へ運ぶと、交差点を狙える。'],
  [4,6,-1,12,'風向','左右から別々の風。強めに押し、同時に開いてずれを比較しよう。'],
  [5,7,1,1,'隣接','2台目は1目盛り先。同時か右先行で水色の印を過ぎた頃に開こう。'],
  [8,9,2,1,'倍速','2台目の始点は2目盛りずつ動く。右を先に開き、手前を狙おう。'],
  [10,11,-2,-1,'逆倍速','逆方向に倍の送り。強めに押して右先行で手前へ運ぼう。']
];
export function pair(n){
  if(!ok(n,0,dies.length-1))throw RangeError('Unknown pair');
  const [a,b,gear,offset,name,note]=dies[n];
  return {type:'pair',mode:'forge-pair-'+(n+1),pair:n,seed:48103+n*131,players:1,
    ids:[a,b],gear,offset,name:'連動 '+(n+1)+'　'+name,note};
}
export function mate(spec,cmd){
  const [c,b,d,p]=cmd;
  if(spec.type!=='pair'||!program(c,b,d,p)||c<205||c>206||b<305||b>405)throw Error('Disconnected lever');
  return [c,b,d,(p*spec.gear+spec.offset+48)%24];
}
export function coupling(spec,items){
  if(!items.length)return 0;
  if(items.length!==2||!mate(spec,items[0].row).every((v,i)=>items[1].row[i]===v))
    throw Error('Unmatched pair');
  // Both moulds must capture a ball. Grade is the lower precision of the two.
  return Math.min(...items.map(v=>v.outcome.stars));
}
