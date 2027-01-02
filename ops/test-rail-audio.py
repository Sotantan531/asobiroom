"""Chromium Web Audio regression. Serve repo root on loopback port 3022 first.

No renderer or device speakers needed. Run with --wav DIR for a local audition.
"""
import argparse
import base64
import json
import math
from pathlib import Path
import wave

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--wav', type=Path)
parser.add_argument('--opening', type=Path, help='Export the first 14 seconds from departure as stereo WAV')
parser.add_argument('--dive', type=Path, help='Export the fourth practice dive as 9 seconds of stereo WAV')
parser.add_argument('--bridge', type=Path, help='Export the fifth right-turn win and loss to a folder')
parser.add_argument('--gameover', type=Path, help='Export right-turn lava, river and dungeon losses up to the results screen')
parser.add_argument('--port', type=int, default=3022)
parser.add_argument('--preview', action='store_true', help='Test the unpacked private DEV build at /dev/treasure-rail/')
parser.add_argument('--route', default='LRLRL', help='Five correct sides. Use C to include the third lane.')
args = parser.parse_args()
if len(args.route) != 5 or set(args.route) - set('LCR'):
    parser.error('--route requires five letters, each L, C or R')
base = f'http://127.0.0.1:{args.port}/' + ('dev/' if args.preview else '') + 'treasure-rail/'
shell = '''<!doctype html><html><head><link rel="icon" href="data:,"></head>
<body><script src="../asobi-runtime.js"></script></body></html>'''

if args.preview:
    shell = shell.replace('../asobi-runtime.js', './asobi-runtime.js')

# Exercise the real shared mixer in an isolated page. The eight
# recordings must decode only once even when several input gestures unlock it.
start = '''async () => {
  const {createAudio} = await import('./audio.js')
  const {Journey,legs,tuning,launchTime,contactTime,boardTime} = await import('./ride.mjs')
  const {lens,routeFrame} = await import('./course.js')
  const {PerspectiveCamera} = await import(preview?'./vendor/three.module.min.js':'../billiards/vendor/three.module.min.js')
  window.game = {createAudio,Journey,legs,tuning,launchTime,contactTime,boardTime,lens,routeFrame,PerspectiveCamera}
  const decode = OfflineAudioContext.prototype.decodeAudioData
  window.clips = []
  OfflineAudioContext.prototype.decodeAudioData = async function(bytes) {
    const result = await decode.call(this,bytes)
    if (Math.abs(result.duration - 4.4)<.1) window.wheelBuffer=result
    if (Math.abs(result.duration - (preview?10.04:3.5))<.05) window.rollBuffer=result
    if (Math.abs(result.duration - 2.6)<.05) window.jingleBuffer=result
    clips.push(result.duration)
    return result
  }
  // Observe the actual wheel source and gain automation without replacing
  // the buffer, changing its connections or muting the rest of the mix.
  const connect=AudioBufferSourceNode.prototype.connect
  const start=AudioBufferSourceNode.prototype.start
  const stop=AudioBufferSourceNode.prototype.stop
  const gains=new WeakMap()
  const shots=new WeakMap()
  AudioBufferSourceNode.prototype.connect=function(target,...args) {
    if(target instanceof GainNode) gains.set(this,target.gain)
    return connect.call(this,target,...args)
  }
  AudioBufferSourceNode.prototype.start=function(when=0,offset=0,duration) {
    if(window.openingLoops && this.loop) {
      openingLoops.set(offset,this)
      this.addEventListener('ended',()=>openingLoops.delete(offset))
    }
    if(window.eventsPlayed) {
      const buf=this.buffer
      const quiz=buf?.sampleRate===24000 && buf.numberOfChannels===1 && [1.48,1.34,.79].includes(buf.duration)
      eventsPlayed.push({when,offset,speed:this.playbackRate.value,loop:this.loop,duration:buf?.duration,quiz:quiz&&buf})
    }
    if(this.buffer?.numberOfChannels===1 && this.buffer.sampleRate===24000 &&
       [15360,12000].includes(this.buffer.length)) {
      const shot={when,offset,duration,kind:this.buffer.length===15360?'chime':'buzz',buffer:this.buffer}
      countShots.push(shot)
      shots.set(this,shot)
    }
    if(Math.abs(this.buffer?.duration-6.8)<.05) {
      const shot={when,offset,duration,speed:this.playbackRate.value}
      drops.push(shot)
      shots.set(this,shot)
    }
    if(this.buffer && this.buffer===window.jingleBuffer) {
      if(this.loop) throw Error('Game over should play once')
      const cue={when,offset,buffer:this.buffer}
      jingles.push(cue)
      shots.set(this,cue)
    }
    if(this.buffer?.sampleRate===18000) {
      const shot={when,offset,buffer:this.buffer}
      endingShots.push(shot)
      shots.set(this,shot)
    }
    if(window.musicSources && this.buffer?.duration>50) {
      if(!this.loop || (preview ? this.loopEnd-this.loopStart<11 || this.loopEnd>this.buffer.duration ||
          offset>this.loopStart : this.loopEnd-this.loopStart!==12 || offset!==this.loopStart))
        throw Error('Incorrect stage loop or pickup')
      const cue={source:this,gain:gains.get(this),when,offset}
      musicSources.push(cue)
      shots.set(this,cue)
    }
    if(this.buffer && this.buffer===window.wheelBuffer) {
      const shot={when,offset,playback:this.playbackRate.value,gain:gains.get(this),levels:[]}
      wheelShots.push(shot)
      shots.set(this,shot)
    }
    if(this.buffer && this.buffer===window.rollBuffer) {
      if(this.loop || this.playbackRate.value!==1) throw Error('Closing cue must play once at normal speed')
      const shot={when,offset}
      rollShots.push(shot)
      shots.set(this,shot)
    }
    return start.apply(this,arguments)
  }
  AudioBufferSourceNode.prototype.stop=function(when=0) {
    if(shots.has(this)) shots.get(this).end=when
    return stop.apply(this,arguments)
  }
  window.endingShots=[]
  window.countShots=[]
  window.drops=[]
  window.jingles=[]
  window.wheelShots=[]
  window.rollShots=[]
  window.musicSources=[]
  const Native = AudioContext
  window.AudioContext = class extends Native {
    constructor(opts) { super(opts); window.engine = this }
  }
  window.sound = createAudio()
  await Promise.resolve()
  sound.unlock()
  sound.unlock()
}'''

