import {Volcanic,paint,type MiniContext,clamp} from './base';
import {Auction,lots,BID} from '../sim/auction';
import {Batch,Skin,v,axisY,axisZ,plinth,medallion,brass,copper,iron,jewel,Copies} from './models';
import {Tags} from './tags';
import {banner} from '../../feature/stage/sun';

function hall(){
 const b=new Batch(103);
 b.box(v(0,-.46,-.28),18.9,.87,10.8,0x622f29,Skin.Stone,.11);
 for(let i=0;i<13;i++){
   b.box(v(1.424*(i-6),-.044,-.34),1.412,.131,10.66,i%2?0xb97951:0xa96948,Skin.Deck,.043);
 }
 b.box(v(0,.051,-.79),6.91,.05,9.52,0xa40524,Skin.Cloth);
 for(const x of [-3.21,3.21])b.box(v(x,.078,-.81),.12,.02,9.42,brass,Skin.Grit);
 plinth(b,v(0,.89,-1.93),1.86,0xd61027);
 plinth(b,v(0,1.33,-1.93),1.39,iron,.58);
 for(const side of [-1,1]){
   b.rod(v(side*7.84,0,-3.84),v(side*7.84,7.16,-3.84),.44,copper,Skin.Steel,10);
   for(let j=0;j<4;j++)b.rod(v(side*7.84,1.81*j,-3.84),v(side*7.84,1.81*j+.27,-3.84),.54,brass,Skin.Steel,10);
   banner(b,v(side*7.84,5.84,-3.19),1.54,3.14);
   medallion(b,v(side*7.84,5.8,-2.97),.59);
 }
 b.box(v(0,4.9,-4.18),14.3,.49,1.02,0x7e3617,Skin.Wood,.055);
 b.box(v(0,5.16,-4.18),14.46,.14,1.08,brass,Skin.Steel,.032);
 return b;
}
function desk(i:number){
 const b=new Batch();
 b.box(v(),2.97,.71,.92,0x963d1d,Skin.Wood,.061);
 b.box(v(0,0,.461),2.61,.54,.106,paint[i],Skin.Grit,.044);
 for(const side of [-1,1])b.box(v(1.32*side,0),.14,.84,1.03,brass,Skin.Steel,.03);
 b.box(v(0,.39),3.14,.18,1.18,copper,Skin.Steel,.053);
 medallion(b,v(0,-.021,.632),.31,paint[i]);
 // Folded, wax-sealed envelope. Its appearance never reflects another player's input.
 b.box(v(0,.509,-.05),.9,.043,.53,0xffebbd,Skin.Grit,.022);
 b.rod(v(0,.53,-.05),v(0,.577,-.05),.102,0xd81a1f,Skin.Grit,9);
 return b;
}
function podium(){
 const b=new Batch();
 b.rod(v(),v(0,.088),.184,0xffd131,Skin.Steel,10);
 b.ring(v(0,.089),.16,.017,0xffe17b,Skin.Steel,10,axisY,4);
 return b;
}
function gavel(){
 const b=new Batch();
 b.rod(v(-.84,0),v(.61,0),.074,0xb95920,Skin.Wood,9);
 b.rod(v(.62,-.39),v(.62,.39),.196,0x763412,Skin.Wood,11);
 for(const y of [-.34,.24])b.rod(v(.62,y),v(.62,y+.12),.228,brass,Skin.Steel,11);
 b.ring(v(.62,0,.194),.107,.021,brass,Skin.Steel,10,axisZ,4);
 return b;
}

