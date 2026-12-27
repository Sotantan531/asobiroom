// Project an articulated, gloved throwing hand in the host board's pinhole
// coordinates. Palm and fingertips are composited on opposite sides of the
// real dart mesh. Mirroring the hand never mirrors the board or input.
function drawGrip(ctx,point,release,front) {
  if(!active() || !profile.grip || release>=1) return;
  const c=ctx;
  const side=profile.hand==='left'?-1:1;
  const t=release*release*(3-2*release);
  const zoom=depth/(handDepth+16+t*168);
  c.save();
  c.translate(point.x+side*130*t,point.y+24+t*203);
  c.scale(zoom*side,zoom);
  c.rotate(-.15+t*.44);
  const ramp=(y,h,...colors)=>{
    const fill=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
    return fill;
  };
  function shape(path,fill,stroke='#4c271fab',w=.35) {
    const p=new Path2D(path);
    c.fillStyle=fill;c.fill(p);
    c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p);
  }
  function finger(start,angles,lengths,radius,nail=false) {
    c.save();c.translate(...start);
    let r=radius;
    for(let i=0;i<angles.length;i++) {
      c.rotate(angles[i]);
      const len=lengths[i],next=r*(i===angles.length-1 ? .8:.9);
      c.beginPath();
      c.moveTo(0,-r);c.lineTo(len,-next);
      c.arc(len,0,next,-Math.PI/2,Math.PI/2);
      c.lineTo(0,r);c.arc(0,0,r,Math.PI/2,1.5*Math.PI);
      c.fillStyle=ramp(-r,2*r,'#8c4f40','#e99d72','#f7bb91','#a96653');
      c.fill();c.strokeStyle='#6c3a2c8c';c.lineWidth=.24;c.stroke();
      if(i>0) {
        c.beginPath(); c.moveTo(.4,-r*.76); c.quadraticCurveTo(-.45,0,.4,r*.69); c.stroke();
      }
      if(nail && i===angles.length-1) {
        c.beginPath(); c.ellipse(len*.84,0,len*.42,r*.62,0,0,Math.PI*2);
        c.fillStyle=ramp(-r,2*r,'#eb9d7d','#ffcfb5','#d58063');c.fill();c.stroke();
      }
      c.translate(len,0);r=next;
    }
    c.restore();
  }
  if(!front) {
    // Forearm, cuff and palm.
    shape('M26 30L48 7 133 55 101 90Z',ramp(8,73,'#324351','#0b1523','#1f3349'),'#07101e');
    shape('M27 26L49 7 65 13 37 45Z',ramp(9,34,'#52dfd0','#187f89','#062d3a'),'#081a2a');
    shape('M10 -3Q26 -6 49 11L48 22L34 37Q16 33 3 20Q-4 8 10 -3Z',
      ramp(-4,39,'#415367','#354153','#162234','#07101b'),'#081b26');
    for(let i=0;i<3;i++) {
      const start=[29-i*6,23-i*6];
      finger(start,[2.87+.25*i+t*.48,.95-t*.82,1.18-t*.98],[10+i*1.5,8+i,5.5+i*.53],4.1+i*.31);
    }
    finger([21,3],[Math.PI+.47+t*.55,-.94+t*.62,-.64+t*.51],[13.3,9.6,6.5],4.65,true);
  } else {
    c.rotate(-t*.51);
    // Thumb opposes the index finger; keep the release ring unobscured.
    finger([25,14],[Math.PI+.21-t*.46,.37-t*.54],[13.4,11.6],6.7,true);
    shape('M16 7Q28 4 40 15L43 20L34 30Q20 24 16 15Z',
      ramp(7,21,'#475467','#1c2e42','#07101b'),'#17202a');
    shape('M26 12L37 16L32 19L22 16Z','#64ede1','#143743');
  }
  c.restore();
}
function handBack(ctx,point) {drawGrip(ctx,point,0,false);}
function handFront(ctx,point) {drawGrip(ctx,point,0,true);}
function followThrough(ctx,shot,progress) {
  if(!shot.path||shot.cpuDart||!motionOK()||progress>.46) return;
  const p=shot.start.map((v,i)=>v-gripAxis[i]*35);
  const point={x:p[0]*depth/p[2],y:p[1]*depth/p[2]};
  drawGrip(ctx,point,progress/.46,false);
  drawGrip(ctx,point,progress/.46,true);
}
let spoken=null;
function localVoice() {
  return window.speechSynthesis?.getVoices()?.find(v=>v.localService && /^ja(?:-|_|$)/i.test(v.lang));
}
function quietCaller() {
  if(spoken) {
    speechSynthesis.cancel();
    spoken=null;
  }
}
function announce({h,won,award}) {
  if(!profile.voice||quiet||!kit.volume||paused()||!window.SpeechSynthesisUtterance) return;
  const voice=localVoice();
  const mix=window.AsobiRoom?.levels;
  const volume=mix?.muted ? 0 : kit.volume*(mix?.master??100)*(mix?.effects??100)/10000;
  if(!voice||volume<=0) return;
  const words=h.bust?'バースト':won?'チェックアウト':award==='TON 80'?'ワンハンドレッド、エイティー':
    h.n===25?(h.m===2?'ダブルブル':'ブル'):h.m===3?'トリプル、'+h.n:
    darts.length===3?darts.reduce((sum,h)=>sum+pointsOf(h),0)+'点':null;
  if(!words) return;
  quietCaller();
  const call=spoken=new SpeechSynthesisUtterance(words);
  call.voice=voice;
  call.lang=voice.lang;
  call.volume=clamp(volume,0,1);
  call.rate=1.12;
  call.onend=call.onerror=()=>{if(spoken===call)spoken=null;};
  speechSynthesis.speak(call);
}

