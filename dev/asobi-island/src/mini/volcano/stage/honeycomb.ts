import {Volcanic,type MiniContext,clamp,paint} from './base';
import {Honeycomb,cell,lattice,deckY,SIZE,DROP} from '../sim/honeycomb';
import {Batch,Skin,Copies,v,tau,polar,tile} from './models';
import {Tags} from './tags';

const dyes=[[0x56e2e6,0x6bcae7,0x69d5da],[0xffc858,0xffdc7e,0xffb94b],[0xdfa7ff,0xc394ff,0xd884ff]];
const deckNames=['3階','2階','1階'];

function block(){
 const b=new Batch(397);
 tile(b,v(),SIZE*.97,.47,6,0,0xf5f4fe);
 for(let n=0;n<6;n++){
   const a=n*tau/6,c=(n+1)*tau/6;
   const at=(angle:number,r:number,y:number)=>polar(angle,r,y);
   b.quad(at(a,.514,.008),at(c,.514,.008),at(c,.551,.008),at(a,.551,.008),0x5e545d,Skin.Grit);
   b.quad(at(a,.571,.008),at(c,.571,.008),at(c,.603,.008),at(a,.603,.008),0xfff9ed,Skin.Steel);
   b.quad(at(a,.805,-.11),at(c,.805,-.11),at(c,.803,-.18),at(a,.803,-.18),0xeed8cd,Skin.Steel);
   const p=at(a,.651,.007),q=at(a+.08,.596,.007);
   b.tri(p,q,at(a-.08,.596,.007),0xe1e0e5,Skin.Steel);
 }
 b.rod(v(0,.004),v(0,.031),.164,0xdbd7c9,Skin.Steel,6,.121);
 return b;
}
function breaks(){
 const b=new Batch();
 for(let n=0;n<3;n++){
   const a=n*tau/3;
   const p=polar(a+.59,.27,.042),q=polar(a,.52,.042);
   b.sweep([v(0,.056),p,q,polar(a+.13,.76,.042)],[.076,.053,.045,.018],0x431826,Skin.Grit,5);
   b.rod(q,polar(a-.49,.69,.036),.025,0x6e1834,Skin.Grit,4,.011);
   b.rod(p,polar(a+.89,.45,.035),.018,0x311426,Skin.Grit,4,.031);
 }
 return b;
}

interface Layout {x:number;z:number;y:number;s:number}
const anchor=(x=0,z=0,s=1,y=0):Layout=>({x,z,s,y});

