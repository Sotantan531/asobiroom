import * as T from 'three';
import type {MiniContext,Motion} from '../../../contracts';
import {Clay,Finish as F,PI,TAU,Sequence,v,offset,radial,polar,lerp,mix,smooth,tone} from '../../../world/mesh';
import {banner,brazier,gem,gilt,plinth,sunMask} from '../../../world/relics';
import {bollard,bunting,medallion} from '../../../world/bridge';
import {type Animal,makeCrab,makeCrocodile,makeMonkey} from '../../../world/animals';
import {shadow} from '../../../world/workshop';
import {slots,seats,arrows,timeLeft} from '../rules/base';
import {Cipher,Counting,Changes,HideSeek,animals,nests,objects} from '../rules/memory';
import {color} from './overlay';
import {SetScene} from './set';
import {Grove,tuft,hibiscus} from './grove';
import {hoop,idol,offering,plinthDisc,wood} from './props';

const gemColors=[0xff4550,0xffb602,0x047dff,0x0cce62];

export class CipherView extends SetScene<Cipher> {
 private readonly keys:T.Group[]=[];
 private readonly flash:T.Sprite[]=[];
 private readonly lamps:T.MeshStandardMaterial[]=[];
 private readonly dials:T.Mesh[]=[];
 constructor(ctx:MiniContext){
   super(ctx,22);
   const g=new Grove(this.ws,22),d=g.art;
   g.canopy(-11.5,-1,8);g.banks(-8,3,8.2);
   g.river(0,-3,34,33,-1.42);g.waterfall(v(-7,-1.42,-6.78),3.54,8.8,true);
   g.court(0,.23,14,6.8);
   g.gate(v(0,-.05,-5.7),1.6);
   for(const k of [-1,1]){
     idol(d,v(5.35*k,0,-1.87),1.61);
     brazier(this.ws,this.root,d,g.fire,v(5.8*k,0,-.45),.94);
     g.bloom(v(6.54*k,.09,1.23),1.39);
     banner(d,v(3.82*k,5.24,-3.5),1.28);
     plinth(d,v(2.65*k,-.16,-2.9),1.17,5.08,1.46);
   }
   d.block(v(0,2.27,-2.75),5.33,5.92,.94,0x704f3d,F.Granite,.22);
   d.block(v(0,2.72,-2.188),5.64,5.33,.41,0x422a28,F.Limestone,.28);
   sunMask(d,v(0,2.91,-1.68),.81);
   for(const i of seats){
     const a=i*PI*.5,p=v(Math.sin(a)*1.83,2.88+1.65*Math.cos(a),-1.88);
     const group=this.ws.add('Glyph '+i,p);
     group.rotation.z=-a;this.keys.push(group);
     const border=new Clay(),centre=new Clay();
     const normal=new T.Matrix4().makeRotationX(PI*.5);
     border.at(normal,()=>{
       border.body(v(),[[-.31,1.0],[.01,1.055],[.13,.987]],0x834915,F.Granite,10);
       hoop(border,v(0,.11),.92,.086,gilt);
     });
     centre.at(normal,()=>centre.body(v(),[[.078,.862],[.195,.834],[.231,.73]],gemColors[i],F.Marble,24));
     border.block(v(0,-.159,.29),.29,.79,.102,0xfffff8,F.Marble,.043);
     for(const k of [-1,1])border.beam(v(0,.451,.282),v(k*.435,.022,.282),.125,.269,0xfffff8,F.Marble,.036);
     const material=this.ws.gloss.clone();material.emissive.setHex(gemColors[i]);this.lamps.push(material);
     this.mesh(centre,'Engraved glyph',material,group);this.mesh(border,'Arrow relief',this.ws.gloss,group);
     this.flash.push(this.ws.sprite(group,v(0,0,.45),gemColors[i],3.9,.79));
     this.dials.push(this.prop('Player stand',d=>plinthDisc(d,v(),.96,color[i]),this.ws.gloss));
   }
   g.seal();
   this.ctx.scene.fog=new T.FogExp2(0x81cfc5,.019);
 }
 protected draw(s:Cipher){
   this.frame(v(0,2.42,-.04),13.39,10,0,33);
   for(const i of seats){
     const lit=s.lit===i;
     this.keys[i].position.z=lit?-1.32:-1.87;
     this.keys[i].scale.setScalar(lit?1.12:1);
     this.lamps[i].emissiveIntensity=lit?1.54:.01;this.flash[i].visible=lit;
     this.dials[i].visible=s.mask[i];
   }
   for(const i of s.active){
     const p=s.people[i],x=this.lane(i,2.58),q=v(x,.23,1.32+.24*Math.cos(x));
     this.dials[i].position.copy(q);
     const recent=p.pulse&&s.frame-p.pulse<24;
     const motion:Motion=p.wrong?'sad':p.complete?'cheer':recent?'item':'idle';
     const label=p.wrong?'×':p.complete?'正解':s.beat>=s.start?(p.position+' / '+s.pattern.length):'';
     this.actor(i,q,-x*.066,motion,.96,q.y,undefined,label);
     if(recent&&p.last!==-1)this.ui.mark('input'+i,v(q.x+.84,q.y+1.74,q.z),arrows[p.last],p.wrong?'danger':'good');
   }
   if(s.beat<s.start){
     const revealed=Math.max(0,Math.min(s.pattern.length,Math.floor((s.beat-26)/33)+1));
     this.ui.ribbon('光る順を覚えよう',s.pattern.map((_,k)=>k<revealed?'◆':'◇').join(' '));
   }else{const p=s.people[this.focus];this.ui.ribbon(p.complete?'解読成功！':p.wrong?'正解':'紋章を入力',p.wrong?s.pattern.map(n=>arrows[n]).join(''):timeLeft(450-s.beat)+' 秒',(450-s.beat)/(450-s.start));}
 }
}

