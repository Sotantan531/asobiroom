import { shape } from './shapes.js';
import { plainSpindle, carvedSpindle, stairNewel, rails, railGauge, railFacets, shaftCount } from '../world/banisters.js';

// Match scene/stairs.js in metres. Treads, nosings, timber and individual
// balusters cut sight lines. The capsule still rolls on a continuous incline.
function optical(out, dimensions) {
  out.push(shape({ ...dimensions, solid:false }));
}

function tube(out, track, count, level, radius, sides=9) {
  // A transported polygon bends a little inside the chord between two
  // yaw samples. Include that turn as well as the flat between vertices.
  radius *= Math.cos(Math.PI/sides) * (count>1 ? .97 : 1);
  let a = track(0);
  for (let i = 1; i <= count; i++) {
    const b = track(i / count);
    const dx = b.x - a.x, dz = b.z - a.z;
    const w = Math.hypot(dx,dz), rot = -Math.atan2(dz,dx), rise = (b.y-a.y) / w;
    // Two inscribed bars approximate the round tube, never filling the
    // opening between two spindles or the hollow below the handrail.
    for (const wide of [true,false]) {
      const h = radius * (wide ? 0.98 : 1.72) * Math.sqrt(1 + rise * rise);
      // The caps are perpendicular to the tilted sweep. A vertical
      // prism reaching all the way to either endpoint would overhang.
      // The widest helical underside turns by 4.1° per section. At
      // that bend include the lateral reach of the first adjacent ring.
      const cut=.5*h*Math.abs(rise)/(1+rise*rise)+(count>1 ? .083*radius : 0)+.0001;
      const left=Math.max(0,cut-(i-1)*w),right=Math.max(0,cut-(count-i)*w);
      if (left+right>=w) continue;
      const t=.5+(left-right)/w*.5;
      optical(out, {
        x:a.x+t*dx, y:a.y+(b.y-a.y)*t-h*.5+level, z:a.z+t*dz,
        w:w-left-right, h, d:radius * (wide ? 1.72 : 0.98), rot, rise,
      });
    }
    a = b;
  }
}

// A hexagonal post hides less than the enclosing cylinder. Two trapezoids
// reproduce both slanted edges on either side of its long diagonal, even
// when a stair is rotated. Keep the mask just inside the Float32 boundary.
function post(out, x, y, z, rot) {
  const r = plainSpindle[0][1] - .00002, w = Math.sqrt(3) * r * .5;
  for (const side of [-1, 1]) {
    const u = w * .5 * side;
    optical(out, {x:x+Math.cos(rot)*u, y, z:z-Math.sin(rot)*u, rot, w,
      h:plainSpindle[1][0], d:r*1.5, flare:-side/Math.sqrt(3)});
  }
}
function turned(out, x, y, z, profile, sides, cuts, limit=Infinity) {
  const bound = Math.cos(Math.PI/sides);
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i-1], b = cuts[i];
    let r = limit;
    for (let j=a; j<=b; j++) r = Math.min(r, profile[j][1]*bound);
    const h = profile[b][0] - profile[a][0];
    optical(out,{x,y:y+profile[a][0],z,h,r:r-.00002});
  }
}
function banister(out, track, count, spiral, rot=0) {
  for (let i = 0; i <= count; i++) {
    const {x,y,z} = track(i / count);
    if (!i || i === count) {
      turned(out,x,y-.04,z,stairNewel,8,[0,1,3,5,6,9]);
      optical(out,{x,y:y+1.09,z,h:.115,r:.047});
    } else if (spiral) {
      // Stay within the intersection of the two visible LODs.
      const limit = plainSpindle[0][1] * Math.cos(Math.PI/6);
      turned(out,x,y-.08,z,carvedSpindle,7,[0,3,5,8],limit);
      optical(out,{x,y:y-.08+carvedSpindle[8][0],z,h:.21,r:limit-.00002});
    } else post(out,x,y-.08,z,rot);
  }
  for (const y of rails)
    tube(out,track,spiral ? count * 3 : 1,y,railGauge(y,spiral),railFacets(spiral));
}

