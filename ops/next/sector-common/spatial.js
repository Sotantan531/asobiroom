// Procedural Foley. Every source is mono before its world-space HRTF node.
// No external files or requests. Stereo fallback uses front/back damping.
const tau=2*Math.PI;
function sample(context,type) {
  const duration=({hiss:2.5,breath:.93,hum:2,alarm:1.24,chase:1.13,pump:1.67,water:.78,
    heavy:.53,coin:.75,door:1.17,locker:.52,creak:1.81,whisper:1.71,knock:.63})[type]||.33;
  const sr=context.sampleRate,buffer=context.createBuffer(1,Math.ceil(sr*duration),sr);
  const values=buffer.getChannelData(0);
  let low=0,mid=0,prev=0;
  for(let i=0;i<values.length;i++){
    const t=i/sr,x=t/duration,s=t*tau;
    const white=Math.random()*2-1;
    low+=.041*(white-low);mid+=.23*(white-mid);
    const hiss=white-prev;
    prev=white;
    const e=(onset,decay)=>t<onset?0:Math.exp(-(t-onset)*decay);
    let y=0;
    switch(type) {
      case 'hum':
        y=.36*Math.sin(49*s)+.16*Math.sin(98*s)+.15*Math.sin(103*s)+.09*low;
        break;
      case 'breath':
      case 'hiss':
      case 'whisper':
        y=(mid-low+.13*white+.45*low)*Math.sin(Math.PI*x)**1.45;
        if(type==='whisper') y*=.82+.15*Math.sin(6*s)+.19*Math.cos(11*s);
        break;
      case 'heavy':
        y=(.72*low+.34*Math.sin((78-19*x)*s))*e(0,22)
          +(.26*mid+.13*Math.sin(128*s))*e(.094,15)
          +(.09*white+.045*Math.sin(1767*s))*e(.181,12);
        break;
      case 'knock':
        y=(.58*mid+.43*Math.sin(166*s)+.15*Math.cos(306*s))*(e(0,24)+.69*e(.179,27));
        break;
      case 'door':
      case 'creak':
        y=(low+.055*mid+.049*Math.sin((364+Math.sin(7*s)*2+18*x)*s))*Math.sin(Math.PI*x)
           +(.52*mid+.33*Math.sin(125*s))*(e(0,22)+e(duration*.88,31));
        break;
      case 'locker':
        y=.3*mid*e(0,10)+(.14*white+.11*Math.sin(454*s)+.29*Math.sin(128*s))*e(.19,27);
        break;
      case 'coin':
        y=(.18*white+.24*Math.sin(3378*s)+.16*Math.sin(2471*s))*(e(0,31)+.65*e(.201,38)+.43*e(.356,48)+.31*e(.433,45)+.22*e(.501,54));
        break;
      case 'alarm':
        y=(.19*Math.sin(693*s)+.11*Math.sin(1371*s)+.28*mid)*(e(0,8)+e(.36,9)+e(.73,11));
        break;
      case 'water':
        y=.24*Math.sin((850+2113*t)*s)*e(.016,37)+.2*mid*e(0,29)+.08*white*e(.108,37);
        break;
      case 'chase':
      case 'pump':
        y=(.26*Math.sin((type==='pump'?56+34*x:93-47*x)*s)+.84*low)*Math.sin(Math.PI*x)**.56+
          .27*mid*(e(0,13)+e(.24,13));
        break;
      case 'relay':case 'click':case 'throw':
        y=(.18*white+.49*mid+.18*Math.sin(960*s))*(e(0,82)+(type==='relay'?.91*e(.11,52):0));
        break;
      default:
        y=(.32*mid+.67*low+.24*Math.sin((138-58*x)*s))*e(0,27)+.28*mid*e(.071,31);
    }
    const edge=type==='hum'?1:Math.min(1,x*330,(1-x)*75);
    values[i]=Math.max(-.96,Math.min(.96,y*edge));
  }
  return buffer;
}
export function acoustics(volume=1) {
  let ctx,main,ambience,echo,source,muted=false;
  const active=new Set(), bank=new Map();
  const ears={x:0,y:1.57,z:0,yaw:0,pitch:0};
  function tone(kind) {
    if(!bank.has(kind)) bank.set(kind,sample(ctx,kind));
    return bank.get(kind);
  }
  function start(bed=true) {
    try {
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context || volume<=0) return;
      if(!ctx){
        ctx=new Context();
        main=ctx.createGain();
        main.gain.value=volume;
        main.connect(globalThis.AsobiRoom?.output?.(ctx,'effects')||ctx.destination);
        echo=ctx.createDelay(.2);echo.delayTime.value=.083;
        const reverb=ctx.createGain();reverb.gain.value=.19;
        const baffle=ctx.createBiquadFilter();baffle.frequency.value=1610;
        echo.connect(baffle).connect(reverb).connect(main);
        reverb.connect(echo);
        ambience=ctx.createGain();ambience.gain.value=.043;
        ambience.connect(main);
        if(bed){
          source=ctx.createBufferSource();source.buffer=tone('hum');source.loop=true;
          source.connect(ambience);source.start();
        }
      }
      ctx.resume().catch(()=>{});
    } catch { close(); }
  }
  function listen(p) {
    Object.assign(ears,p);
    if(!ctx) return;
    const l=ctx.listener;
    const x=Math.sin(ears.yaw)*Math.cos(ears.pitch),y=Math.sin(ears.pitch),z=-Math.cos(ears.yaw)*Math.cos(ears.pitch);
    if(l.positionX) {
      l.positionX.value=ears.x;l.positionY.value=ears.y;l.positionZ.value=ears.z;
      l.forwardX.value=x;l.forwardY.value=y;l.forwardZ.value=z;
    } else {
      l.setPosition(ears.x,ears.y,ears.z);l.setOrientation(x,y,z,0,1,0);
    }
  }
  function play(type,at=null,amount=.5,barrier=false,rate=1) {
    if(!ctx || muted || active.size>20 || ctx.state==='closed') return;
    const node=ctx.createBufferSource(),amp=ctx.createGain(),eq=ctx.createBiquadFilter();
    node.buffer=tone(type);
    node.playbackRate.value=rate;
    let panner;
    node.connect(eq).connect(amp);
    let volume=amount;
    eq.frequency.value=barrier?930:13500;
    if(at) {
      const dx=at.x-ears.x,dy=(at.y??.12)-ears.y,dz=at.z-ears.z;
      const d=Math.max(.1,Math.hypot(dx,dy,dz));
      const behind=dx*Math.sin(ears.yaw)-dz*Math.cos(ears.yaw)<0;
      eq.frequency.value=(barrier?1100:behind?5800:16700)/(1+d*.041);
      volume*=Math.max(.01,1-d/24)**.72*(barrier?.62:1);
      try {
        panner=ctx.createPanner();panner.panningModel='HRTF';panner.distanceModel='inverse';
        panner.refDistance=1.72;panner.rolloffFactor=.52;panner.maxDistance=25;
        if(panner.positionX) {
          panner.positionX.value=at.x;panner.positionY.value=at.y??.12;panner.positionZ.value=at.z;
        } else panner.setPosition(at.x,at.y??.12,at.z);
      } catch {
        panner=ctx.createStereoPanner?.();
        if(panner) panner.pan.value=(dx*Math.cos(ears.yaw)+dz*Math.sin(ears.yaw))/d;
        volume/=1+.19*d;
      }
    }
    amp.gain.value=volume;
    const out=panner?amp.connect(panner):amp;
    out.connect(main);out.connect(echo);
    active.add(node);
    node.onended=()=>{
      active.delete(node);
      node.disconnect();eq.disconnect();amp.disconnect();panner?.disconnect();
    };
    node.start();
  }
  function pause() {
    muted=true;
    if(ctx && ctx.state==='running') ctx.suspend().catch(()=>{});
  }
  function resume() {
    muted=false;
    if(ctx?.state==='suspended') ctx.resume().catch(()=>{});
  }
  function close() {
    for(const node of active) node.stop();
    active.clear();bank.clear();
    source?.stop();source=null;
    if(ctx && ctx.state!=='closed') ctx.close().catch(()=>{});
    ctx=null;muted=false;
  }
  return {start,play,listen,pause,resume,close};
}
