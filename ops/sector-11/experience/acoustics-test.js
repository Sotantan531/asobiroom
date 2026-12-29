// No real output or network. Render the actual sound sources and game graph
// into a pair of in-memory channels using Chromium's OfflineAudioContext.
import { stage, relative, listenerPoint } from '../../../sector-11/audio/stage.js';
import { samples, render } from '../../../sector-11/audio/foley.js';
import { rooms } from '../../../sector-11/audio/acoustics.js';
import { actors } from '../../../sector-11/audio/actors.js';
import { cues } from '../../../sector-11/audio/events.js';

const hz = 48000;
const rms = (signal, start=0, end=signal.length) => {
  let power = 0;
  for (let i = start; i < end; i++) power += signal[i] * signal[i];
  return Math.sqrt(power/(end-start));
};
const db = n => 20*Math.log10(Math.max(.00000001,n));
const maxAbs = signal => signal.reduce((max,n)=>Math.max(max,Math.abs(n)),0);
const require = (ok, message) => { if (!ok) throw new Error(message); };
const ear = {x:0,y:0,z:0,yaw:0,pitch:0,room:'nave',material:'stone'};

export async function inspect() {
  const bank = new Map();
  let bytes = 0;
  for (const name of [...samples,...Object.keys(rooms).map(r=>'ir-'+r)]) {
    const raw = render(name,hz);
    const buffer = new AudioBuffer({numberOfChannels:raw.channels.length,length:raw.channels[0].length,sampleRate:raw.rate});
    raw.channels.forEach((channel,i) => {
      require(maxAbs(channel) <= .82 && rms(channel)>1e-6, 'Bad PCM '+name);
      buffer.copyToChannel(channel,i);
      bytes += channel.byteLength;
    });
    bank.set(name,buffer);
  }
  const origin = listenerPoint(ear);
  require(relative(origin,{x:0,y:1.62,z:-6}).z === -6, 'Forward direction');
  require(relative(listenerPoint({...ear,yaw:Math.PI/2}),{x:6,y:1.62,z:0}).z === -6, 'Yaw');
  require(relative(listenerPoint({...ear,pitch:Math.PI/2}),{x:0,y:7.62,z:0}).z === -6, 'Pitch');
  require(relative(origin,{x:0,y:7.62,z:0}).y === 6 && relative(origin,{x:0,y:-4.38,z:0}).y === -6, 'Vertical position');

  async function mix(setup, {space='nave', occluded=false, time=1.1}={}) {
    const ctx = new OfflineAudioContext(2, Math.ceil(time*hz), hz);
    const field = stage(ctx,bank,()=>occluded);
    field.volume(.91);
    field.room(space);
    field.listen(ear,true);
    setup(field,ctx);
    const rendered = await ctx.startRendering();
    field.silence();
    return [rendered.getChannelData(0),rendered.getChannelData(1)];
  }
  function sample(x,y,z,occluded=false) {
    return mix(field => field.play('stone',.19,{
      point:{x,y:y+1.62,z}, cutoff:4550, radius:14, stone:true, roomSend:false,
    }),{occluded});
  }
  const right=await sample(3,0,0), left=await sample(-3,0,0), wall=await sample(-3,0,0,true);
  const rightDb=db(rms(right[1]))-db(rms(right[0]));
  const leftDb=db(rms(left[0]))-db(rms(left[1]));
  const occludedDb=db(rms(wall[0]))-db(rms(left[0]));
  require(rightDb>1 && leftDb>1, 'HRTF channel polarity ' + [rightDb,leftDb]);
  require(occludedDb < -5, 'wall filter ' + occludedDb);
  const above=await sample(0,3,-2), below=await sample(0,-3,-2);
  const difference = above[0].map((v,i)=>v-below[0][i]);
  const verticalDifference = rms(difference) / rms(above[0]);
  require(verticalDifference > .01,'HRTF elevation difference '+verticalDifference);

  const tails={};
  for (const space of Object.keys(rooms)) {
    const [signal] = await mix(f=>f.play('relic',.33),{space,time:2.3});
    tails[space] = Math.round(db(rms(signal,hz*.9,hz*1.4)));
  }
  require(tails.nave > tails.crypt && tails.crypt > tails.room, 'reverberation '+JSON.stringify(tails));

  const p = {x:0,y:0,z:-1};
  const s = {time:0,player:ear,fast:true,stamina:.1,escape:true,hunters:[],sites:[{type:'bell',x:5,y:2,z:0}]};
  const [climax] = await mix((f,ctx)=>{
    const fx=cues(f.play,p), motion=actors(ctx,f.play);
    fx.event('escape',p,s);
    fx.event('gate',{...p,bars:6,lock:'dial'},s);
    for (let i=0;i<3;i++) {
      const h={id:i,x:i-1,y:0,z:1,material:'stone',speed:2.4,frozen:false};
      s.hunters.push(h);
      motion.event('stoneFoot',h,s);
    }
    motion.event('step',ear,s);
    motion.update(s);
    f.listen(ear,true);
  },{time:4.8,space:'crypt'});
  require(maxAbs(climax)<.96,'sample clipping');
  const [silence]=await mix(f=>{
    f.play('rainR',.1,{loop:true});
    f.play('bell',.6,{delay:.19});
    f.silence();
  });
  require(maxAbs(silence)===0,'Stale voices');

  const [frozen]=await mix((f,ctx)=>{
    // Isolate the moving source. The listener breathes independently.
    const emitter = (name,...args) => {
      if (name !== 'breath' && name !== 'heartbeat') return f.play(name,...args);
    };
    const motion=actors(ctx,emitter), h={id:1,...p,material:'stone',speed:2.4,frozen:false};
    motion.update({...s,hunters:[h]});
    f.listen(ear,true);
    motion.event('freeze',h,s);
  }, {time:1.9,space:'room'});
  require(rms(frozen,1.2*hz)<.000001,'Moving sound after freeze');
  return {samples:samples.length, impulses:Object.keys(rooms).length, bytes,
    rightDb,leftDb,occludedDb, verticalDifference, tailsDb:tails, peak:maxAbs(climax)};
}
