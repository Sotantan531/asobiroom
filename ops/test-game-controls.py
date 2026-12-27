"""Chromium fullscreen and pause checks. Only read files inside the checkout."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]

def serve(route):
    url=urlsplit(route.request.url)
    path=(ROOT/url.path.lstrip('/')).resolve()
    if path.is_dir():
        path/='index.html'
    if url.netloc=='localhost' and path.is_relative_to(ROOT) and path.is_file():
        return route.fulfill(path=path)
    if url.path.endswith('.js'):
        return route.fulfill(body='',content_type='text/javascript')
    return route.fulfill(json={},headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'})

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-webgl'])
    for w,h in [(390,844),(1366,768),(320,568)]:
        context=browser.new_context(service_workers='block',has_touch=w<500,viewport={'width':w,'height':h})
        context.route('**/*',serve)
        context.route_web_socket('**/*',lambda ws:ws.close())
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(8500)
        if w==320:
            page.add_init_script("Object.defineProperty(document,'fullscreenEnabled',{value:false})")
        page.goto('http://localhost/crystal-pop/')
        press=page.tap if w<500 else page.click
        press('asobi-controls [data-panel=more]')
        button=page.locator('asobi-controls [data-action=fullscreen]')
        if w==320:
            expect(button).to_have_count(0)
        else:
            press('[data-action=fullscreen]')
            expect(button).to_contain_text('全画面を終了')
            assert page.evaluate('document.fullscreenElement===document.documentElement')
            press('[data-action=fullscreen]')
            expect(button).to_contain_text('全画面で遊ぶ')
            assert page.evaluate('!document.fullscreenElement')
        press('asobi-controls header button')
        press('asobi-controls [data-panel=audio]')
        page.locator('asobi-controls [name=master]').fill('43')
        page.reload()
        press('asobi-controls [data-panel=audio]')
        expect(page.locator('asobi-controls [name=master]')).to_have_value('43')
        assert not errors,errors
        context.close()
        print('PASS',w,h)
    browser.close()
