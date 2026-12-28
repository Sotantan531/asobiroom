// The runner's clock starts at contact. Timing for the score and the two
// renderers comes from this same piecewise route through the bags.
const D=27.432/Math.SQRT2;
export const bags=[[0,0],[D,-D],[0,-2*D],[-D,-D],[0,0]].map(([x,z])=>({x,z}));
const stride=3.32,basepath=27.432; // steady speed between turns
const clamp=x=>Math.min(1,Math.max(0,x));
export const touch=(r,bag=r.end)=>bag<=r.n?0:r.start+r.duration+(bag-r.n-1)*stride;
export function runnersFor(mask,outs,trace){
  // With fewer than two out, read the liner before breaking. With two
  // out there is no risk of being doubled off on a catch.
  const read=outs===2?0:Math.min(.48,.14*(trace.ground?.t??trace.t));
  const runs=[{n:0,end:0,start:.15,duration:4.09}];
  for(let n=1;n<4;n++)if(mask&(1<<(n-1))){
    runs.push({n,end:n,start:read,duration:outs===2?3.18:3.42});
  }
  return runs;
}

// A force out ends the score race immediately. The body keeps moving,
// including after the third out. Tags and fly outs have no such run-out.
export function exitTime(r){
  if(r.through)return touch(r)+.81;
  if(r.forcedOut)return touch(r)+.28;
  return r.out??touch(r);
}
export function runnerAt(r,t){
  const retired=r.out&&!r.forcedOut;
  if(retired&&t>r.out+.64||r.forcedOut&&!r.through&&t>exitTime(r))return null;
  const dt=Math.max(0,(retired?Math.min(t,r.out):t)-r.start);
  if(r.end===r.n)return {...bags[r.n],yaw:Math.atan2(-bags[r.n].x,-bags[r.n].z),run:false,speed:0,phase:0};
  const legs=r.end-r.n,elapsed=dt-r.duration-(legs-1)*stride;
  // Integrate a linear acceleration out of the box, then cruise. A
  // baserunner has a secondary lead; the batter starts from rest.
  const lead=r.n&&!r.tagUp?(r.start===0?3.05:2.35):0;
  const accel=r.n?.72:1.81;
  const brake=!r.through&&r.end!==4?.49:0;
  const peak=(basepath-lead)/(r.duration-accel/2-(legs===1?brake/2:0));
  const flat=basepath/(stride-brake/2);
  let meters=lead+peak*(dt<accel?dt*dt/(2*accel):dt-accel/2);
  let speed=peak*clamp(dt/accel);
  if(dt>=r.duration&&legs>1){
    const segment=Math.min(legs-1,1+Math.floor((dt-r.duration)/stride));
    speed=segment===legs-1?flat:basepath/stride;
    meters=basepath*segment+speed*(dt-r.duration-(segment-1)*stride);
  }
  if(r.through&&elapsed>=0){
    // A few steps down the foul line, easing off after touching first.
    const time=Math.min(1.15,elapsed);
    meters=basepath+peak*time*(1-time/2.3);
    speed=peak*(1-time/1.15);
  }else if(brake&&elapsed>=-brake){
    const v=legs>1?flat:peak,q=clamp(-elapsed/brake);
    meters=legs*basepath-.5*brake*v*q*q;
    speed=v*q;
  }
  if(r.end===4&&elapsed>=-1e-9)return null;
  const segment=Math.min(legs-1,Math.floor(meters/basepath));
  const i=r.n+segment,a=bags[i],b=bags[i+1];
  const u=meters/basepath-segment;
  const angle=Math.atan2(b.x-a.x,b.z-a.z);
  const turn=segment<legs-1?clamp((u-.88)/.24):0;
  const rounded=segment>0?clamp((.12-u)/.24):0;
  const yaw=angle+(turn-rounded)*Math.PI*.5;
  const run=speed>.05&&(!retired||t<r.out);
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw,run,
    speed:run?speed:0,phase:(meters-lead)*Math.PI/2.04};
}

// Once the ball beats the infield, work from the lead runner back.
// A runner holding on third blocks the runner behind but a runner
// crossing home frees it. No assumed extra bases for the whole team.
export function sendRunners(runs,returns,outs,force){
  const races=[];
  let ceiling=4;
  for(let i=runs.length-1;i>=0;i--){
    const r=runs[i];
    const limit=Math.min(ceiling,r.n===0?3:4);
    for(let bag=r.n+1;bag<=limit;bag++){
      const forced=r.n<force&&bag===r.n+1;
      const deadline=touch(r,bag);
      const at=returns[bag].at;
      // A throw to a force base only needs to beat the foot. A tag
      // takes longer. Account for it on both the decision and the play.
      const tag=forced?0:.16;
      const margin=at+tag-deadline;
      const cushion=r.n===0?(bag===2?0:.09):outs===2&&bag===4?-.10:bag===3?.22:.05;
      if(!forced&&margin<cushion)break;
      r.end=bag;
      if(!forced||bag!==1)races.push({bag,r,tag,margin});
    }
    ceiling=r.end===4?4:r.end-1;
  }
  return races.filter(s=>s.r.end===s.bag);
}
