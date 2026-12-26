import * as T from 'three';
import {Clay,Finish as F,Sequence,TAU,v,offset,radial,midway,mix,type Point,type Tint} from '../../../world/mesh';
import {Workshop} from '../../../world/workshop';
import {blade,vine} from '../../../world/forest';
import {banner,brazier,flames,gilt,plinth,sunMask} from '../../../world/relics';
import {bollard,bunting,swag} from '../../../world/bridge';
import {stream} from '../../../world/effects';
import {slots} from '../rules/base';

const leafColors=[0x479309,0x0e8127,0x85c119,0x4cb515,0x178e2c,0x78c216,0xabc52b];
const tuftColors=[0x044c2a,0x12661d,0x0d631f,0x418b22,0x379837];
const rockColors=[0x675947,0x65635a,0x3b4c45,0x55483d,0x495453,0x635349];

export function hibiscus(d:Clay,p:Point,s:number,hue=0xfe2919,a=0){
 d.place(p,a,s,()=>{
   d.at(new T.Matrix4().makeRotationX(-.58),()=>{
     for(let k=0;k<5;k++){
       const m=new T.Matrix4().makeRotationZ(k*TAU/5);
       d.at(m,()=>{
         d.oval(v(0,.169,.01),.14,.176,.046,hue,F.Petal,8,4);
         d.oval(v(0,.112,.04),.07,.099,.024,mix(hue,0xffa832,.17),F.Petal,6,3);
       });
     }
     d.post(v(),v(.033,.042,.189),.022,0xffcf14,F.Plain,6);
     d.oval(v(.033,.042,.19),.047,.041,.041,0xffdf21,F.Plain,6,3);
   })
 });
}
export function tuft(d:Clay,r:Sequence,p:Point,size:number,count=8){
 const phase=r.angle();
 for(let i=0;i<count;i++){
   const s=size*r.between(.72,1.12),height=i/count;
   blade(d,p,phase+i*2.399,s*(1.36-.67*height),s*.291,s*(.72+.47*height),
      s*(.14+.36*(1-height)),r.pick(leafColors),5,i%3===0?.34:0,r.between(-.25,.25)*s);
 }
}
function monolith(d:Clay,l:Clay,r:Sequence,p:Point,w:number,h:number,cap:boolean){
 const hue=r.pick(rockColors);
 d.place(p,r.between(-.23,.23),1,()=>{
   d.body(v(),[[-1,w,w,.44],[h*.36,w*.92,w*.83,.71],[h*.86,w*.89,w*.86,.92],[h,w*.72,w*.76]],
    hue,F.Basalt,6);
   if(!cap)return;
   d.body(v(0,h),[[-.16,w*.83,w*.80,.47],[.04,w*.88,w*.86,.66],[.19,w*.76,w*.76]],r.pick(tuftColors),F.Moss,7);
 });
 if(cap){
   tuft(l,r,offset(p,0,h+.16),r.between(.55,1.14),7);
   for(let j=0;j<3;j++){
     const a=r.between(-1,1);
     const from=radial(p,a,w*.89,h+.16);
     const path=slots(7,i=>offset(from,Math.sin(i*1.7)*.13,-i*h*.097,.10*i));
     if(j===1)vine(l,path,.36,r.pick(leafColors));
     else l.pipe(path,[.09,.072,.084,.06,.04,.033,.005],r.pick(tuftColors),F.Moss,5);
   }
 }
}
export function cobble(d:Clay,p:Point,r:number,c:Tint=0x655b50){
 d.body(p,[[-r*.4,r*.71,r*.83,.53],[r*.24,r,r*.91,.8],[r*.53,r*.85,r*.82],[r*.82,r*.49,r*.36]],c,F.Basalt,6,r*.82);
}
function kapok(d:Clay,l:Clay,r:Sequence,p:Point,s:number){
 const q=offset(p,r.between(-.7,.7)*s,6.2*s,r.between(-.9,.9)*s);
 const b=offset(midway(p,q),.27*s,0,.4*s);
 d.pipe([offset(p,0,-.52),offset(p,0,.66),b,q],[.8*s,.48*s,.39*s,.31*s],0x6a341b,F.Bark,8);
 for(let k=0;k<6;k++){
   const a=2.398*k,outer=radial(p,a,s*1.43,.04);
   d.pipe([offset(p,0,1.79*s),radial(p,a,.56*s,.34*s),outer],[.31*s,.25*s,.038*s],0x734020,F.Bark,6);
   const mid=radial(q,a,.7*s,-.31*s),end=radial(q,a,1.85*s,.63*s);
   d.pipe([midway(b,q,.63),mid,end],[.25*s,.21*s,.095*s],0x6b3115,F.Bark,6);
   l.oval(end,1.6*s,.96*s,1.65*s,r.pick(tuftColors),F.Moss,7,4);
   tuft(l,r,offset(end,0,.6*s),1.23*s,6);
   if(k%2===0){
     const points=slots(7,j=>offset(end,.17*Math.sin(j),-.51*j*s,.17*Math.cos(j)));
     vine(l,points,.26*s,r.pick(leafColors));
   }
 }
 for(let k=0;k<6;k++)blade(l,p,r.angle(),r.between(1.35,2.12),.35,1.66,1.09,r.pick(leafColors),5,.31,.23);
}

