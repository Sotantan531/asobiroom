import * as T from 'three';
import type {MiniContext,Motion} from '../../../contracts';
import {Clay,Finish as F,PI,TAU,v,offset,radial,lerp,smooth,type Point} from '../../../world/mesh';
import {shadow} from '../../../world/workshop';
import {brazier,gilt,plinth} from '../../../world/relics';
import {stream} from '../../../world/effects';
import {makeMonkey} from '../../../world/animals';
import {cap,dx,dz,seats,slots,timeLeft} from '../rules/base';
import {Stones,Trail,Pursuit,Pinball,side,bumpers,flipperHalf,flipperY,batLength,tableHalf,tableEnd,ballRadius} from '../rules/ruins';
import {color} from './overlay';
import {Repeater} from './repeat';
import {SetScene} from './set';
import {Grove,tuft} from './grove';
import {hoop,idol,wood,plinthDisc,bananas} from './props';

function floorStar(d:Clay,p:Point,r:number,c=gilt){
 d.at(new T.Matrix4().makeRotationX(-PI*.5).setPosition(p),()=>d.badge(v(),r,.074,c));
}

const size=1.243;
const stoneFloor=(n:number)=>v(((n%side)-1.5)*size,0,(Math.floor(n/side)-1.5)*size);

export class StonesView extends SetScene<Stones>{
 private readonly table:T.Group[]=[];
 private readonly seal:T.Mesh[]=[];
 private readonly cubes:T.Mesh[]=[];
 private readonly walls:Repeater;
 private readonly halos:T.Mesh[]=[];
 private readonly portal:T.Sprite[]=[];
 constructor(ctx:MiniContext){
   super(ctx,58,16);
   const grove=new Grove(this.ws,58),d=grove.art;
   grove.canopy(-16,-.64,10);
   grove.river(0,0,54,51,-1.17,true);
   grove.banks(-15,8,8.55);
   grove.waterfall(v(0,-1.17,-10.52),6.83,10.7,true);
   grove.gate(v(0,-.69,-8.81),1.8);
   for(const s of [-1,1]){
     const p=v(7.39*s,-.81,-1.5);
     plinth(d,p,1.74,1.94,2.42);
     idol(d,offset(p,0,1.8),1.56);grove.bloom(offset(p,.73*s,1.73),1.25);
     for(const z of [-5,2.28]){
       const b=offset(p,.48*s,0,z);
       plinth(d,b,2.06,.97,2.22);
       brazier(this.ws,this.root,d,grove.fire,offset(b,0,.91),.88);
       tuft(grove.green,grove.rng,offset(b,1.27*s,1.15,.36),1.46,9);
     }
   }
   this.walls=new Repeater(this.root,this.prop('Sliding-room buttress',a=>{
     a.block(v(0,.27),1.218,.61,1.216,0x39373c,F.Basalt,.112);
     a.block(v(0,.512),1.197,.264,1.197,0x425059,F.Basalt,.105);
     a.block(v(0,.672),.77,.116,.77,0x67727a,F.Limestone,.109);
     for(const sign of [-1,1])a.beam(v(-.25,.748,-.25*sign),v(.25,.748,.25*sign),.078,.072,0x222638,F.Basalt,.017);
   }),64);
   for(const i of seats){
     const stand=this.ws.add('Puzzle terrace');this.table.push(stand);
     this.prop('Enamel border',a=>{
       a.block(v(0,-.63),5.416,.97,5.416,0x83492d,F.Basalt,.157);
       a.block(v(0,-.266),5.43,.333,5.43,color[i],F.Marble,.138);
       a.block(v(0,-.118),5.25,.119,5.25,gilt,F.Gilt,.086);
       for(let n=0;n<16;n++)a.block(offset(stoneFloor(n),0,-.119),1.22,.236,1.22,
         (n+Math.floor(n/4))%2?0xe9c786:0xf1d099,F.Granite,.052);
       for(const sign of [-1,1]){
         for(const j of [-1,1])a.oval(v(2.56*sign,.011,2.56*j),.131,.112,.13,gilt,F.Gilt,9,4);
       }
     },this.ws.matte,stand);
     this.seal.push(this.prop('Star pedestal',a=>{
       a.body(v(),[[0,.556],[.034,.53]],0x007967,F.Marble,24);
       hoop(a,v(0,.05),.527,.048,0x3df7b4);
       floorStar(a,v(0,.063),.427,0xfff57e);
     },this.ws.unlit,stand));
     this.portal.push(this.ws.sprite(stand,v(),0xfdfa52,1.71,.72));
     this.cubes.push(this.prop('Sun key',a=>{
       a.block(v(0,.499),1.03,.99,1.036,0xcd7016,F.Gilt,.116);
       a.block(v(0,.515),.916,1.022,.91,0xffc429,F.Gilt,.091);
       a.block(v(0,.54),.721,1.014,.713,0xce4119,F.Gilt,.071);
       floorStar(a,v(0,1.061),.358,0xffe53d);
       for(const sign of [-1,1])a.block(v(0,.48,sign*.508),.92,.113,.102,0xffc541,F.Gilt,.024);
     },this.ws.gloss,stand));
     this.halos.push(this.prop('Tile marker',a=>hoop(a,v(),.477,.045,color[i]),this.ws.unlit,stand));
   }
   grove.seal();
 }
 protected draw(s:Stones){
   const paired=s.active.length===2;
   this.frame(v(0,.204,paired?0:.313),paired?15.83:23.76,paired?50.6:58.2,0,27.3);
   for(const i of seats){
     const g=this.table[i],j=s.active.indexOf(i);g.visible=j>=0;if(!g.visible)continue;
     const p=s.people[i],r=s.rooms[p.room],origin=g.position;
     origin.set(j===2&&s.active.length===3?0:(j%2?-1:1)*3.156,0,paired?0:j<2?-2.845:2.845);
     r.walls.forEach((wall,n)=>{
       if(!wall)return;this.walls.model.position.copy(stoneFloor(n)).add(origin);this.walls.add();
     });
     const finish=!!p.cleared&&s.frame-p.cleared>=10;
     this.seal[i].position.copy(stoneFloor(r.goal));
     this.portal[i].position.copy(this.seal[i].position);this.portal[i].position.y=finish?1.34:.18;
     this.portal[i].scale.setScalar((finish?2.48:1.41)+.16*Math.sin(6.45*this.time));
     const blend=p.step?smooth(0,10,s.frame-p.step):1;
     const q=stoneFloor(p.last).lerp(stoneFloor(p.at),blend);
     q.y=p.step?.116*Math.sin(PI*blend):.018;
     const rock=this.cubes[i];
     rock.position.copy(stoneFloor(p.previous)).lerp(stoneFloor(p.stone),blend);
     rock.rotation.y=finish?.36*Math.sin(8.2*s.time):0;
     rock.position.y=finish?.28+.12*Math.sin(8.2*s.time):.02;
     this.halos[i].position.copy(q);this.halos[i].position.y=.027;
     const action:Motion=finish?'cheer':p.bump?'trip':p.step?(p.previous!==p.stone?'punch':'run'):'idle';
     this.actor(i,q.add(origin),finish?0:Math.atan2(dx[p.facing],dz[p.facing]),action,.696,.12,undefined,
       finish?'成功！':s.cost(i)<0?'戻そう':'');
     this.ui.mark('room'+i,offset(origin,-1.928,-.049,2.69),i+1+'P　'+(p.room+1)+' 室',finish?'glow':'');
   }
   this.walls.finish();
   const p=s.people[this.focus];
   this.ui.ribbon(s.cost(this.focus)<0?'一手戻そう':p.cleared?'台座に到着！':'金の石を星へ',p.history.length+' 手',p.wins/s.rooms.length);
 }
}