export function flightSight(f,out) {
  const {ax,az,startX,startZ,length,w,steps,y1,y2} = f;
  const rise = (y2-y1)/steps, run = length/steps, rot = -Math.atan2(az,ax);
  function part(at,y,len,span,h,slope=0) {
    optical(out,{ x:startX+at*ax, y, z:startZ+at*az, w:len,d:span,h,rot,rise:slope });
  }
  // At both caps the bevel removes .73 of its width, and the edge
  // joining the two diagonals removes a little more at the corners.
  function step(at,y,len,span,h,e) {
    part(at,y,len-1.76*e,span-1.76*e,h);
    part(at,y+e,len,span-2*e,h-2*e);
  }
  for (let i=0; i<steps; i++) {
    const y = y1 + i * rise, at = run * (i+0.5);
    step(at,y-0.168,run+0.004,w,rise+0.129,.009);
    step(at-0.015,y+rise-0.054,run+0.032,w+0.028,0.053,.009);
    step(i*run-0.038,y+rise-0.046,0.031,w+0.013,0.028,.007);
  }
  const slope = (y2-y1)/length, d = Math.sqrt(1+slope*slope);
  const left=.119*slope/d,right=.017*slope/d,offset=(left-right)*.5;
  part(length/2+offset,(y1+y2)/2-0.13-0.119*d+offset*slope,length-left-right,w,0.136*d,slope);
  if (f.rails === 'both') for (const sign of [-1,1]) {
    const u = sign * (w / 2 - 0.068);
    const track = t => ({
      x:startX + ax * length * t + az * u,
      y:y1 + (y2-y1)*t + 0.39 * rise * (1-t),
      z:startZ + az * length * t - ax * u,
    });
    banister(out,track,shaftCount(length),false,Math.atan2(ax,az));
  }
}

export function spiralSight(f,out) {
  const {start,arc,steps,inner,outer,y1,y2} = f;
  const rise = (y2-y1)/steps, turn = arc/steps;
  function wedge(a,b,inside,outside,y,h) {
    const angle = (a+b)/2, span = Math.abs(b-a)/2;
    const u = (inside+outside) * Math.cos(span)/2;
    // The two radial sides meet at the newel, not the centre of a box.
    const flare = Math.tan(span);
    optical(out,{
      x:f.x + Math.cos(angle)*u,y,z:f.z + Math.sin(angle)*u,
      w:(outside-inside)*Math.cos(span), d:2*u*flare, h, rot:-angle, flare,
    });
  }
  for (let i=0; i<steps; i++) {
    const a = start + turn*i, b = a+turn, y = y1+rise*i;
    wedge(a,b,inner,outer,y-0.18,rise+0.127);
    wedge(a-0.0145*Math.sign(turn),b,inner-0.021,outer+0.021,y+rise-0.053,0.053);
  }
  for (const r of [inner+0.053,outer-0.061]) {
    const track = t => ({
      x:f.x + r*Math.cos(start+arc*t), z:f.z + r*Math.sin(start+arc*t), y:y1+(y2-y1)*t,
    });
    banister(out,t => {
      const p = track(t);
      p.y += 0.36 * rise;
      return p;
    },steps,true);
    // Join successive railing posts for body contact only. In particular,
    // a capsule on the aisle below cannot wedge between the first tread
    // and the central column. The optical gaps above remain independent.
    let a=track(0);
    for (let i=1;i<=steps;i++){
      const b=track(i/steps), dx=b.x-a.x, dz=b.z-a.z;
      out.push(shape({
        x:(a.x+b.x)/2, y:a.y-.088, z:(a.z+b.z)/2,
        w:Math.hypot(dx,dz),h:1.24+rise,d:.118,
        rot:-Math.atan2(dz,dx),opaque:false,
      }));
      a=b;
    }
    tube(out,track,steps*2,-0.14,0.118);
    tube(out,track,steps*2,-0.201,0.046);
  }
}
