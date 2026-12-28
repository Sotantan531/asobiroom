// C1 Hermite interpolation across hand-authored pose keys. A
// monotonic slope limiter keeps the wrist and ankles inside each interval.
export function sampleKeys(keys,t){
  let i=1;
  while(i<keys.length-1&&t>keys[i][0])i++;
  const a=keys[i-1],b=keys[i],h=b[0]-a[0],q=Math.min(1,Math.max(0,(t-a[0])/h));
  function slope(idx,k){
    const prev=keys[idx-1],p=keys[idx],next=keys[idx+1];
    if(!prev||!next)return 0;
    const l=(p[k]-prev[k])/(p[0]-prev[0]),r=(next[k]-p[k])/(next[0]-p[0]);
    return l*r<=0?0:2*l*r/(l+r);
  }
  return a.slice(1).map((v,j)=>v+(b[j+1]-v)*q*q*(3-2*q)
    +h*q*(1-q)*((1-q)*slope(i-1,j+1)-q*slope(i,j+1)));
}
export function barrel(V,hand,t,load,tilt,grip0,gripHit,end,speed,face=0){
  // The handle leads the barrel. The centre of percussion crosses the
  // reticle at 70 ms with a continuous, nonzero angular velocity.
  const [x,y,z,angle,elev]=sampleKeys([
    [0,grip0.x,grip0.y,grip0.z,1.95,1.1-.16*load],
    [.032,.46*grip0.x+.54*gripHit.x,gripHit.y*.54+grip0.y*.46,.286,1.35,.49+tilt*.55],
    [.07,gripHit.x,gripHit.y,gripHit.z,0,tilt],
    [.113,.862*gripHit.x+.138*end.x+.071*hand,gripHit.y+.094,-.447,-1.5,tilt*.68+.245],
    [.20,end.x+.062*hand,end.y-.144,end.z-.098,-2.55,.41],
    [.34,end.x,end.y,end.z+.163,-3.8,.58],
  ],t);
  const dt=t-.07;
  const rad=angle+face*Math.max(0,1-(dt/.069)**2)**2-dt*Math.max(0,1-(dt/.037)**2)**2*((speed-7.4)/.65-35.2);
  const axis=V(hand*Math.cos(rad)*Math.cos(elev),Math.sin(elev),Math.sin(rad)*Math.cos(elev));
  return {grip:V(x,y,z),axis};
}
const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
export function collision({pitchSpeed,head,dx,dy,radius,sweet,timing,hand=1,height=1,pitchVy=0,pitchVx=0}){
  const incoming=pitchSpeed/3.6;
  const x=dx/(radius+.037),y=dy/(radius+.037);
  const phase=bound(timing*(1+.005*(pitchSpeed-135))/.123,-1,1);
  const quality=bound(1-.73*x*x-.50*y*y-.55*phase*phase,.04,1);
  // Effective collision efficiency decreases away from the sweet spot.
  // Outgoing normal speed = bat speed + efficiency * closing speed.
  const bat=head*(1-.31*phase*phase-.16*x*x);
  const efficiency=.201*quality-.034;
  const angleIn=Math.atan2(pitchVy,incoming);
  const attack=(9+(1.1-height)*5-5*phase)*Math.PI/180;
  const normal=Math.asin(bound(y*1.18,-.985,.985));
  const loft=bound(attack+normal*.91-angleIn*.24-.08*Math.abs(x),-1,1.465);
  const spray=bound((phase*.98+x*.34)*hand+Math.atan2(pitchVx,incoming)*.23,-1.5,1.5);
  const speed=(bat+efficiency*(bat+incoming))*Math.sqrt(quality)*(.94+.06*Math.cos(normal));
  const spin={back:bound((y*348+attack*192-2*pitchVy)*(.63+.37*quality),-235,385),
    side:bound((-x*155-phase*86)*hand+pitchVx*3,-225,225)};
  return {speed,angle:loft*180/Math.PI,spray,spin,quality,sweetHit:Math.hypot(dx,dy)<=sweet,
    velocity:{x:Math.sin(spray)*Math.cos(loft)*speed,y:Math.sin(loft)*speed,z:-Math.cos(spray)*Math.cos(loft)*speed}};
}
