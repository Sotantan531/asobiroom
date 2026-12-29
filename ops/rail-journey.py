"""Play the actual game on the loopback worker. Manual clock, real WebGL and DOM inputs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import sys,json
url=sys.argv[1]
assert urlsplit(url).hostname in ('127.0.0.1','localhost')
out=Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--enable-precise-memory-info'])
 pg=b.new_page(viewport={'width':1366,'height':768},locale='ja-JP')
 errors=[]
 pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 pg.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 pg.on('request',lambda r:errors.append(r.url) if urlsplit(r.url).hostname not in ('127.0.0.1','localhost') else None)
 pg.goto(url+'?test=1',timeout=90000)
 pg.wait_for_function('!!window.rail',timeout=90000)
 def step(ms,phase):
  state=pg.evaluate('t=>rail.step(t)',ms)
  assert state['phase']==phase,state
  return state
 def shot(name):
  pg.evaluate('Promise.all([...document.images].filter(x=>x.src).map(x=>x.decode()))')
  pg.screenshot(path=out/(name+'.png'),timeout=90000)
  state=pg.evaluate('rail.state()')
  print(name,state['phase'],state['age'],state['stats'],errors,flush=True)
 shot('title')
 pg.evaluate('rail.pattern(1)')
 pg.locator('#start').press('Enter')
 for i in range(5):
  state=step(3350+3400 if not i else 5150,'ANSWERING')
  assert i==state['stage'],state
  shot('q'+str(i+1))
  pg.keyboard.press('ArrowLeft' if state['right']==-1 else 'ArrowRight')
  if i==0:
   step(5150,'ANSWER_LOCKED')
   shot('lock')
   step(1800,'CORRECT')
  else:
   step(6950+(1100 if i==4 else 0),'FAKE_OUT' if i==3 else 'CORRECT')
  if i==3:
   step(1540,'FAKE_OUT')
   shot('rescue')
   step(460,'CORRECT')
  if i in [0,4]:
   step(360,'CORRECT')
   shot('gate' if i else 'correct')
   step(1040,'TRANSITION')
  else:step(1400,'TRANSITION')
  if i==4:
   step(3700,'FINISH')
   shot('clear')
   state=step(1650,'RESULT')
   assert state['score']>=5000
   shot('result')
  else:step(3800,'RUNNING')
 pg.locator('#retry').press('Enter')
 s=step(2150,'ANSWERING')
 pg.keyboard.press('ArrowLeft' if s['right']==1 else 'ArrowRight')
 step(10850,'WRONG')
 shot('fall')
 step(1850,'RESULT')
 shot('loss')
 print('errors',errors)
 assert not errors
 b.close()
