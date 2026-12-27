// Low-cost projection of the same ball, runners and fielders for devices
// without WebGL. It also covers a lost context and an unavailable 3D module.
import {teams} from './clubs.js';
import {lawn} from './turf.js';
import {location,fielderPose,runnerPose} from './snapshot.js';
export function mini(canvas){
  const ctx=canvas.getContext('2d',{alpha:false}),grass=lawn(1056);
  function draw(data,w,h){
    const ratio=Math.min(1.65,devicePixelRatio);
    w=Math.round(w*ratio);h=Math.round(h*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const {p=0,event=null,pitch=0,ids=[0,1],half=0}=data;
    const k=Math.min(w/170,h/110);
    const focus=data.cam===1?1:data.cam===2?1.75:data.cam===3?1.4:1;
    ctx.fillStyle='#173a5d';ctx.fillRect(0,0,w,h);
    const pos=location(p,event,pitch);
    ctx.save();
    ctx.translate(w/2,h*.88);
    ctx.scale(k*focus,k*focus);
    if(focus>1&&pos){
      ctx.translate(-pos[0]*(1-1/focus),pos[2]*.76*(1-1/focus));
    }
    ctx.save();ctx.scale(1,.76);
    ctx.drawImage(grass,-128,-136,256,160);
    ctx.restore();
    function loop(x,y,r,fill){
      ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
    }
    function member(a,team){
      if(!a)return;
      const x=a[0],y=-a[2]*.76-a[1];
      const color=teams[team][2];
      loop(x,y,2.3,'#1534407a');loop(x,y-1,2.27,'#fdf1d8');
      loop(x,y-1.42,2.1,color);loop(x,y-2.6,1.43,'#f3b880');
      loop(x,y-3.25,1.44,color);
    }
    for(let i=0;i<9;i++)member(fielderPose(p,event,i),ids[1-half%2]);
    for(let i=0;i<4;i++){
      const a=runnerPose(p,event,i,data.bases||[null,null,null]);
      member(!i&&!a?[-2,0,0]:a,ids[half%2]);
    }
    if(pos){
      const [x,y,z]=pos;
      loop(x,-z*.76,1.4,'#09172174');
      if(event?.shot&&p>=1){
        ctx.strokeStyle='#ffe884';ctx.lineWidth=.74;ctx.beginPath();
        for(let i=0;i<=48;i++){
          const xyz=location(1+(p-1)*i/48,event,pitch);
          ctx.lineTo(xyz[0],-xyz[2]*.76-xyz[1]*.42);
        }
        ctx.stroke();
      }
      loop(x,-z*.76-y*.42,1.58,'#d62935');loop(x,-z*.76-y*.42,1.13,'#fff');
    }
    ctx.restore();
  }
  return {draw,dispose(){canvas.width=canvas.height=2;}};
}
