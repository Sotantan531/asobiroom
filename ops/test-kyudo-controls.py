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
    page.set_default_timeout(120000 if gl else 75000)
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
    x,y=w*.77,h*.54
    if w>=1000:
        page.mouse.move(x,y)
        page.mouse.down()
    else:
        client=page.context.new_cdp_session(page)
        def touch(event,coords):
            client.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=coords))
        touch('touchStart',[dict(x=x,y=y)])
    def move(dx,dy):
        nonlocal x,y
        x+=dx
        y+=dy
        if w>=1000: page.mouse.move(x,y,steps=3)
        else: touch('touchMove',[dict(x=x,y=y)])
    # Follow a deliberate path. The tournament driver tests rapid flicks.
    def draw(dx,dy,ms):
        for _ in range(6):
            page.wait_for_timeout(ms/6)
            move(dx/6,dy/6)
    span=page.eval_on_selector('#stage','el=>Math.min(126, Math.max(48, Math.min(el.clientWidth,el.clientHeight)*.18))')
    page.wait_for_selector('#drawGuide:visible')
    draw(0,-span*1.1,1200)
    page.get_by_text('← 左へ',exact=True).first.wait_for()
    # Interrupt at the first bend. A canceled touch must not loose an arrow.
    if w==390:
        touch('touchCancel',[])
        page.wait_for_selector('#pauseDialog[open]')
        click('resume')
        page.wait_for_selector('#hold:enabled')
        touch('touchStart',[dict(x=x,y=y)])
        page.get_by_text('← 左へ',exact=True).first.wait_for()
    snap('opening')
    draw(-span*.67,0,700)
    page.get_by_text('↙ 左下へ',exact=True).first.wait_for()
    draw(-span*.54,span*.78,1400)
    page.wait_for_selector('#stage[data-phase=kai]')
    move(-min(w,1050)*.19,-min(w,1050)*.08)
    page.wait_for_selector('#stage.full')
    snap('kai')
    if w>=1000: page.mouse.up()
    else: touch('touchEnd',[])
    page.wait_for_selector('#nextArrow:visible')
    snap('review')
    recorded = page.inner_text('#reviewAim')
    click('formReplay')
    page.wait_for_selector('#formReplay[aria-pressed=true]')
    page.wait_for_timeout(1250)
    snap('release')
    page.wait_for_selector('#formReplay[aria-pressed=false]')
    assert page.inner_text('#reviewAim') == recorded
    click('nextArrow')
    page.wait_for_selector('#hold:enabled')
    page.keyboard.down('Space')
    for key,cue in [('ArrowUp','← を押す'),('ArrowLeft','↓ を押す'),('ArrowDown',None)]:
        page.keyboard.down(key)
        if cue: page.get_by_text(cue,exact=True).first.wait_for()
        else: page.wait_for_selector('#stage[data-phase=kai]')
        page.keyboard.up(key)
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
