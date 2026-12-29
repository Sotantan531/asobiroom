import {engraving,flourish,needle,marker,path} from './engrave.js';
import {initialView,story} from './survey.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function label(g,leaf,o,pin,p){
  const {left,top,unit,w,h}=o;
  const X=x=>left+x*unit,Z=z=>top+z*unit;
  const occupied=[[-8,-8,129,52],[w-64,0,w,72]];
  const avoid=(point,r)=>occupied.push([X(point.x)-r,Z(point.z)-r,X(point.x)+r,Z(point.z)+r]);
  if(pin?.n===leaf.n)avoid(pin,9);
  if(story(p.y)===leaf.n)avoid(p,12);
  g.save();g.lineJoin='round';
  g.textAlign='center';g.textBaseline='middle';
  const size=clamp(unit*1.69,12,19);
  g.font=size+'px Liturgy,"Yu Mincho",serif';
  for(const [id,x,z,word,vertical] of leaf.names){
    const len=[...word].length;
    const u=(vertical?size:len*size)*.5,v=(vertical?size*len:size)*.55;
    const ox=X(x),oy=Z(z);
    const offsets=vertical?[[0,0],[0,-1.45],[0,1.45],[0,2.75],[0,-2.75]]:[[0,0],[0,-1.55],[0,1.55],[0,-2.68],[0,2.68]];
    if(unit<4)offsets.length=1;
    for(const [dx,dz] of offsets){
      const cx=ox+size*dx,cy=oy+size*dz;
      if(cx<u||cx>w-u||cy<v||cy>h-v)continue;
      if(occupied.some(([a,b,c,d])=>cx+u+4>a&&cx-u-4<c&&cy+v+4>b&&cy-v-4<d))continue;
      occupied.push([cx-u,cy-v,cx+u,cy+v]);
      g.fillStyle=id===leaf.room?'#fff0bc':leaf.seen.has(id)?'#e9e1d2':'#b1b7b9';
      g.strokeStyle='#0a0e13e4';g.lineWidth=clamp(size*.205,2.25,3.3);
      const print=(s,px,py)=>{g.strokeText(s,px,py);g.fillText(s,px,py);};
      if(vertical)Array.from(word).forEach((s,i)=>print(s,cx,cy+(i-(len-1)/2)*size));
      else print(word,cx,cy);
      break;
    }
  }
  g.restore();
}

export function folio(canvas,map,memory){
  const g=canvas.getContext('2d');
  let o=initialView();
  function project(){
    o.zoom=clamp(o.zoom,1,4);
    o.unit=o.fit*o.zoom;
    const dx=Math.max(0,40-o.w/(2*o.unit)),dz=Math.max(0,37-o.h/(2*o.unit));
    o.x=clamp(o.x,-1-dx,-1+dx);o.z=clamp(o.z,-1.5-dz,-1.5+dz);
    o.left=o.w*.5-o.x*o.unit;
    o.top=o.h*.5-o.z*o.unit;
  }
  function draw(leaf,p,pin){
    const n=leaf.n;
    const {width:w,height:h}=canvas.getBoundingClientRect();
    if(!(w>0&&h>0))return;
    const dpr=Math.min(devicePixelRatio||1,2);
    const rw=Math.round(w*dpr),rh=Math.round(h*dpr);
    if(canvas.width!==rw)canvas.width=rw;
    if(canvas.height!==rh)canvas.height=rh;
    const scale=rw/w;
    g.setTransform(scale,0,0,scale,0,0);
    g.clearRect(0,0,w,h);
    // On a small landscape screen keep the zoom controls in the margin.
    o.w=w;o.h=h;
    const room=w/h>1.5?w-96:w-24;
    o.fit=Math.max(1,Math.min(room/74,(h-8)/66));
    project();
    const {unit,left,top}=o;
    g.save();g.translate(left,top);g.scale(unit,unit);
    engraving(g,map,leaf);
    path(g,memory.trail,n,unit,story(p.y)===n?p:null);
    if(pin?.n===n)marker(g,pin.x,pin.z,clamp(unit*1.21,9,16)/unit);
    if(story(p.y)===n)needle(g,p.x,p.z,p.yaw,clamp(unit*1.22,9,15)/unit);
    g.restore();
    label(g,leaf,o,pin,p);
    const r=clamp(w*.039,13,26);
    flourish(g,w-r-12,24+r,r);
    // A graduated rule makes zoom changes readable without percentages.
    const len=unit*5;
    if(unit*5<Math.min(w*.23,138)&&w/h>1.38){
      g.save();
      g.fillStyle='#080e13b0';g.fillRect(3,h-33,len+17,32);
      g.strokeStyle='#bca373';g.lineWidth=1.3;
      g.beginPath();g.moveTo(10,h-12);g.lineTo(10,h-8);g.lineTo(10+len,h-8);g.lineTo(10+len,h-12);g.stroke();
      g.font='12px Georgia,serif';g.fillStyle='#e8cf9b';g.textAlign='center';g.fillText('5 m',10+len/2,h-16);g.restore();
    }
  }
  function unproject(x,z){return {x:(x-o.left)/o.unit,z:(z-o.top)/o.unit};}
  function zoom(factor,x=o.w*.5,z=o.h*.5) {
    const focus=unproject(x,z);
    o.zoom*=factor;project();
    o.x=focus.x-(x-o.w*.5)/o.unit;
    o.z=focus.z-(z-o.h*.5)/o.unit;
  }
  function move(dx,dz){o.x-=dx/o.unit;o.z-=dz/o.unit;}
  function home(){o=initialView();}
  return {home,draw,zoom,unproject,move,get factor(){return o.zoom;}};
}

// Cache the stone outline. Moving the camera need only crop a small disc,
// trace the last part of the walk and rotate the player's own needle.
export function inset(button,map,memory){
  const canvas=button.querySelector('canvas'),g=canvas.getContext('2d');
  const plate=document.createElement('canvas'),ink=plate.getContext('2d');
  const scale=9;
  let n,key,last=-1,prior;
  function draw(s,pin,force){
    if(!force&&s===prior&&s.time>=last&&s.time-last<1/12)return;
    last=s.time;
    const p=s.player;
    n=story(p.y);
    const id=[n,p.room,s.visited.size,s.lever,s.altar,s.escape,s.sites.find(q=>q.id==='bookSwitch')?.taken].join('/');
    if(s!==prior||id!==key){
      key=id;prior=s;
      plate.width=scale*76;plate.height=scale*70;
      ink.setTransform(scale,0,0,scale,scale*39,scale*36);
      engraving(ink,map,memory.leaf(n));
    }
    const w=canvas.width,half=w*.5,unit=w/25;
    g.clearRect(0,0,w,w);
    g.save();g.translate(half,half);g.scale(unit,unit);g.translate(-p.x,-p.z);
    g.drawImage(plate,-39,-36,76,70);
    path(g,memory.trail,n,unit,story(p.y)===n?p:null);
    if(pin?.n===n)marker(g,pin.x,pin.z,1.34);
    needle(g,p.x,p.z,p.yaw,1.82);
    g.restore();
  }
  return {draw,invalidate(){prior=null;last=-1;}};
}
