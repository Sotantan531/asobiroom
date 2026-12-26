"""Test a real saved game, cancellation and both routes out of the departure prompt."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SHOTS', 'test-results/departure'))
out.mkdir(exist_ok=True, parents=True)
host = 'http://127.0.0.1:' + str(int(os.getenv('PORT','5141')))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),
        args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    ctx = browser.new_context(viewport={'width':844,'height':390},has_touch=True)
    assert ctx.request.post(host+'/fixture-login').status == 204
    page = ctx.new_page()
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(180000)
    page.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings", JSON.stringify({quality:1}))')
    page.goto(host+'/dev/asobi-island/?lab' + ('' if os.getenv('LIVE') else '&still'))
    page.wait_for_function("() => window.island?.ready")
    def tap(key):
        page.locator('[data-cmd="'+key+'"]').first.tap(timeout=30000)
    def start(game=1):
        for key in ['menu','free','game:'+str(game),'count:1','select:1','team','level:1','begin']:
            tap(key)
    def brief():
        page.wait_for_function("() => island.session?.s.stage.type==='brief' && !island.loading && !island.modal")
        assert page.evaluate('island.hub.pointers && !AsobiRoom.clock.paused')
    def saved():
        return page.evaluate('localStorage.getItem("asobiroom.island.dev.v1.resume")')
    def prompt():
        page.wait_for_function("() => island.panel==='replace'")
        page.wait_for_timeout(450)
        print('Overlay and dialog',page.evaluate("""()=>[...document.querySelectorAll('.veil,.modal')].map(e=>[getComputedStyle(e).opacity,e.getAnimations().map(a=>a.playState)])"""),flush=True)
        page.wait_for_function("""()=>['.veil','.panel-replace'].every(sel=>getComputedStyle(document.querySelector(sel)).opacity==='1')""",timeout=30000)
        assert page.evaluate('AsobiRoom.clock.paused && !island.hub.pointers')
    assert not saved()
    start()
    brief()
    print('First game started without a save',flush=True)
    original = saved()
    assert original
    page.evaluate("island.menu('title',false)")
    start(2)
    prompt()
    assert 'ジェットスキー' in page.locator('.prior').inner_text()
    page.screenshot(path=out/'departure.jpg',quality=94)
    tap('close')
    assert saved()==original and page.evaluate("island.page==='guide' && !island.modal && !AsobiRoom.clock.paused")
    tap('begin')
    prompt()
    tap('restore')
    brief()
    assert page.evaluate("island.session.s.seed")==json.loads(original)['s']['seed']
    assert page.evaluate("island.session.s.challenge.id") == 1
    page.evaluate("island.menu('title',false)")
    start(2)
    prompt()
    tap('fresh')
    brief()
    assert saved()!=original and page.evaluate('island.session.s.challenge.id') == 2
    assert not errors,errors
    print('Cancel, keep previous save, restore and start fresh passed')
    browser.close()
