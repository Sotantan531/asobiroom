// A four-arrow circuit. Weather is read from the same signed m/s load the
// engine uses at release. Wind sequence and equipment reset on every retry.
const stops = [
  ['霞の朝','春','school','standard','sakura',[0,0.3,-0.3,0],1,'一点を追い続けず、同じ長さの会を四回。'],
  ['桜吹雪','春','shrine','standard','sakura',[0.6,1,1.4,1.8],2,'右へ強まる風。最初の矢所から、少しずつ左へ。'],
  ['花冷え','春','enteki','enteki','sakura',[0.4,-0.4,0.6,-0.6],12,'六十メートル先へ。風向きが変わっても弓の強さは一定。'],
  ['雨の稽古','夏','school','star','rain',[-0.9,-0.9,-0.9,-0.9],2,'同じ風を四度受ける。星と一射目の距離を覚えよう。'],
  ['夕立','夏','shrine','standard','rain',[-1.6,1.8,-2.2,2.4],2,'矢道の風が左右に反転。矢所を中央に集める。'],
  ['青嵐','夏','enteki','enteki','rain',[-1.4,-0.7,0.7,1.4],18,'一射ごとの風の差を見極める。得点環の内側へ。'],
  ['朱の径','秋','school','small','maple',[0,0,0,0],2,'八寸的は半径十二センチ。会を急がず力をためる。'],
  ['木の葉時雨','秋','shrine','small','maple',[0.8,-1.2,1.6,-2],2,'小さな的と左右の風。前の一射に引きずられないように。'],
  ['錦秋','秋','enteki','enteki','maple',[1.5,0,-1.5,-0.7],23,'二射目は無風。基準の狙いを確認しよう。'],
  ['初雪','冬','school','standard','snow',[-0.4,0,0.4,0],3,'残り一射まで同じリズムで。雪の動きも風の目印。'],
  ['雪渡り','冬','enteki','enteki','snow',[-1.7,0.8,-0.3,1.7],26,'遠的の最終戦。離れた瞬間の横風と矢所を比べよう。'],
  ['納射・全国決勝','冬','arena','standard','final',[0,0.2,-0.2,0],4,'大会会場で四射皆中を狙う。一本ずつ呼吸を整えて。'],
];
export const circuit = stops.map(([name,season,venue,target,weather,winds,goal,hint],i)=>({
  id:i+1, name, season, venue, target, weather, winds, goal, hint, seed:412001 + i,
  unit:venue==='enteki'?'点':'中', max:venue==='enteki'?40:4,
}));
export function training(target,wind) {
  const far = target === 'enteki';
  if (!['standard','small','enteki'].includes(target) || !Number.isInteger(wind) || Math.abs(wind)>30) return;
  return {id:0,name:'横風の稽古',season:'稽古',venue:far?'enteki':'school',
    target,weather:'clear',winds:Array(4).fill(wind/10),goal:far?20:2,unit:far?'点':'中',max:far?40:4,seed:95612};
}
export function challengeRoute(ch) {
  const stop = circuit[ch?.params?.stage - 1];
  if (stop?.seed === ch?.seed && stop && ch.score>=0 && ch.score<=stop.max && ch.mode==='tour-'+stop.id) return stop;
}
export function merit(data) {
  const wins = circuit.filter(s=>data.best[s.id]?.score>=s.goal).length;
  const perfect = circuit.filter(s=>data.best[s.id]?.score===s.max).length;
  const level = perfect===12 ? '皆伝' : wins===12 ? '全国制覇' : wins>=9 ? '冬の射手' :
    wins>=6 ? '秋の射手' : wins>=3 ? '夏の射手' : wins ? '春の射手' : '入門';
  return {wins,perfect,level};
}
export function snapshot(shots, observations, targets, stop, now=Date.now()) {
  // Keep numeric physics only. No team names, remote profiles, canvases or
  // references to meshes. A fault remains a fault, not a shot in the centre.
  const list = shots.slice(-100).map(record => {
    const flight = observations.get(record);
    const s = flight?.shot;
    const data = {
      hit:!!record.hit, fault:!!record.fault, ground:!!record.ground,
      perfect:!!record.perfect, target:record.target, radius:targets[record.target]?.radius,
      points:record.points||0,
    };
    if (!s) return data;
    const {vx,vy,vz,ax,drag,contactTime,speed,kinetic,origin} = s;
    return {...data,kai:flight.kai,charge:flight.charge,wind:flight.shotWind,
      x:s.offset.x,y:s.offset.y,trajectory:{vx,vy,vz,ax,drag,contactTime,speed,kinetic,
      origin:{x:origin.x,y:origin.y,z:origin.z}}};
  });
  const hits = list.filter(x=>x.hit).length;
  const score = stop?.venue==='enteki'?list.reduce((n,x)=>n+x.points,0):hits;
  return {at:now,id:stop?.id??-1,shots:list,hits,score,goal:stop?.goal,unit:stop?.unit||'中'};
}
const key = 'asobiroom:kyudo:seasons:v1';
export function read() {
  try {
    const text = localStorage.getItem(key);
    if (text===null) return {v:1,best:{},recent:[]};
    const state = JSON.parse(text);
    if (state?.v===1 && Array.isArray(state.recent) && state.recent.every(s=>
      Number.isFinite(s?.at) && s.shots?.length && Array.isArray(s.shots) && s.shots.every(r=>r && typeof r.hit==='boolean')) &&
      state.best && typeof state.best==='object' && Object.values(state.best).every(r=>Number.isInteger(r.score))) return state;
  } catch {}
}
export function remember(run) {
  const data = read();
  if (!data || !run.shots.length) return false;
  const best = data.best[run.id];
  if (run.id>0 && run.shots.length===4 && (!best || best.score<run.score))
    data.best[run.id]={score:run.score,at:run.at};
  data.recent = [run,...data.recent].slice(0,12);
  try {
    localStorage.setItem(key,JSON.stringify(data));
    return true;
  } catch { return false; }
}