export class AuctionView extends Volcanic<Auction>{
 private desks;
 private stones;
 private signs;
 private money;
 private hammer;
 constructor(ctx:MiniContext){
   super(ctx,'vault',13,false,2.98);
   hall().mesh(this.root,this.material);
   this.desks=this.actors.map((_a,i)=>desk(i).mesh(this.root,this.material));
   this.stones=lots.map((lot,j)=>{
     const b=new Batch();jewel(b,v(),1,lot.tint,lot.base,7+j%3,j%2?.91:1.17);
     return new Copies(this,b,2);
   });
   this.signs=new Tags(this);
   this.money=new Copies(this,podium(),72);
   this.hammer=gavel().mesh(this.root,this.material);
 }
 protected present(s:Auction){
   const t=s.time,shared=this.panels.length>1,reveal=s.revealed;
   const age=s.age-BID,lot=s.jewel;
   this.cameraTo(v(0,7.46,17.72),v(0,1.6,1.13),18.17,11.48,t);
   this.light(0,1.35,0);
   this.money.clear();
   const ids=s.active.slice().sort();
   for(const model of this.stones)model.clear();
   for(const [j,n] of s.orderOfSale.entries()){
     const x=(j-2.5)*2.39;
     this.stones[n].at(x,5.74,-4.05,.477,t*.68+j);
     this.signs.add(x,4.85,-3.53,j<s.round?'終了':lots[n].value+'点',j===s.round?'gold':'');
   }
   const xOf=(i:number)=>(ids.indexOf(i)-(ids.length-1)*.5)*3.79;
   const k=reveal&&s.winner>=0?clamp((age-25)/41):0;
   const slide=k*k*(3-2*k);
   const gx=slide*xOf(s.winner),gz=-1.93+slide*4.19;
   const gy=2.72+.116*Math.sin(t*2.94)+1.15*Math.sin(slide*Math.PI)-slide*1.49;
   this.stones[s.index].at(gx,gy,gz,1.12-.62*slide,t*1.1,.039*Math.sin(t*2.13));
   for(let j=0;j<14;j++){
     const a=t*1.43+j*2.399,d=(1.18+j%5*.107)*(1-.58*slide);
     const r=.157+.084*Math.sin(7*t+j);
     this.spray.add(gx+d*Math.sin(a),gy+d*.77*Math.cos(a),gz+.51*Math.cos(j),r,.34,0xffe03e,.86,3,a);
   }
   this.spray.add(gx,gy,gz-.73,3.89,3.8,lot.tint,.57);
   const summary=reveal?(s.price===0?'入札なし':s.winner<0?'同額で不成立':s.winner+1+'P　'+s.price+'枚で落札！'):lot.name+'　'+lot.value+'点';
   this.signs.add(0,1.33,-.16,summary,reveal&&s.winner<0?'alert':'gold');
   const strike=reveal?Math.sin(Math.PI*clamp(age/21)):0;
   this.hammer.position.set(2.21,1.14-.18*strike,-1.89);
   this.hammer.rotation.z=.48-strike*.84;
   for(const [i,table] of this.desks.entries()){
     table.visible=s.enabled[i];if(!table.visible)continue;
     const x=xOf(i),p=s.people[i],a=this.actors[i],panel=this.slots.get(i);
     table.position.set(x,.402,3.49);
     for(let j=0;j<p.wallet;j++){
       this.money.at(x+(j%2?1:-1)*(.77+.31*(Math.floor(j/2)%2)),.89+Math.floor(j/4)*.083,3.55,.91,t*.21);
     }
     a.position(x,.116,2.32,-.061*x,1.19);
     a.setAction(reveal?s.winner===i?'cheer':s.winner<0?'surprise':'sad':'idle',t);
     a.label(this.labels,1.94,reveal?p.bids[s.round]+'枚':p.wallet+'枚');
     if(!panel)continue;
     if(reveal){
       panel.info(s.winner===i?'落札！':'残り '+p.wallet+'枚',s.winner===i?'+'+lot.value+'点':p.score+'点',s.winner===i?'gold':'');
     }else if(shared){
       panel.info('秘密入札','←−1　＋1→');
     }else{
       const offer=s.ownOffer(i);
       panel.info(offer.confirmed?'入札済み':'入札額',offer.amount+' / '+p.wallet+' 枚',offer.confirmed?'nice':'');
     }
     panel.gauge(reveal?undefined:1-s.age/BID,s.age>BID-65?'#ff5721':'#ffcf19');
   }
 }
}
