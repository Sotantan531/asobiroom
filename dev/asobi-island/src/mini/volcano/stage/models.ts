import * as T from 'three';
import type {Stage} from '../../feature/stage/common';
import {Batch,Skin,v,type V,axisY,axisZ,tau} from '../../feature/stage/mesh';
import {at,pick} from '../../feature/stage/island';

export {Batch,Skin,v,type V,axisY,axisZ,tau,at,pick};
export const brass=0xffb73c,copper=0xcb6222,bronze=0x983d19,iron=0x464058,enamel=0x12415c;
export const slate=[0x4c4250,0x65515a,0x765759,0x44394b,0x8d6d65];
export const polar=(a:number,d:number,y=0)=>v(Math.sin(a)*d,y,Math.cos(a)*d);

// A single dynamic instance buffer per repeated moving shape.
export class Copies {
 readonly mesh:T.InstancedMesh;
 private readonly pivot=new T.Object3D();
 private readonly tint=new T.Color();
 constructor(stage:Stage,b:Batch,readonly capacity:number,shadow=true){
   this.mesh=new T.InstancedMesh(b.geometry(),stage.material,capacity);
   this.mesh.frustumCulled=false;
   this.mesh.castShadow=shadow;
   this.mesh.receiveShadow=true;
   this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   this.mesh.count=0;
   stage.root.add(this.mesh);
 }
 clear(){this.mesh.count=0}
 at(x:number,y:number,z:number,s=1,ry=0,rx=0,rz=0,color?:number,sy=s,sz=s){
   const m=this.mesh,q=this.pivot;
   if(m.count>=this.capacity)return;
   q.position.set(x,y,z);q.rotation.set(rx,ry,rz,'YXZ');q.scale.set(s,sy,sz);q.updateMatrix();
   m.setMatrixAt(m.count,q.matrix);m.instanceMatrix.needsUpdate=true;
   if(color!==undefined||m.instanceColor){
     m.setColorAt(m.count,this.tint.setHex(color??0xffffff));m.instanceColor!.needsUpdate=true;
   }
   m.count++;
 }
}
export function medallion(b:Batch,o:V,r:number,c=brass,vertical=true){
 const z=vertical?axisZ:axisY,x=v(1,0,0),y=vertical?axisY:v(0,0,-1);
 b.rod(o.clone().addScaledVector(z,-.1*r),o,r,c,Skin.Steel,18,r*.97);
 b.ring(o,r*.93,.067*r,0xffda64,Skin.Steel,18,z,5);
 b.seal(o.clone().addScaledVector(z,.044*r),r*.81,5,x,y,0xffd31c);
}
export function plinth(b:Batch,o:V,r:number,paint:number,high=1.13){
 const p=(y:number)=>at(o,0,y,0);
 b.rod(p(-high),p(-.43),r*.83,iron,Skin.Crags,14,r*.93);
 for(const [y,h,w,t,c] of [[-.62,.16,.94,.90,copper],[-.50,.11,.97,.99,brass],[-.4,.24,1,1,paint],[-.2,.12,1.02,1,brass],[-.11,.108,.994,.94,enamel]]){
   b.rod(p(y),p(y+h),r*w,c,Skin.Steel,24,r*t);
 }
 b.rod(p(-.06),p(.004),r*.79,paint,Skin.Grit,24);
 b.ring(p(-.003),r*.82,.035,0xffea91,Skin.Steel,32,axisY,5);
 b.ring(p(-.003),r*.90,.018,brass,Skin.Steel,28,axisY,5);
 for(let i=0;i<16;i++){
   const a=i*tau/16,d=polar(a,r*.976,-.275).add(o);
   b.ball(d,.063,.06,.063,0xffdb6a,Skin.Steel,6,3);
   const k=polar(a,r*.63,.013).add(o);
   b.box(k,.051,.015,.143,0xffefb4,Skin.Grit,0,a);
 }
}
export function gear(b:Batch,center:V,r:number,thickness:number,count=12,axis=axisY){
 const vertical=axis===axisZ;
 const front=center.clone().addScaledVector(axis,thickness*.5);
 b.rod(center.clone().addScaledVector(axis,-thickness*.5),front,.86*r,bronze,Skin.Steel,count*2);
 b.ring(front,r*.72,r*.06,copper,Skin.Steel,count*2,axis,5);
 b.ring(front,r*.82,r*.034,brass,Skin.Steel,count*2,axis,5);
 for(let i=0;i<count;i++){
   const a=i*tau/count;
   const p=(n:number)=>vertical?at(center,r*n*Math.sin(a),r*n*Math.cos(a),0):polar(a,r*n).add(center);
   b.beam(p(.79),p(1),2.77*r/count,.96*thickness,brass,Skin.Steel,.034,axis);
   b.rod(p(.59),p(.59).addScaledVector(axis,.5*thickness+.023),r*.056,iron,Skin.Steel,6);
 }
}
export function chain(b:Batch,a:V,c:V,width:number,detail=10){
 const dir=c.clone().sub(a);
 const len=dir.length();dir.normalize();
 const basis=v().crossVectors(dir,Math.abs(dir.y)>.85?axisZ:axisY).normalize();
 const alt=v().crossVectors(dir,basis).normalize();
 const n=Math.round(len/(1.84*width));
 for(let i=0;i<n;i++){
   const p=a.clone().lerp(c,(i+.5)/n);
   const x=i%2?basis:alt;
   const arc=Array.from({length:detail+1},(_,j)=>{
      const a=tau*j/detail;
      return p.clone().addScaledVector(dir,width*1.29*Math.cos(a)).addScaledVector(x,width*.76*Math.sin(a));
   });
   b.sweep(arc,width*.27,i%4===0?brass:0x77544c,Skin.Steel,5,false);
 }
}
export function emberBall(){
 const b=new Batch(713);
 b.ball(v(),.86,.84,.86,0xff4e04,Skin.Melt,14,8);
 for(let j=0;j<34;j++){
   const y=1-(j+.5)/17,d=Math.sqrt(1-y*y);
   const center=polar(j*2.39996,d*.77,.77*y);
   const r=.18+b.random()*.19;
   b.ball(center,r,r*.96,r*1.06,pick(b,slate),Skin.Crags,6,4);
 }
 return b;
}
export function tile(b:Batch,o:V,r:number,high:number,n=6,angle=0,stone=0xd59b64){
 const p=(i:number,d:number,y:number)=>polar(angle+tau*i/n,r*d,y).add(o);
 for(let j=0;j<n;j++){
   const tint=stone;
   b.tri(p(j,.92,-.007),p(j+1,.92,-.007),o,tint,Skin.Stone,1.1,.93);
   b.quad(p(j,1,-.10),p(j+1,1,-.10),p(j+1,.92,-.007),p(j,.92,-.007),stone,Skin.Stone,.72,1.32);
   b.quad(p(j,.96,-high),p(j+1,.96,-high),p(j+1,1,-.1),p(j,1,-.1),pick(b,slate),Skin.Crags,.48,1.26);
   b.quad(p(j,.96,-high),p(j+1,.96,-high),p(j+1,.79,-high-.17),p(j,.79,-high-.17),copper,Skin.Steel,.52,1.14);
 }
}
export function belt(b:Batch,center:V,r:number,y:number,tint:number,width=.045,n=48){
 for(let k=0;k<n;k++){
   const a=k*tau/n,t=(k+1)*tau/n;
   b.quad(polar(a,r-width,y).add(center),polar(t,r-width,y).add(center),
      polar(t,r+width,y).add(center),polar(a,r+width,y).add(center),tint,Skin.Grit);
 }
}

export function jewel(b:Batch,o:V,r:number,tint:number,base:number,sides=8,shape=1){
 const p=(k:number,radius:number,y:number,twist=0)=>polar(tau*(k+twist)/sides,radius*r,y*r*shape).add(o);
 for(let j=0;j<sides;j++){
   const light=[1.46,.74,1.06,.61][j%4];
   const a=p(j,1,.13),c=p(j+1,1,.13),t=p(j,.58,.58,.46),u=p(j+1,.58,.58,.46);
   b.tri(a,c,t,tint,Skin.Steel,light,1.62);
   b.tri(t,c,u,base,Skin.Melt,light*.71,.91);
   b.tri(t,u,p(j,0,.59),tint,Skin.Steel,1.43,2.22);
   b.tri(c,a,p(j,0,-.88),base,Skin.Steel,light,.47);
   if(j%3===0)b.rod(a,t,r*.018,0xfff6cb,Skin.Melt,4);
 }
}
