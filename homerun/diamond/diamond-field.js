// Metres and seconds. A single fixed-step trace is used for the score,
// runner races, throw decisions, animation and both clients of a match.
import {POSITIONS,integrateBall,fenceCrossing,reboundAtFence} from '../../homerun-fielding.js?v=stadium1228a';
import {bags,touch,runnersFor,sendRunners,exitTime} from './running.js?v=stadium1228a';
export {bags,runnerAt} from './running.js?v=stadium1228a';
const HZ=120;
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
const outfielder=i=>i>=4&&i<=6;
const covers=[[],[1,3,7],[3,2],[0,2],[8,7]];

// Plan an actual route, including the receiver's arrival. Long throws
// use a cut-off man if he can get in line in time. The race evaluator
// and visible flight use the same legs, never a separate distance rule.
function defense({point,start,index,t,dive,wall}){
  const closest=(pool,b,from)=>pool.filter(i=>i!==from)
    .sort((i,j)=>dist(start[i],b)-dist(start[j],b))[0];
  const flight=(a,b)=>{
    const d=dist(a,b);
    return outfielder(index)?d/33.6*(1+.00225*d):d/32.8;
  };
  const leg=(from,to,a,b,available,bag,allowCarry=false)=>{
    const duration=flight(a,b);
    const release=Math.max(available,arrival(to,dist(start[to],b))-duration);
    const carryTime=available+dist(a,b)/6.5;
    const carry=allowCarry&&carryTime<release+duration&&dist(a,b)<8;
    return {from,to:carry?from:to,a,b,release:carry?available:release,at:carry?carryTime:release+duration,
      bag,deadline:Infinity,out:false,carry};
  };
  function route(bag,last){
    const from=last?.to??index,a=last?.b??point,b={...bags[bag],y:1.02};
    const to=closest(covers[bag],b,from);
    if(last){
      // Middle infielders can start a pivot before receiving the feed.
      const pivot=last.bag===2?.31:.40;
      return [leg(from,to,a,b,last.at+pivot,bag)];
    }
    const range=dist(a,b),chase=dist(start[from],a);
    const u=start[from];
    const turn=((a.x-u.x)*(a.x-b.x)+(a.z-u.z)*(a.z-b.z))/Math.max(1,chase*range);
    const turnCost=clamp(chase/6)*clamp(.5+.5*turn);
    // Glove to hand, plant the throwing foot, then turn into the throw.
    // A short underhand feed needs less of a wind-up than a long throw.
    const pickup=clamp((.86-a.y)/.8);
    let exchange=.315+.105*pickup+.16*clamp(range/30)+.12*turnCost;
    if(dive)exchange=.94+.12*clamp(range/20)+.10*turnCost;
    if(outfielder(from)){
      // A retreating fielder needs to brake, turn and plant before
      // throwing. A charge toward the infield already has momentum.
      exchange=(dive?1.06:.42+.17*pickup)+clamp(chase/13)*(.41+.39*turn)+(wall?.36:0);
    }
    const ready=t+exchange;
    if(range>74&&outfielder(from)){
      const mid={x:mix(a.x,b.x,.52),z:mix(a.z,b.z,.52),y:1.31};
      const cut=closest([2,3,0,1],mid,to);
      const first=leg(from,cut,a,mid,ready,0);
      if(first.release<=ready+.18)return [first,leg(cut,to,mid,b,first.at+.38,bag)];
    }
    return [leg(from,to,a,b,ready,bag,true)];
  }
  const paths=[null,...[1,2,3,4].map(b=>route(b))];
  return {paths,returns:paths.map(path=>path?.at(-1)),route};
}

