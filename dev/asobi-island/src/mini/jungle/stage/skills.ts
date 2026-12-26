import * as T from 'three';
import type {MiniContext,Motion} from '../../../contracts';
import {Clay,Finish as F,PI,TAU,v,offset,radial,polar,midway,mix,smooth,lerp} from '../../../world/mesh';
import {blade,vine} from '../../../world/forest';
import {shadow} from '../../../world/workshop';
import {banner,brazier,gem,gilt,plinth,sunMask} from '../../../world/relics';
import {bollard,bunting,lash,medallion} from '../../../world/bridge';
import {stream} from '../../../world/effects';
import {slots,seats,cap,timeLeft} from '../rules/base';
import {Archery,VineJump,Sentinel,LogRoll,vineTop,bowY,bullY,drawFrames,radius,targetZ} from '../rules/skills';
import {color} from './overlay';
import {SetScene} from './set';
import {Grove,tuft,hibiscus,cobble} from './grove';
import {hoop,idol,plinthDisc,log,wood,hemp} from './props';

export class VineView extends SetScene<VineJump>{
 private readonly lianas:T.Group[]=[];
 private readonly bars:T.Mesh[]=[];
 private readonly flags:T.Mesh[]=[];
 private readonly wreaths:T.Mesh[]=[];
 constructor(ctx:MiniContext){
   super(ctx,19,19);
   const g=new Grove(this.ws,19),d=g.art;
   g.canopy(-10,-1,10,7,27);
   g.river(5,0,75,40,-.53);
   g.waterfall(v(3,-.53,-5.94),5.16,10.8,true);
   g.waterfall(v(14.36,-.53,-6.46),3.68,7.91);
   g.gate(v(20,-.19,-6),1.48);
   for(let k=0;k<18;k++){
     const t=k*2.06-5;
     const hill=v(27.4,-.7,-9+t);
     const top=4.7+2.7*Math.sin(.733*k);
     d.body(hill,[[0,2.67,3.06,.67],[top*.83,2.01,2.22,.86],[top,1.87,1.98]],0x415136,F.Basalt,8);
     d.oval(offset(hill,0,top),2.47,1.42,2.2,0x367926,F.Moss,9,4);
     tuft(g.green,g.rng,offset(hill,-1.66,top+.36),1.73,8);
   }
   for(let k=0;k<9;k++){
     const t=k*2.53;
     cobble(d,v(23.4+.3*Math.sin(k),-.62,-9+t),1.68+.97*Math.sin(.46*k),0x735746);
     g.bloom(v(23.4,1.14,-9+t),1.34);
   }
   // The measuring lines are in metres and share the x-axis of the flight.
   g.court(4.056,0,31.99,9.21,0,true,2.4);
   for(let i=0;i<=19;i++){
     const bold=i%5===0;
     d.block(v(i,.012,0),bold?.149:.041,.032,9.12,bold?0xffe789:0xffeccc,F.Canvas,.01);
     d.block(v(i+.023,.021,-4.33),.14,.055,.43,gilt,F.Gilt,.01);
     if(bold)bollard(d,v(i,0,-4.28),1.36,.118);
   }
   d.post(v(-8.74,-1.42,-2.84),v(-8.12,vineTop+2,-3.44),.767,0x794628,F.Bark,11,.65);
   d.pipe([v(-8.4,5.81,-3.22),v(-7.1,7.89,-2.64),v(-3.83,8.88,-.14),v(0,8.94,.16)], [.69,.544,.41,.3],wood,F.Bark,8);
   d.post(v(0,vineTop+.18,-4.13),v(0,vineTop+.18,4.13),.241,wood,F.Bark,10);
   bunting(d,v(-8.19,7.8,-3.31),v(3.76,8.62,-5.06),1.74,16,[0xf74238,0xffd43a,0x0c9352,0x17aaf2]);
   for(const i of seats){
     const rope=this.ws.add('Liana');this.lianas.push(rope);
     this.prop('Twisting creeper',a=>{
       const path=slots(24,j=>v(0,-6.6*j/23,.019*Math.cos(j*1.77)));
       a.pipe(path,.049,0x4e7111,F.Cord,7);
       for(let j=1;j<20;j+=3){
         const p=path[j];
         blade(a,p,1.6*j,.31,.13,.084,.32,j%2?0xa4d312:0x56ab18,4);
       }
       for(const j of [0,-6.41])lash(a,v(0,j),.073,4,.031,hemp);
     },this.ws.leaves,rope);
     this.bars.push(this.prop('Swing handle',a=>{
       a.post(v(-.73,0),v(.73,0),.079,0xe29041,F.Timber,8);
       for(const side of [-1,1])a.oval(v(side*.708,0),.07,.109,.115,color[i],F.Gilt,8,4);
     },this.ws.gloss));
     this.flags.push(this.prop('Landing stake',a=>{
       a.post(v(),v(0,1.18),.032,0xd89e39,F.Timber,6);
       a.block(v(.233,.984),.451,.292,.062,color[i],F.Canvas,.015);
       a.badge(v(.236,.988,.035),.117,.019,0xffed9d);
     }));
     this.wreaths.push(this.prop('Landing zone',a=>hoop(a,v(),.63,.056,color[i]),this.ws.unlit));
   }
   for(const i of [-1,1])g.bloom(v(-1.6,0,i*4.36),1.32);
   g.seal();
 }
 protected draw(s:VineJump){
   let xlo=Infinity,xhi=-Infinity,ylo=Infinity,yhi=-Infinity;
   for(const i of s.active){
     const p=s.people[i];xlo=Math.min(xlo,p.x);xhi=Math.max(xhi,p.x);
     ylo=Math.min(ylo,p.y);yhi=Math.max(yhi,p.y);
   }
   const range=xhi-xlo;
   const yaw=-1.034+.48*smooth(1,12,range);
   const width=Math.max(12.86+range*.93,(yhi-ylo+4.5)*2.17);
   this.frame(v((xlo+xhi)*.5+.46,(ylo+yhi)*.5+1.36,0),width,16.5+6*smooth(0,17,range),yaw,29);
   for(const i of seats){
     const p=s.people[i],rope=this.lianas[i],bar=this.bars[i],flag=this.flags[i],wreath=this.wreaths[i];
     rope.visible=bar.visible=s.mask[i];flag.visible=wreath.visible=s.mask[i]&&!!p.landed;
     if(!s.mask[i])continue;
     const z=this.lane(i,2.34),flight=(s.frame-p.released)/60;
     const tilt=p.released?(p.angle*Math.cos(flight*1.2)+p.w/1.2*Math.sin(flight*1.2))*Math.exp(-flight*.12):p.angle;
     rope.position.set(.201,vineTop,z+.442);rope.rotation.z=tilt;
     bar.position.copy(rope.position).add(v(6.6*Math.sin(tilt),-6.6*Math.cos(tilt)));
     bar.rotation.y=.19;
     const action:Motion=p.landed?(p.result>=1000?'happy':'land'):'jump';
     const q=v(p.x,p.y+(p.released?.247*(1-smooth(0,.36,flight)):.247),z);
     const text=p.landed?(p.result/100).toFixed(2)+'m':p.released?'':s.canPump(i)?'こぐ':p.w>0&&p.angle>.2&&p.angle<.86?'離す':'';
     const body=this.actor(i,q,p.landed?-.43:.19,action,1.135,0,undefined,text);
     body.rotation.x=p.landed?0:-.083*Math.sin(tilt);
     if(p.landed){flag.position.set(p.x-.84,.03,z);wreath.position.set(p.x,.04,z)}
   }
   const p=s.people[this.focus];
   this.ui.ribbon(p.released?'飛距離':'スピード',
     p.released?Math.max(0,p.x).toFixed(2)+' m':Math.abs(p.w*6.6).toFixed(1)+' m/s',!p.released?Math.abs(p.w)/1.645:undefined);
 }
}

