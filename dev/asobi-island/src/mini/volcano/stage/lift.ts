import type {Mesh} from 'three';
import {Volcanic,paint,type MiniContext,clamp} from './base';
import {Lift,trace} from '../sim/lift';
import {Batch,Skin,v,axisZ,at,copper,bronze,iron,brass,gear,medallion,Copies,type V} from './models';
import {Tags} from './tags';

const TOP=6.17,BOTTOM=2.04;
const spacing=(count:number)=> Math.min(3.41,8.84/(count-1));
const column=(index:number,count:number)=>(index-(count-1)*.5)*spacing(count);

function scaffold(){
 const b=new Batch(388);
 b.box(v(0,3.65,-1.29),10.68,7.77,.95,0x2d1521,Skin.Bark,.12);
 for(let i=0;i<10;i++){
   b.box(v(0,.54+i*.71,-.789),10.31,.702,.27,i%2?0x1d3544:0x152432,Skin.Wood,.046);
 }
 for(const s of [-1,1]){
   b.box(v(5.36*s,2.74,-.46),.57,16,.61,0x994129,Skin.Wood,.064);
   b.box(v(5.01*s,3.72,-.49),.13,7.78,.47,brass,Skin.Steel,.049);
   for(let j=0;j<5;j++){
     b.box(v(5.35*s,.44+j*1.69,-.4),.69,.27,.76,copper,Skin.Steel,.057);
     b.rod(v(5.35*s,.44+j*1.69,-.12),v(5.35*s,.44+j*1.69,.078),.088,brass,Skin.Steel,7);
   }
   for(const side of [-1,1]){
     const x=6.92*s+1.14*side;
     b.rod(v(x,-5,.49),v(x,9.12,.49),.119,iron,Skin.Steel,8);
     for(let j=-2;j<6;j++){
       b.rod(v(x,j*1.66,.49),v(x,j*1.66+.17,.49),.154,bronze,Skin.Steel,8);
     }
   }
   b.box(v(s*6.92,7.91,.29),3.22,.53,1.03,0x8b3211,Skin.Wood,.067);
   gear(b,v(s*6.92,7.82,.84),.76,.16,14,axisZ);
   medallion(b,v(s*6.92,7.82,1),.49);
 }
 for(const y of [.31,7.47]){
   b.box(v(0,y,-.52),11.46,.47,.83,0x8e3714,Skin.Wood,.083);
   b.box(v(0,y+.18,-.18),11.61,.16,.44,brass,Skin.Steel,.03);
   for(const side of [-1,1])medallion(b,v(5.31*side,y,0),.36);
 }
 return b;
}

function cabin(i:number){
 const b=new Batch(920+i);
 b.box(v(0,-.23,0),2.38,.44,1.93,iron,Skin.Steel,.063);
 b.box(v(0,-.29,.97),2.48,.28,.17,paint[i],Skin.Grit,.025);
 medallion(b,v(0,-.21,1.21),.245,paint[i]);
 for(let j=0;j<7;j++){
   b.box(v(.33*(j-3),-.02),.32,.11,2.02,j%2?0xb95427:0x903917,Skin.Deck,.046);
 }
 for(const s of [-1,1]){
   const x=s*1.09;
   b.box(v(x,.39,-.79),.26,1.4,.26,copper,Skin.Steel,.038);
   b.rod(v(x,.72,-.83),v(x,.72,.79),.076,brass,Skin.Steel,8);
   b.beam(v(x,-.03,-.9),v(x,.7,.76),.12,.14,0x863211,Skin.Wood,.022);
   b.rod(v(x,-.22,.68),v(x,.77,.68),.065,brass,Skin.Steel,8);
   b.ball(v(x,.78,.68),.106,.097,.096,copper,Skin.Steel,8,5);
   gear(b,v(x,-.23,1.02),.21,.11,8,axisZ);
 }
 b.rod(v(-1,.67,-.8),v(1,.67,-.8),.11,brass,Skin.Steel,7);
 return b;
}