export function resolve(trace,{runners=0,outs=0,target=0}={}){
  const {point,index,t,dive,catchFly}=trace;
  const throws=[],runs=runnersFor(runners,outs,trace);
  if(trace.automatic){
    for(const r of runs)r.end=Math.min(4,r.n+2);
    return {...trace,runs,throws,finish:t,verdict:{label:'エンタイトル二塁打',bases:2,out:false},outs:0};
  }
  const far=dist(point,bags[0]);
  const {paths,returns,route}=defense(trace);
  let killed=0,bases=0,label,split=null;
  function send(bag,runner,tag=0){
    const steps=throws.length?route(bag,throws.at(-1)):paths[bag];
    const s=steps.at(-1);
    if(runner){
      s.deadline=touch(runner,bag);
      s.tag=tag;
      s.out=s.at+tag<s.deadline;
      if(s.out){runner.out=s.at+tag;runner.forcedOut=!tag;killed++}
    }
    throws.push(...steps);
  }
  if(catchFly){
    killed++;runs[0].out=t;runs[0].end=1;
    label=dive?'ダイビングキャッチ':far<44?'内野フライ':'外野フライ';
    const third=runs.find(r=>r.n===3);
    if(third&&outs<2&&far>82){
      third.start=t;third.tagUp=true;third.duration=3.62;third.end=4;
      send(4,third,.16);
      label=third.out?'タッチアップ阻止':'犠牲フライ';
    }
  }else{
    let force=1;
    while(force<4&&(runners&(1<<(force-1))))force++;
    const canForce=bag=>returns[bag].at<touch(runs[bag-1],bag);
    const priority=outs===2?[1,2,3,4]:force===4?[4,2,1,3]:[2,1,3,4];
    const possible=priority.find(b=>b<=force&&canForce(b));
    if(!outfielder(index)||possible){
      const bag=target&&target<=force?target:outfielder(index)?possible:priority.find(b=>b<=force);
      for(const r of runs)if(r.n<force)r.end++;
      send(bag,runs[bag-1]);
      if(bag!==1&&throws.at(-1).out&&outs+killed<3)send(1,runs[0]);
      bases=killed?0:1;
      label=killed===2?'ダブルプレー':runs[0].out?'ゴロアウト':killed?'フォースアウト':'内野安打';
    }else{
      const races=sendRunners(runs,returns,outs,force);
      bases=runs[0].end;
      split={defense:returns[2].at+.16,batter:touch(runs[0],2)};
      // Prefer a close play on the lead runner. If there is no play,
      // keep the batter at first by returning the ball to second.
      races.sort((a,b)=>a.margin-b.margin);
      const race=races.find(x=>x.bag===target)??races.find(x=>x.margin<1.05)??races.find(x=>!x.r.n);
      if(race)send(race.bag,race.r,race.tag);else send(2,null);
      label=['','単打','二塁打','三塁打'][bases];
      if(killed)label+='・本塁タッチアウト';
    }
  }
  const last=throws.at(-1);
  const stop=last?last.at+(last.tag||0):t;
  const finish=outs+killed>=3?stop:Math.max(stop,...runs.map(r=>r.out||touch(r)));
  // Keep adjudication independent of how long the shot stays on screen.
  runs[0].through=!catchFly&&runs[0].end===1;
  const showUntil=Math.max(finish+.99,...runs.map(exitTime));
  return {...trace,runs,throws,finish,showUntil,outs:killed,split,verdict:{label,bases,out:!!runs[0].out}};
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
    const arm=throwing&&!throwing.carry;
    const follow=arm?clamp(1-Math.abs(t-throwing.release-.12)/.17):0;
    const wind=arm?clamp(1-Math.abs(throwing.release-t-.09)/.20):0;
    let yaw=Math.atan2(b.x-a.x,b.z-a.z);
    function face(goal,f){
      const da=Math.atan2(goal.x-b.x,goal.z-b.z)-yaw;
      yaw+=Math.atan2(Math.sin(da),Math.cos(da))*f*f*(3-2*f);
    }
    if(cover)face(cover.a,clamp((t-cover.at+.36)/.32));
    if(throwing){
      const begin=Math.max(cover?.at??play.t,throwing.release-.44);
      face(throwing.b,throwing.carry?clamp((t-throwing.release+.19)/.19):
        clamp((t-begin)/Math.max(.08,throwing.release-begin-.04)));
    }
    const lean=dive*1.49+(1-dive)*(scoop+(run?.15:0)+follow*.28);
    g.rotation.set(lean,yaw,0,'YXZ');
    g.position.set(mix(a.x,b.x,q),.16*dive+jump+(run?.065*Math.abs(Math.sin(t*14)):0)-scoop*(1-dive)*.52,mix(a.z,b.z,q));
    if(moving){
      const progress=(t-throwing.release)/(throwing.at-throwing.release);
      g.position.x=mix(b.x,throwing.b.x,progress);
      g.position.z=mix(b.z,throwing.b.z,progress);
    }
    // Cover the inside edge rather than occupying the runner's lane.
    const first=throwing?.carry?throwing:cover;
    if(first?.bag===1){
      const plant=clamp((t-first.at+.52)/.52);
      g.position.x-=.34*plant;g.position.z-=.34*plant;
    }
    g.userData.wind=wind;
    g.userData.follow=follow;
    g.userData.extension=dive;
    g.userData.scoop=scoop*(1-dive);
    pose(g,t*(i<4?16:14),run?(1-dive)*.96:0,main&&Math.abs(dt)<.27&&b.y>1.45||!!cover&&Math.abs(t-cover.at)<.21);
  });
}