export class LogView extends SetScene<LogRoll>{
 private readonly barrel:T.Group;
 private readonly halos:T.Mesh[]=[];
 private readonly drips:T.Group[]=[];
 constructor(ctx:MiniContext){
   super(ctx,26);
   const g=new Grove(this.ws,26),d=g.art;
   g.canopy(-15,-.6,10,5,24);
   g.river(0,0,58,58,-.112,true);
   g.waterfall(v(7,-.112,-8.46),5.65,9.5,true);
   g.waterfall(v(-2.77,-.112,-12),3.35,8.41);
   g.banks(-14,6,8.82);
   g.court(9.51,-3,4,9,.33);
   g.rail(v(7.69,.34,-7),v(7.69,.34,1.3),4,1.05,true);
   for(const x of [2.74,10.91]){
     idol(d,v(x,.04,-7.69),1.93);
     g.bloom(v(x-.26,.15,-7),1.39);
   }
   const trunk=this.ws.add('Balance drum');trunk.rotation.y=-PI/2;
   this.barrel=this.ws.add('Roll',v(),trunk);
   this.prop('Cedar',a=>{
     log(a,1.206,10.62);
     for(const k of [-1,1]){
       a.at(new T.Matrix4().makeRotationZ(PI*.5),()=>{
         lash(a,v(0,k*4.71),1.214,5,.076);
         hoop(a,v(0,k*5.133),1.205,.074,gilt);
       });
     }
     for(let i=0;i<9;i++){
       const t=TAU*i/9,p=v(0,1.208*Math.cos(t),1.208*Math.sin(t));
       a.post(offset(p,-4.31),offset(p,4.31),.027,i%3===1?0xffdb72:0x5c2b14,F.Plank,5);
     }
   },this.ws.matte,this.barrel);
   for(const i of seats){
     this.halos.push(this.prop('Balance marker',a=>hoop(a,v(),.612,.039,color[i]),this.ws.gloss));
     const wake=this.ws.add('Wake');this.drips.push(wake);
     stream(this.ws,'Splashes',{count:41,center:v(),spread:v(.41,.036,.38),velocity:v(0,1.71,.08),
       vary:v(1.45,1.65,.87),acceleration:v(0,-5.9,0),seconds:[.44,.81],radius:[.024,.216],color:0xeefaff,alpha:.75},wake);
   }
   g.seal();
 }
 protected draw(s:LogRoll){
   this.frame(v(0,1.68,0),13.48,20.8,-.916,34);
   const bob=.061*Math.sin(4*this.time)+.038*Math.sin(3.72*this.time);
   this.barrel.position.y=bob;this.barrel.rotation.x=-s.spin;
   for(const i of seats){
     const h=this.halos[i],p=s.people[i],w=this.drips[i];
     h.visible=s.mask[i]&&!p.out;w.visible=s.mask[i];
     if(!s.mask[i])continue;
     const t=p.out?(s.frame-p.out)/60:0,drop=Math.min(1,t/.42);
     const side=Math.sign(p.angle)||1;
     const x=Math.sin(p.angle)*1.2+side*drop*.95;
     const y=p.out?lerp(.53,-.68,drop)+bob:Math.cos(p.angle)*1.211+bob;
     const z=this.lane(i,2.64);
     const action:Motion=p.out?'swim':p.kick>54?'punch':Math.abs(p.angle)>.54?'scared':Math.abs(p.lean)>.27?'run':'idle';
     const actor=this.actor(i,v(x,y,z),-.91+p.lean*.48,action,1.12,p.out?null:y,undefined,p.out?'':Math.abs(p.angle)>.56?'！':'');
     actor.rotation.z=p.out?0:-p.angle*.56+p.lean*.27;
     h.position.set(x,y+.023,z);h.rotation.z=-p.angle;
     w.position.set(p.out?x:side*1.16,.046,z);
     w.scale.setScalar(p.out?1:cap(Math.abs(s.omega)*.47,.16,1));
   }
   const p=s.people[this.focus];
   if(!p.out)this.ui.ribbon('バランス',p.angle<-.23?'右へ →':p.angle>.23?'← 左へ':'安定',1-Math.abs(p.angle)/1.08);
   else this.ui.ribbon('生存時間',(p.out/60).toFixed(1)+' 秒');
 }
}

