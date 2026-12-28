// A small contact sheet of the actual canvases. Do not sample page chrome,
// names, chat, the websocket, media streams or the surrounding document.
// A candidate frame is eligible only after its turn has an accepted result.
import { disciplines } from './sport-shared.mjs';
const W=512,H=288;

function frame(layers){
  const images=layers.filter(src=>!src.hidden&&src.width>1&&src.height>1);
  if(!images.length)return null;
  const source=images[0];
  const surface=document.createElement('canvas');
  surface.width=W;surface.height=H;
  const c=surface.getContext('2d',{alpha:false});
  const ratio=source.clientWidth/Math.max(1,source.clientHeight);
  if(ratio<1.18){
    c.fillStyle='#0f253c';c.fillRect(0,0,W,H);
    const y=(H-W/ratio)/2;
    for(const layer of images)c.drawImage(layer,0,y,W,W/ratio);
    c.fillStyle='#10213cb8';c.fillRect(0,0,W,H);
    const w=Math.min(W*.65,ratio*H*1.28),h=w/ratio;
    for(const layer of images)c.drawImage(layer,(W-w)/2,(H-h)/2,w,h);
  }else{
    const width=Math.max(W,H*ratio),height=width/ratio;
    for(const layer of images)c.drawImage(layer,(W-width)/2,(H-height)/2,width,height);
  }
  return surface;
}

function caption(canvas,id,points){
  const g=canvas.getContext('2d');
  const name=disciplines[id].title;
  g.font='900 34px system-ui,sans-serif';g.textBaseline='middle';
  const w=Math.ceil(g.measureText(name).width)+34;
  g.fillStyle='#07182cea';g.fillRect(0,H-58,w,58);
  g.fillStyle='#ffd264';g.fillRect(0,H-58,6,58);
  g.fillStyle='#fff';g.fillText(name,19,H-28);
  const score='+'+points+'点';
  g.font='850 28px system-ui,sans-serif';
  const right=Math.ceil(g.measureText(score).width)+29;
  g.fillStyle='#07182cea';g.fillRect(W-right,H-51,right,51);
  g.fillStyle='#ffd264';g.textAlign='right';g.fillText(score,W-12,H-25);
}

export function photoRoll(){
  const photos=new Map();
  let pending;
  function capture(id,key){
    if(!Object.hasOwn(disciplines,id))return;
    if(pending?.key!==key)pending={key,id,frames:[]};
    return (index,layers)=>{
      if(pending?.key!==key||pending.frames[index]||index>=disciplines[id].attempts)return;
      try{pending.frames[index]=frame(layers);}catch{/* Privacy mode: leave the game cover intact. */}
    };
  }
  function finish(key,results){
    if(pending?.key!==key)return;
    const {id,frames}=pending;
    pending=null;
    if(!Array.isArray(results)||results.length!==disciplines[id].attempts)return;
    let best=null;
    for(const [index,shot] of results.entries()){
      const candidate=frames[index];
      if(!candidate||!Number.isInteger(shot.points)||shot.points<=(best?.points??-1))continue;
      best={points:shot.points,canvas:candidate};
    }
    if(!best||best.points<=(photos.get(id)?.points??-1))return;
    try{
      caption(best.canvas,id,best.points);
      photos.set(id,best);
    }catch{}
  }
  return {photos,capture,finish,reset(){photos.clear();pending=null;}};
}
