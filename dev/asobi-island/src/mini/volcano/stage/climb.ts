import {Volcanic,type MiniContext,clamp,paint} from './base';
import {Climb,FLOORS,PITCH,SHAFT} from '../sim/climb';
import {Batch,Copies,Skin,axisZ,brass,copper,iron,gear,medallion,pick,slate,v} from './models';
import {banner} from '../../feature/stage/sun';
import {pennants} from '../../feature/stage/island';

function rail(){
 const b=new Batch(919);
 for(let i=0;i<8;i++){
   const y=(i*3-.5)*PITCH;
   b.box(v(0,y,-1),.26,3*PITCH,.64,0x78311b,Skin.Wood,.058);
   for(const x of [-.131,.131])b.box(v(x,y,-.68),.063,3*PITCH,.11,brass,Skin.Steel,.02);
   b.box(v(0,y,-.86),.39,.31,.72,iron,Skin.Steel,.026);
   b.rod(v(0,y,-.58),v(0,y,-.445),.078,brass,Skin.Steel,6);
   const c=i*3;
   b.beam(v(.13,y-2,-1.59),v(1.43,y-.89,-1.59),.16,.15,0xa75933,Skin.Wood,.021);
   b.beam(v(-.13,y-2,-1.59),v(-1.43,y-.89,-1.59),.16,.15,0xa75933,Skin.Wood,.021);
   if(c>0&&c%2===0)medallion(b,v(0,y+1,-.63),.19);
 }
 return b;
}
function ledge(){
 const b=new Batch(741);
 b.box(v(0,-.19,-1.65),.31,.17,1.51,iron,Skin.Steel,.036);
 b.box(v(0,-.135,-.45),1,.227,1.13,0xc38857,Skin.Stone,.061);
 b.box(v(0,-.171,.11),.96,.116,.11,0xf9ba4c,Skin.Steel,.025);
 b.box(v(0,-.04,.13),.89,.064,.063,0xffda85,Skin.Melt,.018);
 for(const x of [-.382,.382]){
   b.box(v(x,-.22,-.39),.092,.209,1.19,copper,Skin.Steel,.023);
   b.rod(v(x,-.209,.19),v(x,-.209,.242),.038,brass,Skin.Steel,6);
 }
 b.beam(v(-.27,-.215,.22),v(-.13,-.124,.22),.046,.046,0xffdd73,Skin.Melt);
 b.beam(v(-.13,-.124,.22),v(.005,-.215,.22),.046,.046,0xffdd73,Skin.Melt);
 b.beam(v(.016,-.215,.22),v(.148,-.124,.22),.046,.046,0xffdd73,Skin.Melt);
 b.beam(v(.148,-.124,.22),v(.276,-.215,.22),.046,.046,0xffdd73,Skin.Melt);
 return b;
}
function wall(){
 const b=new Batch(11),height=FLOORS*PITCH;
 for(let j=0;j<18;j++){
   const y=j*2.26-3.12;
   for(let i=0;i<10;i++){
     const x=(i-4.5)*2.42+(j%2)*.61;
     b.rock(v(x,y,-5-b.random()*.4),1.78,2.93+b.random()*1.33,2.42,pick(b,slate),Skin.Crags,6);
   }
 }
 for(const s of [-1,1]){
   const x=7.52*s;
   b.box(v(x,14,-.78),.43,36,.41,0x973b11,Skin.Wood,.053);
   for(let k=0;k<6;k++){
     const y=k*5.36;
     b.box(v(x,y,-.81),1.1,.29,1.22,brass,Skin.Steel,.043);
     gear(b,v(x,y,-.18),.57,.14,12,axisZ);
     banner(b,v(x,y+3.86,-.56),.86,1.91);
   }
 }
 b.box(v(0,height+.3,-1.08),15.5,.33,.85,iron,Skin.Steel,.048);
 b.box(v(0,height+2.82,-1.08),15.81,.44,.89,copper,Skin.Wood,.061);
 b.box(v(0,height+3,-1.08),15.82,.16,.99,brass,Skin.Steel,.036);
 medallion(b,v(0,height+2.89,-.48),.84);
 pennants(b,v(-7.21,height+2.58,-.48),v(7.21,height+2.58,-.48),.51,20,[0xff3b0a,0xfff2cb],.46);
 return b;
}
export class ClimbView extends Volcanic<Climb>{
 private rails;
 private platforms;
 private marker;
 private center=0;
 private height=0;
 constructor(ctx:MiniContext){
   super(ctx,'shaft',11);
   this.rails=new Copies(this,rail(),5,false);
   this.platforms=new Copies(this,ledge(),4*(FLOORS+1));
   const badge=new Batch();badge.box(v(0,-.27,.21),1,.051,.05,0xffffff,Skin.Melt,.011);
   this.marker=new Copies(this,badge,4*(FLOORS+1),false);
   wall().mesh(this.root,this.material,false);
 }
 protected present(s:Climb,dt:number,reset:boolean){
   const t=s.time;
   const active=s.active.map(i=>s.people[i]);
   const visible=active.filter(p=>!p.lost&&!p.finished);
   if(!visible.length)visible.push(...active.filter(p=>p.finished));
   const high=visible.length?Math.max(...visible.map(p=>p.y)):s.lava;
   const low=visible.length?Math.min(...visible.map(p=>p.y)):s.lava;
   const center=(high+low)*.5+1.09;
   const span=Math.max(8.71,(high-low+5.19)*1.36);
   this.height+=(span-this.height)*(reset?1:clamp(dt*(span>this.height?13:3.1)));
   this.center+=(center-this.center)*(reset?1:clamp(dt*6.48));
   const pad=active.length*SHAFT;
   const z=Math.max(13.71,this.height*1.16);
   this.cameraTo(v(.21*Math.sin(.42*t),this.center+2.48,z),v(0,this.center,0),pad+.92,this.height,t);
   this.light(0,this.center,0);
   this.landscape.floor.position.y=s.lava;
   this.landscape.back.position.y=this.center*.44;
   this.rails.clear();this.platforms.clear();this.marker.clear();
   for(let j=0;j<=active.length;j++)this.rails.at(-pad*.5+j*SHAFT,0,0);
   for(const i of s.active){
     const p=s.people[i],a=this.actors[i],x=p.base+p.x;
     const y=p.lost?s.lava-.54:p.y;
     const age=(s.frame-p.lost)/60;
     const show=!p.lost||age<.42;
     const landed=(s.frame-p.land)/60;
     if(show){
       a.position(x,y+.035,.19,p.vx*.141,.734,Math.max(p.floor*PITCH,s.lava));
       a.shadow.visible=!p.lost&&!p.air;
       a.setAction(p.lost?'fall':p.finished?'cheer':p.air?'jump':landed<.11?'land':Math.abs(p.vx)>.39?'run':'idle',
         t,1,p.air?p.air/60:undefined);
       if(!p.lost)a.label(this.labels,1.87,p.finished?'登頂！':'');
     }else a.hide();
     for(let n=0;n<=FLOORS;n++){
       const h=n*PITCH;
       if(h<s.lava-.29||Math.abs(h-this.center)>Math.max(this.height,pad/this.camera.aspect)*.61+1)continue;
       const width=s.ledges[n].width,xx=p.base+s.position(n);
       this.platforms.at(xx,h,0,width,0,0,0,undefined,1,1);
       this.marker.at(xx,h,0,width*.7,0,0,0,n===FLOORS?0xffcc08:n===p.floor+1?0xffffff:paint[i],1,1);
       if(n===p.floor+1&&!p.lost){
         this.spray.add(xx,h+.12,-.04,width*1.39,.39,0xffef51,.61);
         this.spray.add(xx,h+.15,-.04,.41,.39,0xffffaf,.95,3,t*2);
       }
     }
     const panel=this.slots.get(i);
     if(panel){
       const risk=y-s.lava<1.37;
       panel.info(p.lost?'記録':p.finished?'登頂！':risk?'マグマ！':'上へ！',(p.lost||p.finished?p.best+'段':'溶岩まで '+Math.max(0,y-s.lava).toFixed(1)+'m'),p.lost?'lost':p.finished?'gold':risk?'alert':'nice')
         .gauge(p.best/FLOORS,'#5be543');
     }
   }
   for(let i=0;i<47;i++){
     const a=(i*.618+t*.94)%1;
     this.spray.add(Math.sin(i*19.63)*7.85,s.lava+.07+a*(1-a)*1.52,.17+.27*Math.sin(i),
       .14,.28,0xffd51b,1-a,4);
   }
   this.burst(s);
 }
}
