// This file replaces game.js on the loopback capture server, not in a
// player build. All pixels behind the title come from the game renderer.
import {stage} from './engine/stage.js';
import {buildMap} from './world/map.js';
import {prewarm,createSimulation} from './sim/index.js';

const canvas=document.querySelector('#world');
const map=buildMap();
const heading='隔離区画 11',subheading='沈黙の聖堂';
const face='Liturgy';
const output=document.createElement('canvas');
const paint=output.getContext('2d',{alpha:false,willReadFrequently:true});
const packed=(canvas,type,q)=>canvas.toDataURL(type,q).split(',')[1];
function letter(line,x,y,width,h,colour,weight,space){
  paint.save();
  paint.textAlign='center';
  paint.textBaseline='middle';
  paint.font=h+'px '+face;
  paint.letterSpacing=space*h+'px';
  paint.fillStyle=paint.strokeStyle=colour;
  paint.lineJoin='round';
  paint.lineWidth=h*weight;
  paint.translate(x,y);
  paint.scale(width/paint.measureText(line).width,1);
  paint.shadowColor='#000';
  paint.shadowBlur=6+h*.07;
  paint.shadowOffsetY=h*.069;
  paint.strokeText(line,0,0);
  paint.fillText(line,0,0);
  paint.restore();
}

function titles(w,h,vertical){
  const g=vertical?paint.createLinearGradient(0,h,0,.51*h):paint.createLinearGradient(0,0,.687*w,0);
  const stops=vertical?[[0,.91],[.41,.75],[1,0]]:[[0,.86],[.55,.58],[.79,.36],[1,0]];
  for(const [stop,a] of stops)g.addColorStop(stop,'rgba(3,8,14,'+a+')');
  paint.fillStyle=g;
  paint.fillRect(0,0,w,h);
  const mid=vertical?.5:.302;
  letter(heading,w*mid,h*(vertical?.769:.461),w*(vertical?.844:.493),h*(vertical?.129:.213),'#fffdf2',.032,.016);
  letter(subheading,w*mid,h*(vertical?.90:.661),w*(vertical?.67:.377),h*(vertical?.078:.116),'#ffe6a0',.025,.126);
}

function compose(view,state,pose,w,h,time,supersample,text,fx={}){
  const [room,x,y,z,yaw,pitch,fov]=pose;
  view.resize(Math.round(w*supersample),Math.round(h*supersample),3);
  view.render(state,{room,x,y,z,yaw,pitch,fov,aspect:w/h},time,fx);
  if(output.width!==w||output.height!==h){output.width=w;output.height=h;}
  paint.imageSmoothingEnabled=true;
  paint.imageSmoothingQuality='high';
  paint.drawImage(canvas,0,0,w,h);
  if(text)titles(w,h,h>w);
  return packed(output,text?'image/webp':'image/png',.951);
}


const landscape=['nave',1.068,1.397,-7.383,-.203,.319,63];
const portrait=['nave',1.202,1.34,-7.243,.032,.222,64];
const cuts=[
  [['choir',1.86,7.62,18.42,-.65,-.29,68],['choir',.52,7.62,18.23,-.257,-.205,68]],
  [['procession',-14.02,1.62,12.6,.051,.012,64],['procession',-13.89,1.62,9.4,-.052,.045,64]],
  [['nave',.4,1.62,-4.06,-.02,.118,68],['nave',1.135,1.49,-7.365,-.106,.232,63]]
];
function dolly(n){
  const k=Math.floor(n/48);
  const f=n%48/47;
  const [a,b]=cuts[k];
  const t=f*f*(3-2*f)*.45+.55*f;
  return a.map((x,i)=>i?x+(b[i]-x)*t:x);
}
try{
  await document.fonts.load('48px Liturgy',heading+subheading);
  const view=await stage(canvas,map,{compact:false});
  for(const step of prewarm(map,view.geometry)){}
  const sim=createSimulation(map,{geometry:view.geometry,seed:1});
  const s=sim.state;
  window.poster=([w,h,scale,pose])=>compose(view,s,pose??(h>w?portrait:landscape),w,h,1,scale,true,{brightness:1.072});
  window.reel=frame=>compose(view,s,dolly(frame),768,432,1+frame/24,1,false);
  window.ready=true;
}catch(error){
  window.failed=error.stack;
}
