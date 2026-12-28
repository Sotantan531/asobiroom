// Metres and seconds. A single fixed-step trace is used for the score,
// runner races, throw decisions, animation and both clients of a match.
import {POSITIONS,integrateBall,fenceCrossing,reboundAtFence} from '../../homerun-fielding.js?v=stands20261211';
const HZ=120, D=27.432/Math.SQRT2;
export const bags=[[0,0],[D,-D],[0,-2*D],[-D,-D],[0,0]].map(([x,z])=>({x,z}));
export const names=['三塁手','一塁手','遊撃手','二塁手','左翼手','中堅手','右翼手','投手','捕手'];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,s)=>a+(b-a)*clamp(s);
const origins=POSITIONS.concat([[0,-18.2],[0,1.35]]).map(([x,z])=>({x,z}));
const stats=origins.map((_,i)=>i<4?[.245,7,6.4]:i<7?[.31,8.45,5.5]:i===7?[.43,6.45,5.2]:[.49,6.1,4.9]);
function reach(i,t){
  const [delay,v,a]=stats[i],dt=Math.max(0,t-delay),r=Math.min(dt,v/a);
  return a*r*r*.5+v*(dt-r);
}
function arrival(i,d){
  const [delay,v,a]=stats[i];
  return delay+(d*2*a<v*v?Math.sqrt(2*d/a):d/v+v/(2*a));
}
export function intercept(f,shift=0){
  const p={x:f.pos.x,y:f.pos.y,z:f.pos.z},v={x:f.vel.x,y:f.vel.y,z:f.vel.z};
  const start=origins.map(({x,z},i)=>({x,z:z+(i<4?4*shift:0)}));
  const path=[{...p}],spin={...f.spin};
  let ground=null,wall=null,dome=null,rolling=false;
  for(let tick=1;tick<=20*HZ;tick++){
    const t=tick/HZ,prev=path.at(-1);
    if(rolling){
      const speed=Math.hypot(v.x,v.z),k=Math.max(0,1-(2.55+.006*speed*speed)/(HZ*Math.max(.001,speed)));
      v.x*=k;v.z*=k;p.x+=v.x/HZ;p.z+=v.z/HZ;
    }else if(integrateBall(p,v,spin,false,1/HZ))dome??=t;
    if(!wall){
      const cross=fenceCrossing(prev,p);
      if(cross?.fair){
        if(cross.over&&!ground)return null; // existing grandstand and HR replay
        wall=t;
        if(cross.over)return {automatic:true,t,path,start}; // bounced over
        reboundAtFence(p,v,cross);
      }
    }
    if(!ground&&p.y<=.075&&Math.abs(p.x)>-p.z+.075)return {foul:true};
    if(!rolling&&p.y<=.075&&v.y<0){
      ground??={...p,t};p.y=.075;
      const hard=Math.hypot(p.x,p.z)<32;
      const k=(hard?.86:.79)*Math.max(.8,1-Math.abs(v.y)*.004);
      v.x*=k;v.z*=k;v.y*=hard?-.44:-.34;
      spin.back*=.38;spin.side*=.38;
      if(v.y<1.1){rolling=true;v.y=0}
    }
    path.push({...p});
    if(p.y>2.55||t<.24)continue;
    let best=null;
    for(let i=0;i<9;i++){
      if(i===8&&t<.68||t<stats[i][0])continue;
      const distance=dist(start[i],p),gap=distance-reach(i,t);
      const jump=Math.max(0,p.y-1.99);
      const dive=gap>.87-.5*jump;
      if(dive&&(t<.78||p.y>1.06||gap>1.81||i>=7))continue;
      // Don't leave the feet for a ball that can be gathered on the run.
      if(dive&&((p.x-start[i].x)*v.x+(p.z-start[i].z)*v.z<0||Math.hypot(v.x,v.z)<5))continue;
      if(!best||gap<best.gap)best={index:i,gap,dive,jump,distance};
    }
    if(best){
      const catchFly=!ground&&!wall;
      return {...best,t,catchFly,ground,wall,dome,start,path,point:{...p},
        distance:Math.hypot((ground||p).x,(ground||p).z)};
    }
  }
  throw Error('No fielder reached ball');
}
const runTime=(n)=>n?3.62:4.24;
const present=(mask,n)=>n===0||!!(mask&(1<<(n-1)));
export function resolve(trace,{runners=0,outs=0,target=0}={}){
  const {point,index,t,dive,catchFly,start}=trace;
  const throws=[],runs=[];
  for(let n=0;n<=3;n++)if(present(runners,n))runs.push({n,end:n,start:0,duration:runTime(n)});
  if(trace.automatic){
    for(const r of runs)r.end=Math.min(4,r.n+2);
    return {...trace,runs,throws,finish:t,verdict:{label:'エンタイトル二塁打',bases:2,out:false},outs:0};
  }
  const far=dist(point,bags[0]);
  const transfer=dive?1.06:point.y<.65?.59:.42;
  const ready=t+transfer;
  const flightTime=(a,b)=>dist(a,b)/32.8;
  const covers=[[],[1,3,7],[3,2],[0,2],[8,7]];
  const receiver=(bag,from)=>covers[bag].filter(i=>i!==from).sort((i,j)=>dist(start[i],bags[bag])-dist(start[j],bags[bag]))[0];
  let killed=0;
  function send(bag,runner){
    const last=throws.at(-1);
    const from=last?.to??index,a=last?.b??point,b={...bags[bag],y:1.02},to=receiver(bag,from);
    const available=last?last.at+.39:ready;
    // Hold the ball until a teammate can cover. A late defender cannot
    // slow down the actual throw or make a throw hang over the bag.
    const duration=flightTime(a,b);
    const release=Math.max(available,arrival(to,dist(start[to],b))-duration);
    const carryTime=available+dist(a,b)/6.5;
    const carry=!last&&carryTime<release+duration&&dist(a,b)<8;
    const at=carry?carryTime:release+duration;
    const deadline=runner?runner.start+runner.duration:Infinity;
    const out=!!runner&&at<deadline;
    throws.push({from,to:carry?from:to,a,b,release:carry?available:release,at,bag,deadline,out,carry});
    if(out){runner.out=at;killed++}
  }
  let bases=0,label;
  if(catchFly){
    killed++;runs[0].out=t;runs[0].end=1;
    label=dive?'ダイビングキャッチ':far<44?'内野フライ':'外野フライ';
    const third=runs.find(r=>r.n===3);
    if(third&&outs<2&&far>82){
      third.start=t;third.end=4;
      send(4,third);
      label=third.out?'タッチアップ阻止':'犠牲フライ';
    }
  }else{
    // A runner is forced only if every bag behind them is occupied.
    let force=1;
    while(force<4&&present(runners,force))force++;
    const deep=ready+flightTime(point,bags[2]);
    const extra=far>55&&deep>8.05?(ready+flightTime(point,bags[3])>11.8?3:2):1;
    for(const r of runs){
      if(r.n<force||far>43||extra>1)r.end=Math.min(4,r.n+extra);
    }
    let bag=target&&target<=force?target:outs===2?1:force===4?4:force>=2?2:1;
    if(extra>1)bag=extra;
    const runner=extra>1?null:runs[bag-1];
    send(bag,runner);
    if(bag!==1&&throws[0].out&&outs+killed<3)send(1,runs[0]);
    bases=runs[0].out?0:extra;
    label=killed===2?'ダブルプレー':runs[0].out?'ゴロアウト':killed?'フォースアウト':
      extra===3?'三塁打':extra===2?'二塁打':far<40?'内野安打':'単打';
  }
  return {...trace,runs,throws,finish:throws.at(-1)?.at??t,outs:killed,
    verdict:{label,bases,out:!!runs[0].out}};
}
export function fieldPlay(f,options={}){
  if(f.foul||f.defense.homeRun)return null;
  const trace=intercept(f,options.shift);
  return trace?.foul?trace:trace&&resolve(trace,options);
}
export function ballAt(play,t){
  if(t<=play.t||play.automatic)return play.path[Math.min(Math.round(t*HZ),play.path.length-1)];
  let p=play.point,time=play.t;
  for(const s of play.throws){
    if(t<s.release)return {...p,y:mix(p.y,1.53,(t-time)/(s.release-time))};
    if(t<s.at){
      const d=s.at-s.release,q=(t-s.release)/d;
      return {x:mix(s.a.x,s.b.x,q),z:mix(s.a.z,s.b.z,q),y:mix(1.53,s.b.y,q)+(s.carry?0:4.905*d*d*q*(1-q))};
    }
    p=s.b;time=s.at;
  }
  return p;
}
export function runnerAt(r,t){
  if(r.out&&t>r.out+.84)return null;
  const dt=Math.max(0,t-r.start);
  const step=dt<=r.duration?Math.pow(dt/r.duration,r.n?1.1:1.27):1+(dt-r.duration)/3.68;
  const s=Math.min(r.end,r.n+step);
  if(s>=4)return null;
  const i=Math.floor(s),a=bags[i],b=bags[i+1];
  return {x:mix(a.x,b.x,s-i),z:mix(a.z,b.z,s-i),yaw:Math.atan2(b.x-a.x,b.z-a.z),run:s<r.end&&dt>0};
}
export function moveFielders(play,t,players,pose){
  if(play.automatic)return;
  players.forEach((g,i)=>{
    if(i===7&&t<.28){g.position.y=-42;pose(g,0);return}
    const a=play.start[i],main=i===play.index;
    const cover=play.throws.find(s=>s.to===i&&!s.carry),throwing=play.throws.find(s=>s.from===i);
    const b=main?play.point:cover?.b||play.point;
    const d=dist(a,b),dt=t-play.t;
    const dive=main&&play.dive?clamp(1+dt/.32)*clamp(1-(dt-.13)/.66):0;
    const jump=main?play.jump*clamp(1-(dt/.32)**2):0;
    const scoop=main?clamp(1-Math.abs(dt)/.34)*clamp(1-b.y)*.68:0;
    const goal=main?Math.max(0,d-(play.dive?1.59:.51)):cover?d:Math.min(d*.32,i<4?3.3:6);
    const travelled=Math.min(goal,reach(i,t)),q=travelled/Math.max(.001,d);
    const moving=throwing?.carry&&t>=throwing.release;
    const run=moving?t<throwing.at:travelled<goal&&t>stats[i][0];
    const wind=throwing&&!throwing.carry?clamp(1-Math.abs(throwing.release-t-.09)/.26):0;
    const yaw=throwing&&t>throwing.release-.31?Math.atan2(throwing.b.x-b.x,throwing.b.z-b.z):
      cover&&t>=cover.at-.2?Math.atan2(cover.a.x-b.x,cover.a.z-b.z):Math.atan2(b.x-a.x,b.z-a.z);
    const lean=dive*1.49+(1-dive)*(scoop+(run?.15:0));
    g.rotation.set(lean,yaw,0,'YXZ');
    g.position.set(mix(a.x,b.x,q),.16*dive+jump+(run?.065*Math.abs(Math.sin(t*14)):0)-scoop*(1-dive)*.52,mix(a.z,b.z,q));
    if(moving){
      const progress=(t-throwing.release)/(throwing.at-throwing.release);
      g.position.x=mix(b.x,throwing.b.x,progress);
      g.position.z=mix(b.z,throwing.b.z,progress);
    }
    g.userData.wind=wind;
    g.userData.extension=dive;
    g.userData.scoop=scoop*(1-dive);
    pose(g,t*(i<4?16:14),run?(1-dive)*.96:0,main&&Math.abs(dt)<.27&&b.y>1.45||!!cover&&Math.abs(t-cover.at)<.21);
  });
}
