"""Chromium Web Audio regression. Serve repo root on loopback port 3022 first.

No renderer or device speakers needed. Run with --wav DIR for a local audition.
"""
import argparse
import base64
import json
from pathlib import Path
import wave

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--wav', type=Path)
parser.add_argument('--port', type=int, default=3022)
parser.add_argument('--route', default='LRLRL', help='Five correct sides, in order (L or R)')
args = parser.parse_args()
if len(args.route) != 5 or set(args.route) - set('LR'):
    parser.error('--route requires five letters, each L or R')
base = f'http://127.0.0.1:{args.port}/treasure-rail/'
shell = '''<!doctype html><html><head><link rel="icon" href="data:,"></head>
<body><script src="../asobi-runtime.js"></script></body></html>'''

# Exercise the real shared mixer in an isolated page. The six original
# recordings must decode only once even when several input gestures unlock it.
start = '''async () => {
  const {createAudio} = await import('./audio.js')
  const {Journey,legs,tuning} = await import('./ride.mjs')
  const {lens,routeFrame} = await import('./course.js')
  const {PerspectiveCamera} = await import('../billiards/vendor/three.module.min.js')
  window.game = {createAudio,Journey,legs,tuning,lens,routeFrame,PerspectiveCamera}
  const decode = OfflineAudioContext.prototype.decodeAudioData
  window.clips = []
  OfflineAudioContext.prototype.decodeAudioData = async function(bytes) {
    const result = await decode.call(this,bytes)
    if (Math.abs(result.duration - 8.5)<.1) window.wheelBuffer=result
    clips.push(result.duration)
    return result
  }
  // Observe the actual wheel source and gain automation without replacing
  // the buffer, changing its connections or muting the rest of the mix.
  const connect=AudioBufferSourceNode.prototype.connect
  const start=AudioBufferSourceNode.prototype.start
  const gains=new WeakMap()
  AudioBufferSourceNode.prototype.connect=function(target,...args) {
    if(target instanceof GainNode) gains.set(this,target.gain)
    return connect.call(this,target,...args)
  }
  AudioBufferSourceNode.prototype.start=function(when=0,offset=0,duration) {
    if(this.buffer && this.buffer===window.wheelBuffer) {
      wheelShots.push({when,offset,duration,gain:gains.get(this),levels:[]})
    }
    return start.apply(this,arguments)
  }
  window.wheelShots=[]
  const Native = AudioContext
  window.AudioContext = class extends Native {
    constructor(opts) { super(opts); window.engine = this }
  }
  window.sound = createAudio()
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
  AsobiRoom.pause()
  await wait('suspended')
  AsobiRoom.resume()
  await wait('running')
  dispatchEvent(new Event('blur'))
  await wait('suspended')
  AsobiRoom.pause()
  dispatchEvent(new Event('focus'))
  await wait('suspended')
  AsobiRoom.resume()
  await wait('running')
  sound.dispose()
  await wait('closed')
  return {changes,clips}
}'''

# Suspend the offline renderer roughly 20 times per second. Each step drives
# the game's actual audio callbacks and envelopes, including scheduled echoes.
prepare = '''({mode,duration}) => {
  // Reproduce identical wheel noise, so an early giveaway can be detected
  // sample by sample even when the selected side is the same.
  let seed=79
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  window.clips = []
  window.wheelBuffer=null
  window.wheelShots=[]
  window.rate = 32000
  window.AudioContext = class extends OfflineAudioContext {
    constructor() {
      super(2, rate * duration, rate)
      window.engine=this
    }
    resume() { return Promise.resolve() }
  }
  AsobiRoom.setVolume('muted',mode==='mute')
  AsobiRoom.setVolume('music',mode==='zero'?0:100)
  AsobiRoom.setVolume('effects',mode==='zero'?0:100)
  window.sound = game.createAudio()
  sound.unlock()
}'''