// Place the original impact recordings at the side that was hit. A bounced
// point produces a second clipped tap through the same effects / mute bus.
let panPosition=0;
function locate(x) {
  panPosition=active()?clamp(x/170,-1,1)*.72:0;
}
function pan(context,gain,output) {
  if(panPosition && context.createStereoPanner) {
    const stereo=context.createStereoPanner();
    stereo.pan.value=panPosition;
    gain.connect(stereo);stereo.connect(output);
    return stereo;
  }
  gain.connect(output);
  return null;
}
// Feedback during checkout practice only. The cue runs exactly the same
// deterministic solver as a real release, including earlier darts.
function coach(c,p,speed) {
  if(rules.club!=='club-out'||speed<.45)return;
  const [vx,vy]=gesture?releaseSpeed(gesture.samples):[0,-speed];
  const shot=swipeFlight(hold(p),vx,vy,true);
  const [x,y]=shot.last.pos;
  if(Math.hypot(x,y)>195) return;
  c.save();
  c.translate(x,y);
  c.lineCap='round';
  for(const [style,width] of [['#041525',4],['#fffde5',1.75]]) {
    c.strokeStyle=style;c.lineWidth=width;
    c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.stroke();
    c.beginPath();
    for(let i=0;i<4;i++) {c.moveTo(4,0);c.lineTo(12,0);c.rotate(Math.PI/2);}
    c.stroke();
  }
  c.restore();
}

// A keyboard hold leaves the hand and its metal mesh perfectly stationary.
// Rasterize their visible bounds once at device resolution and keep only
// the power gauge and landing estimate live. The bitmap belongs to this
// keypress and is released with the host's charging object.
function presentGrip(c,p) {
  const mesh=fixed()?arcadeMesh:playerMesh;
  const draw=context=>{
    handBack(context,p);
    drawMesh(context,mesh,hold(p),gripAxis);
    handFront(context,p);
  };
  if(!charging || gesture || !c.getTransform) return draw(c);
  const m=c.getTransform();
  if(m.b||m.c||m.a<=0||m.d<=0) return draw(c);
  const width=c.canvas.width,height=c.canvas.height;
  const hand=active()&&profile.grip;
  let art=charging.art;
  if(!art || art.px!==p.x || art.py!==p.y || art.width!==width || art.height!==height ||
     art.mesh!==mesh || art.scale!==m.a) {
    const left=Math.max(0,Math.floor(m.e+m.a*(p.x-(hand&&profile.hand==='left'?535:164))));
    const top=Math.max(0,Math.floor(m.f+m.d*(p.y-159)));
    const right=Math.min(width,Math.ceil(m.e+m.a*(p.x+(hand&&profile.hand==='right'?535:164))));
    const bottom=Math.min(height,Math.ceil(m.f+m.d*(p.y+(hand?394:220))));
    if(right<=left || bottom<=top || (right-left)*(bottom-top)>1500000) return draw(c);
    const canvas=art?.canvas??document.createElement('canvas');
    canvas.width=right-left;canvas.height=bottom-top;
    const context=canvas.getContext('2d');
    if(!context)return draw(c);
    context.setTransform(m.a,0,0,m.d,m.e-left,m.f-top);
    draw(context);
    charging.art=art={canvas,left,top,width,height,mesh,scale:m.a,px:p.x,py:p.y};
  }
  c.save();c.resetTransform();c.drawImage(art.canvas,art.left,art.top);c.restore();
}
