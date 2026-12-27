"""Local Chromium smoke, UI and journey regression. Start a static server at the repo root.
python ops/test-treasure-rail.py http://127.0.0.1:3022/treasure-rail/ /tmp/rail
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import sys

url,folder=sys.argv[1:3]
assert urlsplit(url).hostname in ('localhost','127.0.0.1')
dest=Path(folder)
dest.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport=dict(width=390,height=844),has_touch=True)
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    pg.on('request',lambda r:errors.append(r.url) if not r.url.startswith(urlsplit(url).scheme+'://'+urlsplit(url).netloc+'/') else None)
    pg.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
    pg.goto(url+'?test=1')
    pg.wait_for_function('!!window.rail')
    def step(ms=0,phase=None):
        state=pg.evaluate('ms=>rail.step(ms)',ms)
        if phase:assert phase==state['phase'],state
        return state
    def snap(key):
        pg.wait_for_timeout(540)
        pg.screenshot(path=dest/(key+'.png'))
    def resize(w,h):
        pg.set_viewport_size(dict(width=w,height=h))
        pg.wait_for_timeout(100)
        step()
    def tap(sel):
        pg.locator(sel).tap()
    def check():
        assert pg.evaluate("""()=>[...document.querySelectorAll('button,#card,#menu p,#hint,#hud')].every(b=>{
          if(b.closest('dialog'))return true
          const r=b.getBoundingClientRect()
          if(!r.width)return true
          return r.top>=-1&&r.bottom<=innerHeight+1&&r.x>=-1&&r.right<=innerWidth+1&&b.scrollWidth<=b.offsetWidth+1
        })"""),pg.evaluate('()=>[innerWidth,innerHeight]')
    step(550)
    snap('title')
    tap('#mute')
    assert pg.evaluate('AsobiRoom.levels.muted')
    tap('#mute')
    tap('#help')
    tap('#guide button')
    sizes=[(375,667),(390,844),(430,932),(768,1024),(844,390),(1440,900),(1920,1080)]
    for w,h in sizes:
        resize(w,h)
        check()
        if w in (375,844,1440,768):snap(f'menu-{w}')
    resize(390,844)
    tap('#start')
    step(910,'launch')
    step(800,'ask')
    before=step(2500,'ask')
    tap('#left')
    pg.keyboard.press('Escape')
    assert pg.locator('#break').is_visible() and step()['paused']
    pg.keyboard.press('Escape')
    assert not step()['paused']
    tap('#pause')
    pg.locator("#motion").click()
    pg.locator("#motion").click()
    assert step(60000)['until']==before['until']
    tap('#break [data-close]')
    assert not step()['paused']
    tap('#right')
    assert step(1500)['side']==1
    for w,h in sizes:
        resize(w,h)
        check()
        if w in (375,844,1440,768):snap(f'question-{w}')
    resize(390,844)
    for stage in range(5):
        if stage:
            step(1650,'ask')
            step(4900)
        state=step(2250,'ask')
        assert stage==state['stage']
        snap('area'+str(stage+1))
        print(stage,state['stats'],flush=True)
        key='ArrowRight' if state['right']==1 else 'ArrowLeft'
        pg.keyboard.press(key)
        pg.keyboard.press('Enter')
        step(125,'rush')
        step(1050,'fork')
        if stage==0:snap('gate')
        step(940,'got')
        if stage==1:snap('jewel')
        step(1100,'got')
        if stage==2:snap('cheer')
        step(1400,'launch' if stage<4 else 'finish')
    step(1520,'finish')
    snap('finish')
    state=step(1900,'result')
    snap('score')
    assert state['score']>=5000
    tap('#retry')
    assert step(1700,'ask')['score']==0
    assert step(9999,'ask')['until']==1
    step(1,'fork')
    step(750,'fail')
    step(1500,'result')
    assert '未選択' in pg.locator('#log').inner_text()
    tap('#result [data-home]')
    step(500,'home')
    tap('#practice')
    tap('#stages button:nth-child(4)')
    state=step(1700,'ask')
    assert state['stage']==3 and state['until']==15000
    miss='#left' if state['right']==1 else '#right'
    tap(miss)
    step(15000,'fork')
    step(1950,'fail')
    snap('fall')
    step(1600,'result')
    tap('#retry')
    state=step(1750,'ask')
    win='#right' if state['right']==1 else '#left'
    tap(win)
    tap(win)
    pg.keyboard.press('Enter')
    step(510,'rush')
    step(2400,'got')
    step(2600,'result')
    assert pg.locator('#result h2').inner_text()=='正解！'
    tap('#result [data-home]')
    step(1000,'home')
    assert int(pg.locator('#best').inner_text().replace(',','').split()[0])>=5000
    print('after cycle',step()['stats'])
    assert not errors,errors
    print('PASS')
    b.close()
