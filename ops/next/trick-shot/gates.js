import {radius,missing,validThrow,points,sum} from './referee.js';

// The centre of the wooden hanger (its actual body pivot) must pass two
// z-planes. Millimetres from real successful Cannon trajectories. The hoops
// are non-physical optical gates, so none of them change a collision.
const targets=[
  [0,1777,-499,0,1801,219],  [43,1778,-499,94,1799,219],  [-43,1778,-499,-94,1799,219],
  [0,2062,-243,0,2080,771],  [61,2064,-243,132,2083,771],  [-61,2064,-243,-132,2083,771],
  [0,3685,-326,0,2587,406],  [44,3685,-326,96,2586,406],  [-44,3685,-326,-96,2586,406],
  [0,2194,672,0,2246,2744],  [125,2197,672,270,2251,2744],  [-125,2197,672,-270,2251,2744],
  [0,2257,-448,0,2660,884],  [81,2258,-448,174,2660,884],  [-81,2258,-448,-174,2660,884],
  [0,1947,-370,0,1996,1110],  [90,1951,-370,193,2005,1110],  [-90,1951,-370,-193,2005,1110],
  [0,1352,-552,0,1432,428],  [59,1353,-552,128,1433,428],  [-59,1353,-552,-128,1433,428],
  [148,2018,-344,320,2052,877],  [224,2029,-344,484,2064,877],  [74,2013,-344,159,2053,877],
  [-470,1766,-948,-1013,1934,-79],  [-400,1745,-948,-862,1921,-79],  [-517,1782,-948,-1114,1945,-79],
  [0,4008,542,0,2939,2614],  [125,4008,542,270,2937,2614],  [-125,4007,542,-270,2931,2614],
];
const rooms=['居間','二回転','吹き抜け','長い廊下','階段','ドア越し','低い梁','移動ラック','三連の一台目','最上階'];
const titles=['星を結ぶ','風の輪','針の穴'];
export const roomName=level=>rooms[level-1];
export const gateName=id=>roomName(Math.floor(id/3)+1)+'・'+titles[id%3];
export function mission(id){
  if(!Number.isInteger(id)||id<0||id>=targets.length)throw RangeError('gate');
  const level=Math.floor(id/3)+1;
  const [x,y,z,u,v,w]=targets[id].map(n=>n*.001);
  return {id,level,gates:[[x,y,z],[u,v,w]],size:radius(id)*.001,name:gateName(id)};
}
export const angle=h=>Math.atan2(-h[0],h[1])*180/Math.PI;
const mm=n=>Math.max(-9998,Math.min(9998,Math.round(n*1000)))+0;
export function crossing(film,[x,y,z]){
  const d=film.data;
  for(let j=9;j<film.count*9;j+=9){
    if(d[j+3]<z||d[j-6]>=z)continue;
    const u=(z-d[j-6])/(d[j+3]-d[j-6]);
    return {x:mm(d[j-8]*(1-u)+d[j+1]*u-x),y:mm(d[j-7]*(1-u)+d[j+2]*u-y),t:d[j-9]*(1-u)+d[j]*u};
  }
  return {x:missing,y:missing,t:null};
}
export function measure(film,gate,n){
  if(!film||film.level!==gate.level||film.target!==0||!film.closest)return null;
  const [a,b]=gate.gates.map(g=>crossing(film,g));
  const raw=film.closest.dist;
  const move={n,p:film.power,x:film.heading[0]+0,z:film.heading[1]+0,ax:a.x,ay:a.y,bx:b.x,by:b.y,
    h:film.success?2:film.catchAt!=null?1:0,d:Math.round(raw*1000)};
  return validThrow(move)?{move,at:[a.t,b.t]}:null;
}
export const recipe=move=>({heading:[move.x,move.z],power:move.p});
export const grade=score=>score>=1000?'金':score>=740?'銀':score>=400?'銅':'参加';
export function offset(x,y){
  if(x===missing)return '未到達';
  const sign=(v,high,low)=>Math.abs(v)<1?'':(v>0?high:low)+(Math.abs(v)/10).toFixed(1);
  return [sign(x,'左','右'),sign(y,'上','下')].filter(Boolean).join(' ')||'中心';
}
export const score=(id,m)=>sum(points(id,m));
export function advice(id,m){
  const [a,b]=points(id,m);
  if(a<200||b<200){
    const low=a<=b?0:1;
    const [x,y]=low?[m.bx,m.by]:[m.ax,m.ay];
    const label=low?'第2環':'第1環';
    if(x===missing)return label+'に届きませんでした。奥のラックへ向けて長く引こう。';
    return label+'で'+offset(x,y)+' cm。'+(Math.abs(x)>Math.abs(y)?
      '角度を'+(x>0?'＋':'−')+'側に修正。':(y>0?'強さを少し下げよう。':'もう少し強く投げよう。'));
  }
  if(m.h===2)return '両方の環を通り、フックが安定しました！';
  if(m.h===1)return '両方の環を通過。外れないよう強さを0.1刻みで調整。';
  return '両方の環を通過。最接近の位置から高さと回転を調整しよう。';
}
