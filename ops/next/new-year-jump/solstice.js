// Shared calendar, simulation and DEV validation. No browser dependencies.
export const festival=['雪灯りの港','氷の灯台','桜の水路','夜桜の舞台','藤の参道','蛍の橋',
  '七夕の浜','納涼花火','観月の庭','紅葉の五重塔','金の銀杏','星降る運河'];
export const dates=[0,0,1,1,1,2,2,2,3,3,3,0];
export const cuts=[1100,2300,1500,2900,4000,1000,2700,4700,1800,3300,5300,6200];
export const HOUR=3600000;
export const jst=ms=>new Date(ms+9*HOUR).toISOString().slice(0,19);
export function targetDate(at,key){
  if(!Number.isSafeInteger(at)||at<0||at>9e12)throw Error('時刻を確認してください');
  const y=new Date(at+9*HOUR).getUTCFullYear();
  switch(key){
    case 'minute':return (Math.floor(at/60000)+1)*60000;
    case 'hour':return (Math.floor(at/HOUR)+1)*HOUR;
    case 'year':return Date.UTC(y+1,0,1)-9*HOUR;
    case 'day':return (Math.floor((at+9*HOUR)/86400000)+1)*86400000-9*HOUR;
    default:throw Error('Unsupported celebration');
  }
}
export function schedule(seed){
  if(!Number.isInteger(seed)||seed<=0||seed>2147483647)throw Error('No seed');
  const next=n=>{seed=seed*48271%2147483647;return seed%n;};
  const month=next(12),length=8500+next(3001);
  return {month,length,cut:2800+next(2101)};
}
export function monthly(monthCode){
  if(!Number.isInteger(monthCode)||monthCode<200001||monthCode>220012||monthCode%100<1||monthCode%100>12)throw Error('Month');
  return [1500,3200,5000].map((cut,k)=>({...schedule(monthCode*11+k+3),cut,month:(monthCode%100+3*k-1)%12}));
}
export const contestMonth=at=>Number(jst(at).slice(0,7).replace('-',''));
// A leap lasts 600ms. Check strict endpoints before rounding like classic.
export function measure(tap){
  if(tap===null)return {value:0,ms:null,delta:null,ok:false,stars:0};
  const delta=tap+300, ms=Math.round(Math.abs(delta)),ok=tap>-600&&tap<0;
  return {ms,delta,ok,value:ok?Math.max(1,1000-Math.round(Math.abs(delta)*3)):0,
    stars:!ok?0:ms<=50?3:ms<=150?2:1};
}
export const quantize=tap=>tap===null?null:Math.round(tap*10)/10;
export const total=taps=>taps.reduce((s,t)=>s+measure(quantize(t)).value,0);
// No local clock, profile or room data in the proof.
export function proofValid(proof,score,at){
  if(!proof||typeof proof!=='object'||Object.keys(proof).sort().join()!=='month,taps'||
     proof.month!==contestMonth(at)||!Array.isArray(proof.taps)||proof.taps.length!==3)return false;
  return proof.taps.every((tap,i)=>tap===null||(typeof tap==='number'&&Number.isInteger(tap*10)&&
    tap>=-monthly(proof.month)[i].length&&tap<=1300))&&score===total(proof.taps);
}
export function advise(taps){
  const d=taps.map(x=>measure(x).delta).filter(x=>x!==null);
  if(!d.length)return '目標時刻の0.3秒前に踏み切ろう。';
  const sorted=d.slice(-7).sort((a,b)=>a-b), n=sorted.length;
  const median=(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2;
  const spread=Math.round(sorted[n-1]-sorted[0]);
  const pattern=Math.abs(median)<10?'ほぼ頂点。一定のリズムで。':
    '次は'+(Math.abs(median)/1000).toFixed(2)+'秒'+(median<0?'遅く':'早く')+'。';
  return pattern+(n>1?' 直近'+n+'跳の幅 '+spread+' ms':'');
}
export function ranking(taps){
  const list=taps.map((t,i)=>({index:i,tap:t,...measure(t)})).sort((a,b)=>b.value-a.value||a.index-b.index);
  let rank=1;
  list.forEach((e,i)=>{if(i&&e.value!==list[i-1].value)rank=i+1;e.rank=rank;});
  return list;
}
export function poseAt(elapsed,tap){
  const t=tap===null?-1:elapsed-tap, u=t/600;
  return {u:t<0?-1:u,h:u<=0||u>=1?0:1.7658*u*(1-u),breath:u<=0||u>=1.48?0:Math.sin(5.4*u)*(1-u/1.48)};
}
