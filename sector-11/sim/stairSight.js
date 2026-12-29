import { shape } from './shapes.js';

// Match scene/stairs.js in metres. Treads, nosings, timber and individual
// balusters cut sight lines. The capsule still rolls on a continuous incline.
function optical(out, dimensions) {
  out.push(shape({ ...dimensions, solid:false }));
}

function tube(out, track, count, level, radius) {
  let a = track(0);
  for (let i = 1; i <= count; i++) {
    const b = track(i / count);
    const dx = b.x - a.x, dz = b.z - a.z;
    const w = Math.hypot(dx,dz), rot = -Math.atan2(dz,dx), rise = (b.y-a.y) / w;
    // Two inscribed bars approximate the round tube, never filling the
    // opening between two spindles or the hollow below the handrail.
    for (const wide of [true,false]) {
      const h = radius * (wide ? 0.98 : 1.72) * Math.sqrt(1 + rise * rise);
      optical(out, {
        x:(a.x+b.x)/2, y:(a.y+b.y-h)/2 + level, z:(a.z+b.z)/2,
        w, h, d:radius * (wide ? 1.72 : 0.98), rot, rise,
      });
    }
    a = b;
  }
}

function banister(out, track, count, spiral) {
  for (let i = 0; i <= count; i++) {
    const {x,y,z} = track(i / count);
    if (!i || i === count) {
      optical(out,{x,y:y-0.04,z,h:1.1,r:0.062});
      optical(out,{x,y:y-0.04,z,h:0.30,r:0.081});
      optical(out,{x,y:y+0.92,z,h:0.14,r:0.074});
      optical(out,{x,y:y+1.09,z,h:0.115,r:0.052});
    } else optical(out,{x,y:y-0.08,z,h:1.06,r:spiral ? 0.029 : 0.033});
  }
  const r = spiral ? 0.059 : 0.044;
  for (const y of [0.069,0.938,1.007])
    tube(out,track,spiral ? count * 3 : 1,y,y === 0.938 ? r * 0.45 : r);
}

export function flightSight(f,out) {
  const {ax,az,startX,startZ,length,w,steps,y1,y2} = f;
  const rise = (y2-y1)/steps, run = length/steps, rot = -Math.atan2(az,ax);
  function part(at,y,len,span,h,slope=0) {
    optical(out,{ x:startX+at*ax, y, z:startZ+at*az, w:len,d:span,h,rot,rise:slope });
  }
  for (let i=0; i<steps; i++) {
    const y = y1 + i * rise, at = run * (i+0.5);
    part(at,y-0.168,run+0.004,w,rise+0.129);
    part(at-0.015,y+rise-0.054,run+0.032,w+0.028,0.053);
    part(i*run-0.038,y+rise-0.046,0.031,w+0.013,0.028);
  }
  const slope = (y2-y1)/length, d = Math.sqrt(1+slope*slope);
  part(length/2,(y1+y2)/2-0.13-0.119*d,length,w,0.136*d,slope);
  if (f.rails === 'both') for (const sign of [-1,1]) {
    const u = sign * (w / 2 - 0.068);
    const track = t => ({
      x:startX + ax * length * t + az * u,
      y:y1 + (y2-y1)*t + 0.39 * rise * (1-t),
      z:startZ + az * length * t - ax * u,
    });
    banister(out,track,Math.ceil(length / 0.51),false);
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