mix = '''async ({mode,route}) => {
  const timeline = []
  let rejectTest
  const failure=new Promise((_, reject)=>{rejectTest=reject})
  const {Journey,lens,routeFrame,PerspectiveCamera,tuning,legs}=game
  const camera=lens(new PerspectiveCamera(59,16/9,.063,166))
  const cliff=mode==='extend'||mode==='drop'
  const choice=i=>route[i]==='L'?-1:1
  const journey = new Journey(undefined,i=>({right:(mode==='drop'?-1:1)*choice(i)}))
  let lost=0, last='', repeats=0
  let ticks=0, previousSecond=0
  const switches=[]
  function advance() {
    const {currentTime:time}=engine
    if ((time>1 && journey.phase==='HOME') || (mode==='loss' && journey.phase==='RESULT' && lost<5)) {
      journey.start(time*1000,mode==='loss'?lost++:cliff?3:0)
    }
    journey.tick(time*1000)
    // Exercise all five countdown tones in both full routes, but answer on
    // the very first frame in rapid mode. Like game.js, drive the sound from
    // the new phase, without an extra "switch" event on the input itself.
    const wait=mode==='clear'||mode==='loss'?4.2:mode==='rapid'?0:.3
    if (journey.phase==='ANSWERING' && mode!=='timeout' && time*1000-journey.since>=wait*1000) {
      const answer=(mode==='loss'?-1:1)*choice(journey.stage)
      if(!journey.select(answer,time*1000) || journey.phase!=='ANSWER_LOCKED')
        throw Error('First input did not commit')
    }
    if (mode==='rapid' && journey.round?.locked) {
      const first=choice(journey.stage)
      if(journey.select(++repeats%2?-first:first,time*1000) || journey.round.side!==first)
        throw Error('A later input replaced the committed answer')
    }
    const frame=journey.frame(time*1000)
    routeFrame(frame.routes)
    camera(frame,false)
    const second=Math.ceil(frame.remaining)
    if(second && second!==previousSecond) ticks++
    previousSecond=second
    if(frame.phase==='ANSWERING' && (frame.curve>1e-4 || Math.abs(frame.speed-tuning.rolling)>1e-8))
      throw Error('Unexpected bend or speed during countdown')
    const {fork,straight}=legs[frame.stage]
    const turning=frame.phase==='SUSPENSE' && frame.side && frame.d>fork && frame.d<straight
    if(!turning && frame.bank) throw Error('Bank outside the switch')
    if(frame.phase==='SUSPENSE' && frame.d>=fork && switches.at(-1)?.stage!==frame.stage) {
      switches.push({time,side:frame.side,stage:frame.stage})
    }
    sound.update(frame)
    const shot=wheelShots.at(-1)
    if (shot && time-shot.when<8.5) shot.levels.push([time-shot.when,shot.gain.value])
    if(frame.phase!==last) {
      timeline.push({phase:frame.phase,stage:frame.stage,time,onset:time-frame.age})
      last=frame.phase
    }
    const next=time+.05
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
  const peaks=[]
  const peak=(start,end)=>{
    let p=0
    for(let channel=0;channel<2;channel++) {
      const samples=output.getChannelData(channel)
      for(let i=Math.round(start*rate);i<Math.round(end*rate);i++) p=Math.max(p,Math.abs(samples[i]))
    }
    return p
  }
  for(const {phase,time} of timeline) {
    if(phase==='CORRECT'||phase==='WRONG') {
      peaks.push([peak(time-.12,time),peak(time,time+.7)])
    }
  }
  const turns=switches.map(({time,side})=>({time,side,peak:peak(time,time+.35)}))
  if (cliff) {
    const edge=timeline.find(p=>p.phase==='FAKE_OUT').onset+tuning.bridge
    for (let ch=0;ch<2;ch++) {
      const samples=output.getChannelData(ch)
      if(mode==='extend') {
        if(!ch)window.cliffControl=[]
        cliffControl.push(samples.slice())
      } else {
        // Allow sub-audible variation from Web Audio's floating-point summing.
        const first=samples.findIndex((v,i)=>Math.abs(v-cliffControl[ch][i])>.001)/rate
        if(first<edge||first>edge+.16) throw Error('Rescue sound timing '+first+' vs '+edge)
      }
    }
  }
  const locks=timeline.filter(p=>p.phase==='ANSWER_LOCKED')
  const approaches=timeline.filter(p=>p.phase==='SUSPENSE')
  for(const [i,p] of approaches.entries()) {
    const seconds=p.onset-locks[i].onset
    if(Math.abs(seconds-(mode==='timeout'?1.05:4))>1e-6) throw Error('Lock duration '+seconds)
  }
  const wheel=wheelShots.map(({when,offset,duration,levels},i)=>{
    if(!locks[i] || Math.abs(when-locks[i].onset)>1/rate || offset!==0 || !Number.isFinite(duration) ||
       Math.abs(duration-8.5)>1/rate) throw Error('Wheel timing '+JSON.stringify({when,offset,duration}))
    const span=(a,b)=>levels.filter(([age])=>age>=a&&age<b).map(([,v])=>v)
    const hold=span(.1,4.95), turn=span(5.5,8.18), fade=span(8.18,8.5)
    if(approaches[i]) {
      const exit=approaches[i].onset+tuning.rollIn+tuning.arcTime
      if(Math.abs(when+duration-exit)>1/rate) throw Error('Wheel not aligned to turn exit')
      if(!hold.length || !turn.length || Math.min(...hold)<=0 || Math.min(...turn)<=Math.max(...hold))
        throw Error('Expected sustained wheel gain through approach and stronger gain in turn')
      if(fade.length<5 || fade.some((v,j)=>j && v>fade[j-1]) || fade.at(-1)>=turn[0]*.25)
        throw Error('Wheel fade '+JSON.stringify(fade))
    }
    return {when,duration,hold:hold[0],turn:turn[0],last:fade.at(-1)}
  })
  return {peak:peak(0,output.duration),phases:timeline.map(x=>x.phase),peaks,turns,ticks,timeline,repeats,wheel}
}'''


