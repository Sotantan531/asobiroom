import {Puck,boards,BORDER,GOAL,atX,atZ,RAIL_Y} from '../sim/puck';
import {Volcanic,paint,type MiniContext} from './base';
import {Batch,Skin,v,iron,brass,copper,medallion,belt,axisY} from './models';
import {Tags} from './tags';

function rink(){
 const b=new Batch(604);
 b.box(v(0,-.73),10.92,1.34,10.92,iron,Skin.Crags,.155,Math.PI/4);
 b.box(v(0,-.184),10.74,.239,10.74,copper,Skin.Steel,.034,Math.PI/4);
 b.box(v(0,-.071),10.25,.123,10.25,brass,Skin.Steel,.029,Math.PI/4);
 for(let n=0;n<16;n++){
   const o=boards[0],u=(n-7.5)*.61;
   b.box(v(atX(o,u),-.046,atZ(o,u)),.613,.095,9.75,n%2?0x296d81:0x23647d,Skin.Grit,.007,Math.PI/4);
 }
 for(const a of [-1,1])b.box(v(0,.013),.058,.024,9.71,0xffe8be,Skin.Grit,0,a*Math.PI*.25);
 belt(b,v(),1.548,.036,0xfff2b9,.044);
 belt(b,v(),1.32,.036,0xffcc36,.02);
 medallion(b,v(0,.034),.91,0x193753,false);
 for(const q of boards){
   const p=(h:number,u:number,y:number)=>v(atX(q,h,u),y,atZ(q,h,u));
   for(const sign of [-1,1]){
     const near=GOAL*sign,far=BORDER*sign;
     b.beam(p(BORDER,near,.194),p(BORDER,far,.194),.241,.374,iron,Skin.Steel,.037);
     b.beam(p(BORDER,near,.42),p(BORDER,far,.42),.268,.093,brass,Skin.Steel,.029);
     b.rod(p(BORDER,near,0),p(BORDER,near,.66),.151,copper,Skin.Steel,8);
     b.ball(p(BORDER,near,.718),.146,.16,.156,0xffbe39,Skin.Melt,8,5);
   }
 }
 return b;
}

function mouth(color:number){
 const b=new Batch();
 b.box(v(0,.042),GOAL*2,.076,.337,color,Skin.Melt,.026);
 b.box(v(0,-.157,.41),GOAL*2,.46,.747,color,Skin.Steel,.062);
 for(const x of [-2,-1,0,1,2])b.box(v(x,.085,.27),.041,.02,.461,brass,Skin.Steel);
 return b;
}
function bat(i:number){
 const b=new Batch();
 b.rod(v(),v(0,.226),.524,iron,Skin.Steel,18,.489);
 b.rod(v(0,.227),v(0,.33),.491,paint[i],Skin.Melt,18,.479);
 b.ring(v(0,.329),.467,.034,brass,Skin.Steel,18);
 b.rod(v(0,.318),v(0,.641),.21,paint[i],Skin.Grit,10,.137);
 b.ball(v(0,.64),.204,.169,.206,paint[i],Skin.Steel,10,6);
 return b;
}
function disc(){
 const b=new Batch();
 b.rod(v(),v(0,.228),.294,0x242039,Skin.Steel,17);
 b.ring(v(0,.111),.291,.029,0xff8e04,Skin.Melt,17);
 medallion(b,v(0,.241),.274,0xdc3105,false);
 b.ring(v(0,.259),.279,.018,brass,Skin.Steel,18,axisY);
 return b;
}
export class PuckView extends Volcanic<Puck>{
 private gates;
 private pads;
 private disk;
 private walls;
 private signs;
 constructor(ctx:MiniContext){
   super(ctx,'steps',11,true);
   rink().mesh(this.root,this.material);
   this.pads=this.actors.map((_a,i)=>bat(i).mesh(this.root,this.material));
   this.gates=this.actors.map((_a,i)=>mouth(paint[i]).mesh(this.root,this.material));
   const panel=new Batch();panel.box(v(0,.18),GOAL*2,.388,.31,brass,Skin.Steel,.04);
   this.walls=boards.map(q=>{
     const m=panel.mesh(this.root,this.material);
     m.position.set(atX(q,BORDER),0,atZ(q,BORDER));m.rotation.y=Math.atan2(q.x,q.z);return m;
   });
   this.disk=disc().mesh(this.root,this.material);
   this.signs=new Tags(this);
 }
 protected present(s:Puck){
   const t=s.time,b=s.puck,shared=this.panels.length>1;
   this.cameraTo(v(0,17.71,11.22),v(0,.3,shared?1.23:.26),16.67,shared?17.48:16.14,t);
   this.disk.position.set(b.x,.063,b.z);this.disk.rotation.y=t*9.21;
   for(let j=0;j<14;j++){
     const u=j/14;
     this.spray.add(b.x-u*b.vx*.139,.161,b.z-u*b.vz*.139,.56*(1-u),.42*(1-u),0xffbd1e,.86*(1-u));
   }
   this.walls.forEach((w,k)=>w.visible=s.guards[k]===-1);
   for(const [i,m] of this.pads.entries()){
     const goal=this.gates[i];
     m.visible=goal.visible=s.enabled[i];if(!m.visible)continue;
     const a=this.actors[i],p=s.people[i],q=boards[p.corner],extension=s.shoots(i);
     goal.position.set(atX(q,BORDER),0,atZ(q,BORDER));goal.rotation.y=Math.atan2(q.x,q.z);
     m.position.set(atX(q,RAIL_Y-extension,p.u),.064,atZ(q,RAIL_Y-extension,p.u));
     const h=5.074-extension*.41;
     a.position(atX(q,h,p.u),.106,atZ(q,h,p.u),Math.atan2(-q.x,-q.z),1.02,.04);
     const scored=s.waiting&&s.lastGoal>=0,action=s.frame-p.last<26;
     a.setAction(scored&&s.winner===i?'cheer':scored&&s.loser===i?'sad':action?'punch':Math.abs(p.speed)>1?'run':'idle',t,1,action?(s.frame-p.last)/60:undefined);
     a.label(this.labels,1.89);
     if(extension>0)this.spray.add(m.position.x,.42,m.position.z,1.63,1.41,0xffee26,.86,2);
     this.slots.get(i)?.info(p.goals+'得点',p.cool?'準備中':'スマッシュ',p.cool?'':'gold').gauge(1-p.cool/39,'#ffcb04');
   }
   if(s.waiting)this.signs.add(0,.94,-.04,s.lastGoal<0?'サーブ':s.winner<0?(s.loser+1)+'P 失点！':(s.winner+1)+'P ゴール！','gold');
   this.signs.flush();
   this.burst(s);
 }
}