const trailZ=(j:number)=>3.69-(j+1)*1.276;
function sole(d:Clay,tone:number){
 for(const sign of [-1,1]){
   const p=v(.242*sign,.036,.129*sign);
   d.oval(p,.172,.04,.207,tone,F.Marble,8,4);
   for(let j=-1;j<=1;j++)d.oval(offset(p,j*.139,0,-.244+.049*Math.abs(j)),.074,.047,.076,tone,F.Marble,7,4);
 }
}
export class TrailView extends SetScene<Trail>{
 private readonly tracks:Repeater;
 private readonly glow:T.Sprite;
 private readonly band:T.Mesh;
 private readonly pad:T.Mesh[]=[];
 private readonly guide:T.Mesh;
 constructor(ctx:MiniContext){
   super(ctx,59,16);
   const grove=new Grove(this.ws,59),d=grove.art;
   grove.canopy(-14,-2.13,13);
   grove.banks(-12,6,7.59);
   grove.waterfall(v(-3.73,-.99,-10.24),4.22,9.04,true);
   grove.river(0,0,49,52,-1.54);
   grove.finishArch(v(0,0,-7.11),13.2,2.63);
   d.block(v(0,-.74,-1.56),13.74,1,12.38,wood,F.Bark,.136);
   for(let j=-1;j<8;j++)for(let lane=0;lane<3;lane++){
     const p=v((lane-1)*4.37,0,trailZ(j));
     d.block(offset(p,0,-.144),4.347,.286,1.243,(j+lane)%2?0xd4ae76:0xdab781,F.Sand,.081);
     for(const sign of [-1,1])d.block(offset(p,2.109*sign,.014),.073,.027,1.091,0xa66427,F.Plank,.019);
   }
   for(const side of [-1,1]){
     grove.rail(v(side*6.68,0,-7.27),v(side*6.68,0,4.66),6,1.03);
     for(let j=0;j<6;j++){
       const p=v(side*7.48,-.644,-6.61+j*2.44);
       if(j%2)idol(d,p,1.16);else grove.bloom(offset(p,0,.826),1.35);
     }
   }
   this.tracks=new Repeater(this.root,this.prop('Glowing paw prints',a=>sole(a,0x003c38),this.ws.gloss),9);
   this.glow=this.ws.sprite(this.root,v(),0xf3d746,2.23,.71);
   this.band=this.prop('Next step',a=>{
     for(const z of [-.584,.584])a.block(v(0,.033,z),13.06,.062,.064,0xffee67,F.Gilt,.034);
     for(const x of [-4.37,0,4.37])for(const sign of [-1,1]){
       a.beam(v(x+.34*sign,.069,.161),v(x,.069,-.163),.108,.079,0xfffbad,F.Gilt,.023);
     }
   },this.ws.unlit);
   for(const i of seats)this.pad.push(this.prop('Selected column',a=>{
     a.block(v(0,.037),.86,.058,.986,color[i],F.Marble,.092);
     for(const sign of [-1,1])a.beam(v(.242*sign,.101,.086),v(0,.101,-.191),.061,.069,0xfffdf4,F.Marble,.019);
   },this.ws.gloss));
   this.guide=this.prop('Bronze tracker',a=>{
     idol(a,v(),.667);
     for(const s of [-1,1])a.oval(v(.43*s,.995),.16,.147,.169,0x138760,F.Petal);
   },this.ws.gloss);
   grove.seal();
 }
 protected draw(s:Trail){
   const watching=s.beat<s.start;
   const time=s.time;
   const u=s.playing?smooth(s.period-12,s.period-1,s.count):0;
   const travelled=cap(s.step+u,0,s.route.length);
   const targetZ=lerp(-1.1,trailZ(travelled-1)-.67,smooth(190,252,s.beat));
   this.frame(v(0,.466,targetZ),watching?20.83:18.24,watching?49.3:42,0,30);
   const count=s.signaling?s.preview+1:s.resolved;
   this.glow.visible=this.guide.visible=s.signaling&&s.preview>=0;
   for(let j=0;j<count;j++){
     const at=v((s.route[j]-1)*4.37,.033,trailZ(j));
     const m=this.tracks.model;
     const active=s.signaling&&j===s.preview;
     m.position.copy(at);m.scale.setScalar(active?1.43:1);this.tracks.add();
     if(active){
       this.glow.position.copy(at);this.glow.position.y=.31;
       const past=j?railPoint(s.route[j-1],j-1):v(0,.01,trailZ(-1));
       const t=smooth(0,.54,((s.beat-15)%s.display)/s.display);
       this.guide.position.copy(past).lerp(at,t);
       this.guide.position.x+=.913;
       this.guide.position.y+=1.07*Math.sin(PI*t);
       this.guide.rotation.z=.117*Math.sin(10*time);
     }
   }
   this.tracks.finish();
   this.band.visible=s.playing;this.band.position.z=trailZ(s.step);
   for(const i of seats){
     const marker=this.pad[i],p=s.people[i];
     marker.visible=s.mask[i]&&s.playing&&s.count<s.period-12;
     if(!s.mask[i])continue;
     const shift=this.lane(i,.977);
     const here=railPoint(watching?1:p.lane,Math.max(-1,s.step));
     const prev=railPoint(watching?1:p.last,s.step-1);
     marker.position.set(here.x+shift,.012,here.z);
     const q=watching?v(shift*2.62,.03,trailZ(-1)):
        s.playing?prev.lerp(here,u).add(v(shift,.843*Math.sin(PI*u),0)):railPoint(p.lane,s.route.length-1).add(v(shift,0,0));
     const miss=p.miss&&s.frame-p.miss<27;
     const pose:Motion=miss?'trip':u?'jump':p.lastWin&&s.frame-p.lastWin<23?'happy':'idle';
     this.actor(i,q,s.playing?PI:0,pose,watching?.851:.746,.044,undefined,watching?'':miss?'×':p.combo+'連');
   }
   const p=s.people[this.focus];
   this.ui.ribbon(watching?'足あとを覚えよう！':s.playing?'次の列を選ぼう':'到着！',
      watching?timeLeft(s.start-s.beat)+' 秒':s.playing?(s.step+1)+' / '+s.route.length:p.correct+' 歩成功',
      watching?s.beat/s.start:s.playing?1-s.count/s.period:1);
 }
}
function railPoint(lane:number,step:number){return v((lane-1)*4.37,.045,trailZ(step))}