def save_mix(page, path, duration):
    path.parent.mkdir(exist_ok=True, parents=True)
    with wave.open(str(path), 'wb') as stream:
        stream.setparams((2, 2, 32000, 0, 'NONE', 'NONE'))
        for sec in range(0, duration, 4):
            raw = page.evaluate('''t=>{
              const l=output.getChannelData(0),r=output.getChannelData(1)
              const samples=new Int16Array(2*Math.min(rate*4,l.length-rate*t))
              for(let i=0;i<samples.length/2;i++) {
                const k=t*rate+i
                samples[2*i]=Math.round(l[k]*32767)
                samples[2*i+1]=Math.round(r[k]*32767)
              }
              const bytes=new Uint8Array(samples.buffer)
              let s=''
              for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.subarray(i,i+4096))
              return btoa(s)
            }''', sec)
            stream.writeframes(base64.b64decode(raw))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--autoplay-policy=no-user-gesture-required'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda res: errors.append((res.status, res.url)) if res.status >= 400 else None)
    page.route(base+'check', lambda route: route.fulfill(status=200, content_type='text/html', body=shell))
    page.goto(base+'check')
    page.evaluate(start)
    page.wait_for_function('clips.length===6')
    result = page.evaluate(lifecycle)
    print(result)
    for actual, expected in zip(sorted(result['clips']), (5.5, 8.5, 15, 24, 26, 60), strict=True):
        assert abs(actual - expected) < 0.1, result
    for mode, seconds in [('clear', 119), ('loss', 106), ('timeout', 20), ('extend', 20),
                          ('drop', 20), ('rapid', 16), ('mute', 6), ('zero', 6)]:
        page.evaluate(prepare, dict(mode=mode, duration=seconds))
        page.wait_for_function('clips.length===6')
        result = page.evaluate(mix, dict(mode=mode, route=args.route))
        print(mode, result['peak'], result['peaks'], 'wheel', result['wheel'], flush=True)
        if mode in ('mute', 'zero'):
            assert result['peak'] == 0
        else:
            assert 0.05 < result['peak'] < 1
            expected = 0 if mode == 'timeout' else 5 if mode in ('clear', 'loss') else 1
            assert len(result['wheel']) == expected, result
        if mode == 'clear':
            assert result['phases'].count('FINISH') == 1
            assert len(result['peaks']) == 5
        if mode in ('clear', 'loss'):
            assert result['ticks'] == 25, result
            assert len(result['turns']) == 5, result
            for turn, side in zip(result['turns'], args.route, strict=True):
                expected = (1 if side == 'R' else -1) * (-1 if mode == 'loss' else 1)
                assert turn['side'] == expected and turn['peak'] > 0.05, turn
            for before, after in result['peaks']:
                assert before < after * .35, result
        if mode == 'timeout':
            timeline = {t['phase']: t['onset'] for t in result['timeline']}
            assert abs(timeline['ANSWER_LOCKED'] - timeline['ANSWERING'] - 5) < 1e-6
            assert result['ticks'] == 5 and result['turns'][0]['side'] == 0 and 'WRONG' in result['phases'], result
        if mode == 'rapid':
            assert result['ticks'] == 0 and result['repeats'] > 100, result
            assert result['phases'].count('ANSWER_LOCKED') == result['phases'].count('CORRECT') == 1, result
            assert 'WRONG' not in result['phases'] and len(result['turns']) == 1
            print('First frame lock, ignored repeat inputs:', result['repeats'], flush=True)
        if mode == 'loss':
            assert result['phases'].count('WRONG') == 5
        if args.wav and mode in ('clear', 'loss'):
            save_mix(page, args.wav/(mode+'.wav'), seconds)
            (args.wav/(mode+'.json')).write_text(json.dumps(result, indent=2))
    assert not errors, errors
    browser.close()
