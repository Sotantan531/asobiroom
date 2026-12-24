"""Interact through the shipped UI. Start a local HTTP server first (port 8771).
Run with optional second argument 'gl' for a WebGL2 pass, otherwise force
compatibility rendering. All external requests, including analytics, are blocked.
"""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

host = "http://127.0.0.1:" + str(int(sys.argv[1] if len(sys.argv)>1 else 8771)) + "/"
gl = len(sys.argv)>2 and sys.argv[2]=='gl'
out = Path(os.getenv("KYUDO_SHOTS","/tmp/kyudo-checks"))
out.mkdir(parents=True, exist_ok=True)
errors=[]
def test(page,w,h):
    page.set_default_timeout(90000 if gl else 40000)
    page.on('console', lambda msg: print(msg.text[:360]) if msg.type=='error' and not msg.text.startswith('Failed to load') else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(host) else r.abort())
    page.on('response',lambda response: errors.append(response.url) if response.status>=400 else None)
    page.goto(host+'kyudo.html',wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled')
    print(w,page.inner_text('#loadMessage'),round(page.evaluate('performance.now()')),flush=True)
    def snap(name):
        page.screenshot(path=out/f"{'gl' if gl else 'cpu'}-{w}-{name}.png")
    def change(id,value): page.select_option('#'+id,str(value))
    def click(id):
        if w<1000:page.tap('#'+id)
        else:page.click('#'+id)
    snap("menu")
    click('rulesOpen')
    change('ruleLanes',3)
    change('ruleArrows',2)
    change('ruleTarget','star')
    change('ruleDivision','female')
    snap('rules')
    click('rulesDone')
    click('customOpen')
    page.fill('#editName','葵')
    change('editStyle','shamen')
    change('editHair','bun')
    change('bowMaterial','genpo')
    change('drawWeight',16)
    snap('edit')
    click('moveDown')
    assert page.input_value('#editLane')=='1' and page.input_value('#editName')=='葵'
    click('moveUp')
    click('customClose')
    if not gl:
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector('#start:enabled')
        click('customOpen')
        assert page.input_value('#drawWeight')=='16' and page.input_value('#bowMaterial')=='genpo'
        assert page.input_value('#editStyle')=='shamen' and page.input_value('#editName')=='葵'
        click('closeDrawer')
    click('start')
    page.wait_for_selector('#hold:enabled')
    snap('breathe')
    print(w,page.text_content('#matchInfo'),flush=True)
    if w>=1000:
        x,y=w*.76,h*.55
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-w*.42,y-w*.124,steps=4)
    else:
        client=page.context.new_cdp_session(page)
        def touch(event,coords):
            client.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=coords))
        touch('touchStart',[dict(x=w*.77,y=h*.54)])
        touch('touchMove',[dict(x=w*.35,y=h*.54-w*.124)])
    page.wait_for_function("document.getElementById('stage').classList.contains('full')")
    snap('kai')
    if w>=1000: page.mouse.up()
    else: touch('touchEnd',[])
    page.wait_for_selector('#nextArrow:visible')
    snap('review')
    click('nextArrow')
    page.wait_for_selector('#hold:enabled')
    page.keyboard.down('Space')
    page.keyboard.down('ArrowLeft')
    page.wait_for_timeout(500)
    page.keyboard.up('ArrowLeft')
    page.keyboard.up('Space')
    page.wait_for_selector('#nextArrow:visible')
    click('nextArrow')
    page.wait_for_selector('#result:visible')
    snap('result')
    print(w,'score',page.inner_text('#resultHits'),'audio',page.evaluate("performance.getEntriesByType('resource').filter(e=>e.name.includes('/kyudo-range/audio/')).length"),'errors',errors,flush=True)
    assert not errors
    click('again')
    page.wait_for_selector('#hold:enabled')
    page.click('button[data-panel=pause]')
    page.click('[data-click=pauseButton]')
    click('pauseHome')
    page.wait_for_selector('#start:enabled')
    page.close()
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
    for w,h in [(1280,800),(390,844),(844,390)]:
        if len(sys.argv)>3 and str(w) not in sys.argv[3:]:continue
        test(browser.new_page(viewport={'width':w,'height':h},has_touch=w<1000,is_mobile=w<1000,device_scale_factor=1),w,h)
    browser.close()
