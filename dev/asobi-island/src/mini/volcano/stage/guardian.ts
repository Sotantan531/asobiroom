import {Volcanic,type MiniContext,paint} from './base';
import {Guardian,BASIN,PREVIEW,RECOVER} from '../sim/guardian';
import {Batch,Copies,Skin,v,axisZ,copper,brass,bronze,medallion,emberBall,pick} from './models';
import {solar,banner,torch,fire} from '../../feature/stage/sun';

const lanes=['左','中央','右'];
function statue(i:number){
 const b=new Batch(411);
 const gold=0xfac328;
 const p=(x:number,y:number,z:number)=>v(x,y,z);
 b.box(v(0,.54),2.42,1.09,2.17,bronze,Skin.Crags,.086);
 b.box(v(0,1.12),2.56,.19,2.26,brass,Skin.Steel,.067);
 b.box(v(0,.24),2.58,.21,2.21,copper,Skin.Steel,.048);
 b.rod(v(0,1.19),v(0,2.72),.78,gold,Skin.Steel,8,.93);
 b.box(v(0,2.26),1.93,.42,1.31,brass,Skin.Steel,.14);
 b.ring(v(0,1.94),.89,.083,paint[i],Skin.Steel,16);
 medallion(b,v(0,2.16,.84),.37,paint[i]);
 for(const s of [-1,1]){
   b.box(p(s*.49,1.41,.61),.84,.39,.73,brass,Skin.Steel,.126);
   b.ball(p(s*.84,2.29,.36),.37,.39,.38,gold,Skin.Steel,9,6);
   b.beam(p(s*.95,2.24,.33),p(s*.85,1.87,.8),.42,.36,copper,Skin.Steel,.093);
   b.ball(p(s*.76,1.97,.84),.29,.34,.29,gold,Skin.Steel,7,5);
 }
 solar(b,p(0,3.23,.22),1.49);
 return b;
}
function shield(i:number){
 const b=new Batch();
 b.rod(v(),v(0,0,.11),.67,bronze,Skin.Steel,10,.69);
 b.rod(v(0,0,.1),v(0,0,.15),.64,paint[i],Skin.Steel,10,.579);
 b.ring(v(0,0,.099),.656,.083,brass,Skin.Steel,10,axisZ,6);
 medallion(b,v(0,0,.192),.36);
 for(let j=0;j<10;j++){
   const a=Math.PI*j/5;
   b.ball(v(.546*Math.sin(a),.546*Math.cos(a),.154),.046,.046,.046,brass,Skin.Steel,6,3);
 }
 return b;
}
function hall(){
 const b=new Batch(224);
 const blocks=[0xb48b6d,0x956852,0x815033,0xb78354];
 for(let j=0;j<8;j++){
   const z=j*1.43-5.43;
   for(let i=-5;i<=5;i++)b.box(v(i*1.698,-.41,z),1.68,.82,1.415,pick(b,blocks),Skin.Stone,.09);
 }
 for(const s of [-1,1]){
   for(let j=0;j<3;j++){
     const x=s*(8.61-j*.34),z=1.56-j*2.87;
     b.box(v(x,.44,z),.83,.96,.94,pick(b,blocks),Skin.Stone,.071);
     b.box(v(x,1.02,z),1.01,.24,1.05,brass,Skin.Steel,.08);
     torch(b,v(x,1.59,z),1.47);
   }
   banner(b,v(s*7.61,5.63,-3.81),1.11,2.24);
 }
 for(let i=-3;i<=3;i++){
   const x=i*2.49;
   b.box(v(x,1.02,-6.29),2.46,2.04,1.41,pick(b,blocks),Skin.Crags,.13);
   b.box(v(x,2.11,-6.29),2.51,.17,1.68,brass,Skin.Steel,.042);
 }
 return b;
}
export class GuardianView extends Volcanic<Guardian>{
 private shrines;
 private shields;
 private rocks;
 private paths;
 constructor(ctx:MiniContext){
   super(ctx,'shrine',10);
   hall().mesh(this.root,this.material);
   this.shrines=this.actors.map((_a,i)=>statue(i).mesh(this.root,this.material));
   this.shields=this.actors.map((_a,i)=>shield(i).mesh(this.root,this.material));
   this.rocks=new Copies(this,emberBall(),5);
   const tile=new Batch();tile.box(v(),.23,.034,.31,0xffffff,Skin.Grit,.009);
   this.paths=new Copies(this,tile,81,false);
 }
 protected present(s:Guardian){
   const t=s.time;
   const width=s.active.length*BASIN+1.86;
   this.cameraTo(v(.14*Math.cos(t*.21),6.73,12.35),v(0,1.26,.32),width,Math.max(8.17,width/1.78),t);
   this.paths.clear();this.rocks.clear();
   for(const i of [0,1,2,3]){
     const shrine=this.shrines[i],shield=this.shields[i],a=this.actors[i];
     shrine.visible=shield.visible=s.enabled[i];if(!s.enabled[i])continue;
     const p=s.people[i],shot=s.pattern[p.next],age=s.frame-p.raised;
     const up=age>=0&&age<=24,since=s.frame-p.stamp,recent=since<=19;
     const missed=p.parry===0&&recent;
     shrine.position.set(p.x,0,-2.56);
     shrine.rotation.z=missed?.083*Math.sin(1.33*since):0;
     const guard=p.direction*.78;
     a.position(p.x,.03,.19,guard*.86,1.19);
     a.setAction(missed?'hit':up?'punch':'item',t,1,up?Math.min(age/60,.172):undefined);
     const target=up?.83:.49;
     shield.position.set(p.x+target*Math.sin(guard)-(up?0:.49),up?1.12:.675,.22+target*Math.cos(guard));
     shield.rotation.set(up?-.09:.32,guard,up?0:.13,'YXZ');
     shield.scale.setScalar(up?1.08:.78);
     const left=shot?.frame-s.frame;
     const show=shot&&left<PREVIEW;
     const cue=recent?(missed?'ミス':p.parry===2?'完全防御！':'防御！'):show?lanes[shot.lane+1]:'';
     a.label(this.labels,1.91,cue);
     for(const side of [-1,0,1]){
       const active=show&&side===shot.lane;
       for(let k=0;k<5;k++){
         const u=k/4,xx=p.x+side*(.69+.74*u),z=1.47+u*2.33;
         this.paths.at(xx,.047,z,.86,side*.34,0,0,active?0xff4026:p.direction===side?0xffd532:0x6e472e);
       }
     }
     if(show){
       const u=1-left/PREVIEW;
       const x=p.x+shot.lane*(1.61-u*.96);
       const y=.92+.69*(1-u)+u*(1-u)*2.19,z=5.85-u*4.82;
       this.rocks.at(x,y,z,.391,t*2.04,-t*3,i);
       this.spray.add(x,y,z,1.5,1.5,0xfc3708,.47);
       for(let j=0;j<7;j++){
         const w=(t*2.54+.618*j)%1;
         this.spray.add(x+.23*Math.sin(j),y+.12*w,z+w*.91,.13,.21,0xffce30,1-w,4);
       }
     }
     if(up)this.spray.add(shield.position.x,1.11,shield.position.z+.14,1.91,1.97,0x86fbfe,.87,2);
     const slot=this.slots.get(i);
     if(slot){
       const aligned=shot&&p.direction===shot.lane;
       const state=recent?cue:age<RECOVER?'回復中':!show?'構える':!aligned?'向き':left<=24?'ガード！':'待つ';
       const shared=this.panels.length>1;
       slot.info(shared?(recent?missed?'ミス':'成功':aligned&&left<=24?'今！':lanes[p.direction+1]):state,shared&&show?'岩 '+lanes[shot.lane+1]:'',recent?(missed?'alert':'gold'):!aligned&&show?'alert':left<=24?'nice':'')
         .gauge(show?left/PREVIEW:0,'#37bfff',show?left/PREVIEW:undefined,3/PREVIEW,24/PREVIEW)
         .choices(shared?[]:lanes.map((text,j)=>show&&j===shot.lane+1?'◆'+text:text),p.direction+1);
     }
   }
   for(const sign of [-1,1])for(let j=0;j<3;j++)fire(this.spray,sign*(8.61-j*.34),1.59,1.56-j*2.87,1.47,t);
   this.burst(s);
 }
}
