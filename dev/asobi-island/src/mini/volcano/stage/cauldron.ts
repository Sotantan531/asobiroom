import * as T from 'three';
import {Cauldron,BOIL,POT_RADIUS} from '../sim/cauldron';
import {Volcanic,Rings,type MiniContext,clamp} from './base';
import {Batch,Skin,axisY,axisZ,belt,brass,copper,bronze,chain,emberBall,iron,medallion,polar,tau,v} from './models';

const links=[1.22,Math.PI-1.22,Math.PI+1.22,tau-1.22];
function pot(){
 const b=new Batch(374),r=POT_RADIUS;
 const layers=[[0,r-.02,0x792f15],[-.16,r+.066,brass],[-.27,r+.121,0xc75824],[-.72,r-.097,copper],[-.85,r-.18,bronze],[-1.45,r-.64,copper],[-2.08,r-1.77,0x6c2518],[-2.34,.79,0x3e191d]];
 for(let k=0;k<48;k++){
   const a=k*tau/48,u=(k+1)*tau/48;
   for(let i=1;i<layers.length;i++){
     const [y,w,color]=layers[i],[y0,w0]=layers[i-1];
     b.quad(polar(a,w0,y0),polar(u,w0,y0),polar(u,w,y),polar(a,w,y),color,Skin.Steel,1.31,.62);
   }
   if(k%2===0)b.ball(polar(a,r+.04,-.48),.107,.106,.107,brass,Skin.Steel,7,4);
   b.tri(polar(a,r,.002),polar(u,r,.002),v(),k%2?0x966551:0xa16a51,Skin.Grit,.72,1.08);
   if(k%3===0){
     b.tri(polar(a,r-.36,.012),polar(u,r-.36,.012),polar((u+a)*.5,r-1.02,.012),0xd59356,Skin.Grit);
   }
 }
 b.ring(v(0,-.035),r,.122,brass,Skin.Steel,61,axisY,7);
 b.ring(v(0,-.82),r-.154,.063,iron,Skin.Steel,56,axisY,6);
 b.ring(v(0,-.91),r-.193,.039,brass,Skin.Steel,56);
 for(let i=0;i<7;i++)belt(b,v(),.84+i*.51,.013,i%3===0?brass:bronze,.018);
 b.seal(v(0,.02),.73,6,v(1,0,0),v(0,0,-1));
 medallion(b,v(0,-.64,r+.045),.53);
 for(const a of links){
   const dir=polar(a,1);
   const hub=polar(a,r+.16,-.28);
   b.ring(hub,.31,.109,iron,Skin.Steel,16,dir,6);
   b.ring(hub,.297,.055,brass,Skin.Steel,16,axisZ,6);
   b.rod(hub.clone().addScaledVector(dir,-.32),hub.clone().addScaledVector(dir,.07),.127,copper,Skin.Steel,8);
 }
 for(const side of [-1,1]){
   const arc=Array.from({length:15},(_,j)=>v(side*(r-.22+1.12*Math.sin(j*Math.PI/14)),-.24,1.12*Math.cos(j*Math.PI/14)));
   b.sweep(arc,.186,iron,Skin.Steel,8,false);
   for(let j=5;j<=9;j++)b.ring(arc[j],.172,.067,brass,Skin.Steel,10,axisZ,5);
 }
 return b;
}
export class CauldronView extends Volcanic<Cauldron>{
 private pot;
 private slag;
 private rings;
 private suspension;
 constructor(ctx:MiniContext){
   super(ctx,'steam',9,true);
   this.landscape.floor.position.y=-3.67;
   this.pot=pot().mesh(this.root,this.material);
   this.slag=emberBall().mesh(this.root,this.material);
   this.rings=new Rings(this,2);
   const b=new Batch();
   chain(b,v(),v(0,10),.16);
   this.suspension=links.map(a=>{
     const m=b.mesh(this.root,this.material);
     return {m,end:polar(a,7.72,11.23),base:polar(a,POT_RADIUS+.16,-.19)};
   });
 }
 protected present(s:Cauldron){
   const t=s.time;
   const radius=Math.max(0,...s.alive.map(i=>s.people[i].radius));
   const pitch=.72+.29*clamp((3.76-radius)/2.6)+.51*Math.atan(s.sz);
   this.cameraTo(v(.36*Math.sin(t*.42),14.88*Math.sin(pitch),14.88*Math.cos(pitch)),v(0,.36,0),13.91,11.22,t);
   const normal=v(-s.sx,1,-s.sz).normalize();
   const transform=this.pot.quaternion.setFromUnitVectors(axisY,normal);
   this.pot.position.set(-s.sx*.46,.061*Math.cos(1.73*t),-s.sz*.46);
   const point=(x:number,z:number,h=0)=>v(x,h,z).applyQuaternion(transform).add(this.pot.position);
   for(const {m,end,base} of this.suspension){
     m.position.copy(base).applyQuaternion(transform).add(this.pot.position);
     const dir=end.clone().sub(m.position);
     m.scale.set(1,dir.length()/10,1);m.quaternion.setFromUnitVectors(axisY,dir.normalize());
   }
   const b=s.slag;
   this.slag.position.copy(point(b.x,b.z,.68));this.slag.scale.setScalar(.71);
   this.slag.rotation.set(t*2.34+b.z*.93,0,-b.x*1.31);
   const ball=this.slag.position;
   this.spray.add(ball.x,ball.y,ball.z,2.19,2.19,0xff6506,.73);
   this.rings.clear();
   for(const vent of s.vents){
     const wait=(vent.fire-s.frame);
     if(wait>BOIL||wait< -31)continue;
     const {x,y,z}=point(vent.x,vent.z,.076);
     if(wait>=0){
       this.rings.add(x,y,z,vent.radius,wait/BOIL,0xff5804,.91,normal);
       for(let j=0;j<14;j++){
         const a=j*2.399,u=(t*2.31+j*.618)%1;
         this.spray.add(x+Math.cos(a)*.56,y+u*.65,z+Math.sin(a)*.56,.12,.21,0xffedbc,.83*(1-u),1);
       }
     }else{
       const u=-wait/31;
       for(let j=0;j<22;j++){
         const a=j*tau/22,r=(.33+j%4*.11)*vent.radius;
         const k=clamp(u*(1.21+(j%4)*.12));
         this.spray.add(x+Math.sin(a)*r*(.61+k),y+.23+k*3.28,z+Math.cos(a)*r,.64+k,.97+k*1.59,0xffeece,.82*(1-k));
       }
     }
   }
   for(const i of s.active){
     const p=s.people[i],a=this.actors[i],age=(s.frame-p.lost)/60;
     const q=point(p.x,p.z,.051);
     if(p.lost&&age>.74)a.hide();
     else{
       a.position(q.x,q.y-(p.lost?age*age*9.48:0),q.z,p.yaw,1.01);
       a.shadow.visible=!p.lost;a.shadow.quaternion.copy(transform);
       a.model.quaternion.premultiply(new T.Quaternion().slerp(transform,.68));
       const running=!p.brace&&!p.stun&&!p.lost&&p.speed>1;
       a.setAction(p.lost?'fall':p.stun?'hit':p.brace?'scared':running?'run':'idle',t,1,running?p.stride/3.12:undefined);
       if(!p.lost)a.label(this.labels,p.brace?1.78:1.95,p.recover?'回復中':'');
       if(p.brace){
         this.spray.add(q.x,q.y+.24,q.z,1.91,.66,0x4ef9fc,.97,2);
         this.spray.add(q.x,q.y+.29,q.z,1.74,1.62,0x32f8ff,.33);
       }
     }
     const panel=this.slots.get(i);
     if(panel){
       if(p.lost)panel.info('観戦中',(s.order.indexOf(i)+1)+'位','lost').gauge();
       else panel.info(p.recover?'回復中':'ふんばる','',p.brace?'nice':p.recover?'alert':'').gauge(p.charge,p.recover?'#ff6e22':'#23f9ec');
     }
   }
   for(const e of s.effects){
     if(e.kind!=='push'&&e.kind!=='block'&&e.kind!=='caught')continue;
     const q=point(e.x,e.z,.64);
     this.spray.burst(q,t-e.time,e.kind==='caught'?1.36:1);
     if(e.player===this.focus&&t-e.time<.05)this.shake=.73;
   }
 }
}
