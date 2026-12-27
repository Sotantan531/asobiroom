// Persistent order matches the five hand-written entries in the casebook.
// The fifth valve belongs to chapter 11. None of these values are scores.
export const pipes=Object.freeze([
  ['01','庭園','01.tape',7,0x6bbdad],
  ['02','屋敷','02.receiver',4,0xd89d74],
  ['03','百貨店','03.reel',2,0xbd93b1],
  ['04','消灯区画','04.dark',3,0xbaa468],
  ['11','礼拝堂','11.pipe',6,0x779fc8],
]);
export const events=Object.freeze([
  ['一歩多い管','記録にない足音が一つ混じっている。'],
  ['一歩足りない管','今度は水が一つだけ音を飲み込んだ。'],
  ['一歩ずれた管','足音の数は同じ。鳴る場所が一つ違う。'],
]);
export const phaseNames=['分水弁','足音の照合','五つの刻印','夜明け','九人目'];
const positive=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const slot=i=>positive(i,4);
const random=seed=>n=>Math.floor(((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*n);
const newSeed=()=>{
  try{return crypto.getRandomValues(new Uint32Array(1))[0];}
  catch{return Math.floor(Math.random()*2**32);}
};
export const next=i=>(i+1)%5;
export const allowed=has=>pipes.every(([id])=>has('clear.'+id));
export const originals=has=>pipes.every(([, ,id])=>has(id));
export const sealed=phase=>phase>=3;
export const equal=water=>water.every(n=>n===4);
export const order=[1,-1];

function possible(values,i,delta){
  return slot(i)&&(delta===1||delta===-1)&&positive(values[i]+delta,8)&&positive(values[next(i)]-delta,8);
}
function flow(values,i,delta) {
  values[i]+=delta;values[next(i)]-=delta;
}

// Around a closed circuit, each edge flow differs from the next by
// the intervening tank's surplus. Removing the median circulation
// minimises the number of single-notch transfers.
export function cost(values) {
  let total=0;
  const cumulative=values.map(v=>total+=v-4).sort((a,b)=>a-b);
  return cumulative.reduce((n,v)=>n+Math.abs(v-cumulative[2]),0);
}
export function aid(values){
  const remaining=cost(values);
  for(let i=0;i<5;i++)for(const delta of order){
    if(!possible(values,i,delta))continue;
    const trial=values.slice();flow(trial,i,delta);
    if(cost(trial)<remaining)return {i,delta,remaining};
  }
}
function scramble(seed,deep) {
  const roll=random(seed^0x5372d74a);
  const target=deep?9+roll(3):5+roll(3);
  for(let attempt=0;attempt<80;attempt++){
    const board=[4,4,4,4,4];
    for(let move=0;move<target;move++){
      const choices=[];
      for(let i=0;i<5;i++)for(const delta of order){
        if(!possible(board,i,delta))continue;
        const trial=board.slice();
        flow(trial,i,delta);
        if(cost(trial)===move+1)choices.push(trial);
      }
      if(!choices.length)break;
      board.splice(0,5,...choices[roll(choices.length)]);
    }
    if(cost(board)===target)return board;
  }
  // Deterministic exit if every random walk dead-ends before its target.
  // These positions retain the exact distance drawn above in either mode.
  return deep?[0,0,16-target,target-4,8]:[1,2,11-target,target-1,7];
}
export function begin(seed=newSeed(),deep=false) {
  const water=scramble(seed,deep);
  return {v:1,seed,deep,water,phase:0,slot:0,turns:0,hints:0,wrong:0,round:0,heard:0,
    steps:[],digits:[0,0,0,0,0]};
}
export function able(run,delta) {
  return run.phase===0&&possible(run.water,run.slot,delta)||
    run.phase===2&&(delta===1||delta===-1);
}
export function select(run,i) {
  if(!slot(i)||sealed(run.phase)||run.slot===i)return false;
  run.slot=i;
  return true;
}
export function rotate(run,delta) {
  if(!able(run,delta))return false;
  const i=run.slot;
  if(run.phase===2){
    run.digits[i]=(run.digits[i]+delta+10)%10;
    return true;
  }
  flow(run.water,i,delta);
  run.turns++;
  run.steps.push((i+1)*delta);
  if(run.steps.length>40)run.steps.shift();
  if(equal(run.water)){
    run.phase=1;run.steps=[];
  }
  return true;
}
export function undo(run) {
  if(run.phase!==0||!run.steps.length)return false;
  const last=run.steps.pop();
  run.slot=Math.abs(last)-1;
  flow(run.water,run.slot,-Math.sign(last));
  run.turns--;
  return true;
}
function permute(roll,items) {
  const shuffled=items.slice();
  for(let i=shuffled.length-1;i>0;i--){
    const j=roll(i+1);
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled;
}
export function tapes(seed,round) {
  if(!positive(round,2))throw RangeError('録音の番号が範囲外です');
  const target=permute(random(seed^0x13239c19),[0,1,2,3,4])[round];
  const roll=random(seed+6037*(round+1));
  return pipes.map((_,i)=>{
    const beats=permute(roll,[1,2,3,4,5,6]);
    const record=Array(8).fill(false);
    record[0]=true;record[beats[0]]=true;record[beats[1]]=true;record[beats[2]]=true;
    const sound=record.slice();
    if(i===target){
      if(round!==0)sound[beats[2]]=false;
      if(round!==1)sound[beats[3]]=true;
    }
    return {record,sound,diff:i===target};
  });
}
export function heard(run) {
  if(run.phase!==1)return false;
  run.heard|=1<<run.slot;
  return true;
}
export function reply(run) {
  if(run.phase!==1||!(run.heard&(1<<run.slot)))return 'unheard';
  if(!tapes(run.seed,run.round)[run.slot].diff){run.wrong++;return 'same';}
  run.heard=0;
  if(++run.round===events.length){run.phase=2;run.slot=0;return 'open';}
  return 'next';
}
export function depart(run,secret,has) {
  if(run.phase!==2||!allowed(has))return false;
  if(secret){
    if(!originals(has))return false;
    if(!run.digits.every((value,i)=>value===pipes[i][3])){run.wrong++;return false;}
  }
  run.phase=secret?4:3;
  return true;
}
export function valid(run) {
  if(run?.v!==1||!positive(run.seed,4294967295)||typeof run.deep!=='boolean'||
      !positive(run.phase,4)||!slot(run.slot)||!positive(run.turns,1e7)||
      !positive(run.wrong,1e7)||!positive(run.hints,1e7)||
      !positive(run.round,3)||!positive(run.heard,31))return false;
  const five=(xs,n)=>Array.isArray(xs)&&xs.length===5&&xs.every(v=>positive(v,n));
  if(!five(run.water,8)||!five(run.digits,9)||run.water.reduce((a,b)=>a+b,0)!==20||
     !Array.isArray(run.steps)||run.steps.length>Math.min(run.turns,40))return false;
  if((run.phase!==0)!==equal(run.water)||
     run.phase===0&&(run.heard||run.round)||
     run.phase!==0&&run.steps.length||
     run.phase===1&&run.round===3||
     run.phase>=2&&(run.heard||run.round!==3)||
     run.phase===4&&!run.digits.every((v,i)=>v===pipes[i][3]))return false;
  const water=run.water.slice();
  for(const value of run.steps.slice().reverse()){
    if(!Number.isInteger(value)||value===0)return false;
    const i=Math.abs(value)-1;
    if(!possible(water,i,-Math.sign(value)))return false;
    flow(water,i,-Math.sign(value));
  }
  return true;
}

const key='asobiroom.sector.dev.v1.00.waterclock';
export function checkpoint() {
  let written=null,safe=true,run=null;
  try{
    written=localStorage.getItem(key);
    if(written!==null){
      const value=JSON.parse(written);
      if(valid(value))run=value;
      else safe=false;
    }
  }catch{safe=false;}
  function save(next) {
    if(!safe||!valid(next))return false;
    try{
      if(written!==localStorage.getItem(key)){safe=false;return false;}
      const data=JSON.stringify(next);
      if(data!==written){localStorage.setItem(key,data);written=data;}
      return true;
    }catch{safe=false;return false;}
  }
  return {run,save,get available(){return safe;}};
}