// When a player falls their former floor would otherwise obscure the entire
// game below it. Use a cutaway of the same three simulated floors, presenting
// each occupied one exactly once, with equal sizes for shared-screen play.
export class HoneycombView extends Volcanic<Honeycomb>{
 private blocks;
 private cracks;
 private signs;
 private halos;
 private align=[anchor(),anchor(),anchor()];
 private centered=-1;
 constructor(ctx:MiniContext){
   super(ctx,'steps',13,true);
   this.blocks=new Copies(this,block(),183);
   this.cracks=new Copies(this,breaks(),183,false);
   const halo=new Batch();
   halo.ring(v(),.65,.058,0xffffff,Skin.Melt,21);
   this.halos=new Copies(this,halo,4,false);
   this.signs=new Tags(this);
 }
 private layout(s:Honeycomb,dt:number,reset:boolean){
   const a=this.camera.aspect,portrait=a<1.02,shared=this.panels.length>1;
   const actors=s.alive;
   const focus=actors.includes(this.focus)?this.focus:s.order[0];
   const main=s.people[focus].level;
   const needs=[...new Set(actors.map(i=>s.people[i].level))].sort();
   const group=shared&&needs.length>1;
   const first=needs[0]??main;
   const target=[anchor(0,0,0),anchor(0,0,0),anchor(0,0,0)];
   if(!group){
     target[main]=anchor();
     const others=[(main+2)%3,(main+1)%3];
     for(const [side,d] of others.entries()){
       const sign=side===0?-1:1;
       target[d]=portrait?anchor(sign*4.38,-7.8,.393):anchor(sign*9.15,-.34,.377);
     }
   }else{
     const pair=needs.length===2;
     for(const [order,d] of needs.entries()){
       const index=order-(needs.length-1)*.5;
       target[d]=portrait?anchor(0,index*(pair?9.32:6.39),pair?.683:.472):anchor(index*(pair?11.29:7.51),0,pair?.805:.534);
     }
   }
   const locked=reset||this.reduced||this.centered<0||!group&&this.centered!==main;
   this.centered=group?first+10:main;
   for(let d=0;d<3;d++){
     const now=this.align[d],q=target[d];
     const k=locked||now.s<.03||q.s===0?1:1-Math.exp(-dt*11.24);
     now.x+=(q.x-now.x)*k;now.z+=(q.z-now.z)*k;
     now.s+=(q.s-now.s)*k;now.y+=(q.y-now.y)*k;
   }
   const width=portrait?Math.max(15.97,24.3*a):24.56;
   const h=portrait?24.3:shared?15.49:14.7;
   const follow=!portrait&&shared?1.48:.67;
   this.cameraTo(v(0,26.4,17.9+follow),v(0,.24,follow),width,h,s.time);
 }
 protected present(s:Honeycomb,dt:number,reset:boolean){
   const t=s.time;
   this.layout(s,dt,reset);
   this.blocks.clear();this.cracks.clear();this.halos.clear();
   for(const [d,m] of this.align.entries()){
     if(!m.s)continue;
     let present=0;
     for(const [j,q] of lattice.entries()){
       const plate=s.cracks[d][j],left=plate.until-s.frame;
       if(left< -28)continue;
       const x=m.x+q.x*m.s,z=m.z+q.z*m.s,base=m.y;
       const fall=clamp(-left/28),urgent=left<=23;
       const pulse=Math.sin(t*32+j*.79);
       const due=left<=65;
       const breaking=!!plate.pressed||due;
       const tint=breaking?urgent?pulse>.41?0xff744a:0xf33929:0xffa60d:dyes[d][(j+q.ring)%3];
       const y=base+m.s*(urgent?.044*pulse:0)-m.s*4.48*fall*fall;
       const ry=0,rx=fall*.56*Math.sin(j),rz=fall*.92*Math.cos(j)+(urgent?.05*pulse:0);
       const scale=m.s*(1-fall*.22);
       this.blocks.at(x,y,z,scale,ry,rx,rz,tint);
       if(left>0)present++;
       if(breaking){
         this.cracks.at(x,y,z,scale,ry,rx,rz);
         if(urgent&&left>0){
           this.spray.add(x,y+.014,z,scale*1.41,scale*1.41,0xff4b07,.29+.14*pulse);
           for(let k=0;k<3;k++){
             const u=(t*2.26+k*.35+j*.27)%1;
             const a=k*2.04+t*.38+j;
             this.spray.add(x+scale*.33*Math.cos(a),y+scale*u*.64,z+scale*.33*Math.sin(a),.069*scale,.22*scale,0xffdf45,1-u,4,.67*Math.sin(a));
           }
         }
       }
     }
     if(present&&m.s>.29&&m.s<.96){
       const side=this.camera.aspect<1.02?-6.75:-4.34;
       this.signs.add(m.x+side*m.s,.07,m.z-(side< -5?3.99:5.92)*m.s,deckNames[d],d===2?'alert':d===1?'gold':'nice');
     }
   }
   this.signs.flush();
   for(const i of s.active){
     const a=this.actors[i],p=s.people[i],d=p.level,m=this.align[d];
     const slot=this.slots.get(i);
     if(p.lost||m.s<.02){
       a.hide();slot?.info('落下！',(p.lost/60).toFixed(1)+'秒','lost').gauge();continue;
     }
     const tx=m.x+p.x*m.s,tz=m.z+p.z*m.s;
     const h=p.y-deckY(d),y=m.y+h*m.s;
     const id=cell(p.x,p.z),left=s.remaining(d,id);
     const jump=p.takeoff&&!p.grounded&&h>-.16&&p.vy> -7.55;
     a.position(tx,y+.041*m.s,tz,p.yaw,m.s*(m.s<.6?1.16:1.024),m.y+.021*m.s);
     const move=p.speed>.22;
     const landed=s.frame-p.land<11&&p.land>0;
     a.setAction(p.grounded?landed?'land':move?'run':'idle':jump?'jump':'fall',t,1,jump?(s.frame-p.takeoff)/60:move&&p.grounded&&!landed?p.stride/3.54:undefined);
     a.shadow.visible=left>0&&h>-.086;
     a.label(this.labels,1.92);
     if(this.slots.has(i)&&h>-.19){
       this.halos.at(tx,Math.max(.119,y+.097),tz,m.s,0,0,0,paint[i]);
     }
     if(slot){
       const current=deckNames[d];
       const danger=p.grounded&&left<14;
       slot.info(current,p.grounded?danger?'跳んで！':'足場':jump?'ジャンプ':'落下中',danger?'alert':d===2?'gold':'')
        .gauge(p.grounded?clamp(left/38):undefined,danger?'#ff4029':'#6bef39');
     }
   }
   for(const fx of s.effects){
     const elapsed=t-fx.time;
     if(elapsed>.58)continue;
     const m=this.align[clamp(Math.round(-fx.y/DROP),0,2)];
     if(m.s<.1)continue;
     const x=m.x+fx.x*m.s,z=m.z+fx.z*m.s;
     if(fx.kind==='push'||fx.kind==='trip')this.spray.burst(v(x,m.y+.54*m.s,z),elapsed,.58*m.s);
     if(fx.kind==='splash'){
       for(let j=0;j<16;j++){
         const k=elapsed/.58;
         const a=tau*j/16;
         this.spray.add(x+Math.cos(a)*k,-1.14+7.96*k*(1-k),z+Math.sin(a)*k,.14,.31,j%3?0xff7907:0xffdb22,1-k,4,a);
       }
     }
   }
 }
}