export class CountView extends SetScene<Counting>{
 private readonly actorsPool:Animal[][]=[];
 private readonly shadows:T.Mesh[]=[];
 constructor(ctx:MiniContext){
   super(ctx,24);
   const g=new Grove(this.ws,24),d=g.art;
   g.canopy(-12,-1,8.2);
   g.waterfall(v(-2.82,-1.37,-7.47),5.2,9.1,true);
   g.river(0,0,42,40,-1.37);
   g.court(0,-.28,18.6,5.96,1.28,true);
   d.block(v(0,.031,-.28),18.6,1.45,5.96,0x673623,F.Bark);
   for(let j=0;j<16;j++)d.block(v(-7.82+j*1.039,.622,2.72),1.02,.98,.16,0x955531,F.Plank,.05);
   g.court(0,4.17,14,3.55,.23);
   for(let j=0;j<3;j++){
     const z=-2.17+1.82*j;
     d.block(v(0,1.277,z),18.7,.065,1.43,0xe7c085,F.Sand,.024);
     for(let x=-9;x<9;x+=.84)d.block(v(x,1.289,z+.817),.48,.066,.094,0xffe890,F.Sand,.022);
   }
   g.rail(v(-8.7,1.28,-3.32),v(8.7,1.28,-3.32),6,.86);
   for(const k of [-1,1]){
     const x=7*k;
     for(let j=-1;j<=1;j++){
       g.bloom(v(x+1.9*k,1.29,j*1.48),1.17);
       if(j!==0)idol(d,v(x,1.24,j*2.79-.13),.88);
     }
     g.bloom(v(x-k*.28,.21,3.82),1.27);
     bollard(d,v(x,0,-3.26),4.34,.183);
   }
   bunting(d,v(-7,4.16,-3.29),v(7,4.16,-3.29),.5,23,[0xf93223,0xffce14,0x1eaaff,0x39b758]);
   g.seal();
   for(const make of [makeMonkey,makeCrocodile,makeCrab])this.actorsPool.push([]);
   for(let i=0;i<16;i++){
     const shade=new Clay();
     shadow(shade,v(),1,.36);
     this.shadows.push(this.mesh(shade,'Animal shadow',this.ws.contact,this.root,false));
   }
 }
 protected draw(s:Counting){
   this.frame(v(0,1.26,.45),16.41,23,0,34);
   for(const row of this.actorsPool)for(const a of row)a.root.visible=false;
   const used=[0,0,0];let seen=0;
   for(const o of s.herd){
     const u=(s.beat-o.at)/o.duration;
     if(Math.abs(u)>.54)continue;
     const row=this.actorsPool[o.kind],k=used[o.kind]++;
     if(!row[k]){
       const animal=[makeMonkey,makeCrocodile,makeCrab][o.kind]();
       this.root.add(animal.root);row.push(animal);
     }
     const a=row[k],x=17.73*u*o.dir;
     a.root.position.set(x,1.317+(o.kind===0?.094*Math.abs(Math.sin(s.time*13)):0),-2.17+1.82*o.lane);
     a.root.scale.setScalar([.478,.383,.32][o.kind]);
     const shade=this.shadows[seen++];shade.visible=true;shade.position.copy(a.root.position);shade.position.y=1.34;shade.scale.x=o.kind===0?.56:.92;
     a.root.rotation.y=o.dir*(o.kind===2?.25:1.28);
     a.root.visible=true;a.pose(s.time+o.at,.84);
   }
   for(let k=seen;k<this.shadows.length;k++)this.shadows[k].visible=false;
   for(const i of s.active){
     const p=s.people[i],x=this.lane(i,2.61),at=v(x,.237,3.91);
     const result=s.beat>=s.reveal;
     const action:Motion=result?(p.reward>=40?'cheer':'sad'):p.lock?'item':'idle';
     const show=this.local.includes(i);
     const value=result?(p.lock?p.value+'匹':'−'):p.lock?'決定':s.answering&&show?p.value+'匹':'';
     this.actor(i,at,-x*.055,action,.94,at.y,undefined,value);
   }
   this.ui.ribbon(s.answering?'左右で調整':s.beat<s.ask?'通過中':'正解は',
    s.answering?'決めたら回答！':s.beat<s.ask?animals[s.species]+'だけ数えよう':s.correct+' 匹',
    s.answering?(s.reveal-s.beat)/(s.reveal-s.ask):undefined);
 }
}