/** Shared art tools. Each game decides the actual layout and collision surfaces. */
export class Grove {
 readonly art=new Clay();
 readonly green=new Clay();
 readonly gold=new Clay();
 readonly fire=new Clay();
 readonly shade=new Clay();
 readonly rng:Sequence;
 constructor(readonly ws:Workshop,seed:number){
   this.rng=new Sequence(seed*39873);
 }
 gate(p:Point,scale=1){
   const d=this.art;
   d.place(p,0,scale,()=>{
     for(const side of [-1,1]){
       const x=side*2.25;
       plinth(d,v(x,-.06),1.28,.73,1.49,0xdba873);
       for(let k=0;k<6;k++){
         d.block(v(x,.96+k*.52),1.02,.515,1.02,k%3?0xb29162:0xd0b276,F.Granite,.067);
       }
       banner(d,v(x,3.44,.62),.64);
       d.block(v(x,3.76),1.42,.4,1.4,0xdab477,F.Limestone);
     }
     d.block(v(0,4.06),5.91,.45,1.39,0x775231,F.Limestone,.086);
     d.block(v(0,4.44),6.4,.42,1.52,0xe8c68a,F.Limestone,.077);
     d.block(v(0,4.8),4.6,.36,1.26,0xc49c65,F.Limestone,.064);
     d.block(v(0,5.16),3,.36,1.35,0xc89e5f,F.Granite,.063);
     sunMask(d,v(0,4.69,.92),1.05);
   });
   for(const side of [-1,1]){
     tuft(this.green,this.rng,offset(p,side*2.42*scale,4.67*scale),scale*.83);
     brazier(this.ws,this.ws.root,d,this.fire,offset(p,side*3.25*scale,0,1.37*scale),scale*.72);
   }
 }
 canopy(z:number,y:number=0,height=7,x=0,radius=18){
   const r=this.rng;
   for(let j=-14;j<=14;j++){
     const p=v(x+j*radius/13,y-.26,z+r.between(-1.73,1.4));
     const h=(.65+r.next()*.65)*height;
     monolith(this.art,this.green,r,p,r.between(1.26,2.14),h,true);
     if(j%4===0)kapok(this.art,this.green,r,offset(p,0,h-.17),r.between(.93,1.42));
   }
   for(let j=-9;j<=9;j++){
     const p=v(x+j*(radius*.125),y,z+2.24+r.between(-1.1,1.23));
     if(j%2===0)monolith(this.art,this.green,r,p,r.between(.86,1.67),height*r.between(.17,.51),true);
     else this.bloom(p,r.between(.87,1.6));
   }
 }
 bloom(p:Point,s:number,count=10){
   tuft(this.green,this.rng,p,s,count);
   if(this.rng.next()>.49)return;
   for(let j=0;j<3;j++){
     const q=radial(p,j*2.39,s*.54,s*this.rng.between(.63,.92));
     hibiscus(this.green,q,s*this.rng.between(.5,.91),j===1?0xff8753:0xf32a20,this.rng.between(-.55,.55));
   }
 }
 banks(from:number,to:number,edge=8,y:(z:number)=>number=()=>0,high=true){
   const r=this.rng;
   for(const sign of [-1,1]){
     for(let z=from,j=0;z<=to;z+=1.82,j++){
       const h=y(z);
       const x=sign*(edge+r.between(.73,1.42));
       const p=v(x,h-.2,z);
       const far=offset(p,sign*2.33,-.32,0);
       monolith(this.art,this.green,r,p,r.between(1.12,1.83),r.between(.44,1.05),false);
       if(high){
         monolith(this.art,this.green,r,far,r.between(1.79,2.7),r.between(1.7,4.8),j%2===0);
         if(j%4===0)kapok(this.art,this.green,r,offset(far,.5*sign,1.87),r.between(.76,1.44));
       }
       if(j%2===0)this.bloom(offset(p,0,.59,.18),r.between(1,1.45));
       else{
         const q=offset(p,-1.12*sign,.06);
         cobble(this.art,q,r.between(.46,.73),r.pick(rockColors));
         tuft(this.green,r,offset(q,.34*sign,.34,.24),.67,5);
       }
     }
   }
 }
 court(cx:number,cz:number,width:number,depth:number,y=0,grass=false,grid=1.57){
   const d=this.art,r=this.rng,n=Math.ceil(width/grid),m=Math.ceil(depth/grid),dx=width/n,dz=depth/m;
   const a=grass?[0x7bbd34,0x79b22b,0x81c530,0x77ad29]:[0xeac38c,0xe9ca96,0xeac890,0xd8b37d,0xd7bd8a];
   d.block(v(cx,y-.62,cz),width+.06,.81,depth+.08,grass?0x865429:0x694424,F.Basalt,.097);
   for(let row=0;row<m;row++)for(let col=0;col<n;col++){
     const p=v(cx-width*.5+(col+.5)*dx,y-.156,cz-depth*.5+(row+.5)*dz);
     d.block(p,dx-.006,.31,dz-.006,r.pick(a),grass?F.Moss:F.Granite,grass?.008:.046);
   }
 }
 rail(from:Point,to:Point,n:number,h=1.17,flags=false){
   const d=this.art;
   for(let i=0;i<=n;i++){
     const p=midway(from,to,i/n);
     bollard(d,p,h,.15);
     if(i===n)continue;
     const a=offset(p,0,h-.24),b=offset(midway(from,to,(i+1)/n),0,h-.24);
     d.pipe(slots(8,j=>swag(a,b,.28,j/7)),.051,0xe9b668,F.Cord,6);
     if(flags)bunting(d,a,b,.25,6,[0xff2f27,0xffbb34,0x00bdd3,0x16a058]);
     else d.pipe(slots(8,j=>offset(swag(a,b,.18,j/7),0,-.33)),.034,0xf5ca83,F.Cord,5);
   }
 }
 finishArch(p:Point,span:number,h=3.5){
   const d=this.art;
   for(const side of [-1,1]){
     const q=offset(p,span*.5*side);bollard(d,q,h,.195);
     d.oval(offset(q,0,h+.11),.18,.18,.18,gilt,F.Gilt);
   }
   const a=offset(p,-span*.5,h-.27),b=offset(p,span*.5,h-.27);
   const curve=(k:number,y:number)=>offset(swag(a,b,.38,k/36),0,-y*.16);
   for(let i=0;i<36;i++)for(let row=0;row<3;row++){
     const fill=(row+i)%2===0?0x171a27:0xfff7e8;
     const ul=curve(i,row),ur=curve(i+1,row),ll=curve(i,row+1),lr=curve(i+1,row+1);
     d.sheet(ll,lr,ur,ul,fill,F.Canvas);d.sheet(ul,ur,lr,ll,fill,F.Canvas);
   }
 }
 waterfall(p:Point,width:number,h:number,rainbow=false){
   // A complete cliff lip is visible from above as well as from the banks.
   const ridge=new Sequence(Math.round((h+width)*7199)),r=width*.48;
   this.art.body(offset(p,0,-.67,-3.671),[
     [-.5,r*1.83,2.526,.25],[h*.48,r*1.486,2.44,.41],[h+.417,r*1.343,2.419,.61],[h+.594,r*1.251,2.377,.908],
   ],0x426052,F.Basalt,10);
   for(const side of [-1,1]){
     const at=offset(p,side*(width*.547+.153),-.344,-2.177);
     monolith(this.art,this.green,ridge,at,ridge.between(.898,1.369),h+ridge.between(.776,1.793),true);
     const crest=offset(p,side*width*.428,h-.099,-1.77);
     cobble(this.art,crest,.78,ridge.pick(rockColors));
     tuft(this.green,ridge,offset(crest,0,.545),.84,8);
   }
   const fall=this.ws.add('Curtain of falling water',p);
   const geo=new T.PlaneGeometry(width,h,28,16);
   const pos=geo.getAttribute('position');
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),t=(pos.getY(i)+h*.5)/h;
     pos.setXYZ(i,x*(1+.14*Math.pow(1-t,2)),h*t,.19*Math.sin(5.3*x)+.57*(1-t)-1.24*Math.pow(t,9));
   }
   const curtain=new T.Mesh(geo,new T.ShaderMaterial({
     uniforms:{uTime:this.ws.clock,uNoise:{value:this.ws.noise}},
     vertexShader:`
       varying vec2 q;
       void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
     `,
     fragmentShader:`
       varying vec2 q;uniform sampler2D uNoise;uniform float uTime;
       void main(){
        vec2 p=q*vec2(1.1,.28);p.y+=uTime*.47;
        float thin=texture2D(uNoise,vec2(p.x*.86,p.y*.20)).g;
        vec2 currents=texture2D(uNoise,p*.78).gb;
        float pulse=texture2D(uNoise,p*vec2(1.9,.36)).a;
        float spray=1.-smoothstep(.0,.24,q.y);
        float white=smoothstep(.37,.71,.44*currents.x+.24*currents.y+.32*thin+.36*spray);
        vec3 color=mix(vec3(.018,.33,.75),vec3(.27,.78,1.),pulse);
        color=mix(color,vec3(1.36,1.56,1.85),white);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
       }`
   }));
   fall.add(curtain);
   stream(this.ws,'Plume',{count:65,center:v(0,.18,.72),spread:v(width*.54,.24,.42),
     velocity:v(0,1.46,.47),vary:v(.79,1.12,.91),acceleration:v(0,-2.03,0),seconds:[1,1.7],
     radius:[.83,1.65],color:0xaff4ff,end:0xfffcff,growth:2.22,alpha:.24,smoke:true},fall);
   stream(this.ws,'Foam',{count:180,center:v(0,.17,.46),spread:v(width*.51,.13,.46),
     velocity:v(0,2.43,1.07),vary:v(1.36,1.24,.81),acceleration:v(0,-7.64,0),seconds:.93,
     radius:[.081,.31],color:0xffffff,end:0xbeeaff,alpha:.7},fall);
   if(rainbow){
     const bow=new T.PlaneGeometry(width*3,h*.94);
     const mesh=new T.Mesh(bow,new T.ShaderMaterial({
       transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
       vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
       fragmentShader:`
         varying vec2 q;
         void main(){
           float l=length(vec2(q.x-.5,.45*(q.y+.09)));
           float t=(l-.31)*14.;
           float a=sin(3.1416*clamp(t,0.,1.))*.42*smoothstep(.02,.31,q.y);
           vec3 c=.56+.44*cos(5.7*t+vec3(1.35,3.46,5.43));
           gl_FragColor=vec4(c,a);
           #include <colorspace_fragment>
         }`
     }));
     mesh.position.set(.44*width,.47*h,1.63);fall.add(mesh);
   }
 }
 river(cx:number,cz:number,width:number,depth:number,y:number|((z:number)=>number),fast=false){
   const geo=new T.PlaneGeometry(width,depth,Math.min(100,Math.ceil(width*2)),Math.ceil(depth*2));
   const a=geo.getAttribute('position');
   for(let i=0;i<a.count;i++){
     let x=a.getX(i),z=-a.getY(i);
     // Extend only the edge strip, preserving the resolution under the actors.
     if(Math.abs(x)>=width*.5-.001)x+=Math.sign(x)*94;
     if(Math.abs(z)>=depth*.5-.001)z+=Math.sign(z)*96;
     z+=cz;
     const level=typeof y==='number'?y:y(z);
     a.setXYZ(i,cx+x,level,z);
   }
   const water=new T.Mesh(geo,new T.ShaderMaterial({
     uniforms:{uTime:this.ws.clock,uNoise:{value:this.ws.noise},flow:{value:fast?1:.21},race:{value:typeof y==='number'?0:1}},
     vertexShader:`
       varying vec3 q;uniform float uTime;
       void main(){
         q=position;
         q.y+=.032*sin(3.17*q.x+q.z+2.38*uTime)+.021*sin(2.02*q.z-uTime*3.1);
         gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
       }`,
     fragmentShader:`
       varying vec3 q;uniform sampler2D uNoise;uniform float uTime;uniform float flow;uniform float race;
       void main(){
         vec2 p=q.xz;float t=uTime*flow;
         vec4 a=texture2D(uNoise,p*vec2(.071,.037)+vec2(.02,-.113)*t);
         vec4 b=texture2D(uNoise,p*.098+vec2(.027,-.16)*t+vec2(.024,a.b*.027));
         vec4 c=texture2D(uNoise,p*vec2(.035,.061)+vec2(-.015,-.059)*t);
         float sn=(a.b+b.b+c.a)*.3333;
         vec3 deep=vec3(.006,.154,.274);
         vec3 aquamarine=vec3(.027,.86,.662);
         vec3 color=mix(deep,aquamarine,smoothstep(.21,.81,sn));
         color=mix(color,vec3(.28,.71,.99),smoothstep(.28,.79,c.b)*.36);
         float foam=smoothstep(.601,.741,.4*c.g+.58*b.b)*.83;
         if(race>.5){
           float lip=min(abs(q.z+21.7),abs(q.z+52.7));
           float d=1.-smoothstep(.14,1.65,lip+a.b*.3);
           float white=texture2D(uNoise,p*vec2(.126,.35)-vec2(.0,t*1.24)).b;
           foam+=d*(.39+.86*white);
           foam+=smoothstep(.37,.91,d)*step(.38,white);
         }
         float glitter=smoothstep(.65,.81,.7*a.g+.3*b.g);
         vec2 wave=p*vec2(.69,3.118)+vec2(a.b-t*.782,b.g+t*.767);
         float crease=sin(wave.y+sin(wave.x)*2.+b.a*2.);
         glitter+=smoothstep(.956,1.,crease)*smoothstep(.529,.768,.79*a.g+.21*c.b);
         color*=.938+.074*crease;
         color+=vec3(2.,2.,1.76)*glitter+vec3(.86,1.12,1.24)*foam;
         gl_FragColor=vec4(color,1.);
         #include <tonemapping_fragment>
         #include <colorspace_fragment>
       }`
   }));
   water.name='Rippling jade water';this.ws.root.add(water);
 }
 seal(){
   const ws=this.ws;
   if(this.art.size)this.art.finish(ws.root,ws.matte,'Scenery',true,true);
   if(this.green.size)this.green.finish(ws.root,ws.leaves,'Fern fronds, vines and blossoms',false,true);
   if(this.gold.size)this.gold.finish(ws.root,ws.bronze,'Ornaments');
   if(this.fire.size)flames(ws,ws.root,this.fire);
   if(this.shade.size)this.shade.finish(ws.root,ws.contact,'Ground shadows',false,false);
   stream(ws,'Warm air',{count:83,center:v(0,1.74,-3.85),spread:v(11,2.1,4.6),velocity:v(.16,.37,.14),
     vary:v(.31,.27,.28),seconds:[2,5],radius:[.026,.109],color:0xffff93,end:0xfffa86,alpha:.8,additive:true});
 }
}
