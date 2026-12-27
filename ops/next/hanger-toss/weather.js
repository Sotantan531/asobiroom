import {breeze} from './wire.js';

export function weather(surface,focus,sim,seconds,reduce,prediction){
  const r=sim.tour;
  if(!r)return;
  if(prediction?.paths){
    const ctx=surface.getContext('2d');
    ctx.save();
    ctx.fillStyle='#ffdb80';
    ctx.strokeStyle='#09514e';
    ctx.lineWidth=1.4;
    for(const p of prediction.paths){
      const [x,y,z]=focus.project(p);
      if(Math.abs(z)>=1)continue;
      ctx.beginPath();ctx.arc(x,y,2.5,0,6.284);ctx.fill();ctx.stroke();
    }
    if(prediction.tip){
      const [x,y,z]=focus.project(prediction.tip);
      if(Math.abs(z)<1){
        ctx.strokeStyle=prediction.close?'#0bf4c8':'#ff7836';
        ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,y,9,0,6.284);ctx.stroke();
        ctx.strokeStyle='#112f33';ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(x,y,10.5,0,6.284);ctx.stroke();
      }
    }
    ctx.restore();
  }
  if(reduce)return;
  const {width:w,height:h}=focus;
  const ctx=surface.getContext('2d');
  const rain=r.venue===4,stars=r.venue===8;
  const wind=breeze(r,seconds);
  if(!rain&&!stars&&Math.abs(wind)<.1)return;
  ctx.save();
  const count=rain?Math.min(135,Math.ceil(w*h/4500)):stars?21:14;
  const phase=seconds*20*Math.PI/r.cycle;
  // Integrate the gust for a continuous offset through wind reversals.
  const u=r.wind/10*seconds-r.gust*r.cycle/(200*Math.PI)*(.75*Math.cos(phase)+Math.cos(3*phase)/12);
  const mod=(a,b)=>a-b*Math.floor(a/b);
  ctx.strokeStyle=rain?'#e2f5ff':'#fffce6';
  for(let i=0;i<count;i++){
    const k=i%13/13;
    const x=mod(w*.61803399*i+u*32*(k+.29),w+52)-26;
    const y=mod(h*.41421356*i+seconds*(k+.45)*(rain?652:stars?-6:12),h+55)-28;
    ctx.globalAlpha=(.13+.24*k)*(stars?1+.54*Math.sin(1.45*seconds+i):1);
    ctx.lineWidth=stars?2:.58+k;
    ctx.beginPath();ctx.moveTo(x,y);
    if(stars)ctx.lineTo(x+.2,y+.2);
    else ctx.lineTo(x+wind*(rain?1.32:5.41),(rain?y+13+9*k:y-.24));
    ctx.stroke();
  }
  ctx.restore();
}
