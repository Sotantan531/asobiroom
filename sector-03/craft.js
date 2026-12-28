// Static architecture and shop fittings are baked into indexed batches. Local
// coordinates for a shop window face +Z, metres. Art UVs share one print atlas.
import * as T from '/billiards/vendor/three.module.min.js';

export const MAT={paint:0, brass:1, wood:2, marble:3, cloth:4, ceiling:5,
  bulb:6, sign:7, led:8, power:9, shut:10, tile:11, ink:12, exit:13, shade:14};
const cache=new Map();
const palette=new Map();
const v=new T.Vector3();
const c=new T.Color();
function color(rgb) {
  if(!palette.has(rgb)){
    c.setHex(rgb);
    palette.set(rgb,[Math.sqrt(c.r),Math.sqrt(c.g),Math.sqrt(c.b)]);
  }
  return palette.get(rgb);
}
function geom(kind,n=12) {
  const key=kind+n;
  if(!cache.has(key)){
    const g=kind==='box'?new T.BoxGeometry():kind==='plane'?new T.PlaneGeometry():
      kind==='ball'?new T.SphereGeometry(1,n,Math.max(5,n/2)):
      new T.CylinderGeometry(1,1,1,n);
    cache.set(key,g);
  }
  return cache.get(key);
}

export class Batch {
  constructor(atlas) {
    this.atlas=atlas;
    this.pos=[];this.normal=[];this.albedo=[];this.info=[];this.uv=[];this.index=[];
    this.frame=new T.Matrix4();
    this.m=new T.Matrix4();
    this.normalM=new T.Matrix3();
    this.euler=new T.Euler(0,0,0,'YXZ');
  }
  at(x,y,z,yaw,build) {
    const old=this.frame;
    this.frame=old.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z));
    build(this);
    this.frame=old;
  }
  add(g,x,y,z,w,h,d,tint,mat=0,ry=0,rx=0,rz=0,slot=null,id=-1) {
    const m=this.m.makeRotationFromEuler(this.euler.set(rx,ry,rz,'YXZ')).scale(v.set(w,h,d))
      .setPosition(x,y,z).premultiply(this.frame);
    const nm=this.normalM.getNormalMatrix(m);
    const {position:p,normal:n,uv}=g.attributes;
    const rgb=color(tint);
    const rect=slot?this.atlas.rects[slot]:null;
    const base=this.pos.length/3;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m);
      this.pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      this.normal.push(v.x,v.y,v.z);
      this.albedo.push(...rgb);
      this.info.push(mat,id,rect?1:0);
      if(rect)this.uv.push(rect[0]+uv.getX(i)*rect[2],rect[1]+uv.getY(i)*rect[3]);
      else this.uv.push(0,0);
    }
    if(g.index)for(let i=0;i<g.index.count;i++)this.index.push(base+g.index.array[i]);
    else for(let i=0;i<p.count;i++)this.index.push(base+i);
  }
  box(x,y,z,w,h,d,tint,mat=0,ry=0,rx=0,rz=0,id=-1){
    this.add(geom('box'),x,y,z,w,h,d,tint,mat,ry,rx,rz,null,id);
  }
  pole(x,y,z,r,h,tint,mat=1,rz=0,rx=0,n=12){
    this.add(geom('pole',n),x,y,z,r,h,r,tint,mat,0,rx,rz);
  }
  ball(x,y,z,w,h,d,tint,mat=0,n=12){
    this.add(geom('ball',n),x,y,z,w,h,d,tint,mat);
  }
  face(slot,x,y,z,w,h,ry=0,mat=MAT.ink,id=-1,rx=0,tint=0xffffff,rz=0){
    this.add(geom('plane'),x,y,z,w,h,1,tint,mat,ry,rx,rz,slot,id);
  }
  mesh(material) {
    const g=new T.BufferGeometry();
    for(const [key,values] of [['position',this.pos],['normal',this.normal],['albedo',this.albedo],['info',this.info],['uv',this.uv]]){
      g.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'?2:3));
      values.length=0;
    }
    g.setIndex(this.index);this.index=[];
    g.computeBoundingSphere();
    return new T.Mesh(g,material);
  }
}

// Elliptical sections for draped garments, cut glass, and turned wood.
// Rings ascend from bottom to top. A duplicate UV seam is unnecessary.
export function profile(rows,n=12,folds=0) {
  const p=[],idx=[];
  rows.forEach(([y,w,d=w,x=0,z=0],k)=>{
    for(let i=0;i<n;i++) {
      const a=i*Math.PI*2/n;
      const f=1+folds*Math.cos(7*a+k*.11)*(1-k/rows.length);
      p.push(x+w*Math.cos(a)*f,y,z+d*Math.sin(a)*f);
      if(k) {
        const j=k*n+i,l=k*n+(i+1)%n;
        idx.push(j-n,j,l-n,l-n,j,l);
      }
    }
  });
  const top=(rows.length-1)*n;
  for(let i=1;i<n-1;i++)idx.push(0,i,i+1,top,top+i+1,top+i);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
