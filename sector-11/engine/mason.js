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

export class Mason {
  constructor(far=false) {
    this.p=[]; this.n=[]; this.u=[]; this.t=[]; this.i=[];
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
    const index=this.p.length/3;
    this.p.push(o[0]+x*X[0]+y*Y[0]+z*Z[0],o[1]+x*X[1]+y*Y[1]+z*Z[1],o[2]+x*X[2]+y*Y[2]+z*Z[2]);
    this.n.push(Math.round(127*(nx*X[0]+ny*Y[0]+nz*Z[0])),Math.round(127*(nx*X[1]+ny*Y[1]+nz*Z[1])),Math.round(127*(nx*X[2]+ny*Y[2]+nz*Z[2])));
    this.u.push(u*m.u,v*m.v);
    this.t.push(min(255,Math.round(m.rgb[0]*shade)),min(255,Math.round(m.rgb[1]*shade)),min(255,Math.round(m.rgb[2]*shade)),m.id);
    return index;
  }
  face(a,b,c,d,uv,norm,ao){
    const n=norm||unit(cross(sub(b,a),sub((d||c),a)));
    const u=uv||[[0,0],[length(sub(b,a)),0],[length(sub(b,a)),length(sub(c,b))],[0,d?length(sub(d,a)):0]];
    const k=this.vert(...a,...n,...u[0],ao?.[0]??1);
    this.vert(...b,...n,...u[1],ao?.[1]??1);
    this.vert(...c,...n,...u[2],ao?.[2]??1);
    this.i.push(k,k+1,k+2);
    if(d){
      this.vert(...d,...n,...u[3],ao?.[3]??1);
      this.i.push(k,k+2,k+3);
    }
    return this;
  }
  // y is the lower surface. Fit UVs in local metres across seams.
  box(x,y,z,w,h,d,bevel=0){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
    if(bevel>0&&!this.far){
      const e=min(bevel,w*.33,d*.33,h*.42);
      const shape=(v,p)=>[[l+e,v,f-p],[r-e,v,f-p],[r-p,v,f-e],[r-p,v,b+e],[r-e,v,b+p],[l+e,v,b+p],[l+p,v,b+e],[l+p,v,f-e]];
      const a=shape(y,e*.73),q=shape(y+e,0),k=shape(t-e,0),g=shape(t,e*.73);
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        this.face(a[i],a[j],q[j],q[i]);
        this.face(q[i],q[j],k[j],k[i]);
        this.face(k[i],k[j],g[j],g[i]);
      }
      this.cap(a,[x,y,z],false);this.cap(g,[x,t,z],true);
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
      this.i.push(start,top?a:b,top?b:a);
    }
    return this;
  }
  // Row-major surface with analytic normals, u × v outward.
  grid(w,h,make,reverse=false){
    const m=this.p.length/3;
    for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
      make(x/w,y/h,x,y);
      if(x&&y){
        const i=m+y*(w+1)+x;
        if(reverse)this.i.push(i-w-2,i,i-w-1,i-w-2,i-1,i);
        else this.i.push(i-w-2,i-w-1,i,i-w-2,i,i-1);
      }
    }
    return this;
  }
  // Radial sections [height,radius,optional baked shade], abrupt junctions
  // split on purpose to retain quirk beads and the fillets of a moulding.
  lathe(x,y,z,profile,n=12,cap=true,phase=0){
    const rings=profile.map(([h,r])=>span(0,TAU,n).map(a=>[x+r*sin(a+phase),y+h,z+r*cos(a+phase)]));
    let t=0;
    for(let j=1;j<profile.length;j++){
      const [v,r,ao=1]=profile[j-1], [w,s,bo=1]=profile[j];
      const len=hypot(w-v,r-s);
      if(!len)continue;
      const side=(w-v)/len, lift=(r-s)/len;
      this.grid(n,1,(u,f,i)=>{
        const a=TAU*u+phase;
        this.vert(...rings[j-1+f][i],side*sin(a),lift,side*cos(a),u*TAU*max(r,s),t+f*len,f?bo:ao);
      });
      t+=len;
    }
    if(cap){
      const a=rings[0],b=rings.at(-1);
      this.cap(a.slice(0,-1),[x,a[0][1],z],false);
      this.cap(b.slice(0,-1),[x,b[0][1],z],true);
    }
    return this;
  }
  // Sweep circular or tapered sections along a 3-D path. A transported
  // frame avoids sudden roll in curved pipes, vines and rib mouldings.
  tube(points,radius,n=8,extend=false){
    const frames=[],m=points.length-1;
    let B,dist=0;
    for(let k=0;k<=m;k++){
      const p=points[k], tangent=unit(sub(points[min(k+1,m)],points[max(k-1,0)]));
      B??=abs(tangent[0])<.86?right:front;
      const A=unit(cross(B,tangent));
      B=unit(cross(tangent,A));
      if(k)dist+=length(sub(p,points[k-1]));
      const r=typeof radius==='number'?radius:radius[k];
      frames.push({p,A,B,dist,r,tangent});
    }
    this.grid(n,m,(u,v,i,j)=>{
      const {p,A,B,dist,r}=frames[j], a=u*TAU;
      const d=add(mul(A,cos(a)),B,sin(a));
      this.vert(...add(p,d,r),...d,a*r,dist);
    });
    if(extend)for(const j of [0,m]){
      const {p,A,B,r,tangent}=frames[j];
      const normal=mul(tangent,j?1:-1);
      const base=this.vert(...p,...normal,0,0);
      for(let i=0;i<n;i++){
        const a=i*TAU/n;
        this.vert(...add(add(p,A,r*cos(a)),B,r*sin(a)),...normal,r*cos(a),r*sin(a));
        const q=base+1+i,s=base+1+(i+1)%n;
        this.i.push(base,j?q:s,j?s:q);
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
  bake(){return makeGeometry(this.p,this.n,this.u,this.t,this.i);}
}