function route(w:Lift['puzzle'],n:number){
 let cursor=n;
 const line=[v(column(cursor,w.count),TOP,0)];
 for(const [row,k] of w.swaps.entries()){
   const to=trace(cursor,[k]);
   const steps=cursor===to?1:12;
   for(let j=1;j<=steps;j++){
     const u=j/steps;
     const side=(to-cursor)*Math.sin(u*Math.PI);
     const x=column(cursor+(to-cursor)*u*u*(3-2*u),w.count);
     const y=TOP-(TOP-BOTTOM)*(row+u)/w.swaps.length;
     line.push(v(x,y,.165*side));
   }
   cursor=to;
 }
 return line;
}

function drawRopes(w:Lift['puzzle']){
 const b=new Batch(),goal=new Batch();
 const good=route(w,w.top);
 goal.sweep(good.map(p=>at(p,0,0,.41)),.113,0x19fcbc,Skin.Melt,7);
 for(let n=0;n<w.count;n++){
   const line=route(w,n);
   b.sweep(line,.083,0xffc875,Skin.Rope,8,true,1.26);
   // Slim collars show the physical twist of each cable.
   let spacing=.085;
   for(let i=1;i<line.length;i++){
     const a=line[i-1],c=line[i],d=a.distanceTo(c);
     while(spacing<d){
       b.rod(a.clone().lerp(c,spacing/d),a.clone().lerp(c,(spacing+.038)/d),.091,0x9f4c0f,Skin.Rope,6,.091,false);
       spacing+=.21;
     }
     spacing-=d;
   }
   const x=column(n,w.count);
   b.rod(v(x,TOP-.08),v(x,TOP+.15),.19,brass,Skin.Steel,9);
   if(n===w.top){
     // Gold lock, arched shackle and dark keyhole.
     const arch=[v(x-.27,6.53)];
     for(let k=0;k<=11;k++){
       const a=k*Math.PI/11;
       arch.push(v(x-.27*Math.cos(a),6.85+.27*Math.sin(a)));
     }
     arch.push(v(x+.27,6.53));
     b.sweep(arch,.087,0xffef9a,Skin.Steel,8);
     b.box(v(x,6.51),1.03,.66,.48,0xffc10e,Skin.Steel,.078);
     b.box(v(x,6.54,.27),.92,.48,.093,0xffeb3d,Skin.Melt,.064);
     b.rod(v(x,6.61,.31),v(x,6.61,.376),.112,0x281717,Skin.Grit,11);
     b.tri(v(x,6.61,.342),v(x-.11,6.351,.342),v(x+.11,6.351,.342),0x281717,Skin.Grit);
   }else{
     b.ring(v(x,6.84),.18,.061,0xb84925,Skin.Steel,12,axisZ);
     b.rod(v(x,6.24),v(x,6.71),.511,iron,Skin.Steel,8,.34);
     for(const sign of [-1,1])b.rod(v(x+.19*sign,6.32,.438),v(x-.19*sign,6.62,.438),.053,0xff330a,Skin.Melt,7);
   }
 }
 return {b,good,goal};
}

function ends(){
 const b=new Batch();
 b.rod(v(0,-.26),v(0,.06),.114,copper,Skin.Steel,9);
 b.rod(v(0,-.14),v(0,-.03),.153,brass,Skin.Steel,9);
 b.ring(v(0,-.38),.211,.052,iron,Skin.Steel,12,axisZ);
 return b;
}

function shears(){
 const b=new Batch();
 b.rod(v(.37,0),v(-.63,0),.081,0xf8faf7,Skin.Steel,6,.022);
 b.ring(v(.44,0),.13,.046,0xe12908,Skin.Grit,9,axisZ,6);
 b.rod(v(0,0,-.06),v(0,0,.106),.085,brass,Skin.Steel,8);
 return b;
}