lifecycle = '''async () => {
  sound.update({phase:'HOME',stage:0,age:0,remaining:0,speed:0})
  const changes = []
  async function wait(state) {
    for(let i=0; i<100 && engine.state!==state; i++) await new Promise(r=>setTimeout(r,20))
    if (engine.state!==state) throw Error(engine.state+' instead of '+state)
    changes.push(state)
  }
  await wait('running')
  // Pause on the approach, after the entry is scheduled but before it is
  // audible. Returning to the title must cancel this pending start.
  sound.update({phase:'SUSPENSE',stage:0,age:.05,remaining:0,speed:22.5,side:-1,d:game.legs[0].fork-21})
  if(musicSources.length!==1 || !(musicSources[0].end>engine.currentTime+5))
    throw Error('Missing scheduled musical ending')
  if(rollShots.length!==1 || !(rollShots[0].when>engine.currentTime+1))
    throw Error('Missing scheduled drum roll')
  AsobiRoom.pause()
  await wait('suspended')
  const pausedAt=engine.currentTime
  await new Promise(resolve=>setTimeout(resolve,40))
  if (engine.currentTime!==pausedAt) throw Error('Wheel clock advanced while paused')
  AsobiRoom.resume()
  await wait('running')
  sound.update({phase:'HOME',stage:0,age:0,remaining:0,speed:0})
  if (!(musicSources[0].end<engine.currentTime+.05)) throw Error('Scheduled music survived the return to title')
  if (!(rollShots[0].end<rollShots[0].when)) throw Error('Abandoned drum roll was not cancelled')
  if (wheelShots.length!==1 || !(wheelShots[0].end<wheelShots[0].when))
    throw Error('Scheduled wheel sound survived the return to title')
  sound.update({phase:'WRONG',age:.06,stage:4,speed:4.5})
  const scheduled=endingShots.find(e=>Math.abs(e.buffer.duration-2.6)<.0001)
  if(jingles.length!==1 || Math.abs(jingles[0].when-scheduled?.when)>.001)
    throw Error('Missing scheduled jingle')
  if(!scheduled || scheduled.when<engine.currentTime+1) throw Error('Missing scheduled title')
  AsobiRoom.pause()
  await wait('suspended')
  const stopped=engine.currentTime
  await new Promise(resolve=>setTimeout(resolve,40))
  if(stopped!==engine.currentTime) throw Error('Ending advanced during pause')
  AsobiRoom.resume()
  await wait('running')
  sound.update({phase:'HOME',stage:0,age:0,remaining:0,speed:0})
  if(!(jingles[0].end<jingles[0].when)) throw Error('Jingle survived the return to title')
  if(!(scheduled.end<scheduled.when)) throw Error('Abandoned ending was not cancelled')
  if(drops.length!==2 || drops.some(d=>!(d.end<d.when))) throw Error('Scheduled fall survived return to title')
  dispatchEvent(new Event('blur'))
  await wait('suspended')
  AsobiRoom.pause()
  dispatchEvent(new Event('focus'))
  await wait('suspended')
  AsobiRoom.resume()
  await wait('running')
  // A late unlock in the warning window joins the first pulse mid-wave.
  // Neither a pause nor repeated UI redraws should schedule it twice.
  const grace={phase:'ANSWERING',stage:0,age:7.55,remaining:0,buzzerAge:.05,
               speed:22.5,d:game.legs[0].ask+7.55*22.5}
  sound.update(grace)
  if(countShots.length!==3 || countShots.some(c=>c.kind!=='buzz') ||
     Math.abs(countShots[0].offset-.05)>.0001) throw Error('Late buzzer replayed the countdown')
  AsobiRoom.pause()
  await wait('suspended')
  const atBuzz=engine.currentTime
  await new Promise(resolve=>setTimeout(resolve,50))
  if(engine.currentTime!==atBuzz) throw Error('Buzzer advanced during pause')
  AsobiRoom.resume()
  await wait('running')
  sound.update(grace)
  sound.update({phase:'HOME',stage:0,age:0,remaining:0,speed:0})
  if(countShots.length!==3 || countShots.some(c=>!(c.end<=engine.currentTime+.013)))
    throw Error('Warning duplicated or survived returning to the title')
  // Restore sound in the half-second of silence between pulses. The next
  // alarm keeps its original deadline, and choosing here cancels it.
  for (const elapsed of [.75,1.75]) {
    const begin=countShots.length
    const frame={...grace,age:7.5+elapsed,buzzerAge:elapsed}
    const before=engine.currentTime
    sound.update(frame)
    const after=engine.currentTime
    const pending=countShots.slice(begin)
    if(pending.length!==3-Math.ceil(elapsed) || pending.some((s,i)=>
        s.kind!=='buzz'||s.offset!==0||s.when<before+.25+i-.0001||s.when>after+.25+i+.0001))
      throw Error('Sound unlocked between warnings lost its place')
    sound.update({...frame,phase:'ANSWER_LOCKED',side:1,age:0})
    if(pending.some(s=>!(s.end<s.when))) throw Error('Pending warning played after a choice')
  }
  // The display can get ahead of the output clock by a few frames. Join
  // the final 120 ms of the curve, then render the straight immediately.
  // Its visual transition must not truncate the scheduled gain envelope.
  const turn={phase:'SUSPENSE',stage:0,age:4.38,remaining:0,speed:22.5,side:1,d:game.legs[0].straight-2.7}
  const prior=wheelShots.length
  sound.update(turn)
  const tail=wheelShots[prior]
  if(!tail || Math.abs(tail.end-tail.when-.12)>.0001) throw Error('Missing curve release')
  const exit=tail.end
  sound.update({...turn,age:4.51,d:game.legs[0].straight+.225})
  if(tail.end!==exit || wheelShots.length!==prior+1)
    throw Error('Visual exit cut the scheduled wheel fade short')
  sound.dispose()
  await wait('closed')
  return {changes,clips}
}'''

# A cold cache must not move the last beat. Use the decoded in-game tracks
# in a separate clock so that the late start and exit are sample-testable.
late_score = '''async () => {
  const {scorePlayer}=await import('./score.js')
  const tune=musicSources[0].source.buffer
  const frame=age=>({phase:'SUSPENSE',stage:1,age,side:1})
  const results=[]
  for(const mode of ['join','too-late','missing','leave']) {
    const ctx=new OfflineAudioContext(2,32000*7,32000)
    const play=scorePlayer(ctx,ctx.destination)
    const before=rollShots.length
    play(frame(0),tune,.58,mode==='leave'?rollBuffer:null)
    const cue=musicSources.at(-1)
    const stop=cue.end
    const paused=ctx.suspend(mode==='too-late'?5.15:3.5)
    const done=ctx.startRendering()
    await paused
    const now=ctx.currentTime
    const next=mode==='leave'?{phase:'HOME'}:frame(now)
    for(let i=0;i<2;i++) play(next,tune,.58,mode==='missing'?null:rollBuffer)
    await ctx.resume()
    const data=(await done).getChannelData(0)
    const drums=rollShots.slice(before)
    if(drums.length!==Number(mode==='leave'||mode==='join'))
      throw Error('Unexpected late drum count '+mode)
    const tail=preview?9.22:3.245
    if(mode==='join' && (drums[0].offset<1 || drums[0].when!==now ||
        Math.abs(now-drums[0].offset+tail-stop)>(preview ? .095 : 1/32000)))
      throw Error('Late roll played from the beginning')
    if(mode==='leave' ? !(cue.end<=now+.041) : cue.end!==stop)
      throw Error('Score stopped at the wrong time '+mode)
    if(drums.some(d=>d.end!==cue.end) ||
       data.subarray(Math.ceil((cue.end+.002)*32000)).some(x=>x!==0) ||
       !data.subarray(Math.floor((cue.end-.32)*32000)).some(x=>Math.abs(x)>.015))
      throw Error('Missing accent or trailing audio '+mode)
    results.push([mode,cue.end])
  }
  if(preview) {
    // The cold download may finish after the planned crossfade. Exercise
    // the first two movements without a pre-loop pickup on a real decoder.
    for(const stage of [0,1]) {
      const ctx=new OfflineAudioContext(2,32000*3,32000)
      const play=scorePlayer(ctx,ctx.destination)
      const before=rollShots.length
      const late={...frame(4.35),stage}
      play(late,null,.58,rollBuffer)
      play(late,tune,.58,rollBuffer)
      play(late,tune,.58,rollBuffer)
      const data=(await ctx.startRendering()).getChannelData(0)
      const [close]=rollShots.slice(before)
      if(rollShots.length!==before+1 || !close || close.when!==0 || close.offset<7 ||
        !(close.end>=1.309 && close.end<=1.501) || close.end!==musicSources.at(-1).end ||
        !data.subarray(3200,38000).some(x=>Math.abs(x)>.08) ||
        data.subarray(49000).some(x=>x!==0))
        throw Error('A delayed main cue missed the verdict in movement '+stage)
      results.push(['cold '+stage,close.end])
    }
  }
  return results
}'''