export class ChangesView extends SetScene<Changes>{
 private readonly exhibits:T.Mesh[]=[];
 private readonly curtains:T.Mesh[]=[];
 private readonly cursors:T.Mesh[]=[];
 private readonly pedestals=slots(5,i=>v((i-2)*2.62,1.723,-1.09));
 constructor(ctx:MiniContext){
   super(ctx,25);
   const g=new Grove(this.ws,25),d=g.art;
   g.canopy(-12.2);g.gate(v(0,0,-7.46),1.2);
   g.river(0,0,43,43,-1.07);g.banks(-8,4,8.37);
   g.court(0,0,15.06,8.2);
   for(const k of [-1,1]){
     g.waterfall(v(6.6*k,-1.07,-7.45),2.73,8.27);
     g.bloom(v(k*6.6,0,.44),1.24);
     brazier(this.ws,this.root,d,g.fire,v(k*6.44,0,-2.71),.83);
     const curtain=this.prop('Painted shutter',a=>{
       a.block(v(3.57*k,0),7.18,3.99,.21,0x9a1116,F.Canvas,.057);
       for(let j=0;j<15;j++){
         const x=(.145+j*.48)*k;
         a.oval(v(x,0,.049),.266,2.02,.144,j%2?0xcc2118:0xb70c18,F.Canvas,8,4);
       }
       a.block(v(3.57*k,1.82,.17),7.18,.139,.14,gilt,F.Gilt,.027);
       a.block(v(3.57*k,-1.86,.17),7.18,.139,.14,gilt,F.Gilt,.027);
       sunMask(a,v(3.4*k,0,.17),1.19);
     });
     this.curtains.push(curtain);
   }
   this.pedestals.forEach(({x,z})=>{
     plinth(d,v(x,0,z),1.958,1.707,1.74,0xbb9964);
     d.block(v(x,1.34,z+.886),1.25,.47,.098,0x4e2f17,F.Timber,.041);
     shadow(g.shade,v(x,1.732,z),.769,.624);
   });
   for(let k=0;k<objects.length;k++)this.exhibits.push(this.prop('Altered offering '+k,a=>offering(a,v(),k),this.ws.gloss));
   for(const i of seats)this.cursors.push(this.prop('Stone marker '+i,a=>hoop(a,v(),.84,.062,color[i]),this.ws.gloss));
   g.seal();
 }
 protected draw(s:Changes){
   this.frame(v(0,1.58,.47),14.84,18.1,0,36);
   const close=smooth(137,162,s.beat)-smooth(175,193,s.beat);
   this.curtains.forEach((obj,k)=>{obj.visible=close>0;obj.position.set((k?1:-1)*(1-close)*7.4,2.23,.16)});
   for(const e of this.exhibits)e.visible=false;
   for(let k=0;k<5;k++){
     const p=this.pedestals[k],e=this.exhibits[s.display[k]];
     e.position.copy(p);e.visible=true;
     if(close===0)this.ui.mark('base'+k,offset(p,0,-.245,.992),String(k+1),s.beat>=s.reveal&&s.correct===k?'glow':'');
   }
   for(const i of seats)this.cursors[i].visible=false;
   for(const i of s.active){
     const p=s.people[i],result=s.beat>=s.reveal;
     const x=this.lane(i,2.82),q=v(x,0,2.91);
     const action:Motion=result?(p.reward?'happy':'sad'):p.lock?'item':'idle';
     const show=this.local.includes(i);
     const label=result?(p.lock?(p.value+1)+' 番':'−'):s.answering?(p.lock?'決定':show?(p.value+1)+' 番':''):'';
     this.actor(i,q,-x*.05,action,.857,q.y,undefined,label);
     if(s.answering&&show&&!p.lock){
       const marker=this.cursors[i];marker.visible=true;
       marker.position.copy(this.pedestals[p.value]);marker.position.y+=.035+.048*i;
       marker.scale.setScalar(1+.031*Math.sin(this.time*6));
     }
   }
   if(s.beat<s.ask)this.ui.ribbon('覚えよう！','5つの飾り',1-s.beat/s.ask);
   else if(s.answering)this.ui.ribbon('飾りの番号を選ぼう',timeLeft(s.reveal-s.beat)+' 秒',1-(s.beat-s.ask)/(s.reveal-s.ask));
   else this.ui.ribbon(objects[s.current.before[s.correct]],'→ '+objects[s.current.after[s.correct]]);
 }
}

