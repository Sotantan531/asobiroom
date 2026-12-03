// Read-only snapshots of an actual delivery. No physics or ranking side effects.
export class DeliveryReplay {
  constructor(rate=20,limit=240){this.interval=1/rate;this.limit=limit;this.frames=[];this.next=0;}
  clear(){this.frames=[];this.next=0;}
  record(physics,force=false){
    if(!physics.ball||!Number.isFinite(physics.elapsed))return;
    const t=physics.elapsed;if(!force&&t+1e-8<this.next)return;
    const b=physics.ball.position;
    const pins=physics.pins.filter(p=>!p.removed).map(p=>{
      const {position:v,quaternion:q}=p.body;
      return {id:p.id,x:v.x,z:v.z,y:v.y,dx:2*(q.x*q.y-q.w*q.z),dz:2*(q.y*q.z+q.w*q.x),up:1-2*(q.x*q.x+q.z*q.z)};
    });
    const snap={t,ball:{x:b.x,y:b.y,z:b.z},pins};
    if(this.frames.at(-1)?.t===t)this.frames[this.frames.length-1]=snap;
    else if(this.frames.length<this.limit)this.frames.push(snap);
    else this.frames[this.limit-1]=snap;
    this.next=t+this.interval;
  }
  get duration(){return this.frames.at(-1)?.t||0;}
  sample(t){
    if(!this.frames.length)return null;
    let a=this.frames[0],b=a;for(const frame of this.frames){b=frame;if(frame.t>=t)break;a=frame;}
    const u=b.t>a.t?Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t))):0;
    const lerp=(x,y)=>x+(y-x)*u,ball={x:lerp(a.ball.x,b.ball.x),y:lerp(a.ball.y,b.ball.y),z:lerp(a.ball.z,b.ball.z)};
    return {t:Math.max(0,Math.min(this.duration,t)),ball,pins:a.pins.map(p=>{const q=b.pins.find(v=>v.id===p.id)||p;return {...p,x:lerp(p.x,q.x),z:lerp(p.z,q.z),y:lerp(p.y,q.y),dx:lerp(p.dx,q.dx),dz:lerp(p.dz,q.dz),up:lerp(p.up,q.up)};})};
  }
}
export function drawDelivery(ctx,replay,t){
  const {width:w,height:h}=ctx.canvas,shot=replay.sample(t);if(!shot)return;
  const deckTop=32,deckH=h*.42,laneTop=h*.53,laneH=h-laneTop-20;
  const deckX=x=>w*.5+x*w*.55,deckY=z=>deckTop+(-z-17.8)*deckH/2.3;
  const laneX=x=>w*.5+x*w*.55,laneY=z=>laneTop+laneH*(1-Math.max(0,Math.min(1,-z/19.5)));
  ctx.fillStyle='#111f2a';ctx.fillRect(0,0,w,h);
  const wood=ctx.createLinearGradient(0,0,w,0);wood.addColorStop(0,'#896139');wood.addColorStop(.5,'#dab77a');wood.addColorStop(1,'#896139');
  ctx.fillStyle=wood;ctx.fillRect(w*.205,deckTop,w*.59,deckH);ctx.fillRect(w*.205,laneTop,w*.59,laneH);
  ctx.strokeStyle='#5c412a55';ctx.lineWidth=1;for(let i=1;i<19;i++){const x=w*.205+i*w*.59/19;ctx.beginPath();ctx.moveTo(x,deckTop);ctx.lineTo(x,deckTop+deckH);ctx.moveTo(x,laneTop);ctx.lineTo(x,laneTop+laneH);ctx.stroke();}
  ctx.font='bold 14px sans-serif';ctx.fillStyle='#f4d48e';ctx.fillText('PIN DECK / ピンの動き',12,21);ctx.fillText('BALL PATH / 球の軌道',12,laneTop-9);
  ctx.save();ctx.beginPath();ctx.rect(0,deckTop,w,deckH);ctx.clip();
  for(const p of shot.pins){const x=deckX(p.x),y=deckY(p.z),endX=deckX(p.x+p.dx*.23),endY=deckY(p.z+p.dz*.23);ctx.strokeStyle=p.up<.79?'#e9c898':'#f8f6e9';ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(endX,endY);ctx.stroke();ctx.fillStyle='#b4423e';ctx.beginPath();ctx.arc(x,y,3,0,2*Math.PI);ctx.fill();ctx.fillStyle='#253245';ctx.font='bold 9px sans-serif';ctx.fillText(String(p.id),x-2,y-6);}
  if(shot.ball.z<-17.8){ctx.fillStyle='#5476cc';ctx.beginPath();ctx.arc(deckX(shot.ball.x),deckY(shot.ball.z),10,0,2*Math.PI);ctx.fill();}
  ctx.restore();
  ctx.strokeStyle='#fff5cb';ctx.lineWidth=2.5;ctx.beginPath();let started=false;for(const f of replay.frames){if(f.t>t)break;const x=laneX(f.ball.x),y=laneY(f.ball.z);if(started)ctx.lineTo(x,y);else{ctx.moveTo(x,y);started=true;}}ctx.lineTo(laneX(shot.ball.x),laneY(shot.ball.z));ctx.stroke();
  ctx.fillStyle='#4266c6';ctx.beginPath();ctx.arc(laneX(shot.ball.x),laneY(shot.ball.z),7,0,2*Math.PI);ctx.fill();
}
