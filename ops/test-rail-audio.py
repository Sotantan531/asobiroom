"""Chromium Web Audio regression. Serve repo root on loopback port 3022 first.

No renderer or device speakers needed. Run with --wav DIR for a local audition.
"""
import argparse
import base64
from pathlib import Path
import wave

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--wav', type=Path)
parser.add_argument('--port', type=int, default=3022)
args = parser.parse_args()
base = f'http://127.0.0.1:{args.port}/treasure-rail/'
shell = '''<!doctype html><html><head><link rel="icon" href="data:,"></head>
<body><script src="../asobi-runtime.js"></script></body></html>'''

# Exercise the real shared mixer in an isolated page. The five original
# recordings must decode only once even when several input gestures unlock it.
start = '''async () => {
  const {createAudio} = await import('./audio.js')
  const {Journey} = await import('./ride.mjs')
  window.game = {createAudio,Journey}
  const decode = OfflineAudioContext.prototype.decodeAudioData
  window.clips = []
  OfflineAudioContext.prototype.decodeAudioData = async function(bytes) {
    const result = await decode.call(this,bytes)
    clips.push(result.duration)
    return result
  }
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
  window.clips = []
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

mix = '''async mode => {
  const timeline = []
  const journey = new game.Journey(undefined,()=>({right:1,seconds:mode==='loss'?0.5:8}))
  let lost=0, last='', side=0
  function advance() {
    const {currentTime:time}=engine
    if ((time>1 && journey.phase==='HOME') || (mode==='loss' && journey.phase==='RESULT' && lost<5)) {
      if(mode==='loss') journey.start(time*1000,lost++,false,2)
      else journey.start(time*1000,0,false,1)
    }
    journey.tick(time*1000)
    if (journey.phase==='ANSWERING' && mode!=='loss') {
      const answer = time<9 && mode!=='clear' ? (++side%2 ? -1 : 1) : 1
      if(journey.round.select(answer,time*1000)) sound.play('switch',answer)
    }
    const frame=journey.frame(time*1000)
    frame.curve=.5*Math.abs(Math.sin(1.6*time))
    sound.update(frame)
    if(frame.phase!==last) {
      timeline.push({phase:frame.phase,stage:frame.stage,time})
      last=frame.phase
    }
    const next=time+.05
    if(next<engine.length/engine.sampleRate-.01) {
      engine.suspend(next).then(()=>{
        advance()
        OfflineAudioContext.prototype.resume.call(engine)
      })
    }
  }
  advance()
  window.output=await engine.startRendering()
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
  return {peak:peak(0,output.duration),phases:timeline.map(x=>x.phase),peaks}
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
    page.wait_for_function('clips.length===5')
    result = page.evaluate(lifecycle)
    print(result)
    for actual, expected in zip(sorted(result['clips']), (5.5, 15, 24, 26, 60), strict=True):
        assert abs(actual - expected) < 0.1, result
    for mode, seconds in [('clear', 97), ('loss', 46), ('rapid', 11), ('mute', 6), ('zero', 6)]:
        page.evaluate(prepare, dict(mode=mode, duration=seconds))
        page.wait_for_function('clips.length===5')
        result = page.evaluate(mix, mode)
        print(mode, result['peak'], result['peaks'], flush=True)
        if mode in ('mute', 'zero'):
            assert result['peak'] == 0
        else:
            assert 0.05 < result['peak'] < 1
        if mode == 'clear':
            assert result['phases'].count('FINISH') == 1
            assert len(result['peaks']) == 5
            # Question four has an intentional mechanical rescue during the drop.
            for i, (before, after) in enumerate(result['peaks']):
                if i != 3:
                    assert before < after * .35, result
        if mode == 'loss':
            assert result['phases'].count('WRONG') == 5
        if args.wav and mode in ('clear', 'loss'):
            save_mix(page, args.wav/(mode+'.wav'), seconds)
    assert not errors, errors
    browser.close()