function bow(d:Clay,i:number){
 const path=slots(18,j=>{const a=j/17;return v(0,(a-.5)*1.63,-.344*Math.sin(PI*a))});
 d.pipe(path,slots(18,k=>.029+.047*Math.sin(k*PI/17)),wood,F.Timber,8);
 for(const k of [-1,1]){
   d.oval(v(0,.801*k),.067,.092,.069,gilt,F.Gilt);
   d.oval(v(0,.439*k,-.247),.079,.091,.074,color[i],F.Marble);
 }
}
function target(d:Clay){
 const fills=[0xfbf4d4,0xf9eacb,0x2a2421,0x352628,0x00aafa,0x0587ce,0xf4301f,0xe9290f,0xffcc05,0xffe034];
 d.at(new T.Matrix4().makeRotationX(PI*.5),()=>{
   d.body(v(),[[-.396,radius*1.06],[-.057,radius*1.076],[0,radius*1.024]],wood,F.Timber,40);
   for(let i=0;i<10;i++){
     const r=radius*(1-i*.1);
     d.body(v(),[[i*.009,r],[(i+1)*.009,r]],fills[i],F.Marble,42);
     if(i%2===0)hoop(d,v(0,i*.009+.009),r,.014,0x4c2319,42);
   }
 });
}
export class ArcheryView extends SetScene<Archery>{
 private readonly boards:T.Group[]=[];
 private readonly bows:T.Group[]=[];
 private readonly strings:T.Mesh[][]=[];
 private readonly arrows:T.Mesh[]=[];
 constructor(ctx:MiniContext){
   super(ctx,27,22);
   this.ctx.scene.fog=new T.FogExp2(0x99d9d8,.007);
   const g=new Grove(this.ws,27);
   g.canopy(-26,0,11);g.waterfall(v(.77,-1.28,-22),6.23,12.31);
   g.court(0,-7.9,22.38,23.6,0,true,2.56);
   g.court(0,.05,22.7,3.75,.17);
   g.river(0,-19,62,48,-1.28);
   g.banks(-20,2,11.8);
   for(const k of [-1,1])g.rail(v(k*10.6,.033,-16.99),v(k*10.6,.033,-1.46),5,1.3,true);
   for(const i of seats){
     const board=this.ws.add('Archery lane');this.boards.push(board);
     this.prop('Target rings',target,this.ws.gloss,board);
     this.prop('Tripod',a=>{
       for(const line of [-1,1])a.beam(v(0,.07,-.55),v(line*.96,-bullY,-.71),.15,.16,wood,F.Bark,.022);
       a.block(v(0,-bullY+.051,7.2),.055,.055,13.7,color[i],F.Canvas,.016);
     },this.ws.matte,board);
     const b=this.ws.add('Bow');this.bows.push(b);
     this.prop('Yew limbs',a=>bow(a,i),this.ws.gloss,b);
     const strings=slots(2,()=>this.prop('Bowstring',a=>a.post(v(0,-.5),v(0,.5),.009,0xfff1d1,F.Cord,5),this.ws.matte,b));
     this.strings.push(strings);
     this.arrows.push(this.prop('Bamboo arrow',a=>{
       a.post(v(0,0,-.76),v(0,0,.23),.034,0xf6c569,F.Plank,6);
       a.post(v(0,0,-.69),v(0,0,-.94),.088,0x73797d,F.Gilt,6,.003);
       for(let j=0;j<3;j++){
         a.at(new T.Matrix4().makeRotationZ(j*TAU/3),()=>a.block(v(0,.066,.161),.019,.13,.216,color[i],F.Canvas,.008));
       }
     },this.ws.gloss));
   }
   g.seal();
 }
 protected draw(s:Archery){
   const span=s.active.length===4?24.06:s.active.length===3?20.35:16.51;
   const pressure=cap(s.people[this.focus].draw/drawFrames,0,1);
   this.frame(v(0,1.58,-8.78),span,10.9,0,s.active.length===4?19.2:16.3);
   for(const i of seats){
     const p=s.people[i],board=this.boards[i],b=this.bows[i],arrow=this.arrows[i];
     board.visible=s.mask[i];b.visible=s.mask[i];arrow.visible=s.mask[i];
     if(!s.mask[i])continue;
     const x=this.lane(i,4.81),t=Math.min(1,p.draw/drawFrames);
     board.position.set(x,bullY,-targetZ);
     const pos=v(x-.17,.184,0);
     const motion:Motion=p.impact?(p.points>7?'cheer':p.points?'happy':'sad'):p.draw?'punch':'idle';
     this.actor(i,pos,p.impact?-.17:PI-.28,motion,1.173,pos.y,p.fired?.132:undefined,
       p.impact?p.points+'点':(this.local.includes(i)?Math.round(t*100)+'%':''));
     b.position.set(x+.26,bowY,-.29);b.rotation.x=p.fired?-.21:Math.atan2(p.y,targetZ);
     b.rotation.y=p.fired?-.18:-Math.atan2(p.x,targetZ);
     for(let k=0;k<2;k++){
       const string=this.strings[i][k],a=v(0,k?.802:-.802),q=v(0,0,p.fired?0:t*.586);
       string.position.copy(midway(a,q));string.scale.y=a.distanceTo(q);
       string.quaternion.setFromUnitVectors(v(0,1),q.sub(a).normalize());
     }
     if(!p.fired){
       arrow.visible=!p.impact;arrow.position.set(x+.25,bowY,-.48+t*.63);arrow.rotation.copy(b.rotation);
       if(this.local.includes(i)){
         this.ui.mark('aim'+i,v(x+p.x,bowY+p.y,-targetZ+.2),'','aim',i);
       }
     }else{
       arrow.position.set(x+p.ax,p.ay,-p.az+.95);
       const flyTime=p.az/p.vz;
       arrow.rotation.set(Math.atan2(p.vy-9.81*flyTime,p.vz),-Math.atan2(p.vx+s.wind*flyTime,p.vz),0);
     }
     if(p.impact)this.ui.mark('impact'+i,v(x,bullY+.39,-targetZ+.25),p.points?p.points+'点':'ミス',p.points>7?'glow':'');
   }
   this.ui.ribbon('引きしろ',Math.round(pressure*100)+'%',pressure);
 }
}

