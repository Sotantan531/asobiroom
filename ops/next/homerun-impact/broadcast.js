// One decoded bank per game. The same audio clock and volume buses as
// the procedural voices are used for samples, reverb and looping stems.
const root=new URL('/dev/refresh/next/controls/homerun-impact/',location.href);
export function broadcast(ctx,music,fx,settings,fallback){
  const buffers=new Map(), voices=new Set(), beds=new Map();
  const levels={walkup:.205,terrace:.134};
  const offsets={walkup:0,terrace:0};
  let active=false,closed=false,section='waiting',failed=false;
  const pending=new AbortController();
  async function load(key){
    if(buffers.has(key))return;
    buffers.set(key,null);
    try{
      const res=await fetch(new URL(key+'-1.mp3',root),{signal:pending.signal,cache:'force-cache'});
      if(!res.ok)throw Error('Sound unavailable');
      const b=await ctx.decodeAudioData(await res.arrayBuffer());
      if(closed)return;
      buffers.set(key,b);
      if(key in levels)sync();
    }catch{
      if(key==='walkup'&&!closed){failed=true;fallback()}
    }
  }
  function target(key){
    if(key==='walkup'){
      if(section==='windup'||section==='pitch')return .066;
      if(section==='replay'||section==='studio')return .125;
      if(section==='flight')return .093;
      if(section==='result')return .32;
    }
    return levels[key];
  }
  function bed(key,on){
    const current=beds.get(key),now=ctx.currentTime;
    if(current&&!on){
      offsets[key]=(offsets[key]+now-current.start)%current.src.buffer.duration;
      current.gain.gain.setTargetAtTime(0,now,.009);
      current.src.stop(now+.055);
      beds.delete(key);
    }
    if(!on||current)return;
    const buffer=buffers.get(key);
    if(!buffer)return;
    const src=ctx.createBufferSource(),gain=ctx.createGain();
    src.loop=true;src.buffer=buffer;
    gain.gain.value=0;
    gain.gain.setTargetAtTime(target(key),now,.16);
    src.connect(gain).connect(key==='walkup'?music:fx);
    src.onended=()=>{src.disconnect();gain.disconnect()};
    src.start(now,offsets[key]);
    beds.set(key,{src,gain,start:now});
  }
  function sync(){
    const on=active&&!closed&&!settings.muted&&settings.volume>0&&!document.hidden;
    if(on){
      for(const key of ['barrel','pocket','glove','roar','terrace'])load(key);
      if(settings.music)load('walkup');
    }
    bed('walkup',on&&settings.music);
    bed('terrace',on);
    if(!on)for(const node of voices)node.stop();
  }
  function phase(name){
    section=name;
    const param=beds.get('walkup')?.gain.gain;
    if(!param)return;
    param.setTargetAtTime(target('walkup'),ctx.currentTime,name==='windup'?.055:.21);
  }
  function sample(key,volume,pan=0,rate=1,duration=Infinity,delay=0,offset=0){
    const buffer=buffers.get(key);
    if(!buffer||closed||voices.size>=14)return false;
    const src=ctx.createBufferSource(),env=ctx.createGain();
    const tap=pan&&ctx.createStereoPanner?ctx.createStereoPanner():null;
    const start=ctx.currentTime+delay,length=Math.min(buffer.duration/rate,duration);
    src.buffer=buffer;src.playbackRate.value=rate;
    env.gain.setValueAtTime(volume,start);
    if(length===duration){
      env.gain.setValueAtTime(volume,start+length*.42);
      env.gain.linearRampToValueAtTime(0,start+length);
    }
    src.connect(env);
    if(key==='walkup')env.connect(music);
    else if(tap){
      tap.pan.value=Math.max(-.9,Math.min(.9,pan));
      env.connect(tap).connect(fx);
    }else env.connect(fx);
    voices.add(src);
    src.onended=()=>{voices.delete(src);src.disconnect();env.disconnect();tap?.disconnect()};
    src.start(start,offset);src.stop(start+length);
    return true;
  }
  function cue(name,power,pan){
    const variance=.972+.056*Math.random();
    switch(name){
      case 'hit':{
        const rate=variance*(.82+.22*power);
        if(!sample('barrel',power*1.14,pan,rate))return false;
        sample('barrel',.135*power,-.58,rate*.92,.26,.076);
        sample('barrel',.072*power,.68,rate*.84,.3,.129);
        if(power>=.94)sample('roar',.19,0,1.07,1.55,.11);
        return true;
      }
      case 'mitt':case 'relay':
        return sample(name==='mitt'?'pocket':'glove',power*.87,pan,variance);
      case 'hr':
        return sample('roar',.91,0,variance);
      case 'strikeout':case 'hitScore':
        return sample('roar',name==='strikeout'?.37:.49,0,variance,2.1);
      case 'finish':
        if(power)sample('roar',.62,0,variance,3.4);
        return settings.music&&sample('walkup',.32,0,1,3.93,.08,5.7);
      default:return false;
    }
  }
  return {cue,phase,get fallback(){return failed},
    gate(on){active=on;sync()},
    reset(){active=false;sync();offsets.walkup=offsets.terrace=0;section='waiting'},
    dispose(){closed=true;pending.abort();sync();buffers.clear()}
  };
}