# Suspend the offline renderer roughly 20 times per second. Each step drives
# the game's actual audio callbacks and envelopes, including scheduled echoes.
prepare = '''async ({mode,duration}) => {
  // Reproduce identical wheel noise, so an early giveaway can be detected
  // sample by sample even when the selected side is the same.
  let seed=79
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  window.clips = []
  window.drops=[]
  window.wheelBuffer=null
  window.endingShots=[]
  window.countShots=[]
  window.jingles=[]
  window.wheelShots=[]
  window.rollShots=[]
  window.openingLoops=mode==='opening'?new Map():null
  window.eventsPlayed=[]
  window.musicSources=[]
  window.rate = 32000
  window.AudioContext = class extends OfflineAudioContext {
    constructor() {
      super(2, rate * duration, rate)
      window.engine=this
    }
    resume() { return Promise.resolve() }
  }
  AsobiRoom.setVolume('muted',mode==='mute'||mode==='mute-loss')
  AsobiRoom.setVolume('music',mode==='zero'||mode==='effects-only'?0:100)
  AsobiRoom.setVolume('effects',['zero','music-only','score'].includes(mode)?0:100)
  window.sound = game.createAudio()
  if(mode!=='late-loss') await Promise.resolve()
  sound.unlock()
}'''

mix = '''async ({mode,route}) => {
  const timeline = []
  let rejectTest
  const failure=new Promise((_, reject)=>{rejectTest=reject})
  const {Journey,lens,routeFrame,PerspectiveCamera,tuning,legs}=game
  const camera=lens(new PerspectiveCamera(59,16/9,.063,166))
  const winter=mode==='clear'||mode==='ice-loss'
  const losing=mode==='loss'||mode==='ice-loss'
  const cliff=mode==='underwater'||mode==='drop'
  const bridge=['win','lose','bridge-timeout'].includes(mode)
  const lava=['lava','mute-loss','late-loss','music-only','effects-only'].includes(mode)
  const triple=route.includes('C') && ['score','clear','loss','ice-loss','rapid','timeout'].includes(mode)
  const choice=i=>cliff||bridge||lava?1:triple&&route[i]==='C'?2:route[i]==='L'?-1:1
  const journey = new Journey(undefined,i=>({
    right:(mode==='drop'||mode==='lose'||lava?-1:1)*choice(i),
    options:triple?['L','C','R']:['L','R']
  }))
  let lost=0, last='', repeats=0
  let ticks=0, previousSecond=0
  const switches=[]
  const opening=[]
  const music=[]
  function advance() {
    const {currentTime:time}=engine
    if (((mode==='opening'||time>1) && journey.phase==='HOME') || (losing && journey.phase==='RESULT' && lost<5)) {
      journey.start(time*1000,losing?lost++:cliff?3:bridge?4:0,cliff||bridge||lava,winter,triple)
      if(lava) journey.next(time*1000)
    }
    if(mode==='skip' && journey.phase==='INTRO' && time>2) journey.next(time*1000)
    journey.tick(time*1000)
    // Exercise all five countdown tones in both full routes, but answer on
    // the very first frame in rapid mode. Like game.js, drive the sound from
    // the new phase, without an extra "switch" event on the input itself.
    const wait=mode==='score'?[.35,7.44,7.6,8.65,9.8][journey.stage]:
      mode==='clear'||losing?6.2:mode==='rapid'?0:.3
    if (journey.phase==='ANSWERING' && !['timeout','bridge-timeout','opening','skip'].includes(mode) && time*1000-journey.since>=wait*1000) {
      const correct=choice(journey.stage)
      const answer=losing?(triple?(correct===2?-1:2):-correct):correct
      if(!journey.select(answer,time*1000) || journey.phase!=='ANSWER_LOCKED')
        throw Error('First input did not commit')
    }
    if (mode==='rapid' && journey.round?.locked) {
      const first=choice(journey.stage)
      if(journey.select(++repeats%2?-first:first,time*1000) || journey.round.side!==first)
        throw Error('A later input replaced the committed answer')
    }
    const frame=journey.frame(time*1000)
    routeFrame(frame.routes,frame.triple)
    camera(frame,false)
    const second=Math.ceil(frame.remaining/tuning.beat)
    if(second && second!==previousSecond) ticks++
    previousSecond=second
    if(frame.phase==='ANSWERING' && (frame.curve>1e-4 || Math.abs(frame.speed-tuning.rolling)>1e-8))
      throw Error('Unexpected bend or speed during countdown')
    const {fork,straight}=legs[frame.stage]
    const turning=frame.phase==='SUSPENSE' && Math.abs(frame.side)===1 && frame.d>fork && frame.d<straight
    if(!turning && frame.bank) throw Error('Bank outside the switch')
    if(frame.phase==='SUSPENSE' && frame.d>=fork && switches.at(-1)?.stage!==frame.stage) {
      switches.push({time,side:frame.side,stage:frame.stage})
    }
    // Simulate a rendering stall straddling the start of the turn, once
    // with a frame on the approach and once without any advance notice.
    const stalled=frame.phase==='SUSPENSE' && frame.age<1.7 &&
      (mode==='late' || (mode==='sparse' && frame.age>.3))
    const lateTitle=mode==='late-loss' && frame.phase==='WRONG' && frame.age<3.89
    if(!stalled && !lateTitle) sound.update(frame)
    const current=musicSources.at(-1)
    if(current && current.source.playbackRate.value!==1) throw Error('BGM speed changed')
    if(current && !['WRONG','RESULT','FINISH'].includes(frame.phase) && time-current.when>.2 && (current.end===undefined||time<current.end)) {
      if(!(current.gain.value>0)) throw Error('BGM dropped out at '+time)
      if(bridge && ['ANSWERING','SUSPENSE','CROSSING','ARRIVAL'].includes(frame.phase))
        music.push({phase:frame.phase,age:frame.age,gain:current.gain.value,speed:frame.speed})
    }
    if(mode==='opening' && time>=[1.78,2.8,4.4,7.3,11.3][opening.length]) {
      // Inspect the actual wheel-clatter source at its offset in cavern.mp3.
      opening.push({time,speed:frame.speed,clatter:openingLoops.get(.13)?.playbackRate.value,
                    birds:openingLoops.has(1.1),lava:openingLoops.has(3.24)})
    }
    const shot=wheelShots.at(-1)
    if(shot && time>=shot.when && time<shot.end) shot.levels.push([time-shot.when,shot.gain.value])
    if(frame.phase!==last) {
      timeline.push({phase:frame.phase,stage:frame.stage,time,onset:time-frame.age})
      last=frame.phase
    }
    const next=time+(mode==='opening'||cliff||bridge||lava ? .015 : .05)
    if(next<engine.length/engine.sampleRate-.01) {
      engine.suspend(next).then(()=>{
        advance()
        return OfflineAudioContext.prototype.resume.call(engine)
      }).catch(rejectTest)
    }
  }
  advance()
  window.output=await Promise.race([engine.startRendering(),failure])
  sound.dispose()
  // Inspect the actual scheduled source nodes including silent holds,
  // last-second answers, timeouts and immediate restarts on the stamp.
  // The first frame can be late. Compare source time minus offset against
  // the exact digit boundary and check that locking cancels future tones.
  const prompts=timeline.filter(x=>x.phase==='ANSWERING')
  if(countShots.length!==prompts.length*8) throw Error('Extra or missing countdown sound '+countShots.length)
  function meter(b) {
    const samples=b.getChannelData(0)
    return function level(ms,hz) {
      const start=Math.round(ms*b.sampleRate/1000)
      const span=Math.round(.038*b.sampleRate)
      let x=0,y=0
      for(let i=0;i<span;i++) {
        const phase=2*Math.PI*hz*i/b.sampleRate
        x+=samples[start+i]*Math.cos(phase)
        y+=samples[start+i]*Math.sin(phase)
      }
      return 2*Math.hypot(x,y)/span
    }
  }
  if(mode==='timeout') {
    // Measure the third partial of each electronic pip in the real buffer.
    // The delayed reflections must be much quieter than the second pip.
    const level=meter(countShots[0].buffer)
    if(level(15,2364)<.08 || level(15,1737)>.01 ||
       level(95,1737)<.08 || level(95,2364)>.03 ||
       level(258,1737)<.02 || level(258,1737)>.055 ||
       level(420,1737)>.025 || level(580,1737)>.008)
      throw Error('Countdown attack, reply or reflection changed')
  }
  for (const [i,request] of prompts.entries()) {
    const lock=timeline.find(x=>x.phase==='ANSWER_LOCKED' && x.time>request.time)
    for(const [n,at] of [0,1.5,3,4.5,6,7.5,8.5,9.5].entries()) {
      const cue=countShots[8*i+n]
      const expected=request.onset+at
      if(cue.kind!==(n<5?'chime':'buzz') || Math.abs(cue.when-cue.offset-expected)>1/rate ||
          Math.abs(cue.duration+cue.offset-(n<5 ? .64 : .5))>1/rate)
        throw Error('Off-beat cue '+JSON.stringify({cue,expected,mode}))
      if(lock && cue.when>=lock.time && cue.end!==lock.time)
        throw Error('Cue not canceled at lock '+JSON.stringify({cue,lock,mode}))
      if(lock && cue.when<lock.time && cue.when+cue.duration>lock.time+.013 &&
          !(cue.end>=lock.time && cue.end<=lock.time+.013))
        throw Error('Cue ringing past lock '+JSON.stringify({cue,lock,mode}))
    }
  }
  const entrances=preview?[6.8637,29.4237,51.9597,63.9517,81.0677]:[48,0,12,24,36]
  const requests=timeline.filter((p,i)=>p.phase==='INTRO' ||
    (p.phase==='RUNNING' && (!['TRANSITION','INTRO'].includes(timeline[i-1]?.phase) ||
      (preview && mode==='skip'))) ||
    (p.phase==='CORRECT' && p.stage<4))
  if(musicSources.length!==requests.length)
    throw Error('Unexpected BGM count '+musicSources.length+' vs '+JSON.stringify(requests))
  const score=musicSources.map(({when,offset,end,source},i)=>{
    const req=requests[i]
    const part=req.stage+Number(req.phase==='CORRECT')
    const intro=preview && req.phase==='INTRO'
    if(offset!==(intro?0:entrances[part]) || Math.abs(when-(intro?req.onset+3.106:req.time))>1/rate ||
        source.playbackRate.value!==1 || source.buffer!==musicSources[0].source.buffer)
      throw Error('Wrong movement, clock or recording '+JSON.stringify({req,when,offset,mode}))
    if(preview && (source.loopStart!==[6.8637,29.4237,52.6577,69.6877,86.6747][part] ||
        source.loopEnd!==[29.4237,51.9597,63.9517,81.0677,97.9947][part]))
      throw Error('A question can run into its neighbour')
    if(intro && mode==='skip' && !(end<when && end===requests[1].time))
      throw Error('A skipped drop survived its cancellation')
    const hold=timeline.find(p=>p.phase==='SUSPENSE' && p.stage===part && p.time>when)
    const verdict=hold && hold.onset+tuning.suspense+(part===4?tuning.crossing:0)
    const gap=hold && verdict-end
    let hit
    if(hold && preview) {
      const roll=rollShots[i]
      const seek=[5.82,5.12,4.42,3.71,.17][part]-.095
      if(!roll || Math.abs(roll.offset-seek)>1/rate || end!==roll.end)
        throw Error('Incorrect build-up '+JSON.stringify({roll,part,mode,end}))
      hit=roll.when+8.68-roll.offset
      const anchor=when-offset+source.loopStart+.074
      const length=source.loopEnd-source.loopStart
      const beat=length/Math.round(length/.353)
      const pulse=(roll.when+.095-anchor)/beat
      if(!(gap>=.149 && gap<=.341 && end-hit>.44 && end-hit<.64) ||
         Math.abs(pulse-Math.round(pulse))>.00001)
        throw Error('Missed pulse, tail or silence '+JSON.stringify({roll,part,when,end,hit,pulse,gap,mode}))
    } else if(hold) {
      const roll=rollShots[i]
      const pulse=(end-when-.022-.22)/.1875
      if(!(gap>=.159 && gap<=.348) || Math.abs(pulse-Math.round(pulse))>.00001)
        throw Error('Missed last pulse or no breathing room '+JSON.stringify({part,when,end,gap,mode}))
      if(!roll || roll.offset!==0 || roll.end!==end || Math.abs(end-roll.when-3.245)>1/rate)
        throw Error('Drums out of sync '+JSON.stringify({part,when,end,roll,mode}))
    }
    return {part,when,offset,end,hit,gap}
  })
  if(rollShots.length!==score.filter(s=>s.gap!=null).length)
    throw Error('Duplicate or unexpected drum roll')
  const victories=eventsPlayed.filter(e=>!e.loop&&e.offset===17.92)
  if(timeline.some(p=>p.stage===4 && ['CORRECT','TRANSITION'].includes(p.phase)))
    throw Error('The final must not play the quiz bell or explanation')
  const vault=timeline.find(p=>p.phase==='VAULT')
  if(victories.length!==Number(!!vault) ||
     (vault && Math.abs(victories[0].when-vault.time)>1/rate))
    throw Error('Victory must start with the vault doors')
  const peaks=[]
  const peak=(start,end)=>{
    let p=0
    for(let channel=0;channel<2;channel++) {
      const samples=output.getChannelData(channel)
      for(let i=Math.round(start*rate);i<Math.round(end*rate);i++) p=Math.max(p,Math.abs(samples[i]))
    }
    return p
  }
  if(mode==='music-only'){
    const {when,end}=score[0]
    const wrong=timeline.find(p=>p.phase==='WRONG').onset
    if(peak(when+.05,end-.4)<.07 || peak(end-.22,end-.12)<.035 || peak(end+.012,wrong+.14)>.00001)
      throw Error('Missing accent or BGM bleed at the verdict')
  }
  if(mode==='score'){
    // Meter the actual stereo output with only the music bus enabled.
    // Include the whole dive and the last metres across the bridge.
    function energy(a,b) {
      const l=output.getChannelData(0),r=output.getChannelData(1)
      let sum=0
      for(let i=Math.round(a*rate);i<Math.round(b*rate);i++) sum+=l[i]*l[i]+r[i]*r[i]
      return sum/(b-a)
    }
    // A first difference weights higher frequencies. Normalize to the
    // signal energy so simply fading the track can't pass this check.
    function brightness(a,b) {
      let sum=0
      for(const c of [0,1]) {
        const samples=output.getChannelData(c)
        for(let i=Math.round(a*rate);i<Math.round(b*rate);i++)
          sum+=(samples[i]-samples[i-1])**2
      }
      return sum/((b-a)*energy(a,b))
    }
    for(const {part,when,end,hit:recorded} of score){
      const stamp=timeline.find(p=>p.phase===(part===4?'VAULT':'CORRECT') && p.stage===part)
      if(!stamp || peak(when+.05,when+.9)<.04 || peak(end-.22,end-.12)<.018 ||
          peak(end+.012,stamp.time-.002)>.00001 || peak(stamp.time,stamp.time+.6)<.04)
        throw Error('Missing phrase, accent, silence or restart '+JSON.stringify({part,when,end,stamp}))
      const hit=recorded??end-.22
      const opening=energy(hit-3,hit-1.5)
      const finish=energy(hit-.75,hit+.125)
      if(!(finish>opening*1.6 && energy(hit,hit+.125)>opening*1.6))
        throw Error('Weak crescendo or accent '+JSON.stringify({part,opening,finish}))
      if(preview) {
        if(!(energy(hit+.32,end)<.35*energy(hit,hit+.12)))
          throw Error('Missing room decay at '+part)
      } else if(!(brightness(hit+.055,hit+.18)<.32*brightness(hit-.75,hit-.375)))
        throw Error('Cymbal wash was not pulled back on the last hit of part '+part)
    }
  }
  for(const {phase,time,stage,onset} of timeline) {
    if(phase==='CORRECT'||phase==='VAULT'||phase==='WRONG') {
      // A failed fourth ice dive has already hit the surface once. The
      // camera comes up quietly. Its next accent belongs to the letters.
      const mark=winter && stage===3 && phase==='WRONG' ? onset+tuning.gameOver : time
      peaks.push([peak(mark-.12,mark),peak(mark,mark+.7)])
    }
  }
  const turns=switches.map(({time,side})=>({time,side,peak:peak(time,time+.35)}))
  // New arrivals must be silent on the wrong path. Compare sample launch
  // times (including any offset for a late frame) to the simulation clock.
  for (const [duration,stage,phase,delay] of [
    [.91,3,'RESCUE',winter?.037:tuning.rockHit], [1.27,4,'VAULT',2.96], [1.89,4,'FINISH',0],
  ]) {
    const markers=timeline.filter(p=>p.phase===phase && p.stage===stage)
    const clips=eventsPlayed.filter(e=>!e.loop && Math.abs(e.duration-duration)<.0001)
    if (clips.length!==markers.length || clips.some((e,i)=>
      Math.abs(e.when-e.offset/e.speed-markers[i].onset-delay)>.001))
      throw Error('Unexpected treasure cue '+duration+' in '+mode+' '+JSON.stringify(clips))
  }
  // Test the actual scheduled buffers, including the final parcels and
  // the fourth dive. Losses and timeouts must not give away a verdict.
  for (const [duration,phase,delay] of [[1.48,'QUESTION_INTRO',2.32],[1.34,'CORRECT',.14],[.79,'TRANSITION',.04]]) {
    const markers=timeline.filter(p=>p.phase===phase)
    const sounds=eventsPlayed.filter(e=>e.quiz && e.duration===duration)
    if(sounds.length!==markers.length || sounds.some((e,i)=>{
      const {stage,onset}=markers[i]
      const at=stage===4 && phase==='QUESTION_INTRO' ? 4.79 : delay
      return e.speed!==1 || Math.abs(e.when-e.offset-onset-at)>1/rate
    })) throw Error('Unexpected '+phase+' effect in '+mode)
    if(!sounds.length)continue
    const level=meter(sounds[0].quiz)
    if(phase==='QUESTION_INTRO' && (level(95,4200)>.012 || level(267,4200)<.04 ||
       level(267,7000)<.023 || level(860,7000)<.006 || level(1400,4200)>.003))
      throw Error('Choice sweep and ring')
    if(phase==='CORRECT' && (level(40,891)<.09 || level(188,713)<.08 ||
       level(331,891)<.09 || level(519,713)<.08 || level(1250,713)>.01))
      throw Error('Missing verdict pips')
    if(phase==='TRANSITION' && (level(45,1049)<.055 || level(45,1390)<.055 || level(710,1049)>.005))
      throw Error('Missing simultaneous explanation cue')
  }
  const signs=[]
  if (mode==='clear' || mode==='score') {
    const birds=eventsPlayed.some(e=>e.offset===1.1 && e.loop)
    if (birds!==(mode==='score')) throw Error('Unexpected birds on '+mode)
    if (!eventsPlayed.some(e=>Math.abs(e.duration-2.02)<.0001 && Math.abs(e.when-.16)<.001))
      throw Error('Title air and impact must start on the camera clock')
  }
  for (const {onset,stage} of timeline.filter(p=>p.phase==='QUESTION_INTRO')) {
    const times=[0,.42,.64,.82,2.32]
    if(stage===4) times.push(4.16,4.47,4.79)
    const clips=eventsPlayed.filter(e=>!e.loop && e.when>=onset && e.when<onset+game.boardTime(stage) && (e.duration<1 || e.quiz))
    if(clips.length!==times.length) throw Error('Missing or duplicate question cue '+JSON.stringify(clips))
    if(stage===4 && Math.abs(clips[6].duration-(winter?.72:.66))>1/rate)
      throw Error('Lid or breaking snow expected')
    const offsets=clips.map(e=>e.when-e.offset/e.speed-onset)
    for(const [i,t] of times.entries()) {
      if(Math.abs(offsets[i]-t)>1/rate) throw Error('Question cue timing '+offsets)
    }
    signs.push(offsets)
  }
  if(mode==='opening') {
    for (const [length, onset] of [[.5,.68],[.84,1.2],[1.7,1.2]]) {
      if (!eventsPlayed.some(e=>Math.abs(e.duration-length)<.0001 && Math.abs(e.when-onset)<.001))
        throw Error('Departure effect mistimed at '+onset)
    }
    if(eventsPlayed.some(e=>e.loop && e.offset===.13 && e.when<=1.4)) throw Error('Moving before release')
    for (const point of opening) {
      let energy=0
      const start=Math.round((point.time-.2)*rate)
      for (const sample of output.getChannelData(0).subarray(start,start+.4*rate)) energy+=sample*sample
      point.rms=Math.sqrt(energy/(.4*rate))
    }
  }
  // A fall gets one descending whistle, ending at the actual surface, and
  // exactly one material impact. The rescue adds a separate wall strike.
  const expectedDrops=[]
  for (const {stage,phase,onset} of timeline) {
    if (phase==='RESCUE'&&!winter) expectedDrops.push([5.4,onset+tuning.rockHit,.86])
    if (mode==='late-loss'||!(phase==='PLUNGE'||(phase==='WRONG'&&stage!==3))) continue
    const edge=game.launchTime(stage), surface=game.contactTime(stage)
    expectedDrops.push([stage === 4 ? 2.16 : .04,onset+edge,surface-edge])
    if(winter && stage>=2) {
      const iceHit=eventsPlayed.filter(e=>Math.abs(e.duration-.54)<1/rate &&
        Math.abs(e.when-e.offset/e.speed-onset-surface)<1/rate)
      if(iceHit.length!==1) throw Error('Missing ice impact at '+stage)
      continue
    }
    const [offset,span]=stage < 2 ? [4.22,1.12] : stage < 4 ? [3.34,.82] : [6.32,.36]
    expectedDrops.push([offset,onset+surface,span])
  }
  const shatters=eventsPlayed.filter(e=>Math.abs(e.duration-.96)<1/rate)
  if(shatters.length!==(mode==='clear'?1:0) || (shatters.length &&
     Math.abs(shatters[0].when-shatters[0].offset-timeline.find(p=>p.phase==='RESCUE').onset)>1/rate))
     throw Error('The lake should only break once, on a successful fourth answer in ice')
  if (drops.length!==expectedDrops.length) throw Error('Fall count '+mode+' '+JSON.stringify(drops))
  // Check the sound that survives the final mix, including a mono fold-down.
  // Measure the strongest frequency in a 100 ms Hann window at each end.
  function pitch(time) {
    const left=output.getChannelData(0),right=output.getChannelData(1)
    const start=Math.round((time-.05)*rate)
    const samples=Float32Array.from({length:rate/10},(_,i)=>
      (left[start+i]+right[start+i])*.5*Math.sin(Math.PI*i/(rate/10))**2)
    let frequency=0,level=0
    for(let hz=200;hz<=2200;hz+=10) {
      const c=2*Math.cos(2*Math.PI*hz/rate)
      let a=0,b=0
      for(const s of samples) {
        const next=s+c*a-b
        b=a
        a=next
      }
      const amplitude=4*Math.sqrt(a*a+b*b-c*a*b)/samples.length
      if(amplitude>level) {frequency=hz;level=amplitude}
    }
    return level>.02 ? frequency : 0
  }
  for (const [i,[offset,at,span]] of expectedDrops.entries()) {
    const d=drops[i]
    if(Math.abs(d.when-at)>1/rate || Math.abs(d.offset-offset)>1/rate ||
      !Number.isFinite(d.duration) || Math.abs(d.duration/d.speed-span)>1/rate)
      throw Error('Fall start or duration '+mode+' '+JSON.stringify({d,offset,at,span}))
    if ((mode==='loss'||mode==='underwater') && (offset===.04||offset===2.16)) {
      const first=pitch(at+.09*span),mid=pitch(at+.5*span),last=pitch(at+.74*span)
      // Normalize for the different flight times. A high entry falls more
      // than an octave before the broadband rush takes over near impact.
      const high=first/d.speed, low=last/d.speed
      if (!(high>=1500 && high<=1850 && low>=440 && low<=605 && last<mid && mid<first*.6))
        throw Error('Fall pitch or descent '+JSON.stringify({mode,at,first,mid,last,speed:d.speed}))
    }
  }
  let water
  if (cliff) {
    const start=timeline.find(p=>p.phase==='PLUNGE').onset
    const verdict=timeline.find(p=>p.phase==='CORRECT'||p.phase==='WRONG').onset
    const catchAt=start+tuning.plunge
    const recovered=timeline.find(p=>p.phase==='RESCUE')
    if(Math.abs(verdict-catchAt-(mode==='underwater'?2.36:0))>1e-6 || Math.abs(start-timeline.find(p=>p.phase==='SUSPENSE').onset-6)>1e-6)
      throw Error('Fourth question must fall after the full straight and turn')
    const cues=(offset)=>eventsPlayed.filter(e=>e.when>=start && e.offset===offset).map(e=>e.when)
    const splashes=cues(17.99), bubbles=cues(6.46)
    const approach=cues(.13).filter(t=>t<start+tuning.riverLaunch)
    const rails=cues(.13).filter(t=>t>=start+tuning.riverLaunch)
    if(approach.length!==1 || Math.abs(approach[0]-start)>.052)
      throw Error('Missing wheel contact on the last sleepers')
    if(splashes.length!==1 || Math.abs(splashes[0]-(start+tuning.riverContact))>1/rate ||
       bubbles.length!==1 || bubbles[0]<splashes[0]-1/rate || bubbles[0]>splashes[0]+.016 || cues(21.16).length)
      throw Error('Expected a single water impact and no second brake')
    water={start,approach,splashes,bubbles,verdict,rails}
    if(mode==='underwater') {
      const success=eventsPlayed.filter(e=>!e.loop && e.when>=start && e.quiz && e.duration===1.34)
      const hit=catchAt+1.46
      const flames=cues(10.39)
      if(!recovered||Math.abs(recovered.onset-catchAt)>1e-6||rails.length!==1 || rails[0]<catchAt-1/rate || rails[0]>catchAt+.053 ||
         flames.length!==1 || flames[0]<hit-1/rate || flames[0]>=verdict || success.length!==1 || Math.abs(success[0].when-verdict-.14)>1/rate)
        throw Error('Expected water rail, collision, flame and verdict in order '+JSON.stringify({success,hit,flames,rails,verdict}))
      water.temple=[catchAt,hit,flames[0],success[0].when]
    } else if(recovered || rails.length || cues(10.39).length || cues(11.92).length || !eventsPlayed.some(e=>!e.loop && e.offset>=5.08 && e.offset<5.15 && e.when>=verdict))
      throw Error('River loss should surface with a wash, no loss music or wheels')
    for (let ch=0;ch<2;ch++) {
      const samples=output.getChannelData(ch)
      if(mode==='underwater') {
        if(!ch)window.cliffControl=[]
        cliffControl.push(samples.slice())
      } else {
        // Allow sub-audible variation from Web Audio's floating-point summing.
        const first=samples.findIndex((v,i)=>Math.abs(v-cliffControl[ch][i])>.001)/rate
        if(first<verdict||first>verdict+.16) throw Error('Underwater verdict timing '+first+' vs '+verdict)
        water.firstDifference=first
      }
    }
  }
  // Match each loss to its actual scheduled buffers. Check both the
  // per-letter impacts in the title and the mixed, post-compressor signal.
  const failures=timeline.filter(p=>p.phase==='WRONG')
  const titles=endingShots.filter(e=>Math.abs(e.buffer.duration-2.6)<.0001)
  if(titles.length!==failures.length) throw Error('Wrong number of title cues')
  if(jingles.length!==failures.length) throw Error('Jingle count in '+mode+': '+jingles.length)
  const rubble=endingShots.filter(e=>Math.abs(e.buffer.duration-1.43)<1/rate)
  const mines=failures.filter(e=>e.stage<2 && mode!=='late-loss')
  if(rubble.length!==mines.length || rubble.some((e,i)=>
      Math.abs(e.when-e.offset-mines[i].onset-.72)>1/rate))
    throw Error('Loose rock cue escaped the cliff in '+mode)
  const endings=failures.map(({stage,onset},index)=>{
    const {when,offset,buffer}=titles[index]
    const start=onset+[3.52,3.80,3.47,1.95,1.95][stage]
    const jingle=jingles[index]
    if(Math.abs(jingle.when-jingle.offset-start)>1/rate || Math.abs(jingle.offset-offset)>1/rate)
      throw Error('Jingle did not follow the title at '+stage+' in '+mode)
    if(Math.abs(when-offset-start)>1/rate || (mode==='late-loss' ? offset<.365 : offset!==0))
      throw Error('Title timing '+JSON.stringify({stage,onset,when,offset}))
    if(mode==='late-loss' && eventsPlayed.some(e=>e.when>=start && e.offset===21.16))
      throw Error('Late frame retriggered the brake over the title')
    if(stage<2 && eventsPlayed.some(e=>e.when>=onset && e.when<=start && e.offset===21.16))
      throw Error('Unexpected skid in mine')
    const hits=[]
    for(let i=0;i<8;i++) {
      const t=.23+i*.095
      const sample=Math.round(t*buffer.sampleRate)
      const level=(a,b)=>Math.max(...[0,1].map(ch=>Math.max(...buffer.getChannelData(ch)
        .slice(sample+a,sample+b).map(Math.abs))))
      if(level(0,420)<.13 || level(0,420)<level(-192,0)*1.22)
        throw Error('Missing thud at letter '+i+' in '+stage+': '+level(0,420)+' vs '+level(-192,0))
      hits.push(peak(start+t,start+t+.045))
    }
    const tail=peak(start+1.03,start+1.44)
    if(mode==='music-only'){
      if(peak(start-.35,start-.1)>.001 || peak(start+.074,start+.34)<.08 ||
         peak(start+.91,start+1.31)<.13 || peak(start+2.45,start+2.56)>.03)
        throw Error('Missing or unsynchronized BGM jingle')
    } else if(mode==='mute-loss') {
      if(Math.max(...hits,tail)>.001) throw Error('Title heard while muted')
    } else if(Math.min(...hits.slice(mode==='late-loss'?2:0))<.04 || tail<.05)
      throw Error('Missing mixed title '+JSON.stringify({hits,tail}))
    if(winter && stage>=2) {
      if(eventsPlayed.some(e=>e.when>=onset && e.when<start && Math.abs(e.duration-1.48)<1/rate))
        throw Error('No dungeon gate in the palace')
    } else if(mode!=='late-loss') {
      const time=[2.84,3.12,3.12,0,1.54][stage]
      const duration=stage<2?1.52:stage<4?1.68:1.48
      const cues=endingShots.filter(e=>Math.abs(e.when-e.offset-onset-time)<1/rate &&
        Math.abs(e.buffer.duration-duration)<1/rate)
      if(cues.length!==1) throw Error('Wrong landing or count at '+stage)
      const landed=stage===4?1.92:time
      if(!['music-only','mute-loss'].includes(mode) && peak(onset+landed,onset+landed+.09)<.09)
        throw Error('Landing impact missing at '+stage)
    }
    return {stage,start,offset,hits,tail}
  })
  const locks=timeline.filter(p=>p.phase==='ANSWER_LOCKED')
  const approaches=timeline.filter(p=>p.phase==='SUSPENSE')
  let final
  if(bridge) {
    const at=phase=>timeline.find(e=>e.phase===phase)?.onset
    const start=at('CROSSING')
    const verdict=mode==='win'?at('ARRIVAL'):at('WRONG')
    const previous=music.findLast(m=>m.phase==='SUSPENSE')
    const slow=music.filter(m=>m.phase==='CROSSING' && m.age>=1)
    if(!previous || Math.abs(previous.speed-22.5)>.001 || !slow.length ||
       slow.some(m=>Math.abs(m.speed-4.5)>.001 || m.gain>previous.gain*.32))
      throw Error('Final bridge deceleration or BGM dip missing')
    if(!Number.isFinite(verdict-start)||Math.abs(start-at('SUSPENSE')-6)>1e-6||Math.abs(verdict-start-4.6)>1e-6)
      throw Error('Wrong bridge duration')
    const effects=duration=>eventsPlayed.filter(e=>Math.abs(e.duration-duration)<.0001&&e.when>=start)
    const wood=effects(.732), iron=effects(.854), crack=effects(.39)
    if(wood.filter(e=>e.when<verdict).length<3 || iron.filter(e=>e.when<verdict).length<2)
      throw Error('Bridge creaks missing')
    final={start,verdict,wood:wood.length,iron:iron.length,crack:crack.length,
           before:previous.gain,onBridge:slow.at(-1).gain}
    if(mode==='win') {
      if(crack.length||Math.abs(at('VAULT')-verdict-3)>1e-6||!at('VAULT'))
        throw Error('Bridge success should cross slowly for 3 more seconds')
      if(!at('FINISH')||Math.abs(at('FINISH')-at('VAULT')-4.25)>1e-6)
        throw Error('Treasure should play straight through to CLEARED')
      window.bridgeControl=[0,1].map(c=>output.getChannelData(c).slice())
    } else {
      if(crack.length!==1 || Math.abs(crack[0].when-verdict)>.017 || at('ARRIVAL'))
        throw Error('Single failure crack missing')
      if(mode==='lose') {
        for(const ch of [0,1]) {
          const first=output.getChannelData(ch).findIndex((v,i)=>Math.abs(v-bridgeControl[ch][i])>.001)/rate
          if(first<verdict||first>verdict+.05) throw Error('Early bridge giveaway or late snap '+first)
          final.firstDifference=first
        }
      }
    }
  }
  for(const [i,p] of approaches.entries()) {
    const seconds=p.onset-locks[i].onset
    if(Math.abs(seconds-(mode.endsWith('timeout')?1.05:4))>1e-6) throw Error('Lock duration '+seconds)
  }
  const bends=switches.flatMap(({side},i)=>Math.abs(side)===1?[i]:[])
  const wheel=wheelShots.map(({when,end,offset,playback,levels},index)=>{
    const i=bends[index]
    if(!approaches[i] || !switches[i]?.side) throw Error('Wheel sound without a turn')
    const turn=approaches[i].onset+1
    const late=when-turn
    const duration=end-when
    const pitch=12*Math.log2(playback)
    if(Math.abs(pitch-3)>.001 || !Number.isFinite(duration) || duration<=0 ||
       Math.abs(end-(turn+3.5))>1/rate ||
       (mode==='late'?late<.7 || late>.76:Math.abs(late)>1/rate))
      throw Error('Wheel timing or pitch '+JSON.stringify({turn,when,end,pitch}))
    if(Math.abs(offset-(0.1+late*playback))>1/rate || offset+duration*playback>wheelBuffer.duration)
      throw Error('Wheel buffer range '+JSON.stringify({offset,duration,playback}))
    const span=(a,b)=>levels.filter(([age])=>age>=a&&age<b).map(([,v])=>v)
    const sustain=span(.5,duration-.32), fade=span(duration-.32,duration)
    // Offline suspension is rounded to a 128-sample render quantum. A late
    // decode loses the first part of the sustain without extending the tail.
    const samplePeriod=Math.ceil(.05*rate/128)*128/rate
    if(sustain.length<Math.floor((duration-.82)/samplePeriod)-1 || Math.min(...sustain)<=0 ||
       (mode!=='late' && !(levels[0][1]<sustain[0])))
      throw Error('Expected a gradual attack and sustained wheel gain')
    if(fade.length<5 || fade.some((v,j)=>j && v>fade[j-1]) || fade.at(-1)>=sustain[0]*.25)
      throw Error('Wheel fade '+JSON.stringify(fade))
    return {side:switches[i].side,when,end,offset,playback,peakGain:Math.max(...sustain),last:fade.at(-1)}
  })
  return {score,peak:peak(0,output.duration),phases:timeline.map(x=>x.phase),peaks,turns,ticks,timeline,repeats,wheel,opening,water,signs,final,endings}
}'''


