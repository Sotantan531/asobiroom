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
 pg=b.new_page(viewport={'width':int(sys.argv[3]) if len(sys.argv)>3 else 1366,'height':int(sys.argv[4]) if len(sys.argv)>4 else 768},locale='ja-JP')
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
 def choose(state,side):
  pg.keyboard.press('ArrowLeft' if side==-1 else 'ArrowRight')
  locked=pg.evaluate('rail.state()')
  assert locked['phase']=='ANSWER_LOCKED' and locked['age']==0,locked
  assert locked['side']==side and locked['score']==state['score'],locked
  pg.keyboard.press('ArrowRight' if side==-1 else 'ArrowLeft')
  assert pg.evaluate('rail.state().side')==side
  print('Immediate lock',state['stage']+1,'side',side,'ms left',state['until'],flush=True)
 def shot(name):
  pg.evaluate('Promise.all([...document.images].filter(x=>x.src).map(x=>x.decode()))')
  pg.screenshot(path=out/(name+'.png'),timeout=90000)
  state=pg.evaluate('rail.state()')
  print(name,state['phase'],state['age'],state['stats'],errors,flush=True)
 if pg.locator('#wake').is_visible(): pg.locator('#wake').click()
 step(1750,'HOME')
 shot('title')

 pg.locator('#start').press('Enter')
 for i in range(5):
  if not i:
   step(500,'INTRO')
   shot('start')
   step(820,'INTRO')
   shot('snap')
   step(1060,'INTRO')
   shot('entrance')
   step(2170,'INTRO')
   shot('descent')
   step(2650,'INTRO')
   shot('rush')
   step(1550,'INTRO')
   shot('runout')
   step(1450,'QUESTION_INTRO')
   shot('chain')
   step(570,'QUESTION_INTRO')
   shot('board')
   step(320,'QUESTION_INTRO')
   shot('question')
   step(1500,'QUESTION_INTRO')
   shot('approach')
  if i==4:
   step(4910,'QUESTION_INTRO')
   shot('last-sealed')
   step(570,'QUESTION_INTRO')
   shot('last-open')
  state=step(1080 if not i else 1360 if i==4 else 4420,'ANSWERING')
  assert i==state['stage'],state
  shot('q'+str(i+1))
  choose(state,state['right'])
  step(550,'ANSWER_LOCKED')
  if i==0:shot('lock')
  step(3250,'ANSWER_LOCKED')
  assert pg.locator('#controls button[aria-pressed="true"]').evaluate('el=>getComputedStyle(el).opacity')=='1'
  step(200,'SUSPENSE')
  assert pg.locator('#controls').is_hidden()
  step(300,'SUSPENSE')
  if i in (0,1,2,4):shot('fork'+str(i+1))
  step(720,'SUSPENSE')
  if i in (0,2):shot('junction'+str(i+1))
  step(1730,'SUSPENSE')
  if i in (0,2,4):shot('turn'+str(i+1))
  step(2300,'SUSPENSE')
  if i in (0,4):shot('straight'+str(i+1))
  step(950,{3:'PLUNGE',4:'CROSSING'}.get(i,'CORRECT'))
  if i==3:
   step(2080,'PLUNGE')
   shot('cliff')
   step(840,'PLUNGE')
   shot('splash')
   step(200,'RESCUE')
   step(570,'RESCUE')
   shot('submerged')
   for ms,name in [(700,'rock'),(260,'breakthrough'),(670,'inside-temple')]:
    before=step(ms,'RESCUE')
    assert not before['win'] and before['score']==state['score'] and pg.locator('#stamp').is_hidden()
    shot(name)
   step(160,'CORRECT')
   step(410,'CORRECT')
   shot('shrine-correct')
   step(1250,'TRANSITION')
  elif i==4:
   for ms,name in [(800,'bridge-start'),(2000,'bridge'),(1799,'bridge-end')]:
    span=step(ms,'CROSSING')
    assert span['speed']==4.5 and not span['win'] and span['score']==state['score'],span
    shot(name)
   near=step(1501,'ARRIVAL')
   assert near['speed']==4.5 and not near['win'] and near['score']==state['score'],near
   shot('arrival')
   result=step(1500,'VAULT')
   assert result['win'] and result['score']>state['score'],result
   for ms,name in [(360,'gate'),(1700,'treasure'),(3040,'clear')]:
    step(ms,'VAULT' if name!='clear' else 'FINISH')
    assert pg.locator('#stamp').is_hidden() and pg.locator('#explanation').is_hidden()
    assert pg.locator('#reveal').is_visible()==(name=='clear')
    shot(name)
   assert pg.locator('#reveal strong').text_content()=='CLEARED'
   state=step(1650,'RESULT')
   assert state['score']>=5000
   shot('result')
   continue
  elif i==0:
   step(360,'CORRECT')
   shot('correct')
   step(1300,'TRANSITION')
  else:step(1660,'TRANSITION')
  step(400,'TRANSITION')
  assert pg.locator('#explanation').is_visible() and pg.locator('#stamp').is_hidden()
  shot('explanation'+str(i+1))
  if i in (1,3):
   step(2440,'TRANSITION')
   shot('daylight' if i==1 else 'shrine')
   step(700,'RUNNING')
  else:step(3140,'RUNNING')
 pg.locator('#retry').press('Enter')
 s=step(4380,'ANSWERING')
 choose(s,-s['right'])
 step(10100,'WRONG')
 shot('edge')
 step(1240,'WRONG')
 shot('fall')
 step(1500,'WRONG')
 shot('lava')
 step(1610,'WRONG')
 shot('gameover')
 step(1670,'RESULT')
 shot('loss')
 print('errors',errors)
 assert not errors
 b.close()
