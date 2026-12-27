// All lengths are metres, time is in seconds and the scene uses +Z towards
// the player. Positive wind angles carry the pilot clockwise on the map.
export const dt=1/120;
export const valid=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const label=p=>'RBYG'[p.color]+p.num;
export const labels=['右','右下','下','左下','左','左上','上','右上'];
export const direction=i=>({x:Math.round(Math.cos(i*Math.PI/4)*1e6)/1e6,z:Math.round(Math.sin(i*Math.PI/4)*1e6)/1e6});
export const polar=(x,z)=>(Math.round(4*Math.atan2(z,x)/Math.PI)+8)%8;
export function random(seed,salt=0){
  let u=(seed+Math.imul(0x85ebca77,salt))|0;
  return ()=>{
    let v=u=(u+0x6d2b79f5)|0;
    v=Math.imul(v^(v>>>15),v|1);
    v^=v+Math.imul(v^(v>>>7),v|61);
    return ((v^(v>>>14))>>>0)/4294967296;
  };
}
export function month(now=Date.now()){
  const day=new Date(now+9*3600000);
  return 100*day.getUTCFullYear()+day.getUTCMonth()+1;
}
export const levels=['初級','中級','上級'];
export const zones=[
  ['重心チェック','BASIC','両足の下に支柱を残そう。白い輪郭の内側が接地面です。','#69f0ff'],
  ['大型風洞','WIND','風下の支柱を残そう。風向きは毎回、マップ基準で表示されます。','#95f7be'],
  ['地震シミュレーター','QUAKE','細かく左右に揺れます。離れた支点を結んだ広い三角形が有利です。','#ffc869'],
  ['氷結プラント','ICE','氷の上では足が滑ります。つま先の先まで支柱を残そう。','#91ceff'],
  ['低重力室','ORBIT','重力が弱く、風による揺れが長引きます。風下を広く支えよう。','#c1a6ff'],
  ['往復ステージ','SLIDE','土台が動き、加速と減速のたびに逆方向へ力がかかります。','#72ffe6'],
  ['超高層タワー','TOWER','足元の架台が高く、少しの揺れで大きく傾きます。角の支柱を残そう。','#ffb779'],
  ['爆発ブロック','BURST','稲妻の支柱は爆発。隣接する支柱も吹き飛びます。1手で得られるのは最大300点。','#ff9079'],
];
export const trials=[
  ['最初の3本',0,{}],['片手のスパナ',17,{}],['てこの原理',15,{}],
  ['西からの風',0,{wind:11,dir:0}],['傘をさして',13,{wind:14,dir:0}],['向かい風の重り',5,{wind:18,dir:6}],
  ['小さな横揺れ',6,{quake:1}],['斜めに構える',4,{quake:2,dir:3}],['盾と余震',2,{quake:3}],
  ['氷の箱',3,{ice:1,wind:8}],['滑走スパナ',17,{ice:1,quake:1}],['アイスハンマー',4,{ice:1,slide:2,quake:1}],
  ['火星の大玉',0,{moon:1,wind:7}],['月の貨物',6,{moon:2,wind:8}],['無人のドック',14,{moon:2,wind:9,dir:5}],
  ['搬送テスト',18,{slide:1}],['樽を運ぶ',12,{slide:2}],['斜めの軌道',11,{slide:2,dir:0}],
  ['点検台',0,{tower:1,wind:9}],['積み荷の頂上',16,{tower:2,quake:1}],['空中の王冠',19,{tower:3,wind:13,dir:5}],
  ['赤い導火線',6,{blast:1}],['連鎖する衝撃',10,{blast:2,wind:10}],['最終試験',0,{blast:3,tower:2,wind:12}],
];
const schema={
  wind:[0,20],dir:[0,7],quake:[0,3],ice:[0,1],moon:[0,2],slide:[0,3],tower:[0,3],blast:[0,3],
};
export const poseChoices=[0,1,2,3,4,5,6,7,10,11,12,13,14,15,16,17,18,19];
export const keys=Object.keys(schema);
export function pack(input){
  const c={};
  for(const k of keys){
    const value=input[k]??0;
    if(!valid(value,...schema[k]))throw RangeError('Field '+k);
    c[k]=value;
  }
  if(!poseChoices.includes(input.pose))throw RangeError('Pose');
  c.pose=input.pose;
  return c;
}
export function summary(s){
  return [
    s.wind&&'風 '+s.wind+' m/s · '+labels[s.dir],
    s.quake&&'地震 '+s.quake,s.slide&&'往復 '+s.slide,
    s.ice&&'氷',s.moon&&'重力 '+[0,3.71,1.62][s.moon]+' m/s²',
    s.tower&&'架台 '+[0,2,4,6][s.tower]+'層',s.blast&&'爆発 '+s.blast+'本',
  ].filter(Boolean).join('　')||'重力 9.82 m/s²　無風';
}
export const duel='tower-duel',crew='tower-crew',league='tower-test';
export function course(id){
  if(!valid(id,0,trials.length-1))throw RangeError('Unknown trial');
  const [name,pose,s]=trials[id];
  const hard=id%3;
  const cfg=pack({pose,...s});
  return {...cfg,id,name,zone:Math.floor(id/3),mode:'inspection-'+id,seed:371+id*59,
    goal:[3,5,7][hard],count:[7,9,10][hard]+Number(id>=21)+([5,17].includes(id)?2:0),kind:'course'};
}
export function build(input,seed,practice=true){
  if(!valid(seed,1,2147483647))throw RangeError('Bad seed');
  const cfg=pack(input);
  return {...cfg,seed,mode:'test-cell',kind:'custom',practice,goal:5,count:10,
    name:'自由試験',zone:cfg.blast?7:cfg.tower?6:cfg.moon?4:cfg.ice?3:cfg.slide?5:cfg.quake?2:cfg.wind?1:0};
}
export function event(mode,seed,count=1){
  if(![duel,crew,league].includes(mode)||!valid(seed,1,2147483647)||!valid(count,mode===league?1:2,4))throw RangeError('Event');
  const r=random(seed,37);
  const k=Math.floor(r()*9);
  // Proven middle-difficulty machines. Keep ample usable supports even
  // after the maximum of three removals per player.
  const n=[4,7,10,13,16,18,19,21,22][k],base=course(n);
  const vs=mode===duel;
  const goal=vs?count*3:7;
  return {...base,mode,seed,goal,count:goal+(vs?6:5),kind:mode===league?'monthly':'room',
    name:mode===league?'月例耐久試験':vs?'サバイバル対戦':'みんなで支える'};
}
export function invite(d){
  if(!d||d.better!=='high'||!valid(d.seed,1,2147483647)||d.params?.v!==1)return;
  try{
    const s=d.mode==='test-cell'?build(d.params,d.seed,false):d.mode===league?event(league,d.seed):course(d.params.id);
    if(d.mode!==s.mode||s.seed!==d.seed||!valid(d.score,0,s.goal*300+900))return;
    return {...s,target:d.score};
  }catch{}
}
export function points(spec,safe,values,side=0,fallen=-1){
  const vs=spec.mode===duel;
  let total=0;
  for(let i=0;i<safe;i++)if(!vs||i%(spec.goal/3)===side)total+=values[i];
  if(vs&&fallen>=0){
    if(side===fallen)return 0;
    // A partially played lap cannot award extra turns to the first seats.
    if(side<fallen)total-=values[safe-fallen+side];
  }
  return total+(vs?100:safe>=spec.goal?900:0);
}
export function params(s){
  return {v:1,...(s.kind==='custom'?pack(s):s.kind==='course'?{id:s.id}:{})};
}
