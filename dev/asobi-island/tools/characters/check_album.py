"""Exercise the exported self-contained album. No external requests allowed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os
doc=Path(sys.argv[1])
shots=Path(sys.argv[2])
shots.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),
        args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':1240,'height':755},device_scale_factor=1)
    errors=[]
    page.on('request',lambda r:errors.append('external '+r.url[:48]) if not r.url.startswith("data:") else None)
    page.on('console',lambda m:errors.append(m.text[:620]) if m.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(180000)
    page.set_content(doc.read_text(),wait_until='load')
    print('loaded',errors,flush=True)
    assert not errors,errors
    page.wait_for_function("document.querySelector('output').hidden===false||document.querySelector('#note').textContent.includes('WebGL')")
    assert not errors,errors
    assert page.locator('#moves option').count()==28

    def draw(tag):
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        assert page.evaluate("document.body.scrollWidth<=innerWidth+1"),tag
        assert not errors,errors
        page.screenshot(path=shots/(tag+'.jpg'),quality=96,animations='disabled')
        print(tag,flush=True)
    def actor(n):
        page.locator('#cast button').nth(n).click()
    def view(n):
        page.locator('#views button').nth(n).click()
    draw('kai')
    actor(1)
    draw('marine-idle')
    page.select_option('#moves','win')
    page.locator('#phase').fill('175')
    view(2)
    draw('peace')
    page.click('#focus')
    draw('isolated')
    view(3)
    draw('left')
    canvas=page.locator('#stage')
    canvas.focus()
    for i in range(4):page.keyboard.press('ArrowRight')
    page.keyboard.press('+')
    page.locator('#reset').click()
    page.click('#focus')
    page.select_option('#moves','roll')
    page.select_option('#speed','0.25')
    page.click('#play')
    assert page.locator('#play').get_attribute('aria-label')=='一時停止'
    page.click('#play')
    page.locator('#phase').fill('730')
    assert page.locator('#play').get_attribute('aria-label')=='再生'
    page.select_option('#moves','idle')
    actor(2)
    view(2)
    draw('map')
    actor(3)
    draw('glove')
    view(1)
    page.set_viewport_size(dict(width=390,height=844))
    draw('phone')
    page.set_viewport_size(dict(width=844,height=390))
    view(0)
    draw('wide')
    page.set_viewport_size(dict(width=320,height=568))
    draw('compact')
    page.set_viewport_size(dict(width=482,height=760))
    for i in range(4):
        actor(i)
        for n in (2,3):
            view(n)
            assert ('右手' if n==2 else '左手') in page.locator('output').inner_text()
            draw('close-'+str(i)+'-'+str(n))
    assert not errors,errors
    print('PASS. Four characters, 8 hands, 28 selectable clips, gestures, playback and no network requests.')
    browser.close()
