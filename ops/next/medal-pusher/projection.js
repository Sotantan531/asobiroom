// Use support points of the *existing* 16-sided medal and boxes. A shape-
// local override of Cannon's projection routine keeps axes, their order,
// clipping, solver and the precise vertices from the engine. It is active
// only inside a supported pair and touches no class or shared prototype.
const kind=Symbol('medal projection');
const diagonal=Math.SQRT2-1;
function project(vec,axis){
  const n=vec.normal;
  vec.reverse.vmult(axis,n);
  const offset=vec.origin.dot(n);
  const shape=vec.kind;
  if(shape.halfExtents){
    const h=shape.halfExtents;
    const width=Math.abs(h.x*n.x)+Math.abs(h.y*n.y)+Math.abs(h.z*n.z);
    vec.hi=width-offset;vec.lo=-width-offset;
    return;
  }
  const v=shape.vertices;
  const x=Math.abs(n.x),z=Math.abs(n.z);
  let upper,lower;
  if(x+z<1e-10){
    // Near the pole, the tiny radial differences can round to the same
    // value as the axial contribution. Compare every vertex then.
    upper=lower=v[0].dot(n);
    for(let i=1;i<32;i++){
      const f=v[i].dot(n);
      if(f>upper)upper=f;
      if(f<lower)lower=f;
    }
  }else{
    // The closest of eight compass points is at most one of the 16
    // angular steps away. Test the actual three vertices around each
    // pole. Opposite vertices can have slightly asymmetric roundoff.
    const octant=x<z*diagonal?(n.z<0?8:0):z<x*diagonal?(n.x<0?4:12):
      n.z<0?(n.x<0?6:10):(n.x<0?2:14);
    const a=2*octant+(n.y>0?1:0),b=a^17;
    upper=Math.max(v[(a+30)&31].dot(n),v[a].dot(n),v[(a+2)&31].dot(n));
    lower=Math.min(v[(b+30)&31].dot(n),v[b].dot(n),v[(b+2)&31].dot(n));
  }
  vec.hi=upper-offset;vec.lo=lower-offset;
}
function prepare(v,kind,p,q){
  v.kind=kind;
  // Reuse this hull's local origin for every single axis in its pair.
  v.origin.setZero();
  v.origin.vsub(p,v.origin);
  q.conjugate(v.reverse).vmult(v.origin,v.origin);
  v.reverse.set(q.x,q.y,q.z,-q.w);
}
function target(C){
  return {normal:new C.Vec3(),origin:new C.Vec3(),reverse:new C.Quaternion(),kind:null,hi:0,lo:0};
}
export function optimise(C){
  const a=target(C),b=target(C);
  const base=C.ConvexPolyhedron?.prototype;
  if(!base?.findSeparatingAxis||!base.testSepAxis)return shape=>shape;
  let active=null;
  function find(other,p,q,x,r,out,la,lb){
    if(active||!other[kind])return base.findSeparatingAxis.call(this,other,p,q,x,r,out,la,lb);
    prepare(a,this[kind],p,q);
    prepare(b,other[kind],x,r);
    active=other;
    try{return base.findSeparatingAxis.call(this,other,p,q,x,r,out,la,lb)}
    finally{active=null}
  }
  function overlap(axis,other,p,q,x,r){
    if(other!==active)return base.testSepAxis.call(this,axis,other,p,q,x,r);
    project(a,axis);
    project(b,axis);
    if(a.hi<b.lo||b.hi<a.lo)return false;
    const left=a.hi-b.lo,right=b.hi-a.lo;
    return left<right?left:right;
  }
  return shape=>{
    const hull=shape.convexPolyhedronRepresentation||shape;
    if(shape.halfExtents&&hull.vertices.length===8||
      shape.numSegments===16&&shape.radiusTop===shape.radiusBottom&&hull.vertices.length===32){
      hull[kind]=shape;
      hull.findSeparatingAxis=find;
      hull.testSepAxis=overlap;
    }
    return shape;
  };
}
