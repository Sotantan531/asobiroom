// Short physical cues. Power, mute and hold are those of the existing mixer.
export function machineSound(ac,destination,air,kind,pan,spec){
  const t=ac.currentTime;
  const burst=(delay,length,start,end,amount,source=null,peak=.008)=>{
    const src=source?ac.createOscillator():ac.createBufferSource();
    const g=ac.createGain(),tone=ac.createBiquadFilter();
    const p=ac.createStereoPanner?.();
    if(p){
      p.pan.value=Math.min(.78,Math.max(-.78,pan));
      g.connect(p);p.connect(destination);
    }else g.connect(destination);
    if(source){
      src.type=source;
      src.frequency.setValueAtTime(start,t+delay);
      src.frequency.exponentialRampToValueAtTime(end,t+delay+length);
      src.connect(g);
    }else{
      src.buffer=air;src.loop=length>air.duration;
      tone.type='bandpass';
      tone.frequency.setValueAtTime(start,t+delay);
      tone.frequency.exponentialRampToValueAtTime(end,t+delay+length);
      tone.Q.value=.82;
      src.connect(tone);tone.connect(g);
    }
    g.gain.setValueAtTime(0,t+delay);
    g.gain.linearRampToValueAtTime(amount,t+delay+peak);
    g.gain.exponentialRampToValueAtTime(.0001,t+delay+length);
    src.onended=()=>{src.disconnect();tone.disconnect();g.disconnect();p?.disconnect()};
    src.start(t+delay);src.stop(t+delay+length+.01);
  };
  if(kind==='motor'){
    if(spec.wind)burst(.08,1.7,530+spec.wind*27,210,.1+spec.wind*.008,null,.6);
    if(spec.slide)burst(.25,1.17,244,92,.063,'triangle',.24);
    if(spec.ice)for(let i=0;i<5;i++)burst(.19*i,.19,3080+i*411,2370,.07);
    if(spec.quake)for(let i=0;i<6;i++){
      burst(.2+.19*i,.33,92-i*3,30,.08,'triangle');
      burst(.16+.19*i,.29,890-i*62,240,.11);
    }
  }else if(kind==='stop'){
    burst(0,.23,2640,530,.19);
    burst(.015,.2,216,78,.075,'triangle');
  }else if(kind==='blast'){
    burst(0,.9,3520,150,.54);
    burst(.02,.97,109,24,.35,'sine',.024);
    for(let i=0;i<7;i++)burst(.06+i*.045,.22,1100+i*307,680,.14);
  }else if(kind==='hit'){
    burst(0,.53,1620,174,.33);
    burst(.007,.47,106,38,.21,'sine');
    burst(.24,.34,1770,368,.12);
  }
}
