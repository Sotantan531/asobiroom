import {distance,panels,sight,navigation,litAt} from '/dev/sector-03/floor.js';
import * as floor from './studio-floor.js';

export const lift={id:12,x:0,z:-14.87,label:'昇降機',verb:'昇る'};
const locations=[
  // Case tops are 1.1 m at render time. Offset each brass tag to clear
  // the existing raised price placard and merchandise at the midpoint.
  [-1.9,12.65,.512],[-6.79,12.4,1.1],[-5.98,-2.8,1.1],[-11.74,-7.65,1.1],
  [1.84,-12.6,1.1],[11.74,-7.65,1.1],[5.98,-2.8,1.1],[6.79,12.4,1.1],
];
export const traits=['視線','足音','先回り','視線','足音','先回り','視線','足音'];
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const aim=(p,t)=>Math.atan2(t.x-p.x,p.z-t.z);
const toward=(p,t)=>Math.cos(delta(aim(p,t),p.yaw));
const inFront=(p,t)=>Math.abs(p.pitch)<.61&&toward(p,t)>.84;
const near=(p,t,d=1.94)=>distance(p,t)<d;
const two=n=>String(n).padStart(2,'0');
const newEcho=()=>({
  i:8,x:4.31,z:-5.42,yaw:Math.PI,wake:false,stun:0,delay:0,lit:false,focus:0,
  step:0,pace:0,gaze:0,drift:0,anchor:{x:0,z:-4},memory:0,roam:0,speed:0,
});

