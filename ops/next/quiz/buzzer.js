// Short switch, gate, buzzer and crash sounds. The existing volume buses and
// browser gesture requirements also apply inside the studio.
export function buzzer(off) {
  let audio,noise;
  const voices=new Set();
  function prime(){
    if(off())return;
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state!=='running')audio.resume().catch(()=>{});
    }catch{}
  }
  function voice(hz,to,seconds,amp,type,offset=0){
    if(!audio||audio.state!=='running'||off()||document.hidden||voices.size>10)return;
    const now=audio.currentTime+offset;
    const v=audio.createGain();
    v.gain.setValueAtTime(.0001,now);
    v.gain.exponentialRampToValueAtTime(amp,now+.007);
    v.gain.exponentialRampToValueAtTime(.0001,now+seconds);
    const output=window.AsobiRoom?.output(audio,'effects')||audio.destination;
    const filter=audio.createBiquadFilter();
    const source=type==='noise'?audio.createBufferSource():audio.createOscillator();
    if(type==='noise'){
      if(!noise){
        noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.55),audio.sampleRate);
        const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      }
      source.buffer=noise;
      filter.type='bandpass';filter.Q.value=2;
      filter.frequency.setValueAtTime(hz,now);
      filter.frequency.exponentialRampToValueAtTime(to,now+seconds);
    }else{
      filter.frequency.value=2900;source.type=type;
      source.frequency.setValueAtTime(hz,now);source.frequency.exponentialRampToValueAtTime(to,now+seconds);
    }
    source.connect(filter).connect(v).connect(output);
    source.onended=()=>{voices.delete(source);source.disconnect();v.disconnect();filter.disconnect();};
    voices.add(source);source.start(now);source.stop(now+seconds+.015);
  }
  function play(hit,fever){
    if(hit){
      voice(890,1310,.18,.065,'sine');voice(1778,1850,.28,.022,'triangle');
      if(fever)voice(1100,5200,.37,.13,'noise');
    }else{
      voice(180,48,.34,.09,'triangle');
      voice(1700,250,.47,.22,'noise',.08);
    }
  }
  return {play,prime,press(){prime();voice(420,205,.08,.055,'triangle');},
    close(){for(const n of voices)try{n.stop();}catch{}if(audio)audio.close().catch(()=>{});audio=noise=null;}};
}