export class LiftView extends Volcanic<Lift>{
 private cabins;
 private hooks;
 private cutter;
 private signs;
 private current?:Lift['puzzle'];
 private line:V[]=[];
 private board?:Mesh;
 private lit?:Mesh;
 constructor(ctx:MiniContext){
   super(ctx,'vault',10);
   scaffold().mesh(this.root,this.material);
   this.cabins=this.actors.map((_a,i)=>cabin(i).mesh(this.root,this.material));
   this.signs=new Tags(this);
   this.hooks=new Copies(this,ends(),5);
   this.cutter=new Copies(this,shears(),10);
   this.light(0,3,-.72);
 }
 private change(w:Lift['puzzle']){
   if(this.current===w)return;
   this.current=w;
   const {b,good,goal}=drawRopes(w);
   for(const m of [this.board,this.lit]){
     if(m){m.removeFromParent();m.geometry.dispose()}
   }
   this.board=b.mesh(this.root,this.material);
   this.lit=goal.mesh(this.root,this.material,false);
   this.line=good;
 }
 protected present(s:Lift){
   const t=s.time,w=s.puzzle,reveal=!!s.reveal;
   this.change(w);
   const u=reveal?clamp((s.frame-s.reveal)/37):0;
   const smooth=u*u*(3-2*u);
   this.cameraTo(v(0,4.67,21.94),v(0,3.26,.12),17.91,10.07,t);
   this.lit!.visible=reveal;
   if(reveal){
     for(let j=0;j<9;j++){
       const k=Math.floor((u-j*.017)*(this.line.length-1));
       if(k<0)continue;
       const p=this.line[k];
       this.spray.add(p.x,p.y,p.z+.67,.29,.42,0xfffd54,1-j/9,3,t*6+j);
     }
   }else{
     const x=column(w.top,w.count);
     for(let k=0;k<5;k++){
       const a=t*1.28+k*1.257;
       this.spray.add(x+.69*Math.cos(a),6.61+.55*Math.sin(a),.5,.13,.28,0xffdf28,.88,3,a);
     }
   }
   this.hooks.clear();this.cutter.clear();
   for(let j=0;j<w.count;j++){
     const x=column(j,w.count);
     const cut=reveal&&s.active.some(i=>s.people[i].locked&&s.people[i].choice===j);
     const age=cut?s.frame-s.reveal:0;
     const fall=clamp((age-12)/24)**2;
     if(!cut||fall<1)this.hooks.at(x,BOTTOM-fall*3.2,.09,1,0,0,fall*2.65);
     if(cut&&age<29){
       const scale=clamp(age/5)*clamp((29-age)/9);
       const angle=.073+.39*clamp(1-age/12);
       for(const side of [-1,1])this.cutter.at(x+.27,BOTTOM,.48+side*.063,scale,0,0,side*angle);
       if(age>11)this.spray.burst(v(x,BOTTOM,.55),(age-12)/60,.38);
     }
     this.signs.add(x,BOTTOM-.37,.34,String(j+1),reveal&&j===w.answer?'nice':'');
   }
   for(const [i,m] of this.cabins.entries()){
     m.visible=s.enabled[i];if(!m.visible)continue;
     const a=this.actors[i],p=s.people[i];
     const success=!!p.reward;
     const stacked=p.y!==2.28;
     const high=p.y>3;
     const shift=stacked?success?.27:high?-.34:-.81:success?.73:-1.13;
     const y=p.y+smooth*shift+(reveal?.15*Math.sin(16*u)*(1-u):.039*Math.cos(2.76*t));
     m.position.set(p.x,y,1.24);
     const cut=p.locked?(s.frame-p.locked)/60:0;
     a.position(p.x,y+.053,1.32,Math.sign(-p.x)*.38,stacked?.947:1.06);
     a.setAction(reveal?success?'cheer':'scared':p.locked&&cut<.43?'punch':'idle',t,1,p.locked&&!reveal&&cut<.43?cut:undefined);
     const caption=reveal?success?'+'+p.reward:'×':p.locked?'決定':'';
     if(stacked)this.labels.tag(i,v(p.x+Math.sign(p.x)*1.04,y+.94,1.61),caption);
     else a.label(this.labels,1.93,caption);
     const panel=this.slots.get(i);if(!panel)continue;
     if(reveal){
       panel.info(success?'上昇！':'落下！',success?'+'+p.reward+'点':'正解 '+(w.answer+1)+' 番',success?'nice':'alert').choices([],-1);
     }else{
       panel.info(p.locked?'決定':'切る',p.locked?'':((w.timeout-s.age)/60).toFixed(1)+'秒',p.locked?'nice':'')
         .choices(Array.from({length:w.count},(_,k)=>String(k+1)),p.choice);
     }
   }
   this.signs.flush();
   this.burst(s);
 }
}
