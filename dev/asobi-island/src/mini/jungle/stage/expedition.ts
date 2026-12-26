import * as T from 'three';
import type {MiniContext,Motion} from '../../../contracts';
import {Clay,Finish as F,PI,TAU,v,offset,radial,type Point} from '../../../world/mesh';
import {blade,vine} from '../../../world/forest';
import {brazier,gem,gilt,plinth} from '../../../world/relics';
import {bunting,lash} from '../../../world/bridge';
import {stream} from '../../../world/effects';
import {seats,slots,timeLeft} from '../rules/base';
import {Fireflies,Capture,Canopy,canopyTop,vineGap} from '../rules/expedition';
import {color} from './overlay';
import {Repeater} from './repeat';
import {SetScene} from './set';
import {Grove,tuft,hibiscus,cobble} from './grove';
import {hoop,idol,wood,hemp} from './props';

const yawTo=(x:number,z:number)=>Math.atan2(x,z);
function coverFloor(d:Clay,p:Point,r:number,c=gilt){
 d.at(new T.Matrix4().makeRotationX(-PI*.5).setPosition(p),()=>d.badge(v(),r,.057,c));
}
function firefly(d:Clay){
 d.oval(v(0,.025),.192,.185,.256,0x382a51,F.Marble,11,6);
 d.oval(v(0,.029,-.192),.198,.18,.211,0xffb400,F.Marble);
 d.oval(v(0,.063,.244),.196,.2,.185,0x1d1834,F.Marble);
 for(const k of [-1,1]){
   d.oval(v(.107*k,.147,.365),.068,.071,.044,0xffffe8,F.Gilt);
   d.oval(v(.118*k,.146,.394),.027,.057,.031,0x180d1a);
   const q=v(.173*k,.293,.351);
   d.post(v(.09*k,.15,.222),q,.012,0x201737,F.Plain,5);
   d.oval(q,.029,.032,.036,0xffb522);
 }
}
function wing(d:Clay,s:number,h:number,c:number){
 const a=v(.416*s,.048*h,.145);
 d.oval(a,.441,.044,.206,c,F.Marble,14,5);
 d.oval(offset(a,-.091*s,.054,-.293),.331,.049,.178,c,F.Marble,12,4);
 for(const j of [-1,0,1])d.post(v(),v(s*(.73-.137*Math.abs(j)),.081*h,.14*j+.12),.012,0xf5ffff,F.Gilt,5);
 d.oval(offset(a,.14*s,.056),.108,.016,.139,0xffe49d,F.Gilt,9,3);
}
export class FireflyView extends SetScene<Fireflies>{
 private readonly insects:Repeater;
 private readonly wings:Repeater;
 private readonly halos:T.Sprite[]=[];
 private readonly shadows:Repeater;
 private readonly mounts:T.Group[]=[];
 private readonly sails:T.Mesh[][]=[];
 private readonly wake:T.Group[]=[];
 private readonly aim:T.Mesh[]=[];
 private readonly lines:Repeater;
 private readonly beacons:T.Mesh[]=[];
 constructor(ctx:MiniContext){
   super(ctx,60,15);
   const grove=new Grove(this.ws,60),d=grove.art;
   grove.canopy(-11.91,-.5,9.82);
   grove.banks(-11,7,8.32,()=>-.6);
   this.ctx.scene.background=new T.Color(0x111547);
   this.ctx.scene.fog=new T.FogExp2(0x2e226a,.028);
   this.sun.color.setHex(0xc0e5ff);this.sun.intensity=1.736;
   this.hemi.color.setHex(0xcfa3ff);this.hemi.groundColor.setHex(0x4da0eb);this.hemi.intensity=1.051;
   this.rim.color.setHex(0x5be8fa);this.rim.intensity=1.48;
   const lake=new T.Mesh(new T.PlaneGeometry(48,34,72,52).rotateX(-PI*.5),new T.ShaderMaterial({
     uniforms:{tick:this.ws.clock,noise:{value:this.ws.noise}},
     vertexShader:`
      varying vec2 p;uniform float tick;
      void main(){
        p=position.xz;
        vec3 q=position;q.y+=.019*sin(3.2*p.x+tick*1.4)*cos(2.2*p.y+tick);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
     fragmentShader:`
      varying vec2 p;uniform sampler2D noise;uniform float tick;
      void main(){
        vec2 uv=p*.043;
        vec4 water=texture2D(noise,uv+vec2(.011,.027)*tick);
        vec4 shade=texture2D(noise,p*vec2(.063,.086)-vec2(.021,-.014)*tick);
        float f=water.b*.42+shade.a*.53;
        vec3 c=mix(vec3(.002,.011,.095),vec3(.025,.212,.36),smoothstep(.27,.73,f));
        c+=vec3(.125,.33,.51)*smoothstep(.59,.842,.54*water.g+.42*shade.a);
        c+=vec3(.074,.023,.107)*smoothstep(.37,.78,shade.g);
        float glow=exp(-.46*abs(p.x+1.4+.7*water.r));
        c+=glow*vec3(.15,.21,.23)*smoothstep(.21,.83,water.r);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
   }));
   lake.position.y=-.773;this.root.add(lake);
   for(let j=0;j<51;j++){
     const a=j*TAU/51;
     const p=v(8.67*Math.sin(a),-1.12,5.452*Math.cos(a));
     cobble(d,p,grove.rng.between(.76,1.34),0x324557);
     if(j%3===0){
       const col=j%2?0x1ac5ff:0xd04df8;
       gem(grove.gold,offset(p,0,.54),.917,col,.217,a);
       this.ws.sprite(this.root,offset(p,0,1.06),col,2.137,.61);
     }else{
       tuft(grove.green,grove.rng,offset(p,0,.421),.72);
       if(j%5===0)hibiscus(grove.green,offset(p,0,1.106),1.122,0xff6ec7,a);
     }
   }
   for(const side of [-1,1]){
     const p=v(6.45*side,-.347,-5.29);
     idol(d,p,1.56);tuft(grove.green,grove.rng,offset(p,.62*side,.3,.576),1.21);
     for(const q of [-1,1])this.ws.sprite(this.root,offset(p,q*.433,1.651,.941),0x79fef6,.49,.74);
   }
   stream(this.ws,'Glow-worm flight',{count:137,center:v(0,.833,-.64),spread:v(9.511,1.17,6.375),velocity:v(.03,.09,.17),
     vary:v(.211,.14,.052),radius:[.032,.105],seconds:[2.06,5.09],color:0x3bffef,end:0xfff02a,additive:true,alpha:.97});
   this.insects=new Repeater(this.root,this.prop('Firefly bodies',firefly,this.ws.unlit),9);
   this.wings=new Repeater(this.root,this.prop('Glass wings',a=>wing(a,1,1,0x8efeff),this.ws.unlit),18);
   this.shadows=new Repeater(this.root,this.prop('Light on the water',a=>hoop(a,v(),.578,.021,0x2b9a9f),this.ws.unlit),9);
   this.lines=new Repeater(this.root,this.prop('Constellation line',a=>{
     for(let n=0;n<7;n++)a.post(v(0,0,n/7),v(0,0,(n+.58)/7),.018,0x2de0eb,F.Plain,5);
   },this.ws.unlit),9);
   for(let n=0;n<9;n++)this.halos.push(this.ws.sprite(this.root,v(),0xffec46,2.16,.74));
   for(const i of seats){
     const mount=this.ws.add('Firefly ride');this.mounts.push(mount);
     this.prop('Flying shell',a=>{
       a.oval(v(),.535,.31,.716,color[i],F.Marble,14,8);
       a.oval(v(0,-.071,.559),.333,.292,.243,0xffaf18,F.Gilt);
       for(const k of [-1,1]){
         a.oval(v(.212*k,.048,.692),.112,.127,.079,0xfff7eb);
         a.oval(v(.188*k,.055,.741),.063,.088,.062,0x0e1424);
       }
       a.oval(v(0,-.041,-.426),.316,.251,.349,0xffd007,F.Marble);
     },this.ws.gloss,mount);
     this.sails.push([-1,1].map(k=>this.prop('Wing',a=>wing(a,k,1,0xb5f4ff),this.ws.unlit,mount)));
     const wake=this.ws.add('Firefly trail');this.wake.push(wake);
     stream(this.ws,'Firefly sparks',{count:28,center:v(0,-.127,-.062),spread:v(.15,.189,.16),velocity:v(0,-.189,-2.58),
       vary:v(.137,.321,.64),seconds:.523,radius:[.048,.113],color:0xffe518,end:color[i],additive:true},wake);
     this.aim.push(this.prop('Next firefly',a=>hoop(a,v(),.623+.09*i,.044,color[i]),this.ws.unlit));
     this.beacons.push(this.prop('Glide bearing',a=>{
       for(const side of [-1,1])a.beam(v(.183*side,0,.91),v(0,0,1.195),.097,.094,0xffed67,F.Gilt,.034);
     },this.ws.unlit));
   }
   grove.seal();
 }
 protected draw(s:Fireflies){
   this.frame(v(0,.793,.08),20.43,42.33,0,27.43);
   const t=s.time,trail=s.trail;
   const focus=s.people[this.focus];
   for(const lamp of this.halos)lamp.visible=false;
   for(let j=0;j<trail.length;j++){
     const point=trail[j],p=v(point.x,.983+.11*Math.sin(3.41*t+j),point.z);
     const active=j===focus.next;
     const light=this.halos[j];
     light.visible=true;light.position.copy(p);light.position.y+=.124;light.scale.setScalar((active?3.42:2.004)+.241*Math.sin(t*4.937+j));
     this.insects.model.position.copy(p);this.insects.model.rotation.y=Math.sin(j+2.14*t)*.21;this.insects.add();
     this.shadows.model.position.set(p.x,-.741,p.z);this.shadows.add();
     for(const side of [-1,1]){
       const wing=this.wings.model;
       wing.position.copy(p);wing.rotation.set(0,side<0?PI:0,.529+.452*Math.sin(t*33+j));wing.scale.set(.588,.556,.618);
       this.wings.add();
     }
     if(j>0){
       const q=trail[j-1],path=this.lines.model;
       path.position.set(q.x,.61,q.z);path.rotation.y=yawTo(p.x-q.x,p.z-q.z);path.scale.z=Math.hypot(p.x-q.x,p.z-q.z);
       this.lines.add();
     }
     if(active)this.ui.mark('goal',offset(p,0,.811),'次の星','glow');
   }
   this.lines.finish();this.insects.finish();this.wings.finish();this.shadows.finish();
   for(const i of seats){
     const p=s.people[i],body=this.mounts[i],ring=this.aim[i],tail=this.wake[i],pointer=this.beacons[i];
     const star=trail[p.next],guiding=!!star&&this.local.includes(i);
     body.visible=s.mask[i];ring.visible=pointer.visible=s.mask[i]&&guiding;
     tail.visible=s.mask[i]&&p.boost;if(!s.mask[i])continue;
     const y=.523+.065*Math.cos(6.16*t+i);
     body.position.set(p.x,y,p.z);body.rotation.set(.093,p.face,-p.bank*.42,'YXZ');
     tail.position.copy(body.position);tail.rotation.y=p.face;
     this.sails[i].forEach((wing,k)=>{
       wing.position.set((k?1:-1)*.291,.111,-.132);
       wing.rotation.z=(k?1:-1)*(.491+.421*Math.sin(t*25.66+i));
     });
     if(guiding){
       ring.position.set(star.x,.576+i*.021,star.z);ring.scale.setScalar(1+.085*Math.cos(s.time*6));
       pointer.position.set(p.x,.59,p.z);pointer.rotation.y=yawTo(star.x-p.x,star.z-p.z);
     }
     const motion:Motion=p.done?'cheer':p.hit&&s.frame-p.hit<18?'hit':'ride';
     const hero=this.actor(i,v(p.x,y+.196,p.z),p.face,motion,.66,null,undefined,p.done?'完成':p.next+' 個');
     hero.rotation.z=-p.bank*.48;
   }
   this.ui.ribbon('星座 '+(s.turn+1)+' / 3',focus.done?'完成！':timeLeft(600-s.beat)+' 秒',focus.next/trail.length);
 }
}

export class CaptureView extends SetScene<Capture>{
 private readonly bases:T.Group[]=[];
 private readonly circles:T.Mesh[]=[];
 private readonly shields:T.Mesh[]=[];
 private readonly strikes:T.Mesh[]=[];
 private readonly flag:T.Group;
 private readonly guide:T.Mesh;
 private readonly halo:T.Sprite;
 constructor(ctx:MiniContext){
   super(ctx,61,15);
   const g=new Grove(this.ws,61),d=g.art;
   g.canopy(-13,-1.26,8.16);
   g.river(0,-.23,44,38,-1.086,true);g.banks(-10,7,8.704);
   g.court(0,0,15.201,8.98,.016,false,1.932);
   g.gate(v(.02,-.27,-6.82),1.133);
   for(const k of [-1,1]){
     g.waterfall(v(4.61*k,-.937,-7.97),3.57,7.31);
     g.rail(v(7.532*k,0,-4.25),v(7.532*k,0,4.225),6,.91,true);
     for(let n=-1;n<=1;n++){
       const p=v(k*8.25,-.763,3.811*n);
       plinth(d,p,1.566,1.233,1.593);
       if(!n)brazier(this.ws,this.root,d,g.fire,offset(p,0,1.211),1.027);
       else{idol(d,offset(p,0,1.216),1.397);g.bloom(offset(p,.525*k,1.214,.417),1.21)}
     }
     for(let z=0;z<6;z++)d.block(v(0,.027,k*(1.633+.46*z)),.067,.036,.251,0x896338,F.Granite,.021);
   }
   d.body(v(),[[0,1.164],[.061,1.17],[.084,1.121]],0x74523a,F.Granite,24);
   coverFloor(d,v(0,.109),.776,0xffd635);hoop(d,v(0,.082),1.138,.091,gilt);
   this.flag=this.ws.add('Sun standard');
   this.prop('Gilded flagstaff',a=>{
     a.post(v(),v(0,2.71),.049,wood,F.Timber,7);
     a.oval(v(0,2.731),.133,.133,.132,gilt,F.Gilt);
     const at=(u:number,q:number)=>v(.02+1.073*u,2.587-.697*q-.073*Math.sin(PI*u),.062*Math.sin(7.7*u)+.013*q);
     for(let j=0;j<10;j++){
       const x=j/10,x1=(j+1)/10;
       a.sheet(at(x,1),at(x1,1),at(x1,0),at(x,0),0xffbf11,F.Canvas);
       a.sheet(at(x,0),at(x1,0),at(x1,1),at(x,1),0xd98411,F.Canvas);
     }
     a.badge(v(.556,2.182,.096),.305,.092,0xf34427);
     for(const y of [1.924,2.611])lash(a,v(0,y),.053,3,.024,hemp);
   },this.ws.gloss,this.flag);
   this.halo=this.ws.sprite(this.flag,v(.481,2.283,.117),0xffd41e,2.413,.466);
   stream(this.ws,'Banner sparkle',{count:22,center:v(.6,2.03),spread:v(.511,.365,.04),velocity:v(.202,.46,.03),
     radius:[.028,.112],color:0xfff79f,end:0xf7e54c,seconds:.632,additive:true},this.flag);
   this.guide=this.prop('Home signal',a=>{
     for(let j=0;j<3;j++)for(const side of [-1,1]){
       const p=v(0,.101,1.052+j*.352);
       a.beam(offset(p,.29*side,0,-.209),p,.078,.103,0xffff8e,F.Gilt,.029);
     }
   },this.ws.unlit);
   for(const i of seats){
     const base=this.ws.add('Flag camp');this.bases.push(base);
     this.prop('Rally point',a=>{
       a.body(v(),[[.02,1.262],[.057,1.255]],color[i],F.Marble,26);
       hoop(a,v(0,.067),1.221,.058,0xfff4d7);
       coverFloor(a,v(0,.076),.651,0xfffada);
       for(let j=0;j<10;j++)a.oval(radial(v(),j*TAU/10,.947,.086),.069,.038,.063,gilt,F.Gilt,7,3);
     },this.ws.gloss,base);
     this.circles.push(this.prop('Ranger halo',a=>hoop(a,v(),.52,.044,color[i]),this.ws.unlit));
     this.shields.push(this.prop('Possession',a=>{
       hoop(a,v(),.638,.036,0xffdc34);
       hoop(a,v(0,.222),.635,.021,0xfffe93);
     },this.ws.unlit));
     this.strikes.push(this.prop('Flag reach',a=>{
       const path=slots(15,j=>radial(v(),(j/14-.5)*PI*1.54,1.326,.207));
       a.pipe(path,slots(15,j=>.074*Math.sin(PI*j/14)+.005),0xffefd2,F.Gilt,6);
     },this.ws.unlit));
   }
   g.seal();
 }
 protected draw(s:Capture){
   this.frame(v(0,.471,.021),20.17,43.81,0,27.61);
   const owner=s.people[s.owner],focus=s.people[this.focus],target=s.flag;
   this.flag.visible=s.returnAt<=s.frame;
   const t=s.time;
   this.flag.position.set(target.x+(owner?.433:0),owner?.358:.097,target.z);
   this.flag.rotation.z=(owner?-.211:0)+.093*Math.sin(4.7*t);
   this.flag.rotation.y=.271*Math.sin(3.38*t);
   this.halo.scale.setScalar(2.311+.393*Math.sin(7.45*t));
   this.guide.visible=s.owner===this.focus;
   if(this.guide.visible){
     const home=s.homes[this.focus];
     this.guide.position.set(target.x,.056,target.z);this.guide.rotation.y=yawTo(home.x-target.x,home.z-target.z);
   }
   for(const i of seats){
     const p=s.people[i],home=s.homes[i],g=this.bases[i],q=this.circles[i],shield=this.shields[i],reach=this.strikes[i];
     g.visible=q.visible=s.mask[i];shield.visible=s.mask[i]&&!!p.shield;reach.visible=s.mask[i]&&!!p.reach;
     if(!s.mask[i])continue;
     g.position.set(home.x,0,home.z);
     q.position.set(p.x,.176,p.z);shield.position.set(p.x,.241,p.z);reach.position.set(p.x,.37,p.z);
     shield.rotation.y=t*5.333;reach.rotation.y=p.face+1.94*(p.reach/7-.54);reach.scale.setScalar(1.04-p.reach*.029);
     const motion:Motion=p.stun?'hit':p.reach?'punch':p.last&&s.frame-p.last<33?'cheer':Math.hypot(p.vx,p.vz)>.132?'run':'idle';
     const body=this.actor(i,v(p.x,.149,p.z),p.face,motion,.818,.157,undefined,(i===s.owner?'旗　':'')+s.scores[i]+'点');
     if(p.dash)body.rotation.x=.28;
   }
   this.ui.ribbon(!this.flag.visible?'次の旗が出現！':s.owner===this.focus?'自分の陣地へ！':s.owner<0?'中央で旗を奪おう':(s.owner+1)+'P から奪おう',
      s.owner===this.focus?'旗 30点':focus.cool?'回復中':'ダッシュ可',s.owner===this.focus?focus.shield/focus.guard:1-focus.cool/92);
 }
}


function briar(d:Clay){
 const red=0xff3417;
 d.pipe(slots(15,k=>v(.31*Math.sin(TAU*k/14),.344*Math.cos(TAU*k/14),.026)),.136,red,F.Marble,8);
 for(let k=0;k<8;k++){
   const a=k*TAU/8,p=(r:number)=>v(Math.sin(a)*r,Math.cos(a)*r,.073);
   d.post(p(.274),p(.592),.123,0xffb119,F.Gilt,7,.007);
 }
 d.oval(v(0,0,.104),.31,.309,.215,0x9e000c,F.Marble);
 for(const side of [-1,1])d.beam(v(side*.139,-.148,.311),v(-side*.139,.148,.311),.068,.071,0xffffdd,F.Plain,.021);
}
function fruit(d:Clay){
 d.oval(v(),.312,.352,.311,0xfda508,F.Marble);
 d.oval(v(.016,.078,.224),.246,.218,.136,0xffb600,F.Marble);
 d.badge(v(0,.032,.361),.172,.049,0xfff964);
 d.post(v(0,.241),v(.113,.567),.044,0x834c21,F.Bark);
 blade(d,v(.076,.413),1.32,.482,.149,.231,.141,0x65cd19,5);
 blade(d,v(.062,.484),-1.24,.458,.155,.122,.169,0x0c9e27,5);
}
export class CanopyView extends SetScene<Canopy>{
 private readonly ropes:T.Group[]=[];
 private readonly runners:T.Mesh[]=[];
 private readonly meters:T.Mesh[]=[];
 private readonly stamina:T.Mesh[]=[];
 private readonly briars:Repeater;
 private readonly nectar:Repeater;
 private readonly glints:T.Sprite[]=[];
 private readonly haze:T.Group;
 private readonly top:T.Group[]=[];
 constructor(ctx:MiniContext){
   super(ctx,63,16);
   const g=new Grove(this.ws,63),d=g.art,r=g.rng;
   g.canopy(-22,-.92,27,0,34);
   g.river(0,-3,57,76,-1.35,true);
   g.waterfall(v(-2.34,-1.15,-16.47),7.11,39.11,true);
   g.waterfall(v(8.462,-1.15,-22.71),9.7,37.11);
   for(let j=0;j<7;j++){
     const x=(j-3)*5.122,z=-8.51+r.between(-1.47,1.209);
     const spine=slots(12,k=>v(x+.44*Math.sin(.82*k+j),-1.31+5.235*k,z+.683*Math.cos(.72*k)));
     d.pipe(spine,slots(12,k=>1.767-k*.059),r.pick([0x704224,0x5e3624,0x402729]),F.Bark,9);
     for(let h=3;h<52;h+=3.422){
       const from=v(x,h,z),end=v(x+.942*r.between(-2.79,2.54),h+1.345,z+2.41);
       d.pipe([from,offset(from,.72,.31,1.65),end],[.441,.328,.196],wood,F.Bark,7);
       g.green.oval(end,2.381,.611,1.68,r.pick([0x1a6a21,0x226d30,0x20602b,0x24782b]),F.Moss,7,4);
       tuft(g.green,r,offset(end,0,.45),1.38,6);
       const trail=slots(7,k=>offset(end,.231*Math.sin(.82*k),-.468*k,.111*Math.cos(.944*k)));
       if(j%2===0)vine(g.green,trail,.246);
     }
   }
   this.haze=this.ws.add('High forest atmosphere');
   stream(this.ws,'Clouds below the canopy',{count:61,center:v(0,-1.77,-10.82),spread:v(19.8,6.19,4.31),
     velocity:v(.28,.22,.21),vary:v(.41,.362,.303),seconds:[4.6,8.11],radius:[2.61,6.23],
     color:0xc1fdfe,end:0xd0ffff,alpha:.21,growth:1.42,smoke:true},this.haze);
   stream(this.ws,'Rising pollen',{count:81,center:v(0,-1.13,-1.32),spread:v(10.097,4.831,1.661),
     velocity:v(.168,.434,.11),vary:v(.216,.326,.144),seconds:[3.76,6.31],radius:[.032,.084],
     color:0xfbf99f,end:0xfff7bb,alpha:.89,additive:true},this.haze);
   for(const side of [-1,1]){
     const line=slots(12,j=>v(10.221*side+.722*Math.sin(.81*j),j*5-2,-1.712));
     d.pipe(line,1.27,wood,F.Bark,11);
     for(let j=0;j<13;j++){
       const p=v(9.693*side,4.28*j-.92,-.557);
       g.bloom(p,.96);hibiscus(g.green,offset(p,-side*.247,.984,.127),1.332,0xff362a,side*.296);
     }
   }
   this.briars=new Repeater(this.root,this.prop('Scarlet burr',briar,this.ws.gloss),48);
   this.nectar=new Repeater(this.root,this.prop('Golden stamina fruit',fruit,this.ws.gloss),16);
   for(let j=0;j<16;j++)this.glints.push(this.ws.sprite(this.root,v(),0xffc30a,1.56,.636));
   for(const i of seats){
     const frame=this.ws.add('Climbing vines');this.ropes.push(frame);
     this.prop('Lianas',a=>{
       for(const col of [-1,0,1]){
         const x=col*vineGap;
         const path=slots(106,k=>v(x+.044*Math.sin(k*2.864),-.421+.491*k,-.184));
         a.pipe(path,.086,0x4c981d,F.Cord,7);
         for(let k=1;k<102;k+=3){
           const p=path[k];
           blade(a,p,k%2?1.51:-1.44,.359,.111,.131,.28,k%2?0x82b913:0x88c61c,4);
           if(k%9===1)lash(a,p,.091,2,.019,hemp);
         }
       }
       for(const y of [0,canopyTop]){
         const p=v(0,y-.21,-.11);
         a.block(p,4.02,.273,1.93,wood,F.Plank,.086);
         a.block(offset(p,0,.157),3.94,.113,1.82,color[i],F.Marble,.074);
         for(const x of [-1.82,1.82]){
           a.post(offset(p,x,0,-.32),offset(p,x,1.644,-.32),.103,wood,F.Timber,8);
           a.oval(offset(p,x,1.687,-.32),.159,.161,.156,gilt,F.Gilt);
         }
       }
     },this.ws.matte,frame);
     const finish=this.ws.add('Canopy finish',v(0,canopyTop+.711,-.558),frame);
     this.prop('Woven finish',a=>{
       bunting(a,v(-1.84,.59),v(1.84,.59),.51,11,[color[i],0xffffff,gilt]);
       a.badge(v(0,1.167),.55,.123,gilt);
     },this.ws.gloss,finish);this.top.push(finish);
     this.runners.push(this.prop('Climber sash',a=>{
       a.block(v(),1.26,.242,.066,color[i],F.Marble,.077);
       a.block(v(0,0,.033),1.093,.125,.052,0x152540,F.Marble,.032);
     },this.ws.gloss));
     this.stamina.push(this.prop('Energy',a=>a.block(v(.518),1.037,.081,.046,0xaff719,F.Marble,.023),this.ws.unlit));
     this.meters.push(this.prop('Handhold',a=>{
       a.post(v(-.307,0),v(.311,0),.042,hemp,F.Timber,7);
       for(const k of [-1,1])a.oval(v(k*.293,0),.071,.079,.074,color[i],F.Marble,8,4);
     },this.ws.gloss));
   }
   g.seal();
 }
 protected draw(s:Canopy){
   const watch=this.local.filter(i=>s.mask[i]&&!s.people[i].finished);
   const candidates=watch.length?watch:s.active;
   const progress=candidates.reduce((sum,i)=>sum+s.people[i].y,0)/candidates.length;
   const party=s.active.length;
   const middle=progress+2.044;
   const width=party===4?19.26:party===3?16.721:14.79;
   this.frame(v(0,middle,-.132),width,4.221,0,25.59);
   this.haze.position.y=middle;
   let glints=0;
   for(const glint of this.glints)glint.visible=false;
   for(const i of seats){
     const p=s.people[i],frame=this.ropes[i],sash=this.runners[i],fuel=this.stamina[i],bar=this.meters[i];
     frame.visible=sash.visible=fuel.visible=bar.visible=s.mask[i];
     if(!s.mask[i])continue;
     // Scroll each vine past its racer as on four moving climbing walls. All
     // obstacle distances are relative to that racer's actual metre reading.
     const x=this.lane(i,4.367),y=progress+Math.tanh((p.y-progress)*.241)*1.287;
     frame.position.set(x,y-p.y,0);
     const t=p.changing?(s.frame-p.changing)/13:0;
     const z=.173+.537*Math.sin(PI*t),swing=.068*Math.cos(4.71*p.steps);
     const q=v(x+p.x,y,z);
     const pose:Motion=p.finished?'cheer':p.stun?'hit':p.winded?'tired':p.changing?'jump':p.pace>.17?'run':'ride';
     const hero=this.actor(i,q,p.finished?0:PI-.129+swing,pose,.932,null,p.steps*.57,
       p.finished?'到着！':p.winded?'休憩':p.stun?'！':(s.order.indexOf(i)+1)+'位');
     hero.rotation.z=swing;
     bar.visible=!p.finished&&!p.changing&&!p.stun;
     bar.position.copy(q);bar.position.add(v(0,.806+swing,-.203));
     sash.position.copy(q);sash.position.add(v(0,-.146,.391));
     fuel.position.copy(sash.position).add(v(-.518,0,.059));fuel.scale.x=Math.max(.019,p.stamina);
     for(let j=p.next;j<s.branches.length;j++){
       const b=s.branches[j],height=y+b.height-p.y;
       if(height>middle+6.3)break;
       this.briars.model.position.set(x+(b.thorns-1)*vineGap,height,.087);
       this.briars.model.rotation.z=.181*Math.sin(5.53*s.time+j);this.briars.add();
       if(b.nectar>=0){
         const q=this.nectar.model.position;
         q.set(x+(b.nectar-1)*vineGap,height,.116);
         this.nectar.model.rotation.y=.399*Math.sin(4.621*s.time);
         this.nectar.add();
         const lamp=this.glints[glints++];lamp.visible=true;lamp.position.copy(q);
       }
     }
   }
   this.briars.finish();this.nectar.finish();
   const p=s.people[this.focus];
   this.ui.ribbon(p.finished?'てっぺん！':p.winded?'ひと休み':p.stamina<.22?'手を離そう':'体力',
      Math.round(p.stamina*100)+'%　'+Math.floor(p.y)+' m',p.stamina);
 }
}
