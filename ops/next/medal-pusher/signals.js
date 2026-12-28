// The server verifies timing, aim, illuminated checkers and admitted counts.
// Collection and contact events are self-reported. No physics or RNG state is sent.
export const cup='parade-cup',crew='parade-crew';
export const rate=90, span=3*rate, acts=6, bars=acts+2, finish=bars*span;
export const delay=56, gap=64, lastShot=acts*span, supply=18;
export const limit=5000;
export const int=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
export function month(now=Date.now()){
  const d=new Date(now+9*3600000);
  return d.getUTCFullYear()*100+d.getUTCMonth()+1;
}
export function stream(seed){
  if(!int(seed,1,2147483647))throw RangeError('Invalid parade seed');
  let s=seed;
  return ()=>{
    s^=s<<13;s^=s>>>17;s^=s<<5;
    return (s>>>0)/4294967296;
  };
}
export function signals(seed){
  const random=stream(seed),rows=[];
  const choose=a=>a[Math.floor(random()*a.length)];
  const angle=(prev)=>choose([-30,-20,-10,0,10,20,30].filter(n=>Math.abs(n-prev)>=15));
  for(let i=0;i<bars;i++){
    const prev=rows.at(-1);
    const lane=choose([0,1,2].filter(k=>k!==prev?.lane));
    const left=i===0?choose([-10,10]):angle(prev.light[0]);
    const right=i<2?left:angle(prev.light[1]);
    rows.push({lane,light:[left,right]});
  }
  return rows;
}
// The first tick is 1. Release ticks already include the 56 launcher steps.
export const section=t=>Math.floor((t-1)/span);
export function encode(t,i,a){return (2*t+i)*71+a+35}
export function launch(code){
  if(!int(code,encode(delay,0,-35),encode(lastShot,1,35)))throw RangeError('Release time');
  const slot=Math.floor(code/71);
  return {tick:Math.floor(slot/2),i:slot%2,angle:code%71-35};
}
export function beams(){
  return Array.from({length:acts},()=>[0,0]);
}
export const beamScore=err=>err<=3?160:err<=9?80:0;
export function fire(beams,plans,tick,i,angle){
  const index=section(tick),b=beams[index],was=b[i];
  const error=Math.abs(plans[index].light[i]-angle);
  const value=beamScore(error);
  b[i]=Math.max(was,value);
  return {value,added:b[i]-was,paired:b[i]===160&&b[1-i]===160&&was<160};
}
export function total(beams,hits,[silver,gold,balls]){
  let aim=0,pair=0;
  for(const [a,b] of beams){
    aim+=a+b;
    if(a===160&&b===160)pair+=120;
  }
  const gate=hits*120,tray=Math.min(1400,12*silver+60*gold+180*balls);
  return {aim,pair,gate,tray,score:aim+pair+gate+tray};
}
const shape='gates,mode,rails,seed,t,tray,v';
export function validate(mode,seed,d,partial=false){
  if(!(mode===cup||mode===crew)||d?.v!==1||d.mode!==mode||seed!==d.seed||
    Object.keys(d).sort().join(',')!==shape||!int(d.t,partial?0:finish,finish)||
    !Array.isArray(d.rails)||d.rails.length>supply||!Array.isArray(d.gates)||d.gates.length>bars||
    !Array.isArray(d.tray)||d.tray.length!==4)throw Error('Parade record');
  const plan=signals(seed),lasers=beams(),last=[-gap,-gap];
  let ordinal=-1;
  for(const code of d.rails){
    const {tick,i,angle}=launch(code);
    const next=2*tick+i;
    if(tick-last[i]<gap||next<=ordinal||tick>d.t)throw Error('Launcher blocked');
    last[i]=tick;ordinal=next;
    fire(lasers,plan,tick,i,angle);
  }
  const from=d.rails.length?launch(d.rails[0]).tick:finish+1;
  let block=-1;
  for(const x of d.gates){
    const tick=Math.floor(x/3),index=section(tick);
    if(!int(x,from*3,d.t*3+2)||index<=block||plan[index].lane!==x%3)
      throw Error('Checker mismatch');
    block=index;
  }
  const [silver,gold,balls,paid]=d.tray;
  const active=Math.max(0,d.t-from+1);
  if(!int(paid,0,Math.floor(d.t/10))||!int(silver,0,94+d.rails.length+paid)||
     !int(gold,0,4)||!int(balls,0,active?3*Math.ceil(active/225):0)||
     silver+gold+d.gates.length>98+d.rails.length+paid||!active&&(silver||gold))
    throw Error('Tray bounds');
  return {beams:lasers,...total(lasers,d.gates.length,d.tray)};
}
export function verify(mode,seed,data,score){
  if(!int(score,0,limit))return false;
  try{return validate(mode,seed,data).score===score}catch{return false}
}
