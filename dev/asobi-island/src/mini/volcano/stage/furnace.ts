import {Volcanic,paint,type MiniContext,clamp} from './base';
import {Furnace,seconds,VISIBLE} from '../sim/furnace';
import {Batch,Skin,v,at,Copies,axisZ,copper,iron,brass,bronze,medallion,gear,pick} from './models';
import {fire} from '../../feature/stage/sun';
import {Tags} from './tags';

function kiln(i:number){
 const b=new Batch(103+i);
 const bricks=[0x6b3931,0x934530,0x643d3f,0x7c443c,0x9f634e];
 b.box(v(0,-.41,0),3.87,.76,4.81,pick(b,bricks),Skin.Crags,.094);
 b.box(v(0,-.24,2.42),3.79,.34,.19,copper,Skin.Steel,.048);
 b.box(v(0,-.19,2.56),3.11,.15,.11,paint[i],Skin.Grit,.046);
 medallion(b,v(0,-.23,2.69),.33);
 for(let j=0;j<4;j++)for(let k=0;k<3;k++){
    b.box(v(-1.44+j*.96,.014,k*1.52-1.54),.941,.12,1.49,0x9e725c,Skin.Stone,.038);
 }
 b.box(v(.51,1.43,-1.67),2.51,2.95,1.27,0x4b2726,Skin.Crags,.084);
 const o=v(.51,1.16,-.98);
 b.rod(at(o,0,0,-.16),o,.89,0xf64a0f,Skin.Melt,21);
 b.ring(at(o,0,0,.08),.934,.151,bronze,Skin.Steel,19,axisZ,6);
 for(let k=0;k<12;k++){
   const a=k*Math.PI/6;
   b.rod(at(o,.94*Math.sin(a),.94*Math.cos(a),.09),at(o,.94*Math.sin(a),.94*Math.cos(a),.25),.065,brass,Skin.Steel,6);
 }
 for(const side of [-1,1]){
   for(let j=0;j<6;j++){
     const c=pick(b,bricks);
     b.box(v(.51+side*1.16,.31+j*.464,-1.1),.39,.452,.81,c,Skin.Stone,.039);
   }
   b.rod(v(.51+side*.86,2.78,-1.51),v(.51+side*.86,4.48,-1.51),.37,iron,Skin.Steel,10,.27);
   for(let j=0;j<3;j++){
     b.rod(v(.51+side*.86,2.92+j*.72,-1.51),v(.51+side*.86,3.06+j*.72,-1.51),.41-j*.034,copper,Skin.Steel,10);
   }
 }
 b.box(v(.51,2.62,-1.38),2.61,.17,1.77,brass,Skin.Steel,.038);
 b.box(v(.51,2.93,-1.38),2.79,.31,1.96,copper,Skin.Steel,.07);
 gear(b,v(.51,2.72,-.43),.46,.098,11,axisZ);
 medallion(b,v(.51,2.72,-.31),.34,paint[i]);
 for(let j=0;j<5;j++){
   const x=.51+(j-2)*.27;
   b.rod(v(x,1.28,-.66),v(x,2.09,-.66),.047,iron,Skin.Steel,7);
 }
 b.box(v(.51,.48,.31),1.13,.81,2.53,pick(b,bricks),Skin.Stone,.116);
 for(let j=0;j<10;j++){
   b.rod(v(-.15,.91,-.78+j*.237),v(1.17,.91,-.78+j*.237),.105,iron,Skin.Steel,8);
 }
 for(const side of [-1,1]){
   b.box(v(.51+side*.64,.91,.29),.13,.31,2.76,brass,Skin.Steel,.041);
 }
 b.box(v(.51,.45,1.64),1.21,.81,.23,iron,Skin.Steel,.114);
 gear(b,v(.51,.45,1.78),.32,.16,10,axisZ);
 return b;
}
function ingot(){
 const b=new Batch();
 b.box(v(0,.195),.94,.412,1.25,0xfafcfb,Skin.Steel,.074);
 b.deform(q=>v(q.x*(1-.47*q.y),q.y,q.z*(1-.39*q.y)));
 b.seal(v(0,.414),.292,5,v(1,0,0),v(0,0,-1),0xffea63);
 return b;
}
export class FurnaceView extends Volcanic<Furnace>{
 private ovens;
 private bars;
 private signs;
 private waiting=-1;
 private heardAt=[-1,-1,-1,-1];
 constructor(ctx:MiniContext){
   super(ctx,'forge',9,false,1.82);
   this.ovens=this.actors.map((_,i)=>kiln(i).mesh(this.root,this.material));
   this.bars=new Copies(this,ingot(),4);
   this.signs=new Tags(this);
 }
 protected present(s:Furnace){
   const t=s.time,span=s.active.length*3.92+1.09;
   const reveal=!!s.reveal;
   this.cameraTo(v(0,5.1,13.47),v(0,1.28,.41),span,Math.max(6.47,span/1.83),t);
   if(this.waiting!==s.round){this.waiting=s.round;this.heardAt.fill(-1)}
   this.bars.clear();
   for(const [i,m] of this.ovens.entries()){
     const a=this.actors[i],p=s.people[i];
     m.visible=s.enabled[i];if(!m.visible)continue;
     const local=this.slots.get(i),show=!!local&&this.panels.length===1;
     const valid=p.start&&p.stop;
     const active=show?!!p.start:true;
     const x=p.x+.51;
     const success=valid&&p.reward>=509;
     const u=reveal?clamp((s.frame-s.reveal)/24):0;
     m.position.x=p.x;
     const z=active?.06+.91*u:.97;
     const tint=reveal?success?0xffb82c:0x776275:active?0xff4c0d:0xb6aebb;
     this.bars.at(x,1.06,z,1,0,0,0,tint);
     a.position(p.x-.71,.114,.72,.47,1.19);
     const gesture=reveal?success?'cheer':'sad':active?'item':'idle';
     a.setAction(gesture,t);
     if(!reveal)a.label(this.labels,1.94);
     else this.signs.add(p.x-.56,2.79,.74,valid?seconds(p.measured)+'秒':'時間切れ',success?'nice':'alert');
     fire(this.spray,x,1.02,-.75,1.34,t*.76);
     for(const side of [-1,1]){
       for(let j=0;j<6;j++){
         const k=(t*.42+j*.618)%1;
         this.spray.add(x+side*.86+.13*Math.sin(j+4*k),4.59+1.83*k,-1.51,.56+k,.61+k,0xf8c2ac,.7*(1-k));
       }
     }
     if(active){
       this.spray.add(x,1.27,z,.94,1.18,reveal&&success?0xfef168:0xff4405,.89);
       this.spray.add(x,1.24,z+.41,1.07,.51,0xff7806,.53);
     }
     if(local){
       const elapsed=s.elapsed(i),time=elapsed<=VISIBLE?seconds(elapsed)+'秒':'？.？？秒';
       if(reveal){
         const d=p.measured-s.target;
         local.info(valid?(d>=0?'+':'')+seconds(d)+'秒':'時間切れ','+'+p.reward+'点',success?'gold':'');
       }else if(p.stop)local.info('冷却中','結果を待とう','nice');
       else if(active&&show||p.start)local.info('加熱中',time,'alert');
       else local.info('長押し',(s.target/60).toFixed(1)+'秒','gold');
       if(this.heardAt[i]!==p.start&&p.start&&show){
         this.sound('click',t,.66);this.heardAt[i]=p.start;
       }
     }
   }
   this.signs.flush();this.burst(s);
 }
}
