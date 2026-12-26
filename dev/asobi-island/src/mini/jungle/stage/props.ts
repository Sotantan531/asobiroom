import * as T from 'three';
import {Clay,Finish as F,PI,TAU,Sequence,v,offset,polar,radial,mix,tone,type Point,type Tint} from '../../../world/mesh';
import {banner,brass,gem,gilt,sunMask} from '../../../world/relics';
import {lash} from '../../../world/bridge';
import {slots} from '../rules/base';
import {hibiscus,tuft} from './grove';

export const wood=0x914621,hemp=0xedb962;
export function hoop(d:Clay,p:Point,r:number,girth:number,c:Tint,detail=24){
 d.pipe(slots(detail+1,k=>radial(p,k*TAU/detail,r)),girth,c,F.Gilt,5,false);
}
export function plinthDisc(d:Clay,p:Point,r:number,c:Tint){
 d.place(p,0,r,()=>{
   d.body(v(),[[-.34,.82,.82,.4],[-.21,1],[-.09,1],[-.02,.94]],0xffdcaf,F.Granite,24);
   d.body(v(),[[-.061,.89],[0,.82]],c,F.Marble,24);
   hoop(d,v(0,-.02),.89,.044,gilt);
 });
}
export function idol(d:Clay,p:Point,r:number,watch=false){
 d.place(p,0,r,()=>{
   const dark=0x5d361e,cream=0xffe0af;
   d.block(v(0,.22),1.15,.45,1.02,0xa87244,F.Granite,.07);
   d.block(v(0,.98),1.08,1.38,.98,0xc58f59,F.Granite,.12);
   d.block(v(0,1.64),1.21,.24,1.08,0xe0b374,F.Granite,.052);
   d.block(v(0,1.82),1.03,.21,.91,0xbd864f,F.Granite,.046);
   d.badge(v(0,1.65,.59),.23,.066,gilt,5);
   d.block(v(0,.52,.481),.85,.34,.12,dark,F.Plain,.035);
   for(let i=-2;i<=2;i++){
     d.block(v(i*.144,.58,.562),.129,.113,.068,cream,F.Plain,.022);
     d.block(v(i*.144,.43,.562),.129,.087,.068,cream,F.Plain,.017);
   }
   for(const k of [-1,1]){
     d.oval(v(.285*k,1.075,.472),.214,.221,.091,dark);
     d.oval(v(.285*k,1.081,.509),.152,.165,.115,watch?0xff3826:cream);
     d.oval(v(.285*k,1.09,.617),.069,.084,.047,0x261c19);
     d.beam(v(.089*k,1.245,.623),v(.479*k,1.41,.512),.136,.13,dark,F.Timber,.036);
     d.oval(v(.589*k,.92),.117,.308,.132,gilt,F.Gilt);
   }
   d.body(v(0,.73,.507),[[0,.154],[.102,.205],[.41,.095]],0xddaa72,F.Granite,5);
 });
}
export function bananas(d:Clay,p:Point,r:number,gold=false){
 d.place(p,0,r,()=>{
   for(const k of [-1,0,1]){
     const path=slots(8,j=>{const t=j/7,s=Math.sin(t*PI);
       return v((t-.46)*1.16,.55-.426*s+k*.076,(.15*k+.106)*s+k*.081)});
     d.pipe(path,[.036,.116,.156,.165,.17,.152,.13,.09],gold?0xffa300:0xffd719,F.Gilt,8);
     const end=path[0];
     d.post(end,offset(end,-.054,.06),.038,0x603210,F.Bark,5);
   }
   d.post(v(.626,.541),v(.693,.83,.018),.128,0xb69e22,F.Bark,7,.085);
   d.post(v(.693,.822,.018),v(.708,.884,.018),.085,0x53320e,F.Bark,7);
   if(gold)d.badge(v(.08,.45,.54),.242,.072,0xfff5a4);
 });
}
export function hive(d:Clay,p:Point,s:number){
 d.place(p,0,s,()=>{
   for(let i=0;i<7;i++){
     const a=i/6*PI;
     const r=.328+.342*Math.sin(a);
     d.body(v(0,.186*i+.116),[[-.133,.83*r],[-.071,r],[.065,r],[.122,.86*r]],
       i%2===0?0xeb8613:0xffb114,F.Thatch,14);
   }
   d.oval(v(0,.537,.61),.257,.27,.112,0xffd648);
   d.oval(v(0,.524,.68),.178,.208,.09,0x44210a);
   d.post(v(0,1.16),v(0,1.49),.093,0x966532,F.Bark,6);
 });
}
export function bee(d:Clay){
 d.oval(v(0,0,-.19),.46,.476,.664,0xffcc1b);
 for(const z of [-.6,-.19,.18]){
   const r=.49*(Math.abs(z+.2)<.21?1:.85);
   d.oval(v(0,0,z),r,r,.19,0x282137);
 }
 d.oval(v(0,.12,.42),.482,.45,.49,0xffc71d);
 for(const k of [-1,1]){
   d.oval(v(.16*k,.11,.833),.091,.139,.093,0x302319);
   d.oval(v(.172*k,.151,.905),.035,.032,.035,0xfffee1);
   d.pipe([v(.127*k,.52,.45),v(.183*k,.739,.38),v(.314*k,.815,.35)],.031,0x342428);
   d.oval(v(.325*k,.812,.353),.072,.072,.072,0x4b312b);
   d.beam(v(.088*k,.25,.883),v(.324*k,.385,.759),.079,.086,0x342018,F.Plain,.017);
   d.oval(v(.42*k,.475,-.223),.384,.196,.418,0xb7fdff,F.Plain,8,4);
 }
}
export function urn(d:Clay,p:Point,s:number,c=0x0a87ab){
 d.place(p,0,s,()=>{
   d.body(v(),[[0,.343],[.128,.403],[.53,.566],[.924,.532],[1.141,.285],[1.302,.334]],c,F.Marble,18);
   hoop(d,v(0,1.31),.329,.069,0xffda61);
   d.body(v(),[[1.302,.279],[1.324,.281]],0x4f2a18,F.Plain,12);
   for(const y of [.55,.87])hoop(d,v(0,y),.553,.045,gilt);
   for(const k of [-1,1])d.pipe([v(.47*k,.645),v(.71*k,.776),v(.73*k,1.068),v(.57*k,1.144),v(.3*k,1.105)],.083,brass,F.Gilt,7);
 });
}
export function chest(d:Clay,p:Point,s:number){
 d.place(p,0,s,()=>{
   d.block(v(0,.39),1.38,.79,1.06,0xb41a14,F.Timber,.087);
   d.oval(v(0,.797),.72,.375,.542,0xd6290b,F.Marble);
   for(const y of [.104,.735])d.block(v(0,y),1.435,.128,1.134,gilt,F.Gilt,.037);
   for(const k of [-1,1]){
     d.block(v(k*.472,.412),.126,.697,1.153,gilt,F.Gilt,.026);
     d.pipe(slots(12,j=>v(k*.472,.78+.37*Math.sin(PI*j/11),.548*Math.cos(PI*j/11))),.079,gilt,F.Gilt,7);
   }
   d.badge(v(0,.68,.62),.312,.133,0xffd929);
 });
}
export function trophy(d:Clay,p:Point,s:number,type:number){
 d.place(p,0,s,()=>{
   if(type===0){
     d.body(v(),[[0,.332],[.077,.314],[.181,.142],[.315,.098],[.537,.115],[.62,.31],[.941,.437],[1,.427]],
       0xd4f2ff,F.Marble,16);
     hoop(d,v(0,.972),.42,.043,gilt);
     for(const k of [-1,1])d.pipe([v(.341*k,.66),v(.571*k,.733),v(.586*k,.931),v(.412*k,.93)],.054,gilt,F.Gilt,7);
   }else if(type===1){
     for(const k of [-1,1]){
       d.block(v(k*.282,.17),.54,.335,.934,0xffab04,F.Gilt,.06);
     }
     d.block(v(0,.486),.52,.339,.932,0xffcf16,F.Gilt,.053);
     d.badge(v(0,.504,.477),.143,.06,0xffeb70);
   }else{
     d.body(v(),[[0,.22],[.719,.665],[.981,.381]],0xff163d,F.Gilt,7,.13);
     d.oval(v(.27,.883,.403),.125,.086,.05,0xffdcd9,F.Plain,6,3);
   }
 });
}
export function offering(d:Clay,p:Point,id:number){
 switch(id){
   case 0:idol(d,p,.83);break;
   case 1:hive(d,p,1.1);break;
   case 2:urn(d,p,1.17);break;
   case 3:sunMask(d,offset(p,0,.792),.702);break;
   case 4:bananas(d,offset(p,0,.32),1.27);break;
   case 5:for(const k of [-1,0,1])gem(d,offset(p,.278*k),k===0?1.68:1.11,0x0eaaff,.08,-.32*k);break;
   case 6:{
     urn(d,p,.65,0xff9b2b);
     for(const k of [-1,0,1])hibiscus(d,offset(p,k*.331,k===0?1.32:1.107,.12*k),1.04,k===0?0xff102a:0xff708f,.43*k);
     break;
   }
   default:chest(d,p,1.1);break;
 }
}
export function log(d:Clay,radius:number,length:number,rings=true){
 d.at(new T.Matrix4().makeRotationZ(-PI/2),()=>{
   const h=length*.5,r=radius;
   d.body(v(),[[-h,r*.94],[-h+.07,r],[-h*.27,r*1.017],[h-.055,r],[h,r*.92]],0x974b21,F.Bark,14);
   for(const k of [-1,1]){
     if(rings)lash(d,v(0,k*(h-r*.79)),r*1.027,3,.042,hemp);
     for(let i=0;i<5;i++){
       const a=k*(h+.009*i);
       d.body(v(0,a),[[-.011,r*(.87-i*.16)],[.011,r*(.87-i*.16)]],i%2===0?0xe4ac64:0xc37732,F.Plank,14);
     }
   }
   for(let i=0;i<11;i++){
     const a=i*TAU/11;
     const path=slots(6,j=>polar(a+.022*Math.sin(j*1.53+i),r*1.012,(j/5-.5)*length*.93));
     d.pipe(path,.013*r,i%2===0?0x5f310f:0xc06726,F.Bark,4);
   }
 });
}