export function circuit(random) {
  const times=[6+Math.floor(random()*10),23+Math.floor(random()*9),42+Math.floor(random()*15)];
  return [[0,1,7],[2,6],[3,4,5]].map((pool,i)=>{
    const minute=times.splice(Math.floor(random()*times.length),1)[0];
    const shop=pool[Math.floor(random()*pool.length)];
    const [x,z,y]=locations[shop];
    return {id:i+9,shop,x,z,y,minute,label:floor.sites[i].label,time:'21:'+two(minute),picked:false,verb:'拾う'};
  });
}
export const done=(s,b)=>b.picked&&!!(s.off&1<<b.shop);
export const progress=s=>s.shift.badges.filter(b=>done(s,b)).length;
export const station=(s,id)=>id>=20?floor.sites[id-20]:id===12?lift:s.shift.badges[id-9];
export const activeReel=(q,i)=>q.queue.includes(i);
export function objective(s) {
  const q=s.shift;
  if(q.upper){
    if(q.choice)return floor.escape;
    // Keep the actual tape order a puzzle. The directory shows which
    // machine belongs to each tag and the times stamped on it.
    return null;
  }
  for(const b of q.badges) {
    if(!b.picked)return b;
    if(!done(s,b))return {...panels[b.shop],label:two(b.shop+1)+' 消灯'};
  }
  return lift;
}
export function prompt(s,id) {
  const q=s.shift,t=station(s,id);
  if(id===12)return progress(s)===3?'中3階の放送室へ':'札を3枚集め、対応する売場を消灯';
  if(id<12)return '当番札 '+t.label+'　'+t.time+' を回収';
  if(id===26)return q.choice?'昇降機で退勤する':'館内放送を完了するまで待機';
  if(id===25)return !s.light||!inFront(s.player,t)?'正面からライトで机を調べる':'社員証に、母の名前がある';
  if(id>=23)return q.choice?'録音済み　昇降機へ':q.queue.length<3?'先に3台のテープを再生':
    !inFront(s.player,t)?t.label+'卓を正面に向けて操作':
    id===23?'名簿を消す　やり直せない':'名簿を館内放送で読み上げる';
  return activeReel(q,id-20)?'再生済み　次の機械へ':'録音 '+t.label+'　'+q.badges[id-20].time;
}
export function closing(s,lvl,emit,random,caught) {
  const badges=circuit(random);
  const q=s.shift={
    badges,upper:false,queue:[],choice:'',mistakes:0,employee:false,spare:0,arrival:0,alarm:0,
    echo:newEcho(),order:[0,1,2].sort((i,j)=>badges[i].minute-badges[j].minute),
  };
  const minds=s.enemies.map(e=>({
    role:traits[e.i],nav:navigation(),memory:0,wait:0,home:{x:e.x,z:e.z},
    last:{x:e.x,z:e.z},goal:{x:e.x,z:e.z},still:false,
  }));
  const route=floor.route();
  const waypoint={x:0,z:0};
  const rounds=[{x:0,z:2.37},{x:-4.55,z:-2.95},{x:0,z:-5.67},{x:4.55,z:-2.95}];
  function enter() {
    q.upper=true;
    q.arrival=1.1;
    s.player={x:0,z:5.89,yaw:0,pitch:-.05};
    s.lit=false;s.area=-1;s.grace=1.32;s.light=false;
    s.exhausted=s.tired=false;s.wind=s.battery=1;
    s.danger=s.pace=s.stagger=s.opening=0;
    s.nearest=null;s.killer=null;
    emit('lift');
  }
  function wake() {
    const e=q.echo;
    if(!e.wake) {
      e.wake=true;e.delay=2.63;
      emit('echo');
    }
    e.memory=6;
    e.anchor.x=s.player.x;e.anchor.z=s.player.z;
  }
  function target() {
    const p=s.player;
    if(q.upper){
      if(q.arrival>.35)return -1;
      let closest=2.16,id=-1;
      for(const t of floor.sites){
        if(t.id===25&&q.employee)continue;
        const d=distance(t,p);
        if(d<closest&&(t.id<23||d<1.86)){id=t.id;closest=d;}
      }
      return id;
    }
    if(near(p,lift,2.17))return 12;
    for(const b of q.badges)if(!b.picked&&near(p,b,1.82)&&sight(p,b))return b.id;
    return -1;
  }
  function use(id) {
    if(id<12) {
      const b=station(s,id);
      if(b.picked)return false;
      b.picked=true;
      emit('take',b);
      return true;
    }
    if(id===12) {
      if(progress(s)<3){emit('missing');return false;}
      enter();return true;
    }
    if(id===26) {
      if(!q.choice){emit('unfinished');return false;}
      s.phase='escape';s.age=0;s.success=true;s.light=false;
      emit('door');return true;
    }
    if(id===25) {
      if(!s.light||!inFront(s.player,floor.sites[5])){emit('hidden');return false;}
      q.employee=true;emit('mother');return true;
    }
    if(id>=23){
      if(q.choice)return false;
      if(q.queue.length<3){emit('unfinished');return false;}
      if(!inFront(s.player,station(s,id))){emit('console',id);return false;}
      q.choice=id===23?'erase':'voice';
      if(id===23)q.echo.stun=6.4;
      else{wake();q.echo.delay=.28;}
      s.grace=Math.max(1.32,s.grace);
      s.wind=1;s.tired=false;
      emit('send',q.choice);
      return true;
    }
    if(q.spare>0 || activeReel(q,id-20))return false;
    wake();
    q.spare=.42;
    if(q.order[q.queue.length]!==id-20) {
      q.queue.length=0;q.mistakes++;
      q.alarm=2.8;
      emit('wrong');return false;
    }
    q.queue.push(id-20);
    s.battery=Math.min(1,s.battery+.23);
    if(s.battery>.2)s.exhausted=false;
    emit('correct',q.queue.length);
    return true;
  }
  // Each dressing room has a different last instruction. The figures
  // still obey the original switch delays, lit floor and lamp cone.
  function sense(dt) {
    const p=s.player;
    for(const e of s.enemies)if(e.wake) {
      const m=minds[e.i];
      const d=distance(p,e);
      const visible=d<11&&sight(p,e);
      const watched=visible&&inFront(p,e);
      m.wait=Math.max(0,m.wait-dt);
      if(m.role==='視線'){
        if(watched && d>1.23 && !s.light) m.wait=.33;
        m.still=m.wait>0;
      }
      if(m.role==='足音'){
        const alert=visible&&(s.light||d<2.65)||s.flash>0&&d<10||
          s.pace>.44&&d<(s.run?12.68:4.29) || s.count===8;
        if(alert){
          m.memory=3.5;
          m.last.x=p.x;m.last.z=p.z;
        }else m.memory=Math.max(0,m.memory-dt);
        m.goal=m.memory?m.last:m.home;
        m.nav.update(m.goal,s.off);
      }
      if(m.role==='先回り') {
        const focus=progress(s)===3?lift:objective(s)||p;
        const range=distance(p,focus);
        const lead=range<=1||d<3?0:Math.min(.7,3.92/range);
        const x=p.x+(focus.x-p.x)*lead,z=p.z+(focus.z-p.z)*lead;
        const wait=litAt(x,z,s.off);
        m.goal.x=wait?p.x:x;
        m.goal.z=wait?p.z:z;
        m.nav.update(m.goal,s.off);
      }
      e.glass=m.still;
    }
  }
  function steer(e,nav,visible,d) {
    const m=minds[e.i];
    const cautious=m.role==='足音';
    if(!cautious && (d<=1.1&&visible))return s.player;
    const path=m.role==='視線'?nav:m.nav;
    if(path.steer(e,e.goal))return e.goal;
    if(cautious&&!m.memory)return e;
    return visible?s.player:e;
  }
  function speed(e) {
    const m=minds[e.i];
    if(m.role==='視線')return m.still?0:1.22;
    if(m.role==='足音')return m.memory?1.12:.42;
    return .98;
  }
  function track(dt) {
    const p=s.player,e=q.echo;
    for(const k of ['arrival','alarm','spare'])q[k]=Math.max(0,q[k]-dt);
    s.area=-1;s.lit=false;
    if(!e.wake)return;
    e.delay=Math.max(0,e.delay-dt);e.stun=Math.max(0,e.stun-dt);
    const d=distance(e,p),clear=floor.sight(e,p);
    const visible=clear&&d<8.8;
    e.lit=visible&&s.light&&inFront(p,e);
    if(e.lit&&!e.delay&&!e.stun) {
      e.focus+=dt;
      if(e.focus>=.72){e.stun=3.55;e.focus=0;s.evaded++;emit('echo-stun');}
    }else e.focus=Math.max(0,e.focus-dt*2.5);
    const hears=s.pace>.4&&d<(s.run?10.8:3.6);
    if(visible||hears) {
      e.memory=4.1;e.anchor.x=p.x;e.anchor.z=p.z;
    }else e.memory=Math.max(0,e.memory-dt);
    if(!e.memory){
      const next=rounds[e.roam];
      if(distance(next,e)<.68)e.roam=(e.roam+1)%rounds.length;
      Object.assign(e.anchor,rounds[e.roam]);
    }
    const goal=route.steer(e,e.anchor,waypoint)?waypoint:e.anchor;
    const dx=goal.x-e.x,dz=goal.z-e.z;
    const length=Math.hypot(dx,dz);
    const rush=visible&&d<3.2;
    const heading=rush||length<.05?aim(e,p):Math.atan2(dx,-dz);
    const eye=visible?clamp(delta(e.yaw,aim(e,p)),-1.14,1.14):0;
    e.gaze+=(eye-e.gaze)*Math.min(1,dt*8);
    let speed=0;
    if(!e.delay&&!e.stun&&!e.lit) {
      if(visible&&d<.83&&!s.grace){
        caught(e);
        e.stun=Math.max(e.stun,2.86);
        return;
      }
      if(length>.015){
        const v=(1.32+lvl.speed*.47)*(e.memory?1:.51)*(q.alarm?1.22:1);
        const stride=Math.min(length,dt*v),ox=e.x,oz=e.z;
        floor.slide(e,dx*stride/length,dz*stride/length);
        speed=Math.hypot(e.x-ox,e.z-oz)/dt;
        e.step+=speed*dt;
      }
      e.yaw+=delta(heading,e.yaw)*Math.min(1,dt*8);
    }
    e.pace+=(speed-e.pace)*(1-Math.exp(-dt*13));
    s.danger=clamp(1-(d+(e.stun?3:e.delay?2:0)+(visible?0:2.42))/9.2);
    s.enemyAngle=delta(aim(p,e),p.yaw);s.nearest=e;
  }
  return {use,target,sense,steer,speed,track,slide:floor.slide};
}
