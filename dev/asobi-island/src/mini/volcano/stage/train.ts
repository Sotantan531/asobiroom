import {Train,W,H,X,Z} from '../sim/train';
import {Volcanic,paint,type MiniContext,Rings} from './base';
import {Batch,Skin,v,brass,copper,iron,Copies,jewel} from './models';
import {wagon} from './rollingStock';
import {fire} from '../../feature/stage/sun';

function pit(){
 const b=new Batch();
 b.box(v(0,-.55),W+.28,.91,H+.28,iron,Skin.Crags,.143);
 for(let n=0;n<W*H;n++)b.box(v(X(n),-.065,Z(n)),.984,.132,.984,n%2?0x646774:0x525d6a,Skin.Stone,.038);
 for(const side of [-1,1]){
   b.box(v(0,.073,H*.5*side),W+.42,.234,.24,brass,Skin.Steel,.048);
   b.box(v(W*.5*side,.073),.24,.234,H+.42,brass,Skin.Steel,.048);
   for(let j=0;j<9;j++){
     b.box(v((j-4)*1.74,.093,H*.5*side),.26,.32,.33,copper,Skin.Steel,.047);
     b.box(v(W*.5*side,.093,(j-4)*1.34),.33,.32,.27,copper,Skin.Steel,.047);
   }
 }
 return b;
}
function cargo(tint:number){
 const b=new Batch();
 b.box(v(0,.61),1.89,1.01,1.72,tint,Skin.Grit,.14);
 b.box(v(0,1.091),1.99,.164,1.86,brass,Skin.Steel,.045);
 b.box(v(0,1.21),1.67,.197,1.59,iron,Skin.Steel,.047);
 for(const side of [-1,1]){
   for(const z of [-.51,.51])b.rod(v(.81*side,.24,z),v(1.044*side,.24,z),.28,iron,Skin.Steel,6);
 }
 jewel(b,v(0,1.51),.786,tint===0xffec85?0xffec57:tint,0xffeb77,6);
 return b;
}
export class TrainView extends Volcanic<Train>{
 private teams;
 private heads;
 private waiting;
 private melt;
 private alert;
 private colors;
 constructor(ctx:MiniContext){
   super(ctx,'steps',10,true);
   pit().mesh(this.root,this.material);
   this.teams=paint.map(c=>new Copies(this,cargo(c),W*H,false));
   this.heads=paint.map(c=>wagon(c).mesh(this.root,this.material));
   this.waiting=new Copies(this,cargo(0xffec85),8,false);
   const lava=new Batch();lava.box(v(),.963,.107,.96,0xff4503,Skin.Melt,.031);
   this.melt=new Copies(this,lava,12,false);
   const color=new Batch();color.box(v(),.96,.048,.96,0xffffff,Skin.Grit,.03);
   this.colors=new Copies(this,color,W*H,false);
   this.alert=new Rings(this,18);
 }
 protected present(s:Train){
   const t=s.time,shared=this.panels.length>1;
   this.cameraTo(v(0,24.31,9.86),v(0,0,shared?1.4:.64),17.6,shared?18.23:15.53,t);
   this.waiting.clear();this.melt.clear();this.alert.clear();this.colors.clear();
   for(const n of s.carts){
     this.waiting.at(X(n),.074+.042*Math.cos(t*5+n),Z(n),.38,Math.sin(t*2.66+n)*.21);
     this.spray.add(X(n),.78,Z(n),.41,.57,0xffed3e,.76,3,t+n);
     this.spray.add(X(n),.33,Z(n),1.36,1.36,0x39ffe8,.92,2,t+n);
   }
   for(const [n,h] of s.hot){
     const left=h.at-s.frame;
     if(left>0)this.alert.add(X(n),.067,Z(n),.48,left/48);
     else{
       this.melt.at(X(n),.049,Z(n));
       fire(this.spray,X(n),.08,Z(n),.51,t+n);
     }
   }
   for(const [i,m] of this.heads.entries()){
     const a=this.actors[i],p=s.people[i],team=this.teams[i],slot=this.slots.get(i);
     team.clear();m.visible=s.enabled[i]&&!p.back;
     if(!m.visible){a.hide();slot?.info('連結切れ！','復帰中','alert').gauge(1-p.back/58);continue}
     const blend=Math.min(1,(p.period-p.ticks+1)/5);
     const x=X(p.previous)+(X(p.head)-X(p.previous))*blend;
     const z=Z(p.previous)+(Z(p.head)-Z(p.previous))*blend;
     const yaw=Math.atan2(Math.abs(p.dir)===1?p.dir:0,Math.abs(p.dir)>1?p.dir:0);
     m.position.set(x,.052,z);m.scale.setScalar(.43);m.rotation.y=yaw-Math.PI;
     this.colors.at(X(p.head),.034,Z(p.head),1,0,0,0,paint[i]);
     a.position(x,.264,z,yaw,.71,.02);a.setAction('ride',t);
     a.label(this.labels,1.86);
     for(const [k,n] of p.tail.entries()){
       const old=p.before[k]??n;
       const tx=X(old)+(X(n)-X(old))*blend,tz=Z(old)+(Z(n)-Z(old))*blend;
       team.at(tx,.061,tz,.389);
       this.colors.at(X(n),.03,Z(n),.86,0,0,0,paint[i]);
     }
     slot?.info(p.tail.length+'両','最長 '+p.best+'両',p.period===8?'gold':'').gauge();
   }
   this.burst(s);
 }
}
