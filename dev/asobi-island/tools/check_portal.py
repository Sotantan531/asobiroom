"""Check a production-shaped bundle on local workerd using only a test cookie.
Start `node ops/local-preview.mjs` first. No credentials or remote hosts.
"""
import os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
host='http://127.0.0.1:'+str(int(os.getenv('PORT','5141')))
url=host+'/dev/asobi-island/'
out=Path(os.getenv('SHOTS','test-results/portal'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),
     args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 t=b.new_context(viewport={'width':1066,'height':656}, device_scale_factor=1)
 errors=[]
 p=t.new_page()
 p.set_default_timeout(300000)
 p.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings",JSON.stringify({quality:1,environment:0}))')
 def until(predicate):
    end=time.monotonic()+300
    while time.monotonic()<end:
        if errors:raise RuntimeError(errors)
        if p.evaluate(predicate):return
        p.wait_for_timeout(75)
    raise RuntimeError(predicate)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.on('request',lambda r:errors.append('external '+r.url) if not r.url.startswith((host,'data:','blob:')) else None)
 p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
 p.goto(url)
 assert p.get_by_text('開発者専用ログイン').count()==1
 assert not p.locator('canvas').count()
 assert t.request.post(host+'/fixture-login').status==204
 response=p.goto(url+'?lab&still')
 expected='b1'*20
 assert response.headers['x-asobiroom-preview']==expected
 assert 'noindex' in response.headers['x-robots-tag']
 assert 'no-store' in response.headers['cache-control']
 until("window.island?.ready || document.querySelector('#boot.fatal')")
 assert not p.locator('#boot.fatal').count(),errors
 until('!!AsobiRoom.open')
 assert p.evaluate("devArcade.summary().profile.name==='テスト'")
 p.evaluate('island.time=1.21;island.render(0)')
 p.screenshot(path=out/'portal-title.jpg',quality=95,animations='disabled')
 def check_settings():
    # Playwright considers opacity:0 visible. Check both layers with real
    # animations before taking any screenshot that could finish them.
    p.wait_for_function("""() => {
        const panel = document.querySelector('#popup .panel-settings');
        return panel && [panel, panel.closest('.veil')].every(el =>
            getComputedStyle(el).opacity === '1' && el.getClientRects().length);
    }""", timeout=10000)
    assert p.evaluate('AsobiRoom.clock.paused && !island.shared && island.app.inert')
    done=p.locator('#popup .btnLine [data-cmd=close]')
    assert done.evaluate("""el => {
        const {x,y,width,height}=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x+width/2,y+height/2));
    }""")
    return done
 gear=p.locator('#app [data-cmd=settings]')
 gear.click()
 check_settings().click()
 assert p.evaluate('!AsobiRoom.clock.paused && !island.app.inert && !island.hub.blocked')
 assert gear.evaluate('el=>el===document.activeElement')
 p.locator('asobi-controls [data-panel=more]').first.click()
 p.locator('asobi-controls [data-action=favorite]').click()
 assert p.evaluate('JSON.parse(localStorage.getItem("asobiroom.library.dev.favorites.v1")).includes("asobi-island")')
 assert p.evaluate('!localStorage.getItem("asobiroom.catalog.favorites.v1")')
 p.keyboard.press('Escape')
 p.locator('[data-cmd=menu]').first.click()
 p.locator('[data-cmd=free]').first.click()
 def capture(s):
    print('Checking',s,round(time.monotonic(),1),flush=True)
    until('[...document.querySelectorAll("img")].every(i=>i.complete)')
    failed=p.evaluate('[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)')
    assert not failed,(failed,errors)
    p.screenshot(path=out/(s+'.jpg'),quality=95,animations='disabled')
 seen=set()
 def visit():
    ids=p.locator('.gameTile').evaluate_all("b=>b.map(el=>Number(el.dataset.cmd.split(':')[1]))")
    until('[...document.querySelectorAll(".gameTile img")].every(i=>i.complete&&i.naturalWidth)')
    return set(ids)
 capture('library')
 for turn in range(16):
    ids=visit()
    assert ids
    seen.update(ids)
    btn=p.locator('[data-cmd="libpage:'+str(turn+1)+'"]')
    if not btn.count() or btn.is_disabled():break
    btn.click()
 print('Validated',len(seen),'actual cards',sorted(seen),flush=True)
 assert seen==set(range(1,71))=={int(f.stem) for f in Path('public/captures').glob('*.webp')}
 p.locator('[data-cmd="filter:3"]').click()
 fresh=set()
 for idx in range(6):
    p.select_option('#island-pages',str(idx))
    fresh.update(visit())
    if idx in (0,3,5):capture('new-'+str(idx))
 assert fresh==({35}|set(range(37,71)))
 print('New arrivals',len(fresh),flush=True)
 p.locator('[data-cmd="filter:1"]').click()
 capture('library-jungle')
 p.locator('[data-cmd="game:19"]').click()
 for cmd in ['count:1','select:1','team','level:2','begin']:
    p.locator('[data-cmd="'+cmd+'"]').first.click()
 until('!island.loading')
 p.evaluate('island.advance(1.8);island.render(0)')
 capture('brief')
 p.locator('[data-cmd="next"]').first.click()
 until('!island.loading')
 p.evaluate('island.advance(4.23);island.render(0)')
 capture('play')
 assert p.evaluate('island.session.playing && island.session.s.challenge.id===19')
 p.keyboard.press('p')
 assert p.evaluate('AsobiRoom.clock.paused && island.shared')
 capture('pause')
 p.locator('asobi-controls [data-click=island-settings]').click()
 check_settings()
 p.keyboard.press('Escape')
 assert p.evaluate('!AsobiRoom.clock.paused && !island.modal && !island.hub.blocked')
 p.evaluate('island.advance(120);island.advance(2);island.render(0)')
 assert p.evaluate('island.session.s.stage.type==="podium"')
 capture('podium')
 p.locator('[data-cmd="watch"]').click()
 until('!island.loading')
 p.locator('[data-cmd="speed"]').click()
 p.evaluate('island.advance(3);island.render(0)')
 assert p.evaluate('island.session.playback && island.session.sim.time>2')
 capture('watch')
 p.locator('[data-cmd="endWatch"]').click()
 assert p.evaluate('island.session.s.stage.type==="podium"')
 p.locator('[data-cmd=next]').first.click()
 p.evaluate('island.advance(1.5);island.render(0)')
 capture('finish')
 assert p.evaluate('island.session.s.stage.type==="finish"')
 p.locator('[data-cmd="browse"]').click()
 assert p.evaluate('island.page==="library"')
 print('Game complete. Console and asset errors:',errors,flush=True)
 assert not errors
 b.close()