const chaseSlot=(n:number)=>v((n-2)*2.482,1.111,-1.17);
export class PursuitView extends SetScene<Pursuit>{
 private readonly monkeys=slots(5,()=>makeMonkey());
 private readonly crown:T.Group;
 private readonly markers:T.Mesh[]=[];
 private readonly ground:T.Mesh[]=[];
 constructor(ctx:MiniContext){
   super(ctx,62);
   const grove=new Grove(this.ws,62),d=grove.art;
   grove.canopy(-13,.03,10.08);
   grove.river(0,-.46,44,36,-.891);
   grove.waterfall(v(-5.08,-.6,-9.54),4.59,9.38,true);
   grove.waterfall(v(5.82,-.62,-9.93),3.161,8.98);
   grove.banks(-9,7,8.12);
   grove.court(0,-1.15,15.35,5.36,.987,true);
   grove.court(0,3.02,13.4,2.93,.035);
   grove.rail(v(-7.22,1.01,-3.61),v(7.22,1.01,-3.61),7,1.52,true);
   for(const side of [-1,1]){
     const q=v(6.86*side,.937,-2.61);
     idol(d,q,1.617);
     bananas(grove.gold,offset(q,0,.113,1.17),1.04);
     grove.bloom(offset(q,.439*side,.104,.487),1.41);
     grove.bloom(v(6.31*side,.06,3.46),1.144);
   }
   for(const j of [0,1,2,3,4]){
     const at=chaseSlot(j);
     plinthDisc(d,at,1.023,0x943923);
     this.root.add(this.monkeys[j].root);
     this.ground.push(this.prop('Monkey shadow',a=>shadow(a,v(),.63,.421),this.ws.contact));
   }
   for(const i of seats)this.markers.push(this.prop('Ring selection',a=>hoop(a,v(),1.034-.063*i,.044,color[i]),this.ws.unlit));
   this.crown=this.ws.add('Banana crown');
   this.prop('Royal branches',a=>{
     a.body(v(),[[0,.39],[.083,.429],[.194,.429]],0xffb319,F.Gilt,16);
     for(let k=0;k<8;k++){
       const p=radial(v(),k*TAU/8,.36,.11),top=radial(v(),k*TAU/8,.462,.447+.074*(k%2));
       a.post(p,top,.144,gilt,F.Gilt,6,.017);
       a.oval(top,.069,.077,.071,k%2?0xe92820:0x06dfbd,F.Marble);
     }
     a.badge(v(0,.195,.456),.18,.067,0xffffff);
   },this.ws.gloss,this.crown);
   this.ws.sprite(this.crown,v(0,.241,.18),0xffcb0a,2.52,.78);
   stream(this.ws,'The winning monkey',{count:21,center:v(),spread:v(.432,.02,.23),velocity:v(.02,1.52),
     seconds:.761,vary:v(.72,.212,.136),radius:[.042,.081],color:0xffff5a,end:0xffe274},this.crown);
   grove.seal();
 }
 protected draw(s:Pursuit){
   this.frame(v(0,1.627,-.183),16.86,18.2,0,31.28);
   const pair=s.motion?s.chase.swaps[s.step]:undefined;
   const t=s.progress,h=Math.sin(PI*t);
   for(let k=0;k<5;k++){
     const dir=pair?.a===k?1:pair?.b===k?-1:0;
     const q=chaseSlot(k);
     if(dir){
       const other=dir===1?pair!.b:pair!.a;
       q.lerp(chaseSlot(other),smooth(0,1,t));q.z+=dir*1.551*h;
       q.y+=h*(dir===1?.31:1.052);
     }
     const monkey=this.monkeys[k];
     const won=s.answered&&k===s.position;
     if(won)q.y+=.433*Math.abs(Math.sin(this.time*8.54));
     monkey.root.position.copy(q);monkey.root.scale.setScalar(.78);
     monkey.root.rotation.y=pair?dir*h*Math.sign(pair.b-pair.a)*1.16:0;
     monkey.pose(s.time+.291*k,dir||won?1:.082);
     const shade=this.ground[k];shade.position.copy(q);shade.position.y=1.138;shade.scale.setScalar(1-.34*h*Math.abs(dir));
     if(!s.motion)this.ui.mark('number'+k,v(q.x,.872,.297),String(k+1),won?'glow':'');
   }
   this.crown.visible=s.beat<s.start-14||s.answered;
   this.crown.position.copy(this.monkeys[s.position].root.position);
   this.crown.position.y+=2.096;
   this.crown.scale.setScalar(1.184+.061*Math.sin(5*this.time));
   this.crown.rotation.y=.183*Math.sin(4*this.time);
   for(const i of seats){
     const p=s.people[i],m=this.markers[i];
     m.visible=s.mask[i]&&(s.answered||s.choosing&&this.local.includes(i)&&!p.lock);
     if(!s.mask[i])continue;
     m.position.copy(chaseSlot(p.slot));m.position.y+=.053;
     const at=v(this.lane(i,2.52),.062,3.261);
     const motion:Motion=s.answered?p.reward?'happy':'sad':p.lock?'item':'idle';
     this.actor(i,at,0,motion,.809,.059,undefined,s.answered?p.reward?'＋'+p.reward:'×':s.choosing?p.lock?'決定':this.local.includes(i)?(p.slot+1)+' 番':'':'');
   }
   this.ui.ribbon(s.answered?'正解は '+(s.position+1)+' 番！':s.choosing?'番号を選ぼう':s.motion?'王冠のサルを追おう':'王冠を見つけて！',
    s.choosing?timeLeft(s.reveal-s.beat)+' 秒':s.answered?'答え合わせ':'',s.choosing?(s.reveal-s.beat)/(s.reveal-s.ask):undefined);
 }
}


