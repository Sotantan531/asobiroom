// Local-space, metre-based indexed geometry. Profiles, mouldings, joints
// and individual stones share this one vertex format with the GLB workshop.
import * as T from './three.js';
import {finish} from './surface.js';
export const PI=Math.PI, TAU=PI*2, {sin,cos,sqrt,abs,max,min,hypot,atan2}=Math;
export const up=[0,1,0], front=[0,0,1], right=[1,0,0];
export const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const length=a=>hypot(a[0],a[1],a[2]);
export const unit=a=>mul(a,1/(length(a)||1));
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const mix=(a,b,t)=>a+(b-a)*t;
export function rand(seed=863){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
export function span(a,b,n){return Array.from({length:n+1},(_,i)=>mix(a,b,i/n));}
export function circle(x,y,z,r,n=32,rise=1){
  return span(0,TAU,n).map(t=>[x+r*cos(t),y+r*rise*sin(t),z]);
}
export function local(p,u,v,w=0){
  const a=cos(p.rot||0), b=sin(p.rot||0);
  return [p.x+a*u+b*w,p.y+v,p.z+a*w-b*u];
}
export function makeGeometry(position,normal,uv,finish,index) {
  const g=new T.BufferGeometry();
  // GLB packing already owns tightly packed storage. BufferAttribute can
  // retain that storage. The typed Three constructors copy every vertex.
  const attr=(Type,a,stride,scale=false)=>new T.BufferAttribute(a instanceof Type?a:new Type(a),stride,scale);
  g.setAttribute('position',attr(Float32Array,position,3));
  g.setAttribute('normal',attr(Int8Array,normal,3,true));
  g.setAttribute('uv',attr(Float32Array,uv,2));
  g.setAttribute('finish',attr(Uint8Array,finish,4,true));
  g.setIndex(attr(position.length/3<65535?Uint16Array:Uint32Array,index,1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
export function packModel({parts},enemy=false){
  const nv=parts.reduce((n,p)=>n+p.geometry.attributes.position.count,0);
  const nf=parts.reduce((n,p)=>n+p.geometry.index.count,0);
  const pos=new Float32Array(nv*3),nor=new Int8Array(nv*3),uvs=new Float32Array(nv*2),col=new Uint8Array(nv*4);
  const ind=new (nv<65535?Uint16Array:Uint32Array)(nf);
  let i=0,j=0;
  for(const {geometry:g,material} of parts){
    const a=g.attributes, t=finish(enemy?'hunter':material);
    const normal=a.normal.array,uv=a.uv.array,color=a.color.array;
    pos.set(a.position.array,i*3);
    for(let k=0;k<g.index.count;k++)ind[j++]=g.index.array[k]+i;
    for(let k=0;k<a.position.count;k++,i++){
      for(let l=0;l<3;l++){
        nor[i*3+l]=Math.round(127*normal[k*3+l]);
        col[i*4+l]=Math.round(t.rgb[l]*color[k*3+l]);
      }
      col[i*4+3]=t.id;
      uvs[i*2]=uv[k*2]*t.u;
      uvs[i*2+1]=uv[k*2+1]*t.v;
    }
  }
  return makeGeometry(pos,nor,uvs,col,ind);
}

// Output is immutable. Borrow expandable typed work space until bake()
// takes its exact-size copy. A nested design never aliases a live builder.
let spare;
// Arch rings share only a handful of tessellation counts. The cached
// sweep contains the same closed endpoints as the original full circle.
const turns=[];
function section(n,phase=0){
  const table=turns[n];
  if(table&&phase===0)return table;
  const a=span(0,TAU,n);
  const result={a,x:a.map(i=>sin(i+phase)),z:a.map(i=>cos(i+phase))};
  if(phase===0)turns[n]=result;
  return result;
}
function buffers(capacity,old){
  const a={
    capacity,p:new Float32Array(capacity*3),n:new Int8Array(capacity*3),
    u:new Float32Array(capacity*2),t:new Uint8Array(capacity*4),
  };
  if(old)for(const key of ['p','n','u','t'])a[key].set(old[key]);
  return a;
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// A closed moulding has one shared tangent at the cut. Parallel transport
// around a spatial loop can accumulate twist. Spread the residual angle
// over the arc length so that normals and positions meet at the UV seam.
function closedSweep(points){
  const frames=[],m=points.length-1;
  let dist=0,prev;
  for(let i=0;i<=m;i++){
    const p=points[i%m],v=sub(points[(i+1)%m],points[(i+m-1)%m]);
    if(length(v)<1e-10)return null;
    const t=unit(v);
    if(i)dist+=length(sub(p,prev.p));
    let a;
    if(!i)a=unit(cross(abs(t[0])<.86?right:front,t));
    else{
      const d=1+dot(prev.t,t);
      if(d<1e-7)return null;
      a=unit(add(prev.A,add(prev.t,t),-dot(prev.A,t)/d));
    }
    const b=unit(cross(t,a));
    prev=frames[i]={p,A:a,B:b,t,dist};
  }
  const start=frames[0].A;
  const turn=atan2(dot(prev.B,start),dot(prev.A,start));
  for(let i=1;i<m;i++){
    const frame=frames[i],{A,B}=frame;
    const phi=frame.dist*turn/dist,c=cos(phi),s=sin(phi);
    frame.A=add(mul(A,c),B,s);
    frame.B=add(mul(B,c),A,-s);
  }
  frames[m]=frames[0];
  return frames;
}
export class Mason {
  constructor(far=false) {
    this.work=spare??buffers(2048);
    spare=null;
    this.indices=this.work.indices??new Uint32Array(6144);
    this.count=0;
    this.indexCount=0;
    this.origin=[0,0,0]; this.X=right; this.Y=up; this.Z=front;
    this.far=far;
    this.paint('stone');
  }
  paint(mat,tint=1){this.m=finish(mat,tint);return this;}
  xyz(x,y,z) {
    const {origin:o,X,Y,Z}=this;
    return [o[0]+x*X[0]+y*Y[0]+z*Z[0],o[1]+x*X[1]+y*Y[1]+z*Z[1],o[2]+x*X[2]+y*Y[2]+z*Z[2]];
  }
  basis(x,y,z) {
    const {X,Y,Z}=this;
    return [x*X[0]+y*Y[0]+z*Z[0],x*X[1]+y*Y[1]+z*Z[1],x*X[2]+y*Y[2]+z*Z[2]];
  }
  at(x,y,z,rot,create,tilt=0,roll=0){
    const {origin:o,X,Y,Z}=this;
    const a=cos(rot),b=sin(rot),c=cos(tilt),d=sin(tilt),s=sin(roll),t=cos(roll);
    const tx=this.basis(a*t+b*d*s,c*s,-b*t+a*d*s);
    const ty=this.basis(-a*s+b*d*t,c*t,b*s+a*d*t);
    const tz=this.basis(b*c,-d,a*c);
    this.origin=this.xyz(x,y,z);this.X=tx;this.Y=ty;this.Z=tz;
    create(this);
    this.origin=o;this.X=X;this.Y=Y;this.Z=Z;
    return this;
  }
  vert(x,y,z,nx,ny,nz,u,v,shade=1){
    const {X,Y,Z,origin:o,m}=this;
    const index=this.count++,j=3*index,k=4*index;
    if(index===this.work.capacity)this.work=buffers(index*2,this.work);
    const q=this.work;
    q.p[j]=o[0]+x*X[0]+y*Y[0]+z*Z[0];
    q.p[j+1]=o[1]+x*X[1]+y*Y[1]+z*Z[1];
    q.p[j+2]=o[2]+x*X[2]+y*Y[2]+z*Z[2];
    q.n[j]=Math.round(127*(nx*X[0]+ny*Y[0]+nz*Z[0]));
    q.n[j+1]=Math.round(127*(nx*X[1]+ny*Y[1]+nz*Z[1]));
    q.n[j+2]=Math.round(127*(nx*X[2]+ny*Y[2]+nz*Z[2]));
    q.u[index*2]=u*m.u;q.u[index*2+1]=v*m.v;
    q.t[k]=min(255,Math.round(m.rgb[0]*shade));
    q.t[k+1]=min(255,Math.round(m.rgb[1]*shade));
    q.t[k+2]=min(255,Math.round(m.rgb[2]*shade));
    q.t[k+3]=m.id;
    return index;
  }
  triangle(a,b,c){
    const i=this.indexCount;
    if(i===this.indices.length){
      const data=new Uint32Array(i*2);
      data.set(this.indices);
      this.indices=data;
    }
    this.indices[i]=a;this.indices[i+1]=b;this.indices[i+2]=c;
    this.indexCount+=3;
  }
  face(a,b,c,d,uv,norm,ao){
    const n=norm||unit(cross(sub(b,a),sub((d||c),a)));
    const u=uv||[[0,0],[length(sub(b,a)),0],[length(sub(b,a)),length(sub(c,b))],[0,d?length(sub(d,a)):0]];
    const x=n[0],y=n[1],z=n[2];
    const k=this.vert(a[0],a[1],a[2],x,y,z,u[0][0],u[0][1],ao?.[0]??1);
    this.vert(b[0],b[1],b[2],x,y,z,u[1][0],u[1][1],ao?.[1]??1);
    this.vert(c[0],c[1],c[2],x,y,z,u[2][0],u[2][1],ao?.[2]??1);
    this.triangle(k,k+1,k+2);
    if(d){
      this.vert(d[0],d[1],d[2],x,y,z,u[3][0],u[3][1],ao?.[3]??1);
      this.triangle(k,k+2,k+3);
    }
    return this;
  }
  // y is the lower surface. Fit UVs in local metres across seams.
  box(x,y,z,w,h,d,bevel=0,embedded=false){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
    if(bevel>0&&!this.far){
      const e=min(bevel,w*.33,d*.33,h*.42);
      const shape=(v,p)=>[[l+e,v,f-p],[r-e,v,f-p],[r-p,v,f-e],[r-p,v,b+e],[r-e,v,b+p],[l+e,v,b+p],[l+p,v,b+e],[l+p,v,f-e]];
      const a=shape(y,e*.73),q=shape(y+e,0),k=shape(t-e,0),g=shape(t,e*.73);
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        if(!embedded)this.face(a[i],a[j],q[j],q[i]);
        this.face(q[i],q[j],k[j],k[i]);
        this.face(k[i],k[j],g[j],g[i]);
      }
      if(!embedded)this.cap(a,[x,y,z],false);
      this.cap(g,[x,t,z],true);
      return this;
    }
    this.face([l,y,f],[r,y,f],[r,t,f],[l,t,f],[[l,y],[r,y],[r,t],[l,t]],front);
    this.face([r,y,b],[l,y,b],[l,t,b],[r,t,b],[[r,y],[l,y],[l,t],[r,t]],[0,0,-1]);
    this.face([l,y,b],[l,y,f],[l,t,f],[l,t,b],[[b,y],[f,y],[f,t],[b,t]],[-1,0,0]);
    this.face([r,y,f],[r,y,b],[r,t,b],[r,t,f],[[f,y],[b,y],[b,t],[f,t]],right);
    this.face([l,t,f],[r,t,f],[r,t,b],[l,t,b],[[l,f],[r,f],[r,b],[l,b]],up);
    this.face([l,y,b],[r,y,b],[r,y,f],[l,y,f],[[l,b],[r,b],[r,f],[l,f]],[0,-1,0]);
    return this;
  }
  cap(points,centre,top){
    const n=top?[0,1,0]:[0,-1,0];
    const start=this.vert(...centre,...n,centre[0],centre[2]);
    for(const p of points)this.vert(...p,...n,p[0],p[2]);
    for(let i=0;i<points.length;i++){
      const a=start+i+1,b=start+1+(i+1)%points.length;
      this.triangle(start,top?a:b,top?b:a);
    }
    return this;
  }
  // Row-major surface with analytic normals, u × v outward.
  grid(w,h,make,reverse=false){
    const m=this.count;
    for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
      make(x/w,y/h,x,y);
      if(x&&y){
        const i=m+y*(w+1)+x;
        if(reverse){
          this.triangle(i-w-2,i,i-w-1);this.triangle(i-w-2,i-1,i);
        }else{
          this.triangle(i-w-2,i-w-1,i);this.triangle(i-w-2,i,i-1);
        }
      }
    }
    return this;
  }
  // Radial sections [height,radius,optional baked shade], abrupt junctions
  // split on purpose to retain quirk beads and the fillets of a moulding.
  lathe(x,y,z,profile,n=12,cap=true,phase=0){
    const ring=section(n,phase);
    const capAt=([h,r],up)=>{
      const p=[];
      for(let i=0;i<n;i++)p.push([x+r*ring.x[i],y+h,z+r*ring.z[i]]);
      this.cap(p,[x,y+h,z],up);
    };
    let t=0;
    for(let j=1;j<profile.length;j++){
      const [v,r,ao=1]=profile[j-1], [w,s,bo=1]=profile[j];
      const len=hypot(w-v,r-s);
      if(!len)continue;
      const side=(w-v)/len, lift=(r-s)/len;
      const radius=max(r,s);
      for(let f=0;f<2;f++){
        const R=f?s:r, Y=y+(f?w:v), val=t+f*len;
        for(let i=0;i<=n;i++){
          const X=ring.x[i],Z=ring.z[i];
          const q=this.vert(x+R*X,Y,z+R*Z,side*X,lift,side*Z,ring.a[i]*radius,val,f?bo:ao);
          if(f&&i){
            this.triangle(q-n-2,q-n-1,q);this.triangle(q-n-2,q,q-1);
          }
        }
      }
      t+=len;
    }
    if(cap){
      capAt(profile[0],false);capAt(profile.at(-1),true);
    }
    return this;
  }
  // Sweep circular or tapered sections along a 3-D path. A transported
  // frame avoids sudden roll in curved pipes, vines and rib mouldings.
  tube(points,radius,n=8,extend=false){
    const frames=[],m=points.length-1,ring=section(n);
    const loop=m>=3&&length(sub(points[0],points[m]))<1e-8&&
      (typeof radius==='number'||abs(radius[0]-radius[m])<1e-8)&&closedSweep(points);
    let B,dist=0;
    for(let k=0;k<=m;k++){
      const p=loop?loop[k].p:points[k];
      let A,tangent;
      if(loop){
        A=loop[k].A;
        B=loop[k].B;
      }else{
        tangent=unit(sub(points[min(k+1,m)],points[max(k-1,0)]));
        B??=abs(tangent[0])<.86?right:front;
        A=unit(cross(B,tangent));
        B=unit(cross(tangent,A));
      }
      if(k)dist+=length(sub(p,points[k-1]));
      const r=typeof radius==='number'?radius:radius[k];
      if(extend&&!loop&&(k===0||k===m))frames[k]={p,A,B,r,tangent};
      for(let i=0;i<=n;i++){
        const u=ring.z[i],v=ring.x[i];
        const x=A[0]*u+B[0]*v,y=A[1]*u+B[1]*v,z=A[2]*u+B[2]*v;
        const q=this.vert(p[0]+r*x,p[1]+r*y,p[2]+r*z,x,y,z,ring.a[i]*r,dist);
        if(k&&i){
          this.triangle(q-n-2,q-n-1,q);this.triangle(q-n-2,q,q-1);
        }
      }
    }
    if(extend&&!loop)for(const j of [0,m]){
      const {p,A,B,r,tangent}=frames[j];
      const normal=mul(tangent,j?1:-1);
      const base=this.vert(...p,...normal,0,0);
      for(let i=0;i<n;i++){
        const a=i*TAU/n;
        this.vert(...add(add(p,A,r*cos(a)),B,r*sin(a)),...normal,r*cos(a),r*sin(a));
        const q=base+1+i,s=base+1+(i+1)%n;
        this.triangle(base,j?q:s,j?s:q);
      }
    }
    return this;
  }
  ball(x,y,z,w,h=w,d=w,n=10,m=6){
    this.grid(n,m,(u,v)=>{
      const t=(v-.5)*3.137, a=u*TAU;
      const i=sin(a)*cos(t),j=sin(t),k=cos(a)*cos(t);
      this.vert(x+w*i,y+h*j,z+d*k,...unit([i/w,j/h,k/d]),a*w,t*h);
    });
    return this;
  }
  release(){
    this.work.indices=this.indices;
    spare=this.work;
    this.work=this.indices=null;
  }
  static clear(){spare=null;}
  bake(){
    const {work:q,count:n,indices,indexCount}=this;
    const g=makeGeometry(q.p.slice(0,n*3),q.n.slice(0,n*3),q.u.slice(0,n*2),q.t.slice(0,n*4),
      n<65535?new Uint16Array(indices.subarray(0,indexCount)):indices.slice(0,indexCount));
    this.release();
    return g;
  }
}
