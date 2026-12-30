"""Measure cue dispatch against real Web Audio playback clocks in local Chromium.

Runs after PORT=3391 node test/gateway.mjs --serve. No camera, microphone,
remote origin or mocked game/renderer clock. Use PORT to select another fixture.
"""
import os
import re
from playwright.sync_api import sync_playwright
from polling import until

url = 'http://127.0.0.1:' + os.getenv('PORT', '3391') + '/dev/yacht/'
init = """
window.strikes = []; window.shots=[]; window.animationCalls=0
const raf = requestAnimationFrame.bind(window)
window.requestAnimationFrame = fn => {animationCalls++;return raf(fn)}
const start = AudioBufferSourceNode.prototype.start
AudioBufferSourceNode.prototype.start = function(...args) {
  const [at=this.context.currentTime,offset=0]=args
  const span=this.buffer?.duration
  strikes.push({time:performance.now(),clock:this.context.currentTime,at,offset,span,rate:this.playbackRate.value})
  return start.apply(this,args)
}
window.Worker = class extends Worker {
  constructor(...args){
    super(...args)
    this.addEventListener('message',({data})=>{
      const result=data.result
      if(result?.impacts) shots.push({time:performance.now(),firstFelt:result.impacts.find(h=>h.kind==='felt'&&h.speed>=.23)?.time,duration:result.duration})
    })
  }
}
"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--no-sandbox'])
    page=b.new_page(viewport={'width':390,'height':844},has_touch=True,device_scale_factor=float(os.getenv('TEST_DPR','1')))
    page.set_default_timeout(90000)
    page.add_init_script(init)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(url)
    page.wait_for_selector('#loading',state='hidden')
    page.tap('#solo')
    page.tap('#dismiss')
    until(page,'strikes.some(e=>e.span>35)')
    page.wait_for_timeout(1250)
    page.evaluate("strikes.length=0")
    page.tap('#roll')
    page.wait_for_selector('#cat6 .values:enabled')
    until(page,'shots.length===1')
    notes=page.evaluate('strikes')
    timing=page.evaluate('shots[0]')
    print('throw',timing,'sample count',len(notes),flush=True)
    assert notes and notes[0]['span'] < .25, notes
    assert all(n['time']>=timing['time'] for n in notes)
    assert not any(n['span']>4 and n['offset']==1.04 for n in notes)
    page.wait_for_timeout(500)
    n=page.evaluate('animationCalls')
    page.wait_for_timeout(500)
    idle=page.evaluate('animationCalls')-n
    print('idle rAF requests in 500ms',idle,flush=True)
    assert idle==0
    page.evaluate("""()=>{strikes.length=0;window.press=performance.now()
      dispatchEvent(new KeyboardEvent('keydown',{key:'2'}))}""")
    until(page,'strikes.length===1')
    ms=page.evaluate('strikes[0].time-press')
    print('keep contact after keydown (ms)',ms,flush=True)
    assert ms>=280
    page.evaluate("""()=>{strikes.length=0;for(let i=0;i<3;i++)dispatchEvent(new KeyboardEvent('keydown',{key:'2'}))}""")
    until(page,'strikes.length>0')
    page.wait_for_timeout(400)
    assert page.evaluate('strikes.length')==1
    page.tap('#menuBtn')
    reading=page.inner_text('#fps')
    print('menu', reading,flush=True)
    value=re.search(r'(\d+\.\d) FPS',reading)
    assert value and float(value[1])>0,reading
    page.tap('#continue')
    page.locator('.row .values:has(.zero)').first.tap()
    assert page.inner_text('#confirm').find('0点で確定')>=0
    page.evaluate('''()=>{strikes.length=0; document.querySelector('#confirm').click()}''')
    assert not page.locator('#dialog[open]').count()
    until(page,'document.getElementById("round").querySelector("b").textContent==="2"')
    assert page.evaluate("strikes.length<=1 && strikes.every(e=>e.offset>0)")
    assert page.inner_text('#sum0')=='0'
    assert not errors,errors
    print('keep, interrupted returns, idle rendering, 0 points, menu FPS PASS')
    b.close()