const tableX=4.994;
const tableZ=(height:number)=>tableEnd*.5-height;
function buildTable(d:Clay,i:number){
 const width=tableHalf*2,height=tableEnd;
 const border=0xf2bb55;
 d.block(v(0,-.612),width+.266,.986,height+.24,0x613a27,F.Basalt,.204);
 d.block(v(0,-.256),width+.253,.312,height+.229,border,F.Gilt,.167);
 d.block(v(0,-.118),width+.113,.236,height+.09,0x104958,F.Marble,.127);
 d.block(v(0,-.045),width-.13,.088,height-.23,0x173842,F.Marble,.047);
 for(let k=0;k<2;k++){
   const q=k?1:-1;
   d.block(v(q*(tableHalf+.06),.087),.173,.337,height+.237,border,F.Gilt,.056);
   d.block(v(q*(tableHalf+.06),.268),.149,.115,height+.089,color[i],F.Marble,.032);
   for(let j=0;j<10;j++){
     const at=v(q*(tableHalf-.244),.015,tableZ(2.197+.532*j));
     d.oval(at,.057,.048,.057,j%2?0xffcc04:0x0ebfaf,F.Gilt,7,3);
   }
   const bottom=v(q*flipperHalf,.164,tableZ(flipperY));
   const top=offset(bottom,.876*q,0,-.873);
   d.post(bottom,top,.132,0xf3b14c,F.Gilt,7);
   d.post(offset(bottom,0,.113),offset(top,0,.113),.067,0xffe487,F.Gilt,7);
   d.body(bottom,[[-.1,.239],[.214,.24],[.286,.176]],border,F.Gilt,12);
   d.body(bottom,[[.247,.15],[.303,.122]],color[i],F.Marble,12);
   for(let j=0;j<3;j++){
     const p=v(q*(.184+j*.284),.021,tableZ(.066));
     d.beam(p,offset(p,.117*q,0,-.163),.05,.043,0xff6e21,F.Marble,.01);
     d.beam(p,offset(p,-.117*q,0,-.163),.05,.043,0xff6e21,F.Marble,.01);
   }
 }
 d.block(v(0,.105,-height*.5),width+.284,.323,.13,border,F.Gilt,.058);
 for(const n of [0,1,2]){
   hoop(d,v(0,.008,tableZ(2.644)),.341+.246*n,.011,n===1?0xffab13:0x33a4b2);
 }
 floorStar(d,v(0,.016,tableZ(2.644)),.523,color[i]);
 for(let j=0;j<8;j++){
   const p=v(0,.016,tableZ(2.644));
   d.beam(radial(p,j*PI*.25,.81),radial(p,j*PI*.25,1.023),.025,.026,0xffbc34,F.Gilt,.006);
 }
 for(const b of bumpers){
   const t=v(b.x,0,tableZ(b.y));
   hoop(d,offset(t,0,.04),b.r+.179,.036,0x0f797d,16);
   d.body(t,[[0,b.r+.119],[.136,b.r+.068],[.173,b.r]],0xbf7f39,F.Gilt,16);
 }
}
export class PinballView extends SetScene<Pinball>{
 private tables:T.Group[]=[];
 private bats:T.Mesh[][]=[];
 private balls:T.Mesh[]=[];
 private sparks:T.Sprite[]=[];
 private posts:T.Mesh[][]=[];
 private flags:T.Sprite[]=[];
 private tails:T.Mesh[][]=[];
 private colors=[new T.Color(0x65d3fb),new T.Color(0xffd043),new T.Color(0xffdd94)];
 constructor(ctx:MiniContext){
   super(ctx,64,18);
   const g=new Grove(this.ws,64),d=g.art;
   g.canopy(-13,-1,8);
   g.river(0,0,52,43,-1.45);
   g.waterfall(v(0,-1.44,-10.8),9.12,10.05,true);
   g.banks(-11,7,10.62);
   g.court(0,4.77,20.57,2.17,-.397);
   for(const k of [-2,-1,0,1,2]){
     const p=v(k*4.891,-.791,-5.445);
     plinth(d,p,1.739,1.67,1.9);
     if(k%2===0)idol(d,offset(p,0,1.627),1.526);
     else brazier(this.ws,this.root,d,g.fire,offset(p,0,1.67),1.06);
     g.bloom(offset(p,k<0?-.91:1.1,.45,.338),1.03);
   }
   for(const i of seats){
     const table=this.ws.add('Flipper altar');this.tables.push(table);
     table.rotation.x=.077;
     this.prop('Polished pinball cabinet',a=>buildTable(a,i),this.ws.gloss,table);
     this.bats.push([0,1].map(()=>this.prop('Enamel flipper',a=>{
       a.block(v(batLength*.497,.154),batLength+.05,.181,.21,color[i],F.Marble,.072);
       a.block(v(batLength*.497,.246),batLength*.89,.044,.127,0xfffbce,F.Gilt,.02);
       a.oval(v(batLength,.141),.107,.086,.106,color[i],F.Marble,9,4);
     },this.ws.gloss,table)));
     this.posts.push(bumpers.map((b,k)=>{
       const m=this.ws.gloss.clone();m.roughness=.266;m.emissive.setHex(0x4fbdff);
       return this.prop('Sun bumper '+k,a=>{
         a.body(v(),[[0,b.r*.9],[.16,b.r],[.22,b.r*1.11],[.3,b.r]],0xffffff,F.Marble,18);
         hoop(a,v(0,.293),b.r*.895,.029,0xffffff,17);
         floorStar(a,v(0,.322),b.r*.711,0xfff894);
       },m,table)
     }));
     this.balls.push(this.prop('Sun sphere',a=>{
       a.oval(v(),ballRadius,ballRadius,ballRadius,0xfffdfa,F.Marble,20,10);
     },this.ws.gloss,table));
     this.sparks.push(this.ws.sprite(table,v(),0x96f1ff,.747,.77));
     this.flags.push(this.ws.sprite(table,v(),0xffc933,1.421,.802));
     this.tails.push(slots(4,k=>this.prop('Ball trail',a=>{
       a.oval(v(),.119-.019*k,.032,.113-.021*k,0x5ed7ff,F.Gilt,7,4);
     },this.ws.unlit,table)));
   }
   g.seal();
 }
 protected draw(s:Pinball){
   const count=s.active.length;
   this.frame(v(0,.337,.23),count===4?22.19:count===3?19.95:18.93,51.36,0,23.4);
   for(const i of seats){
     const p=s.people[i],table=this.tables[i];table.visible=s.mask[i];if(!s.mask[i])continue;
     const x=this.lane(i,tableX);
     table.position.set(x,.217,0);
     const serving=p.launch>s.frame;
     for(let j=0;j<bumpers.length;j++){
       const b=bumpers[j],m=this.posts[i][j];
       const light=1-smooth(0,13,s.frame-p.last[j]);
       m.position.set(b.x,.145,tableZ(b.y));
       m.scale.y=1+light*.53;
       const mat=m.material as T.MeshStandardMaterial;
       mat.color.copy(this.colors[s.gold===j?1:0]);
       mat.emissive.copy(mat.color);mat.emissiveIntensity=.116+light*2.72+(s.gold===j?.27:0);
       if(s.gold===j)this.flags[i].position.copy(m.position).y+=.396;
     }
     for(const j of [0,1]){
       const bat=this.bats[i][j],sign=j?1:-1;
       bat.position.set(flipperHalf*sign,.009,tableZ(flipperY));
       bat.rotation.y=j===1?PI-p.angle[j]:p.angle[j];
     }
     const ball=this.balls[i];
     ball.position.set(p.x,ballRadius+.017,tableZ(p.y));
     const spark=this.sparks[i];
     spark.position.copy(ball.position);spark.scale.setScalar(serving?1.2+.44*Math.sin(21*s.time):.64);
     this.tails[i].forEach((m,j)=>{
       m.visible=!serving;
       const t=(j+1)*.016;
       m.position.set(p.x-t*p.vx,.136,tableZ(p.y-t*p.vy));
     });
     const strike=!!p.deflect&&s.frame-p.deflect<11;
     const fresh=!!p.flash&&s.frame-p.flash<11;
     this.actor(i,v(x,-.348,4.606),0,serving?'idle':strike?'punch':fresh?'happy':'ride',.854,-.354);
     this.ui.mark('score'+i,v(x,.421,-3.86),i+1+'P　'+s.scores[i]+' 点',fresh?'glow':'');
   }
   const p=s.people[this.focus];
   this.ui.ribbon(p.launch>s.frame?'まもなく発射！':'金の柱を狙おう！','連続 '+p.combo+' 回');
 }
}
