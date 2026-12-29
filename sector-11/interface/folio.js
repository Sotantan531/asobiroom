import {engraving,flourish,needle,marker,path,guide,latch} from './engrave.js';
import {initialView,story} from './survey.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Keep a room's name tied to its own floor. In the dense eastern wing a
// lock can take most of the available ink. Set those names in the margin
// with a leader instead of shifting them over an adjacent room.
export function placeNames(leaf,o,pin,p){
  const {left,top,unit,w,h}=o;
  const X=x=>left+x*unit,Z=z=>top+z*unit;
  const occupied=[[-8,-8,120,48],[w-63,0,w,72]];
  if(unit*5<Math.min(w*.23,138)&&w/h>1.38)occupied.push([0,h-34,unit*5+22,h]);
  const avoid=(point,r,gap=3)=>occupied.push([X(point.x)-r,Z(point.z)-r,X(point.x)+r,Z(point.z)+r,gap]);
  for(const q of leaf.locks)avoid(q,clamp(unit*.98,7,13)+.5,1.15);
  if(pin?.n===leaf.n)avoid(pin,clamp(unit*1.21,9,16));
  if(story(p.y)===leaf.n)avoid(p,clamp(unit*1.44,11,18));
  const size=clamp(unit*1.69,12,19);
  const list=[],delayed=[];
  function offer(id,word,vertical,cx,cy,leader){
    const len=word.length;
    const u=(vertical?size:len*size)*.5,v=(vertical?size*len:size)*.55;
    if(cx<u+2||cx>w-u-2||cy<v+2||cy>h-v-2)return false;
    if(occupied.some(([a,b,c,d,gap=3])=>cx+u+gap>a&&cx-u-gap<c&&cy+v+gap>b&&cy-v-gap<d))return false;
    occupied.push([cx-u,cy-v,cx+u,cy+v]);
    list.push({id,word,vertical,cx,cy,leader,size});
    return true;
  }
  for(const [id,x,z,word,vertical] of leaf.names){
    const ox=X(x),oy=Z(z);
    if(ox<0||ox>w||oy<0||oy>h)continue;
    if(offer(id,word,vertical,ox,oy))continue;
    const floors=leaf.floor.filter(f=>f.room===id);
    const fits=dz=>floors.some(f=>Math.abs(x-f.x)<=f.w/2&&Math.abs(z+dz/unit-f.z)<f.d/2-.39);
    if([-1.45,1.45,2.65,-2.65].some(dy=>fits(dy*size)&&offer(id,word,vertical,ox,oy+dy*size)))continue;
    delayed.push({id,x,z,ox,oy,word});
  }
  for(const {id,x,z,ox,oy,word} of delayed){
    const reach=word.length*size*.5+7;
    const options=[];
    for(const axis of [0,1])for(const sign of [-1,1]){
      const span=leaf.floor.filter(f=>axis?Math.abs(f.x-x)<=f.w*.5:Math.abs(f.z-z)<=f.d*.5);
      const edge=Math.max(...span.map(f=>axis?sign*(f.z-z)+f.d*.5:sign*(f.x-x)+f.w*.5));
      if(edge<.5||edge>11)continue;
      const shift=sign*edge*unit;
      const cx=axis?ox:ox+shift+reach*sign;
      const cy=axis?clamp(oy+shift+size*.91*sign,size*.55+2,h-size*.55-2):oy;
      if(axis&&(cy-oy-shift)*sign<size*.58)continue;
      const end=shift+sign*(axis?1.95:3);
      const start=shift*.42;
      const l=axis?[ox,oy+start,ox,oy+end]:[ox+start,oy,ox+end,oy];
      // A leader mustn't be confused with a corridor through another label.
      const [ax,ay,bx,by]=l;
      if(occupied.some(([a,b,c,d])=>Math.max(ax,bx)>a&&Math.min(ax,bx)<c&&
        Math.max(ay,by)>b&&Math.min(ay,by)<d))continue;
      options.push({cx,cy,l,edge});
    }
    options.sort((a,b)=>a.edge-b.edge).some(q=>{
      const vertical=q.l[0]===q.l[2];
      return [0,-.52,.52,-.94,.94].some(d=>offer(id,word,false,
        q.cx+(vertical?size*d:0),q.cy+(vertical?0:6*d),q.l));
    });
  }
  return list;
}
function label(g,leaf,o,pin,p){
  g.save();g.lineJoin='round';
  g.textAlign='center';g.textBaseline='middle';
  for(const {id,word,vertical,cx,cy,leader,size} of placeNames(leaf,o,pin,p)){
    g.font=size+'px Liturgy,"Yu Mincho",serif';
    if(leader){
      const [ax,ay,bx,by]=leader;
      g.strokeStyle='#d5c198be';g.lineWidth=1;
      g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
      g.fillStyle='#e6ce9f';g.beginPath();g.arc(ax,ay,1.48,0,2*Math.PI);g.fill();
    }
    g.fillStyle=id===leaf.room?'#fff0bc':leaf.seen.has(id)?'#e9e1d2':'#b1b7b9';
    g.strokeStyle='#0a0e13e4';g.lineWidth=clamp(size*.205,2.25,3.3);
    const print=(s,px,py)=>{g.strokeText(s,px,py);g.fillText(s,px,py);};
    if(vertical)Array.from(word).forEach((s,i)=>print(s,cx,cy+(i-(word.length-1)/2)*size));
    else print(word,cx,cy);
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
    for(const q of leaf.locks)latch(g,q,clamp(unit*.98,7,13)/unit);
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
      engraving(ink,map,memory.leaf(n),true);
    }
    const w=canvas.width,half=w*.5,unit=w/25;
    g.clearRect(0,0,w,w);
    g.save();g.translate(half,half);g.scale(unit,unit);g.translate(-p.x,-p.z);
    g.drawImage(plate,-39,-36,76,70);
    path(g,memory.trail,n,unit,story(p.y)===n?p:null);
    guide(g,p,pin,n);
    needle(g,p.x,p.z,p.yaw,1.82);
    g.restore();
  }
  return {draw,invalidate(){prior=null;last=-1;}};
}