export class SentinelView extends SetScene<Sentinel>{
 private readonly head:T.Group;
 private readonly shafts:T.Mesh[]=[];
 private readonly eyes:T.Sprite[]=[];
 private readonly path:T.Group[]=[];
 constructor(ctx:MiniContext){
   super(ctx,31,18);
   const g=new Grove(this.ws,31),d=g.art;
   g.canopy(-50,-.33,12);g.banks(-45,4,7.46);
   for(const side of [-1,1])for(let n=0;n<12;n++){
     const x=side*(14.55+.53*Math.cos(n)),p=v(x,-1.4,-n*4.52+4.61);
     const h=g.rng.between(5.5,13.51),q=offset(p,0,h);
     d.body(p,[[0,3.16,4.1,.47],[h*.87,3.37,3.75,.78],[h,3,2.91]],0x344829,F.Basalt,7);
     d.oval(q,3.11,2.64,3.74,0x31651e,F.Moss,8,4);
     tuft(g.green,g.rng,offset(q,-1.01*side,1.24),2.74,7);
   }
   g.court(0,-18,15.6,48,0,false,2.13);
   g.gate(v(0,.02,-43),2.2);
   g.waterfall(v(7.52,-1.2,-43),3.73,13.78);
   g.waterfall(v(-7.66,-1.2,-43),3.74,12.34);
   plinth(d,v(0,0,-38.8),8,1.22,7,0xbd8e53);
   this.head=this.ws.add('Turntable guardian',v(0,1.18,-38.7));
   this.prop('Red-light guardian',a=>idol(a,v(),4.14,true),this.ws.gloss,this.head);
   for(const k of [-1,1]){
     const h=v(1.18*k,4.47,2.53);
     this.eyes.push(this.ws.sprite(this.head,h,0xff1611,3.72,.97));
     const cone=new T.ConeGeometry(3.261,24,32,1,true).rotateX(-PI*.5).translate(0,0,12);
     const shaft=new T.Mesh(cone,new T.MeshBasicMaterial({color:0xff3825,transparent:true,opacity:.13,
       blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
     shaft.position.copy(h);this.head.add(shaft);this.shafts.push(shaft);
     for(let j=0;j<7;j++){
       const q=v(6.62*k,0,-4.2-j*5.87);
       if(j%2)brazier(this.ws,this.root,d,g.fire,q,.83);
       else{plinth(d,q,1.43,1.35,1.4);idol(d,offset(q,0,1.32),1.17)}
       g.bloom(offset(q,.66*k),1.27);
     }
   }
   d.block(v(0,.009,-34),11.62,.033,.261,gilt,F.Gilt,.013);
   for(const i of seats){
     const lane=this.ws.add('Statue lane');
     this.prop('Inlaid lane',a=>{
       for(let j=0;j<34;j++)a.block(v(0,.021,-j),.103,.028,.46,color[i],F.Marble,.01);
     },this.ws.gloss,lane);
     this.path.push(lane);
   }
   g.seal();
 }
 protected draw(s:Sentinel){
   const playing=this.local.filter(i=>s.mask[i]&&!s.people[i].finished);
   const players=playing.length?playing:s.active;
   const distances=players.map(i=>s.people[i].distance);
   const lo=Math.min(...distances),hi=Math.max(...distances);
   const mid=Math.min(33.31,lo+3.4+Math.max(0,hi-lo-8)*.44);
   this.frame(v(0,2.23,-mid),17.64+Math.max(0,hi-lo-7)*.64,5.28,0,34);
   this.head.rotation.y=PI*(1-s.gaze);
   for(const beam of this.shafts){
     beam.visible=s.gaze>.58;
     beam.rotation.set(.172,.21*Math.sign(beam.position.x),0);
     beam.scale.z=1.51;
   }
   for(const eye of this.eyes)eye.visible=s.gaze>.34;
   this.hemi.color.setHex(s.watching?0xffbcb4:s.warning?0xffe298:0xf2ffff);
   for(const i of seats){
     const p=s.people[i];this.path[i].visible=s.mask[i];if(!s.mask[i])continue;
     const x=this.lane(i,2.87);this.path[i].position.x=x;
     const motion:Motion=p.finished?'cheer':p.stun?'trip':p.speed>.43?'run':s.watching?'scared':'stop';
     const q=v(x,.038,-p.distance);
     this.actor(i,q,p.finished||p.stun?0:PI,motion,1.15,.038,p.speed>.43?p.stride*.32:undefined,
       p.stun?'−3 m':p.finished?'ゴール':'');
   }
   const p=s.people[this.focus];
   this.ui.ribbon(s.watching?'止まれ！':s.warning?'ブレーキ！':'進め！',Math.floor(100*p.distance/s.length)+'%',p.distance/s.length);
 }
}
