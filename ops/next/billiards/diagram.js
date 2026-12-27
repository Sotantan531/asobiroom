import {POCKETS,COLORS} from '../../billiards/physics.js?v=20261220';
import {letter} from './adjudicate.js';

export const $=id=>document.getElementById(id);
export const stars=n=>('★'.repeat(n||0)+'☆'.repeat(3-(n||0)));
export const short=n=>String(Number(n.toFixed(2)));
export const number=n=>String(n).padStart(3,'0');
export const buttons=(items,select)=>items.map(([value,label])=>
  '<option value="'+value+'"'+(value===select?' selected':'')+'>'+label+'</option>').join('');
export const on=(id,fn)=>{if($(id))$(id).onclick=fn;};

// Official X and Z coordinates; the diagrams use the same orientation as
// the overhead camera in the wide and portrait table views respectively.
function plan(portrait) {
  const scale=122;
  const w=portrait?420:736,h=portrait?736:420;
  const xy=({x,z})=>[w/2-scale*(portrait?-x:z),h/2+scale*(portrait?z:x)];
  const world=(x,y)=>({
    x:Math.round(1000*(portrait?x-w/2:y-h/2)/scale)/1000,
    z:Math.round(1000*(portrait?y-h/2:w/2-x)/scale)/1000
  });
  const left=(w-(portrait?2.54:5.08)*scale)/2,top=(h-(portrait?5.08:2.54)*scale)/2;
  return {w,h,scale,xy,world,left,top};
}
export function eventPoint(canvas,event) {
  const rect=canvas.getBoundingClientRect();
  const {world,w,h}=plan(canvas.height>canvas.width);
  return world((event.clientX-rect.left)*w/rect.width,(event.clientY-rect.top)*h/rect.height);
}
export function diagram(canvas,level,{portrait=false,thumb=false,selection=-1,traces=null,final=null,ghost=false}={}) {
  const {w,h,scale,xy,left,top}=plan(portrait);
  const ratio=thumb ? .375 :1;
  if(canvas.width!==w*ratio||canvas.height!==Math.round(h*ratio)){canvas.width=w*ratio;canvas.height=Math.round(h*ratio);}
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const dot=(x,y,r,fill,stroke,line=2)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke();}
  };
  function label(str,x,y,size,color){
    ctx.font='700 '+size+'px system-ui';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function rect(inset,r,fill,stroke){
    ctx.beginPath();ctx.roundRect(inset,inset,w-2*inset,h-2*inset,r);
    ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.lineWidth=2;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  rect(2,30,'#122022','#2e4035');
  rect(7,26,'#483227','#a58551');
  rect(14,19,'#1a2f28','#6e4d2d');
  const felt=ctx.createRadialGradient(w*.5,h*.56,28,w/2,h/2,360);
  felt.addColorStop(0,'#21857a');felt.addColorStop(1,'#105449');
  rect(43,15,'#113c35','#7c835f');
  rect(54,5,felt,'#479685');
  ctx.fillStyle='#faf1cdb3';
  for(let i=1;i<8;i++)for(const sign of [-1,1]) {
    if(i!==4)dot(...xy({x:sign*1.45,z:2.54-i*.635}),2.4,'#fff6d39c');
    if(i<4)dot(...xy({x:1.27-i*.635,z:sign*2.72}),2.4,'#fff6d39c');
  }
  const goal=level.pocket;
  for(const p of POCKETS){
    const [x,y]=xy(p),chosen=goal===p.index;
    dot(x,y,thumb?24:18,'#071916',chosen?'#ffda84':'#3c3632',chosen?(thumb?9:4):2);
    const [u,v]=xy({x:p.x*1.21,z:p.z*1.10});
    label(letter(p.index),u,v,chosen?27:21,chosen?'#ffe38d':'#e4e5dd');
  }
  const zone=level.zone;
  if(zone)dot(...xy({x:zone[0],z:zone[1]}),zone[2]*scale,'#9ce2ff45','#8de5ff');
  if(traces) {
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    if(ghost)ctx.setLineDash([9,8]);
    for(const trace of traces){
      if(trace.points.length<2)continue;
      ctx.beginPath();
      trace.points.forEach(([x,,z],i)=>ctx[i?'lineTo':'moveTo'](...xy({x,z})));
      ctx.lineWidth=5;ctx.strokeStyle='#102e2b84';ctx.stroke();
      ctx.lineWidth=3;ctx.strokeStyle=COLORS[trace.id];ctx.stroke();
    }
    ctx.restore();
  }
  if(final)for(const b of final)if(!b.pocketed)dot(...xy(b),7,COLORS[b.id],'#102822');
  for(const b of level.balls){
    const [x,y]=xy(b),r=thumb?20:portrait?12:11;
    if(selection===b.id)dot(x,y,r+7,'#fff2c121','#ffda76',3);
    const color=COLORS[b.id];
    dot(x+1,y+2,r+1,'#0214129d');
    dot(x,y,r,color,'#fffce1',2);
    if(thumb)continue;
    if(b.id)label(b.id,x,y,b.id>9?12:16,b.id===1?'#1c2b1b':'white');
    else dot(x,y,3,'#c13724');
  }
}

export function shotText(s) {
  const side=s.x===0?'中央':(s.x>0?'右':'左')+short(Math.abs(s.x))+'%';
  const vertical=Math.abs(s.y)>.01?'・'+(s.y>0?'上':'下')+short(Math.abs(s.y))+'%':'';
  return '狙い '+short(s.aim)+'°　強さ '+short(s.power)+'%　打点 '+side+vertical+'　傾き '+s.lift+'°';
}