export class HideView extends SetScene<HideSeek>{
 private shrubs:T.Group[]=[];
 constructor(ctx:MiniContext){
   super(ctx,33);
   const g=new Grove(this.ws,33),d=g.art;
   g.canopy(-12.5);g.banks(-8,3,8);
   g.river(0,-3,36,28,-1.19);g.waterfall(v(2,-1.19,-7.7),4.42,9.3,true);
   g.court(0,0,15.69,8.52,0,true);
   for(let k=0;k<3;k++){
     const x=(k-1)*4.5;
     const cluster=this.ws.add('Fern hideaway',v(x,0,-.82));
     const leaves=new Clay();
     for(let j=0;j<11;j++){
       const phi=2.378*j,r=1.31*Math.sqrt(j/11),p=polar(phi,r,.22);
       leaves.oval(p,.848,.658,.704,0x367315,F.Moss,8,4);
       tuft(leaves,g.rng,offset(p,0,.12),1.04,10);
       if(j%3===0)hibiscus(leaves,offset(p,0,.73,.44),.84,[0xff2831,0xffed87,0xff8347][k]);
     }
     this.mesh(leaves,'Shaking fronds',this.ws.leaves,cluster,false);this.shrubs.push(cluster);
     shadow(g.shade,v(x,.028,-.82),2.11,1.55);
   }
   for(const k of [-1,1]){
     idol(d,v(k*6.55,0,-2.83),1.41);g.bloom(v(k*6.83,0,1.08),1.31);
   }
   g.rail(v(-7,0,-4.1),v(7,0,-4.1),5,.98,true);g.seal();
 }
 protected draw(s:HideSeek){
   this.frame(v(0,1.092,.19),15.16,19.5,0,35);
   this.shrubs.forEach((q,k)=>{
     q.rotation.z=s.reveal?.094*Math.sin(this.time*10+k):.011*Math.sin(this.time*2.2+k);
     q.scale.y=s.reveal?.55:1;
     this.ui.mark('fern'+k,v(q.position.x,s.reveal?.01:1.87,s.reveal?3.21:-.03),s.reveal?nests[k]:['← ＋ 決める','決める','→ ＋ 決める'][k],s.reveal?'good':'');
   });
   for(const i of s.active){
     const p=s.people[i];
     const lock=(s.hide?p.hide:p.seek)>=0;
     if(s.reveal&&p.hide>=0){
       const here=s.active.filter(j=>s.people[j].hide===p.hide);
       const at=here.indexOf(i),x=4.5*(p.hide-1)+(at-(here.length-1)*.5)*1.32;
       const jump=Math.max(0,1-((s.beat-334)/19)**2);
       const q=v(x,.03+jump*.99,1.26+.29*(at%2));
       this.actor(i,q,-x*.075,p.caught?'surprise':'cheer',.83,.02,undefined,'＋'+p.reward);
     }else{
       const x=this.lane(i,2.72);
       this.actor(i,v(x,0,2.36),-x*.05,s.reveal?'sad':lock?'item':'idle',.932,0,undefined,s.reveal?'−':lock?'決定':'');
     }
   }
   this.ui.ribbon(s.reveal?'答え合わせ':s.hide?'どこに隠れる？':'どこを探す？',s.reveal?'隠れ成功 15点・発見 12点':timeLeft((s.hide?162:315)-s.beat)+' 秒',
     s.reveal?undefined:s.hide?1-s.beat/162:(315-s.beat)/153);
 }
}
