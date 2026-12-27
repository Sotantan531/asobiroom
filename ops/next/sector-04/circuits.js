/** Mechanical puzzles for the three repeaters. Inputs are integer button
 * indices. Every layout has an exact solution without trial and error. */
export function stream(seed){
  let n=seed>>>0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
export const stations=[3,6,9];
export const clippings=[2,5,8];
export const clips=['04.specimen','04.cable','04.records'];
export const tasks=['受電盤','遮断器','位相器'];
export const number=n=>String(n).padStart(2,'0');
export const names=['庭園','屋敷','百貨店','貯水槽','礼拝堂','観測棟'];
export const channel=['水圧','足音','鐘'];
const count=x=>x?1+count(x&(x-1)):0;
const first=x=>31-Math.clz32(x&-x);
const ports=[1,2,4,8]; // up, right, down, left
const vertex=(i,k)=>k===0?i-3:k===1?(i%3===2?-1:i+1):k===2?i+3:i%3===0?-1:i-1;
const direction=(i,j)=>ports.find((_,k)=>vertex(i,k)===j);
const turn=x=>((x<<1)&15)|(x>>>3);
const ring8=x=>(x+8)%8;
const offset=(a,b)=>ring8(b-a+4)-4;
const difference=i=>(1<<i)|(1<<i>>1)|(1<<i+1&63);
function isolate(current) {
  let best;
  for(let press=0;press<64;press++){
    let charge=current;
    for(let i=0;i<6;i++)if(press&1<<i)charge^=difference(i);
    if(charge===63&&(best===undefined||count(press)<count(best)))best=press;
  }
  return best;
}
const patterns=Array.from({length:64},(_,i)=>i).filter(x=>count(x)===3&&count(isolate(x))>=2);
export function connection(paths) {
  const powered=new Set(),start=paths[0]&8;
  if(start){
    const queue=[0];
    while(queue.length){
      const i=queue.shift();
      if(powered.has(i))continue;
      powered.add(i);
      for(let k=0;k<4;k++){
        const n=vertex(i,k);
        if(n<0||n>=9||!(paths[i]&ports[k])||!(paths[n]&ports[(k+2)%4]))continue;
        if(!powered.has(n))queue.push(n);
      }
    }
  }
  return {powered,exit:powered.has(8)&&!!(paths[8]&2)};
}
function socket(random) {
  // Both windings run through every tile. The terminal at each end is
  // external, so turning a corner at the entry/exit has a real effect.
  const line=random()<.5?[0,1,2,5,4,3,6,7,8]:[0,3,6,7,4,1,2,5,8];
  const target=[];
  for(const [i,n] of line.entries())target[n]=
    (i===0?8:direction(n,line[i-1]))|(i===8?2:direction(n,line[i+1]));
  const initial=target.slice();
  for(let i=0;i<9;i++){
    const steps=1+Math.floor(random()*5);
    for(let k=0;k<steps;k++)initial[i]=turn(initial[i]);
  }
  if(initial.filter((v,i)=>v!==target[i]).length<3)for(const i of [0,4,8])initial[i]=turn(target[i]);
  return {station:3,target,initial,current:initial.slice()};
}
export function circuits(seed) {
  const random=stream((seed^0xa3773211)>>>0);
  const gates=socket(random);
  const mask=patterns[Math.floor(random()*patterns.length)];
  const dial=Array.from({length:3},()=>Math.floor(random()*8));
  const settings=dial.map(a=>ring8(a+1+Math.floor(random()*7)));
  return [
    gates,
    {station:6,initial:mask,current:mask,target:63},
    {station:9,initial:settings,current:settings.slice(),target:dial},
  ];
}
export function switchAt(p,index,sign=1){
  if(!Number.isInteger(index)||index<0||Math.abs(sign)!==1)return false;
  if(p.station===3&&index<9){
    let x=p.current[index];
    for(let n=0;n<(sign<0?3:1);n++)x=turn(x);
    p.current[index]=x;
  }else if(p.station===6&&index<6)p.current^=difference(index);
  else if(p.station===9&&index<3){
    p.current[index]=ring8(p.current[index]+sign);
    if(index<2)p.current[index+1]=ring8(p.current[index+1]+sign);
  }else return false;
  return true;
}
export function reset(p){p.current=Array.isArray(p.initial)?p.initial.slice():p.initial;}
export function test(p){
  if(p.station===3){
    const path=connection(p.current);
    return path.powered.size===9&&path.exit;
  }
  if(p.station===6)return p.current===63;
  return p.current.every((x,i)=>x===p.target[i]);
}
export function hint(p){
  if(test(p))return null;
  if(p.station===3){
    const i=p.current.findIndex((x,j)=>x!==p.target[j]);
    return {index:i,sign:1,label:'上から'+(1+Math.floor(i/3))+'段目の左から'+(1+i%3)+'番を右に1回。'};
  }
  if(p.station===6){
    const i=first(isolate(p.current));
    return {index:i,sign:1,label:(i+1)+'番「'+names[i]+'」を1回押す。'};
  }
  const i=p.current.findIndex((x,j)=>x!==p.target[j]),d=offset(p.current[i],p.target[i]);
  return {index:i,sign:Math.sign(d),label:channel[i]+'のつまみを「'+(d>0?'＋':'−')+'」へ'+Math.abs(d)+'目盛り。'};
}
