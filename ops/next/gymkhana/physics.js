// Fixed-step harbour sprint. The endless game retains its own timing,
// speed curve and inputs. Its body, grip transition, steer impulse and
// wheelbase are the reference for this short deterministic trial.
import {port,clamp,duet,cup,date,int,career} from './port.js';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-';
const dt=1/120;
export const hz=30;
const quant=x=>Math.round(x*1e7)/1e7;
const round=ms=>Math.round(ms);
export function command(amount,force=false){
  if(!Number.isFinite(amount))throw RangeError('Steering');
  let axis=Math.round(clamp(amount,-1,1)*31);
  if(force&&axis&&Math.abs(axis)<15)axis=Math.sign(axis)*15;
  return alphabet[31+axis];
}
export const input=c=>alphabet.indexOf(c)-31;
export function ready(spec){
  return {spec,x:0,z:7,heading:0,vx:0,vz:0,speed:0,yaw:0,roll:0,pitch:0,slip:0,drift:false,
    steer:0,tick:0,hits:0,walls:0,penalty:0,wallTick:-80,driftTicks:0,flags:[],
    rows:[],done:false,finish:false,ms:0,score:0,stars:0,controls:''};
}
export function tally(s){
  const {rows,penalty,spec}=s;
  const passed=rows.reduce((n,row)=>n+Number(row.inside),0);
  const clean=rows.reduce((n,row)=>n+Number(row.clean),0);
  const drift=rows.reduce((n,row)=>n+Number(row.drift&&row.clean),0);
  const bull=rows.filter(r=>r.precise).length;
  const goal=spec.gates.length;
  return {passed,clean,bull,drift,stars:!s.finish||passed<goal?0:
    penalty?1:bull>=Math.ceil(goal/2)?3:2};
}
function tick(s,steer,drift){
  const target=clamp(15.5+s.rows.length*.16,15.5,20)-(drift?2.6:0);
  const before=s.z;
  const oldX=s.x;
  const sign=Math.sign;
  s.speed+=(target-s.speed)*dt*(s.speed<4?1.8:.92);
  const yawTarget=steer*(drift?1.48:.66)*(.45+.55*clamp(s.speed/15,0,1));
  if(drift&&s.steer*steer<-.22)s.yaw+=sign(steer)*.39;
  s.steer=steer;
  s.yaw+=(yawTarget-s.yaw)*dt*(drift?5:3.8);
  s.heading=quant(s.heading+s.yaw*dt);
  const grip=drift?1.25:6.1;
  s.vx=quant(s.vx+(Math.sin(s.heading)*s.speed-s.vx)*dt*grip);
  s.vz=quant(s.vz+(Math.cos(s.heading)*s.speed-s.vz)*dt*grip);
  s.x=quant(s.x+s.vx*dt);s.z=quant(s.z+s.vz*dt);
  const angle=s.heading-Math.atan2(s.vx,s.vz);
  s.slip=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
  s.drift=drift&&s.slip>.11&&s.speed>7;
  if(s.drift)s.driftTicks++;
  s.roll+=(clamp(-s.yaw*.13,-.20,.20)-s.roll)*dt*5;
  s.pitch+=(clamp((s.speed-target)*-.012,-.06,.06)-s.pitch)*dt*3;
  s.tick++;
  if(Math.abs(s.x)>29.6||s.z< -4){
    if(Math.abs(s.x)>29.6){
      const side=sign(s.x);
      s.x=side*29.5;
      s.vx=-side*Math.abs(s.vx)*.28;
    }
    if(s.z< -4){s.z=-3.98;s.vz=Math.abs(s.vz)*.28;}
    if(s.tick-s.wallTick>=75){
      s.wallTick=s.tick;s.walls++;s.penalty+=1200;s.speed*=.72;
      s.yaw*=.45;
    }
  }
  const i=s.rows.length,g=s.spec.gates[i];
  // Consecutive gates are at least 37 m apart. The car's forward
  // bumper-to-centre check uses the same 1.73 m cone clearance as the yard.
  if(Math.abs(s.z-g.z)<=1.73&&!s.flags[i]&&Math.hypot(Math.abs(s.x-g.x)-g.half,s.z-g.z)<1.73){
    s.flags[i]=true;s.hits++;s.penalty+=800;s.speed*=.84;
  }
  s.ms=round(s.tick*1000/120);
  if(before<g.z&&s.z>=g.z){
    const fraction=clamp((g.z-before)/(s.z-before),0,1);
    const x=oldX+(s.x-oldX)*fraction;
    const delta=quant(g.x-x);
    const inside=Math.abs(delta)<g.half;
    const clean=inside&&!s.flags[i];
    if(!inside)s.penalty+=3000;
    s.ms=round((s.tick-1+fraction)*1000/120);
    const precise=clean&&Math.abs(delta)<=Math.min(2.3,g.half*.42);
    s.rows.push({delta,inside,clean,drift:s.drift,precise,penalty:s.penalty,ms:s.ms,tick:s.tick,
      total:s.ms+s.penalty,speed:s.speed,steer,heading:s.heading});
    if(s.rows.length===s.spec.gates.length)s.finish=true;
  }
  if(s.finish||s.tick>=s.spec.limit*120){
    s.done=true;
    s.score=s.finish?s.ms+s.penalty:0;
    s.stars=tally(s).stars;
  }
}
export function drive(s,c){
  if(s.done||typeof c!=='string'||c.length!==1||input(c)<-31)throw Error('Steering sequence');
  const axis=input(c);
  const drift=Math.abs(axis)>=12;
  const steer=drift?Math.sign(axis)*Math.max(.48,Math.abs(axis/31)):axis/31;
  s.controls+=c;
  for(let n=0;n<4&&!s.done;n++)tick(s,steer,drift);
  return s;
}
export function replay(spec,log,record){
  if(typeof log!=='string'||log.length>spec.limit*hz||!/^[A-Za-z0-9-]*$/.test(log))return null;
  const s=ready(spec);
  record?.(s);
  for(let i=0;i<log.length;i++){
    if(s.done)return null;
    drive(s,log[i]);
    record?.(s);
  }
  return s;
}
export const proof=s=>({v:1,seed:s.spec.seed,t:s.controls});
export function verified(mode,seed,data,score,timeout=false){
  if(data?.v!==1||data.seed!==seed||Object.keys(data).sort().join(',')!=='seed,t,v'||
    !int(score,0,99999)||![duet,cup].includes(mode))return false;
  try{
    const s=replay(port(mode,seed),data.t);
    return Boolean(s?.done&&(s.finish?s.score===score:timeout&&score===99999));
  }catch{return false;}
}
export const monthly=(data,score,now)=>verified(cup,date(cup,now),data,score);
export function race({mode,seed},sender,msg){
  return mode===duet&&msg.type==='post'&&verified(duet,seed,msg.proof,msg.score,true);
}
