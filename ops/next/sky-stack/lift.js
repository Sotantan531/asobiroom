// Pure command reducer. A placement is an integer millisecond within the
// current cycle and one focus bit. Drawing, replays and the room never set
// geometry, weather or scores. Use the same overlap/restore as classic.
import {H,base,evaluate,clamp} from '../../labs/sky-stack/floors.js';
import {rng,units,int} from './cities.js';

const tau=2*Math.PI;
export const gravity=9.81/units;
export const slow=.42;
export const wrap=(t,period)=>(t%period+period)%period;
const clean=n=>Math.round(n*1e6)*1e-6;

// Steady forced pendulum about a motorised, sway-compensated trolley.
// y is height of the top of the floor. During free fall, wind freezes
// at release. No Euler drift or frame-rate dependent impulses.
export function prepare(spec,p){
  const n=p.number,r=rng(spec.seed+Math.imul(n+71,938861));
  const axis=n%2?'z':'x';
  const course=spec.kind==='site'?spec.zone*1.1+spec.plot*.9:spec.kind==='studio'?1:4;
  const period=Math.max(4770,Math.round(9870-course*254-n*168+r()*580));
  const omega=tau*1000/period,radius=3.26+r()*.34,cable=.84+r()*.08;
  const start=Math.PI/2+(r()<.5?0:Math.PI)+r()*.14-.07,phase=r()*tau;
  const height=.35+r()*.12;
  const wind=spec.wind*(r()<.5?-1:1)*(.74+r()*.26);
  const pressure=wind*Math.abs(wind)*.0016;
  const square=gravity/cable,loss=2*.58*Math.sqrt(square);
  function response(frequency,force){
    const x=square-frequency*frequency,y=loss*frequency;
    return {amp:force/cable/Math.hypot(x,y),lag:Math.atan2(y,x)};
  }
  // Driving pressure varies as (.70 + .30 sin(gust))², including its
  // second harmonic. The servo compensates 91% of trolley acceleration.
  const motion=response(omega,.09*radius*omega*omega);
  const gust=response(2*omega,.42*pressure);
  const echo=response(4*omega,-.045*pressure);
  return {p,axis,period,omega,radius,cable,start,phase,height,wind,pressure,motion,gust,echo};
}

export function sample(stage,tick){
  const {axis,omega,radius,cable,start,phase,height,wind,pressure,motion,gust,echo}=stage;
  const a=start+omega*wrap(tick,stage.period)/1000,b=2*a+phase,d=2*b+Math.PI/2;
  const cart=radius*Math.sin(a),v=radius*omega*Math.cos(a);
  const dir=.7+.3*Math.sin(b);
  const theta=.535*pressure/gravity+motion.amp*Math.sin(a-motion.lag)+
    gust.amp*Math.sin(b-gust.lag)+echo.amp*Math.sin(d-echo.lag);
  const angular=omega*(motion.amp*Math.cos(a-motion.lag)+2*gust.amp*Math.cos(b-gust.lag)+
    4*echo.amp*Math.cos(d-echo.lag));
  const x=cart+cable*Math.sin(theta),y=height+cable*(1-Math.cos(theta));
  const vx=v+cable*Math.cos(theta)*angular,vy=cable*Math.sin(theta)*angular;
  const ax=pressure*dir*dir,air=wind*dir;
  const time=(vy+Math.sqrt(vy*vy+2*gravity*y))/gravity;
  const delta=clean(x+vx*time+ax*time*time/2);
  return {axis,cart,x,y,vx,vy,ax,time,delta,air};
}

export function block(stage,release,seconds=0){
  const {p,axis}=stage;
  const {x,y,vx,vy,ax,time,delta}=release;
  const t=clamp(seconds,0,time),dx=t===time?delta:x+vx*t+ax*t*t/2;
  const speed=vx+ax*t;
  return {...p,[axis]:p[axis]+dx,y:p.y+H+(t===time?0:y+vy*t-gravity*t*t/2),
    axis,anchor:p[axis],speed:Math.max(1e-4,Math.abs(speed)),dir:Math.sign(speed)||1,number:p.number+1};
}

// Find the nearest target crossing relative to this release in phase
// time, not a linear extrapolation using the current horizontal speed.
export function nearest(stage,tick){
  const at=t=>sample(stage,tick+t).delta;
  const zero=at(0),step=stage.period/100;
  if(zero===0)return 0;
  for(let j=1;j<=51;j++){
    const roots=[];
    for(const direction of [-1,1]){
      let a=direction*step*(j-1),b=direction*step*j;
      if(at(b)*zero>0)continue;
      for(let i=0;i<14;i++){
        const mid=(a+b)/2;
        if(at(mid)*zero>0)a=mid;else b=mid;
      }
      roots.push((a+b)/2);
    }
    if(roots.length)return roots.sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
  }
  throw Error('No target crossing');
}

export function create(spec){
  const p=base();
  return {spec,stack:[p],stage:prepare(spec,p),rows:[],score:0,focus:2,perfect:0,
    combo:0,peak:0,accuracy:0,done:false,won:false,stars:0};
}
export function tokenAt(stage,phase,focused){
  return wrap(Math.round(phase),stage.period)*2+Number(focused);
}
export function legal(run,token){
  return !run.done&&int(token,0,run.stage.period*2-1)&&(!(token%2)||run.focus>0);
}
export function accept(run,token){
  if(!legal(run,token))throw RangeError('Invalid placement');
  const {stage,spec}=run;
  const tick=token>>1,focused=!!(token%2);
  const release=sample(stage,tick),m=block(stage,release,release.time);
  const result=evaluate(stage.p,m,run.combo);
  const accuracy=result.miss?0:result.perfect?1:clean(result.accuracy);
  const points=result.miss?0:result.perfect?200:100+Math.round(80*accuracy);
  const stack=result.q?[...run.stack,result.q]:run.stack;
  const won=stack.length-1===spec.goal;
  const done=won||result.miss;
  const row={n:run.rows.length,token,tick,focused,stage,release,result,points,accuracy,offset:nearest(stage,tick)};
  const score=run.score+points+(won?600:0),total=run.accuracy+accuracy;
  const perfect=run.perfect+Number(result.perfect),peak=Math.max(run.peak,result.combo);
  const top=stack.at(-1),mean=clean(total/spec.goal);
  const stars=!won?0:mean>=.90&&perfect>=Math.ceil(spec.goal/4)&&Math.min(top.a,top.b)>=.96?3:
    mean>=.78&&Math.min(top.a,top.b)>=.96?2:1;
  return {spec,stack,stage:done?null:prepare(spec,top),rows:[...run.rows,row],score,
    focus:run.focus-Number(focused),combo:result.combo,perfect,peak,accuracy:total,won,done,stars};
}
export function replay(spec,inputs){
  if(!Array.isArray(inputs)||inputs.length>spec.goal)throw RangeError('Invalid command list');
  let run=create(spec);
  for(const token of inputs)run=accept(run,token);
  return run;
}
export function proof(run){
  return {v:1,mode:run.spec.mode,seed:run.spec.seed,inputs:run.rows.map(r=>r.token)};
}
export function verify(spec,data,points){
  if(data?.v!==1||data.mode!==spec.mode||data.seed!==spec.seed||!int(points,0,4600))return false;
  try{
    const run=replay(spec,data.inputs);
    return run.done&&run.score===points;
  }catch{return false}
}
