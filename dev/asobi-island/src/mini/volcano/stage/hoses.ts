import {Hoses,windowX,WALL,NOZZLE,flightY,FLIGHT} from '../sim/hoses';
import {Volcanic,type MiniContext,paint,clamp} from './base';
import {Batch,Skin,v,iron,brass,copper,axisZ,medallion,Copies,pick} from './models';
import {fire} from '../../feature/stage/sun';
import {barrel} from '../../feature/stage/island';

function fort(i:number){
 const b=new Batch(161+i);
 b.box(v(0,1.37,-3.49),4.59,4.64,1.03,iron,Skin.Crags,.074);
 for(let j=0;j<7;j++){
   for(let n=0;n<5;n++){
     const x=(n-2)*.91;
     b.box(v(x,.21+j*.438,-3.05),.895,.417,.53,pick(b,[0xa27965,0x84685d,0x74545c,0x7d615a]),Skin.Stone,.04);
   }
 }
 for(let j=0;j<3;j++){
   const x=windowX(j);
   b.box(v(x,1.71,WALL),1.08,1.34,.29,0x301929,Skin.Crags,.073);
   b.box(v(x,1.1,WALL+.08),1.23,.23,.62,brass,Skin.Steel,.039);
   b.box(v(x,2.39,WALL+.08),1.23,.23,.52,copper,Skin.Steel,.047);
   b.rod(v(x,1.45,WALL+.151),v(x,1.45,WALL+.172),.223,iron,Skin.Steel,11);
   for(const s of [-1,1])b.rod(v(x+s*.48,1.2,WALL+.18),v(x+s*.48,2.37,WALL+.18),.083,brass,Skin.Steel,7);
 }
 b.box(v(0,3.17,-3.39),4.59,.29,1.53,copper,Skin.Steel,.043);
 for(let j=-2;j<=2;j++){
   b.box(v(j*.937,3.7,-3.17),.742,.84,1.063,0x9f755b,Skin.Stone,.07);
   b.box(v(j*.937,4.17,-3.14),.805,.139,1.166,brass,Skin.Steel,.047);
 }
 medallion(b,v(0,3.13,-2.48),.417,paint[i]);
 b.box(v(0,-.57,3.36),4.51,1.14,3.09,0x833917,Skin.Wood,.076);
 for(let j=0;j<9;j++)b.box(v((j-4)*.497,.018,3.37),.48,.11,3.12,j%2?0xb16b32:0xc26d35,Skin.Deck,.039);
 b.box(v(0,-.11,4.98),4.45,.31,.203,paint[i],Skin.Grit,.059);
 barrel(b,v(1.67,.077,3.77),1.19);
 b.rod(v(0,0,NOZZLE+.31),v(0,.69,NOZZLE+.31),.47,0x244d71,Skin.Steel,12,.27);
 b.sweep([v(0,.36,NOZZLE+.49),v(.21,.2,3.31),v(1.29,.159,3.49),v(1.52,.44,3.68)],.114,0x1c8ada,Skin.Grit,7);
 return b;
}
function hose(i:number){
 const b=new Batch();
 b.rod(v(0,0,.67),v(0,0,-.85),.218,paint[i],Skin.Steel,14,.136);
 for(const z of [-.68,-.41,.31,.61])b.ring(v(0,0,z),.221,.066,brass,Skin.Steel,13,axisZ,6);
 b.rod(v(0,0,-.64),v(0,0,-.97),.259,iron,Skin.Steel,11,.311);
 b.rod(v(-.57,0,.22),v(.53,0,.22),.054,copper,Skin.Steel,8);
 return b;
}
export class HosesView extends Volcanic<Hoses>{
 private buildings;
 private cannons;
 private stream;
 private reticle;
 constructor(ctx:MiniContext){
   super(ctx,'pier',12,false,3.62);
   this.buildings=this.actors.map((_a,i)=>fort(i).mesh(this.root,this.material));
   this.cannons=this.actors.map((_a,i)=>hose(i).mesh(this.root,this.material));
   const drop=new Batch();drop.ball(v(),.118,.103,.258,0x3fbeff,Skin.Melt,6,4);
   this.stream=new Copies(this,drop,104,false);
   const aim=new Batch();
   aim.ring(v(),.397,.044,0x50f2ff,Skin.Melt,20,axisZ,5);
   for(let j=-1;j<=1;j+=2){
     aim.box(v(j*.397,0),.22,.048,.038,0xe1faff,Skin.Melt);
     aim.box(v(0,j*.397),.048,.21,.038,0xe1faff,Skin.Melt);
   }
   this.reticle=new Copies(this,aim,4,false);
 }
 protected present(s:Hoses){
   const t=s.time,span=4.62*s.active.length+1;
   this.cameraTo(v(0,9.8,17.66),v(0,.62,1.78),span*1.13,11.02,t);
   this.light(0,1,0);this.reticle.clear();this.stream.clear();
   for(const [i,m] of this.buildings.entries()){
     const gun=this.cannons[i];
     m.visible=gun.visible=s.enabled[i];if(!m.visible)continue;
     const a=this.actors[i],p=s.people[i],x=p.x;
     m.position.x=x;
     a.position(x-.8,.096,3.24,2.33-p.aim*.12,1.1);a.setAction(p.stream?'item':p.low?'tired':'idle',t);
     a.label(this.labels,1.89,p.low?'給水中':'');
     gun.position.set(x,.793,NOZZLE+.57);
     gun.rotation.set(.349+Number(p.stream)*.038*Math.cos(t*43),-Math.atan2(p.aim,5.2),0,'YXZ');
     this.reticle.at(x+p.aim,1.72,WALL+.64);
     for(const [j,f] of p.fires.entries()){
       const dx=x+windowX(j),age=s.frame-f.extinguished;
       if(f.hp){
         const h=.94+f.hp*.091;
         for(const q of [-1,0,1])fire(this.spray,dx+q*.239,1.23,WALL+.29,q?h*.65:h,t+j*.271+q*.12);
       }
       if(age>=0&&age<46||p.hit>s.frame-4&&Math.abs(p.aim-windowX(j))<.62){
         for(let k=0;k<11;k++){
           const u=(k*.618+t*2.66)%1;
           this.spray.add(dx+u*.66*Math.cos(k),1.56+u*1.74,WALL+.72,.55+u,.73,0xa7f6ff,1-u,0);
         }
       }
     }
     // Extend the discrete droplets back to the actual cannon muzzle.
     const stream=(aim:number,u:number)=>{
       const dx=aim*(.161+.839*u);
       this.stream.at(x+dx,flightY(u)+.055*(1-u),NOZZLE-.298+(WALL-NOZZLE+.298)*u,1,-aim*.173,.71-1.24*u);
     };
     if(p.stream)for(let k=0;k<4;k++)stream(p.aim,k*.042);
     for(const q of p.projectiles){
       for(let k=0;k<4;k++)stream(q.x,clamp((s.frame-q.began+k*.75)/FLIGHT));
     }
     this.slots.get(i)?.info(p.low?'給水中':p.stream?'放水！':'水量',p.saved+'件',p.low?'alert':'').gauge(p.water,'#13dcff');
   }
   this.burst(s);
 }
}