def save_mix(page, path, duration, start_time=0, fade=False):
    path.parent.mkdir(exist_ok=True, parents=True)
    with wave.open(str(path), 'wb') as stream:
        stream.setparams((2, 2, 32000, 0, 'NONE', 'NONE'))
        for sec in range(0, math.ceil(duration), 4):
            raw = page.evaluate('''([t,length,fade])=>{
              const l=output.getChannelData(0),r=output.getChannelData(1)
              const samples=new Int16Array(2*Math.round(rate*length))
              const begin=Math.round(t*rate)
              if(begin<0 || begin+length*rate>l.length) throw Error('Invalid export duration')
              for(let i=0;i<samples.length/2;i++) {
                const k=begin+i
                const endGain=fade?Math.sin(Math.min(1,(rate*length-i-1)/(.34*rate))*Math.PI/2)**2:1
                samples[2*i]=Math.round(l[k]*32767*endGain)
                samples[2*i+1]=Math.round(r[k]*32767*endGain)
              }
              const bytes=new Uint8Array(samples.buffer)
              let s=''
              for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.subarray(i,i+4096))
              return btoa(s)
            }''', [start_time+sec, min(4, duration-sec), fade and sec+4 >= duration])
            stream.writeframes(base64.b64decode(raw))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--autoplay-policy=no-user-gesture-required'])
    page = browser.new_page()
    page.add_init_script('window.preview=' + json.dumps(args.preview))
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda res: errors.append((res.status, res.url)) if res.status >= 400 else None)
    page.route(base+'check', lambda route: route.fulfill(status=200, content_type='text/html', body=shell))
    page.goto(base+'check')
    page.evaluate(start)
    page.wait_for_function('clips.length===8')
    result = page.evaluate(lifecycle)
    print(result)
    lengths = (2.6, 4.4, 6.8, 10.04, 15, 24, 26, 98.15) if args.preview else (2.6, 3.5, 4.4, 6.8, 15, 24, 26, 60)
    for actual, expected in zip(sorted(result['clips']), lengths, strict=True):
        assert abs(actual - expected) < 0.1, result
    print('Late score and cancellation', page.evaluate(late_score))
    for mode, seconds in [('win', 37), ('lose', 30), ('bridge-timeout', 35),
                          ('opening', 14), ('skip', 7), ('underwater', 23), ('drop', 23), ('lava', 21),
                          ('effects-only', 21), ('music-only', 21), ('late-loss', 21), ('mute-loss', 21),
                          ('score', 161), ('clear', 161), ('loss', 165), ('ice-loss', 165), ('timeout', 37), ('rapid', 27),
                          ('sparse', 27), ('late', 27), ('mute', 27), ('zero', 27)]:
        page.evaluate(prepare, dict(mode=mode, duration=seconds))
        page.wait_for_function('clips.length===8')
        result = page.evaluate(mix, dict(mode=mode, route=args.route))
        print(mode, result['peak'], result['peaks'], 'wheel', result['wheel'], flush=True)
        if mode in ('score','clear','loss','timeout','rapid','bridge-timeout'):
            print('Score by part', result['score'], flush=True)
        if result.get('endings'):
            print('Landings and lettering', result['endings'], flush=True)
        if result.get('water'):
            print('Fourth question', result['water'], flush=True)
        if result.get('final'):
            print('Final bridge', result['final'], flush=True)
            if args.bridge and mode in ('win','lose'):
                suspense = next(t['onset'] for t in result['timeline'] if t['phase'] == 'SUSPENSE')
                save_mix(page, args.bridge/(mode+'.wav'), 16 if mode=='win' else 9, suspense+4, fade=True)
        if args.gameover and mode in ('lava','drop','lose'):
            name = dict(lava='lava',drop='river',lose='dungeon')[mode]
            wrong = next(t['onset'] for t in result['timeline'] if t['phase'] == 'WRONG')
            assert result['wheel'][0]['side'] == 1
            lead = dict(lava=5, river=3.12, dungeon=.6)[name]
            save_mix(page, args.gameover/(name+'.wav'), lead+(5.62 if name=='lava' else 4.5), wrong-lead, fade=True)
        if mode == 'underwater' and args.dive:
            suspense = next(t['onset'] for t in result['timeline'] if t['phase'] == 'SUSPENSE')
            save_mix(page, args.dive, 9, suspense+3.75)
        if mode in ('mute', 'zero', 'mute-loss'):
            assert result['peak'] == 0
        else:
            assert 0.05 < result['peak'] < 1
        expected = 0 if mode in ('opening', 'skip', 'timeout', 'bridge-timeout') else 5 if mode in ('score', 'clear', 'loss', 'ice-loss') else 1
        if 'C' in args.route and mode in ('score','clear','loss','ice-loss','rapid'):
            expected = sum(abs(turn['side']) == 1 for turn in result['turns'])
            assert [w['side'] for w in result['wheel']] == [t['side'] for t in result['turns'] if abs(t['side']) == 1]
        assert len(result['wheel']) == expected, result
        if mode == 'opening':
            print('Intro monitoring', result['opening'], flush=True)
            assert result['phases'] == ['INTRO', 'RUNNING', 'QUESTION_INTRO', 'ANSWERING']
            print('Question cues', result['signs'], flush=True)
            for event, onset in zip(result['timeline'], (0, 9.25, 10.05, 13.23), strict=True):
                assert abs(event['onset'] - onset) < 1e-6, event
            platform, mouth, descent, peak, quiz = result['opening']
            assert not any(p['birds'] for p in result['opening'])
            assert not platform['lava'] and mouth['lava']
            assert platform['clatter'] < descent['clatter'] < quiz['clatter'] < peak['clatter']
            assert peak['speed'] > 39 and quiz['speed']==22.5
            assert 0 < platform['rms'] < peak['rms']
            if args.opening:
                save_mix(page, args.opening, seconds)
        if mode == 'skip':
            assert result['phases'] == ['HOME', 'INTRO', 'RUNNING', 'QUESTION_INTRO', 'ANSWERING']
            assert abs(result['timeline'][-1]['onset'] - result['timeline'][2]['onset'] - 3.98) < 1e-6
        if mode in ('score', 'clear'):
            assert result['phases'].count('FINISH') == 1
            assert len(result['peaks']) == 5
        if mode in ('clear', 'loss', 'ice-loss'):
            assert result['ticks'] == 25, result
            assert len(result['turns']) == 5, result
            for turn, side in zip(result['turns'], args.route, strict=True):
                expected = {'L':-1,'R':1,'C':2}[side]
                if mode in ('loss','ice-loss'):
                    expected = (-1 if side == 'C' else 2) if 'C' in args.route else -expected
                assert turn['side'] == expected and turn['peak'] > 0.05, turn
            for before, after in result['peaks']:
                assert before < after * .35, result
        if mode == 'timeout':
            timeline = {t['phase']: t['onset'] for t in result['timeline']}
            assert abs(timeline['ANSWER_LOCKED'] - timeline['ANSWERING'] - 10) < 1e-6
            assert result['ticks'] == 5 and result['turns'][0]['side'] == 0 and 'WRONG' in result['phases'], result
        if mode == 'rapid':
            assert result['ticks'] == 0 and result['repeats'] > 100, result
            assert result['phases'].count('ANSWER_LOCKED') == result['phases'].count('CORRECT') == 1, result
            assert 'WRONG' not in result['phases'] and len(result['turns']) == 1
            print('First frame lock, ignored repeat inputs:', result['repeats'], flush=True)
        if mode in ('loss','ice-loss'):
            assert result['phases'].count('WRONG') == 5
        if args.wav and mode in ('clear', 'loss', 'ice-loss'):
            save_mix(page, args.wav/(mode+'.wav'), seconds)
            (args.wav/(mode+'.json')).write_text(json.dumps(result, indent=2))
    assert not errors, errors
    browser.close()
