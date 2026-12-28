// The foyer and the referee need only the rules and integer bounds.
// Simulation and rendering are loaded by the selected event.
export const disciplines = Object.freeze({
  kyudo: {
    title:'弓道', mode:'近的四射', attempts:4, unit:'射',
    rules:'28mの的に4射。上、横、斜め下へ引いて、会で狙いを調整して離そう。PCは↑ ← ↓を順に長押しし、矢印で狙ってSpace。的中1,000点、中心に近いほど最大180点、射形に最大50点。',
    min:0, max:4920, direction:1,
    format:n => Math.floor(n/1000)+'中 ・ '+n.toLocaleString('ja-JP')+' 点'
  },
  billiards: {
    title:'ビリヤード', mode:'ポケットリレー', attempts:3, unit:'球',
    rules:'3つの配置で1球ずつ。手球から狙いを決め、キューを引いて離そう。指定球に最初に当てて、目標の球を指定ポケットへ。成功300点、別の穴175点、接触25点と目標への近さで最大99点加算。手球が落ちると0点。',
    min:0, max:900, direction:1, format:n=>n+' 点'
  },
  bowling: {
    title:'ボウリング', mode:'スペア三番勝負', attempts:3, unit:'投',
    rules:'残り1本、2本、3本の順に1投ずつ。立ち位置を変え、前へスワイプ。手動で角度・回転・速さの調整もできます。1本100点、すべて倒すとその投球に1,000点を加算。',
    min:0, max:3600, direction:1,
    format:n=>Math.floor(n/1000)+' 回成功 ・ '+n.toLocaleString('ja-JP')+' 点'
  }
});
export const sport = id => typeof id==='string' && Object.hasOwn(disciplines,id);
export const sportScore = (id,n) => {
  if(id==='kyudo') return n%1000<=200+180*Math.floor(n/1000);
  if(id==='billiards'){
    for(let clean=0;clean<=3;clean++)for(let other=0;other<=3-clean;other++){
      const base=clean*300+other*175;
      for(let close=0;close<=3-clean-other;close++)
        if(n>=base+25*close&&n<=base+124*close)return true;
    }
    return false;
  }
  if(id==='bowling') {
    // Total pins by number of conversions. A three-pin rack with one
    // standing contributes at most two. All three converted means six.
    const covers=Math.floor(n/1000), pins=n%1000/100;
    return Number.isInteger(pins) && pins>=[0,1,3,6][covers] && pins<=3+covers;
  }
  return false;
};
export const clamp = (n,low,high) => Math.max(low,Math.min(high,n));
export const integer = (n,min,max) => Number.isSafeInteger(n) && n>=min && n<=max;
export const fields = (v,limits) => Array.isArray(v) && v.length===limits.length &&
  limits.every(([min,max],i)=>integer(v[i],min,max));
export function seedAt(seed,slot,offset=0){
  let v=(seed+Math.imul(0x9e3779b9,slot+1)+offset)>>>0;
  v=Math.imul(v^(v>>>16),0x7feb352d);
  v=Math.imul(v^(v>>>15),0x846ca68b);
  return (v^(v>>>16))>>>0;
}
export function stream(seed,slot) {
  let cursor=seedAt(seed,slot);
  return ()=>((cursor=Math.imul(cursor,1664525)+1013904223>>>0)/4294967296);
}

// One canonical wire format is shared by the local checkpoint, the frame,
// the room and the daily verifier. Reject out-of-range inputs before
// loading a renderer or allocating a physics simulation.
export const bowLimit=13000;
export const bowSample=200;
export const bowDraw=4000;
export function readBow(command){
  if(!Array.isArray(command)||command.length!==11)return null;
  const pack=command[10];
  if(!fields(command.slice(0,10),[
    [0,2600],[0,240000],[0,bowDraw],[-2000,2000],[-2000,2000],[-2000,2000],
    [0,2000],[0,1000],[0,bowLimit],[0,3]
  ])||command[2]>1.65*command[1]+2)return null;
  const [breathe,draw,pose,tilt,level,width,lost,penalty,hold,fault]=command;
  if(hold&&(pose<bowDraw||fault))return null;
  if(typeof pack!=='string'||pack.length>176)return null;
  let data;
  try { data=atob(pack); } catch { return null; }
  if(data.length!==Math.ceil(hold/bowSample)*2||btoa(data)!==pack)return null;
  const path=Array.from(data,c=>c.charCodeAt(0)-120);
  if(path.some(n=>n>120))return null;
  return {pose,breathe,draw,hold,path,fault,penalty,tilt,level,width,lost};
}
export function legalMove(id,v){
  if(id==='kyudo')return !!readBow(v);
  if(id==='bowling')return fields(v,[[-35,35],[-110000,110000],[-1000,1000],[5200,9600]]);
  if(id==='billiards')return fields(v,[[-3141593,3141593],[90,1000],[-1000,1000],[-1000,1000]]) &&
    Math.hypot(v[2],v[3])<=920.71;
  return false;
}
