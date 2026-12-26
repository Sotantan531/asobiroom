import {Volcanic,paint,type MiniContext,clamp} from './base';
import {Miner,metals,RECOVERY} from '../sim/miner';
import {Batch,Copies,Skin,at,axisZ,brass,copper,iron,pick,slate,v,jewel,medallion} from './models';
import {barrel,woods,pennants} from '../../feature/stage/island';

function gallery(){
 const b=new Batch(774);
 for(let k=-10;k<=10;k++){
   const x=k*.94;
   b.box(v(x,-.17,-.27),.92,.33,5.4,pick(b,woods),Skin.Wood,.036,Math.PI);
   b.box(v(x,-.53,1.91),.85,.75,.62,pick(b,slate),Skin.Crags,.053);
   for(const z of [-2.29,2.11])b.rod(v(x,-.12,z),v(x,.016,z),.079,brass,Skin.Steel,6);
 }
 for(const y of [-.46,-.81])b.box(v(0,y,2.1),19.3,.28,.24,copper,Skin.Steel,.064);
 for(let j=-6;j<=6;j++){
   const x=j*1.83;
   for(let k=0;k<4;k++){
     const p=v(x,k*2.83-2,-7.7+b.random()*.6);
     b.rock(p,1.74,4.71,1.7,pick(b,slate),Skin.Crags,7);
     if(k===1){
       const o=at(p,0,1.47,1.89);
       b.rod(at(o,0,.76,0),at(o,0,3.25,0),.031,brass,Skin.Steel,6);
       b.rod(at(o,0,.22,0),at(o,0,.81,0),.065,copper,Skin.Steel,7);
       b.rod(at(o,0,.21,0),at(o,0,.29,0),.29,brass,Skin.Steel,8,.21);
       b.ring(at(o,0,-.06,0),.545,.033,copper,Skin.Steel,13,axisZ,6);
       jewel(b,o,.46,j%3===0?0x1bffff:0xffde35,j%3===0?0x1c78e9:0xffb006,5);
     }
   }
 }
 for(let j=-2;j<=2;j++){
   const x=j*3.9;
   b.box(v(x,2.27,-3.6),.43,7.61,.54,0x993f19,Skin.Wood,.047);
   for(const y of [.08,3.93])b.box(v(x,y,-3.53),.56,.49,.84,copper,Skin.Steel,.046);
   for(const side of [-1,1])b.beam(v(x,3.5,-3.69),v(x+1.25*side,4.88,-3.69),.31,.29,0xa03e19,Skin.Wood,.036);
   medallion(b,v(x,3.97,-3.07),.29);
   if(j<2)pennants(b,v(x,4.77,-2.89),v(x+3.9,4.77,-2.89),.48,6,[0xffdc42,0xff3613],.32);
 }
 b.box(v(0,5.47,-5.41),23,.41,1.41,copper,Skin.Wood,.051);
 b.box(v(0,5.04,-3.54),18.1,.39,.93,0xbc622c,Skin.Wood,.06);
 b.box(v(0,5.27,-3.54),18.2,.16,1.02,brass,Skin.Steel,.03);
 for(const s of [-1,1]){
   barrel(b,v(s*8.23,0,-1.12),1.92);
   barrel(b,v(s*8.56,0,.46),1.33);
   for(let j=0;j<6;j++){
     const p=v(s*(7.73+b.random()),.12,-2.27+b.random()*1.23);
     jewel(b,p,.33,0xffd332,copper,6);
   }
 }
 return b;
}
function ore(n:number){
 const b=new Batch(42+n);
 b.rock(v(),.55,.56,.49,0x574350,Skin.Crags,8);
 const c=metals[n].color;
 jewel(b,v(0,.51,0),.358,c,[0x9a3619,0x5599bf,0xff8100,0x059feb][n],6,1.71);
 for(const s of [-1,1]){
   const k=b.size;
   jewel(b,v(),.196,c,[0x943c16,0x3284b8,0xee7300,0x1566db][n],5,1.56);
   b.deform(p=>p.applyAxisAngle(axisZ,-s*.56).add(v(s*.29,.34,.24)),k);
 }
 b.ball(v(0,.31,.45),.13,.13,.12,c,Skin.Steel,6,3);
 return b;
}
function pickaxe(){
 const b=new Batch();
 b.rod(v(0,-.25),v(0,.91),.051,0xbd611d,Skin.Wood,9,.071);
 b.rod(v(0,-.28),v(0,-.15),.071,brass,Skin.Steel,9);
 b.box(v(0,.87),.27,.24,.36,copper,Skin.Steel,.033);
 b.ball(v(0,.91),.094,.09,.22,brass,Skin.Steel,7,4);
 for(const s of [-1,1]){
   b.sweep([v(0,.87,.14*s),v(0,.82,.37*s),v(0,.73,.55*s),v(0,.52,.68*s)],
     [.13,.11,.082,.006],0xb4c4e4,Skin.Steel,5,false);
 }
 return b;
}
export class MinerView extends Volcanic<Miner>{
 private rocks;
 private selection;
 private shovels;
 private hands;
 private stands;
 constructor(ctx:MiniContext){
   super(ctx,'forge');
   gallery().mesh(this.root,this.material);
   this.rocks=metals.map((_,k)=>new Copies(this,ore(k),12));
   const hoop=new Batch();hoop.ring(v(),.61,.039,0xffef51,Skin.Melt,24);
   this.selection=new Copies(this,hoop,4);
   this.shovels=this.actors.map(()=>pickaxe().mesh(this.root,this.material));
   this.hands=ctx.heroes.map(a=>a.root.getObjectByName('RHand'));
   this.stands=this.actors.map((_,i)=>{
     const b=new Batch();
     b.box(v(0,-.16,1.01),3.69,.34,1.25,0x663340,Skin.Crags,.064);
     b.box(v(0,-.23,1.63),3.48,.17,.13,paint[i],Skin.Grit,.065);
     for(let j=-1;j<=1;j++)b.rod(v(j*1.12,-.09,j===0?1.1:.76),v(j*1.12,.034,j===0?1.1:.76),.548,iron,Skin.Steel,12);
     for(const x of [-1.73,1.73])b.rod(v(x,-.13,1.4),v(x,-.13,1.72),.081,brass,Skin.Steel,6);
     return b.mesh(this.root,this.material);
   });
 }
 protected present(s:Miner){
   const t=s.time;
   const scale=s.active.length>=4?1.32:1.48;
   const width=s.active.length*3.93+1.37;
   this.cameraTo(v(0,5.43,12.41),v(0,1.03,.25),width,Math.max(6.8,width/1.77),t);
   for(const pool of this.rocks)pool.clear();this.selection.clear();
   for(const [i,a] of this.actors.entries()){
     const tool=this.shovels[i],plinth=this.stands[i];
     tool.visible=plinth.visible=s.enabled[i];
     if(!s.enabled[i])continue;
     const p=s.people[i],age=s.frame-p.last,k=p.choice,metal=s.metal(i,k),bright=s.flash===k;
     const swing=age<RECOVERY*.72;
     const dx=(swing?p.struck:k)-1;
     plinth.position.set(p.x,.14,0);
     a.position(p.x+dx*.58,.033,-.77,dx*.28,scale);
     a.setAction(swing?'punch':'item',t,1,swing?age/60:undefined);
     const hand=this.hands[i];
     if(hand)tool.position.copy(hand.localToWorld(v(.02,-.084,.012)));
     else tool.position.copy(a.model.position).add(v(-.41,1,.44));
     const lift=age<11?Math.sin(age*Math.PI/22):clamp(1-(age-11)/10);
     const endpoint=tool.position.clone().add(v(-.36,.72,.37));
     const q=s.source(i,p.struck);
     const dir=endpoint.lerp(v(q.x,.36,q.z),lift).sub(tool.position);
     tool.scale.set(1.13,dir.length()/.91,1.13);
     tool.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());
     a.label(this.labels,1.9,age<25?(p.reward?'+'+p.reward:'ミス'):'');
     for(let j=0;j<3;j++){
       const {x,z}=s.source(i,j),node=p.nodes[j],style=s.metal(i,j),shiny=j===s.flash;
       const appear=clamp((s.frame-node.broke-7)/13);
       const size=.94*appear*(j===k?1.11:1);
       this.rocks[style].at(x,.186,z,size,.25*Math.sin(j)+t*.06);
       if(j===k)this.selection.at(x,.217,z,.956+.021*Math.cos(t*9.6));
       if(shiny&&appear>.5){
         this.spray.add(x,.91,z,1.86,1.97,0xffcc15,.58);
         for(let n=0;n<6;n++){
           const u=(t*1.21+n*.618)%1;
           this.spray.add(x+.41*Math.cos(n*3.43),.37+1.23*u,z+.27,.26,.36,0xfff9c9,1-u,3);
         }
       }
     }
     const slot=this.slots.get(i);if(!slot)continue;
     const progress=clamp(1-(p.ready-s.frame)/RECOVERY);
     const text=metals[metal].name+(bright?' ×2':'');
     slot.info(text,p.score+'点',bright?'gold':progress<1?'':'nice')
       .gauge(progress,progress<1?'#6693cb':'#11edb6',s.cursor*.5+.5,.402,.598);
   }
   this.burst(s);
 }
}
