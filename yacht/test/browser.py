"""Isolated acceptance, resize, reload and frame time checks using real WebGL2."""
import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:3378/'
out=Path(os.getenv('CAPTURES','/workspace/verification'))
out.mkdir(exist_ok=True)
issues=[]
viewports=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024),(1366,768),(1920,1080),(2560,1440),(844,390)]
def view(p,w,h):
 p.set_viewport_size({'width':w,'height':h})
 p.wait_for_timeout(400)
def screenshot(p,name):
 p.screenshot(path=out/(name+'.png'),timeout=60000)
def game(browser,size,fast=False,dpr=1):
 p=browser.new_page(viewport={'width':size[0],'height':size[1]},has_touch=size[0]<760,device_scale_factor=dpr)
 p.on('pageerror',lambda e:issues.append(str(e)))
 p.on('response',lambda r:issues.append(r.url) if r.status>=400 else None)
 p.set_default_timeout(60000)
 if fast:p.add_init_script("localStorage.setItem('asobiroom.dev.yacht.v1.settings',JSON.stringify({quality:'low',reduced:true}))")
 p.goto(base)
 p.wait_for_selector('#loading',state='hidden')
 return p
def run(browser):
 p=game(browser,(390,844))
 screenshot(p,'title-mobile')
 p.tap('#solo')
 assert p.is_visible('#coach')
 p.click('#dismiss')
 p.tap('#roll')
 p.wait_for_selector('#cat6 .active')
 p.keyboard.press('3')
 p.wait_for_timeout(500)
 for w,h in viewports:
  view(p,w,h)
  logs=p.evaluate("""() => {
   const selectors=['#sheet','#hud','#actions','#roll','#confirm','#bonus','.row','.values b','#app']
   return [...document.querySelectorAll(selectors.join(','))].flatMap(x=>{
    const b=x.getBoundingClientRect()
    return b.bottom>innerHeight+1||b.left<-.5||b.right>innerWidth+.5||b.height<1||x.scrollWidth>x.clientWidth+1?[[x.id||x.innerText,x.clientWidth,x.scrollWidth,b.y,b.bottom]]:[]
   })
  }""")
  print('geometry',w,h,logs,flush=True)
  if logs:issues.append([w,h,logs])
  if w in (390,1366,320,844,768,2560):screenshot(p,'board-'+str(w))
 view(p,390,844)
 for i in [1,2,4,5]:p.keyboard.press(str(i))
 assert p.is_disabled('#roll')
 for i in [2,2,2,4]:p.keyboard.press(str(i))
 key='asobiroom.dev.yacht.v1.saved'
 saved=lambda:p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)
 previous=saved()['game']
 assert previous['held']==[True,False,True,False,True]
 p.reload()
 p.wait_for_selector('#loading',state='hidden')
 p.tap('#resume')
 assert saved()['game']==previous
 p.wait_for_timeout(850)
 p.tap('#roll')
 for _ in range(5):p.evaluate("document.getElementById('roll').click()")
 p.wait_for_selector('#cat6 .active')
 p.wait_for_function("document.querySelector('#left b').textContent==='1' && !document.querySelector('#roll').disabled")
 g=saved()['game']
 assert g['rolls']==2 and all(g['dice'][i]==previous['dice'][i] for i in [0,2,4])
 p.keyboard.press('p')
 p.wait_for_function("AsobiRoom.clock.paused")
 p.keyboard.press('Escape')
 p.wait_for_function("!AsobiRoom.clock.paused")
 p.tap('#roll')
 p.wait_for_function("document.querySelector('#left b').textContent==='0'")
 assert p.is_disabled('#roll')
 p.locator('.row .values:has(.zero)').first.tap()
 p.tap('#confirm')
 assert not p.locator('#dialog[open]').count()
 p.wait_for_function("document.querySelector('#round b').textContent==='2'")
 assert saved()['game']['players'][0]['card'].count(0)==1
 for i in range(11):
  p.tap('#roll')
  p.wait_for_selector('#scores .values:enabled')
  p.evaluate("""() => {
    let best=[...document.querySelectorAll('.values:enabled')].sort((a,b)=>Number(b.lastChild.textContent)-Number(a.lastChild.textContent))[0]
    best.click(); document.querySelector('#confirm').click()
    if(document.querySelector('#dialog[open]')) throw Error('Unexpected score confirmation')
  }""")
  if i<10:p.wait_for_function("n=>+document.querySelector('#round b').textContent===n",arg=i+3)
 p.wait_for_selector('#again')
 screenshot(p,'result')
 assert saved() is None
 p.click('#again')
 p.wait_for_function("document.querySelector('#round b').textContent==='1'")
 print('full game, third throw, pause, reload, repeated holds, zero and replay ok',flush=True)
 p.close()
def bench(browser,w,h,dpr):
 p=game(browser,(w,h),dpr=dpr)
 p.click('#solo')
 p.click('#dismiss')
 p.wait_for_timeout(1200)
 stats=p.evaluate("""async()=>{
  const gl=document.querySelector('#board').getContext('webgl2')
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const frames=[],run=async(n)=>{
    let last
    document.querySelector('#roll').click()
    await new Promise(done=>{
      function tick(t){
       if(!document.querySelector('#cat6 .values').disabled)return done()
       if(last!=null && n>0)frames.push(t-last)
       last=t;requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  }
  for(let i=0;i<3;i++)await run(i)
  return {renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'',dpr:devicePixelRatio,frames,avg:frames.length*1000/frames.reduce((a,b)=>a+b,0),p95:frames.sort((a,b)=>a-b)[Math.floor(frames.length*.95)]}
 }""")
 print('FPS',w,h,stats,flush=True)
 p.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 print(b.version,flush=True)
 if 'bench' in sys.argv:
  for spec in [(390,844,1),(1366,768,1),(390,844,2)]:bench(b,*spec)
 else:run(b)
 b.close()
assert not issues,issues
