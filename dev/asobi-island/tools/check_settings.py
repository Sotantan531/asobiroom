"""Tap through settings on a local preview, including the shared controls."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SHOTS', 'test-results/settings'))
out.mkdir(exist_ok=True, parents=True)
host = 'http://127.0.0.1:' + str(int(os.getenv('PORT', '5141')))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME', '/usr/bin/chromium'),
        args=['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'])
    ctx = browser.new_context(has_touch=True)
    assert ctx.request.post(host + '/fixture-login').status == 204
    page = ctx.new_page()
    page.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings",JSON.stringify({quality:1,environment:0}))')
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.set_default_timeout(180000)
    page.goto(host + '/dev/asobi-island/?lab&still')
    gear = page.locator('#app [data-cmd=settings]')
    gear.wait_for()

    def check_panel():
        page.wait_for_function("""()=>['.veil','.panel-settings'].every(sel=>{
            const el=document.querySelector(sel);
            return el && getComputedStyle(el).opacity==='1';
        })""", timeout=30000)
        assert page.evaluate("island.modal && !island.hub.pointers && AsobiRoom.clock.paused")
        blocked = page.evaluate("""()=>[...document.querySelectorAll('#popup button, #popup input, #popup select')].filter(el=>{
            const r=el.getBoundingClientRect();
            return !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(el=>el.outerHTML.slice(0,75))""")
        assert not blocked, blocked

    def check_resume():
        assert page.evaluate("!island.modal && island.hub.pointers && !AsobiRoom.clock.paused && !island.app.inert")
        assert not errors, errors

    for w, h in [(390,844), (667,375), (320,568), (844,390), (970,610)]:
        page.set_viewport_size({'width':w, 'height':h})
        gear.tap()
        check_panel()
        page.screenshot(path=out/f'gear-{w}.jpg', quality=94)
        page.locator('#popup [data-cmd=quick]').tap()
        check_panel()
        page.locator('#popup .btnLine [data-cmd=close]').tap()
        check_resume()
        page.locator('asobi-controls [data-panel=more]').first.tap()
        page.locator('asobi-controls [data-click=island-settings]').tap()
        check_panel()
        page.locator('#popup [data-cmd=favorite]').tap()
        page.locator('asobi-controls header [data-action=close]').tap()
        check_panel()
        page.locator('#popup .cornerClose').tap()
        check_resume()
        page.locator('asobi-controls [data-panel=audio]').first.tap()
        page.locator('asobi-controls header [data-action=close]').tap()
        check_resume()
        print('Settings, nested menu, audio and resume passed', w, h, flush=True)
    browser.close()
