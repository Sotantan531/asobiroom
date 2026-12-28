// The runner's clock starts at contact. Timing for the score and the two
// renderers comes from this same piecewise route through the bags.
const D=27.432/Math.SQRT2;
export const bags=[[0,0],[D,-D],[0,-2*D],[-D,-D],[0,0]].map(([x,z])=>({x,z}));
const stride=3.32; // including rounding a base, in seconds
export const touch=(r,bag=r.end)=>bag<=r.n?0:r.start+r.duration+(bag-r.n-1)*stride;
export function runnersFor(mask,outs,trace){
  // With fewer than two out, read the liner before breaking. With two
  // out there is no risk of being doubled off on a catch.
  const read=outs===2?0:Math.min(.56,.16*(trace.ground?.t??trace.t));
  const runs=[{n:0,end:0,start:0,duration:4.24}];
  for(let n=1;n<4;n++)if(mask&(1<<(n-1))){
    runs.push({n,end:n,start:read,duration:outs===2?3.06:3.36});
  }
  return runs;
}

export function runnerAt(r,t){
  if(r.out&&t>r.out+.84)return null;
  const dt=Math.max(0,Math.min(t,r.out??Infinity)-r.start);
  const step=dt<=r.duration?Math.pow(dt/r.duration,r.n?1.1:1.27):1+(dt-r.duration)/stride;
  const s=Math.min(t,r.out??Infinity)>=touch(r)?r.end:Math.min(r.end,r.n+step);
  if(s>=4)return null;
  const i=Math.floor(s),a=bags[i],b=bags[i+1],u=s-i;
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:Math.atan2(b.x-a.x,b.z-a.z),
    run:s<r.end&&dt>0&&(!r.out||t<r.out)};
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
