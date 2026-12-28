"""Exercise rare animations from valid saved roll states on localhost."""
from polling import until
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os
base='http://127.0.0.1:'+os.getenv('PORT','3391')+'/dev/yacht/'
out=Path(os.environ.get('CAPTURES','/workspace/verification'))
out.mkdir(exist_ok=True)
key='asobiroom.dev.yacht.v1.'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_default_timeout(60000)
 p.add_init_script('''window.brass=0;window.stops=0
 const start=AudioBufferSourceNode.prototype.start
 const stop=AudioBufferSourceNode.prototype.stop
 AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer?.duration>5 && this.buffer.duration<6)brass++
   return start.apply(this,args)
 }
 AudioBufferSourceNode.prototype.stop=function(...args) {
   if(this.buffer?.duration>5 && this.buffer.duration<6)stops++
   return stop.apply(this,args)
 }''')
 p.goto(base)
 p.wait_for_selector('#loading',state='hidden')
 p.evaluate("([k,v])=>localStorage.setItem(k,v)",[key+'learned','true'])
 p.click('#solo')
 s=p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key+'saved')
 game=s['game']
 game.update(dice=[5,5,5,5,2],held=[True]*4+[False],rolls=1)
 # Rapier's normal one-die throw from this seed settles with a five.
 s['pending']={'seed':7,'strength':.5}
 def launch():
  p.evaluate("([k,v])=>localStorage.setItem(k,v)",[key+'saved',json.dumps(s)])
  p.reload()
  p.wait_for_selector('#loading',state='hidden')
  p.click('#resume')
 launch()
 until(p, "document.querySelector('#award').textContent.includes('YACHT!')")
 until(p, "document.querySelector('#award').style.opacity > .5 && AsobiRoom.pause()")
 assert p.inner_text('#cat11 .active')=='50' and p.is_disabled('#confirm')
 p.screenshot(path=out/'yacht.png')
 p.evaluate('AsobiRoom.resume()')
 if p.is_visible('#skip'):p.evaluate("document.getElementById('skip').click()")
 p.wait_for_selector('#cat11 .values:enabled')
 assert p.inner_text('#points')=='0点'
 print('Yacht audio starts and skipped tails',p.evaluate('[brass,stops]'))
 assert p.evaluate('brass===1 && stops===1')
 assert p.evaluate("()=>{let c=document.getElementById('spark');return !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean)}")
 assert p.inner_text('#cat11 .active')=='50'
 p.click('#cat11 .values')
 p.click('#confirm')
 until(p, "document.querySelector('#points').textContent==='50点'")
 del s['pending']
 game.update(dice=[6,6,6,1,2],held=[False]*5,rolls=2,round=6)
 game['players'][0]['card'][:5]=[3,6,9,12,15]
 launch()
 p.click('#cat5 .values')
 assert '合計 98点' in p.inner_text('#confirm')
 assert p.inner_text('#sum0')=='45'
 p.click('#confirm')
 until(p, "document.querySelector('#points').textContent==='98点'")
 assert '+35' in p.inner_text('#bonus')
 p.click('#menuBtn')
 p.click('#options')
 p.select_option('#quality','high')
 p.check('#reduced')
 p.click('#done')
 p.reload()
 p.wait_for_selector('#loading',state='hidden')
 assert p.evaluate("k=>JSON.parse(localStorage.getItem(k)).quality",key+'settings')=='high'
 assert not errors,errors
 print('YACHT preview, response, bonus, settings PASS',flush=True)
 b.close()
