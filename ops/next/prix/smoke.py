"""Browser exercise of build.mjs outputs behind the private preview paths.
Only localhost is allowed. No production document or live room is used.
"""
from pathlib import Path
from contextlib import contextmanager
from urllib.parse import urlsplit
import os
import subprocess
import sys

from playwright.sync_api import expect, sync_playwright


@contextmanager
def portal(output, prior):
    process = subprocess.Popen(
        ['node', str(Path(__file__).with_name('local.mjs')), str(output), str(prior)],
        stdout=subprocess.PIPE, encoding='utf-8')
    try:
        origin = process.stdout.readline().strip()
        assert origin.startswith('http://127.0.0.1:'), origin
        yield origin
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def check(browser, origin, build, output):
    errors, documents, sockets = [], {}, []
    root = origin + '/dev/platform/grand-prix/'

    def restrict(route):
        url = route.request.url
        if url.startswith(origin+'/dev/platform/'):
            return route.continue_()
        errors.append('outbound attempt '+urlsplit(url).path)
        route.abort()

    def record(response):
        if response.status >= 400:
            errors.append((response.status, response.url))
        if response.request.resource_type == 'document':
            documents[response.url] = response.headers

    def join(width, height, code=''):
        mobile = width < 800
        ctx = browser.new_context(viewport=dict(width=width, height=height),
            is_mobile=mobile, has_touch=mobile, locale='ja-JP', service_workers='block')
        ctx.route('**/*', restrict)
        ctx.add_init_script("""
            const Local=window.WebSocket;
            window.WebSocket=class extends Local{
              constructor(url,...options) {
                if(new URL(url).host!==location.host)throw Error('refusing external socket');
                super(url,...options);
              }
            };
        """)
        page = ctx.new_page()
        page.set_default_timeout(35000)
        page.on('pageerror', lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('response', record)
        page.on('websocket', lambda w:sockets.append(w.url))
        page.goto(root + ('#'+code if code else ''))
        return page

    a = join(1366, 768)
    expect(a.locator('#room-entry')).to_be_visible()
    expect(a.locator('#dailyLink')).to_be_visible()
    assert a.locator('.top a').get_attribute('href') == '/dev/#builds'
    assert not sockets
    a.screenshot(path=output/'cup-1366.png',full_page=True)
    a.click('#room-entry')
    a.fill('#pin', '7391')
    for i, title in enumerate(['bowling','kyudo']):
        a.locator('#course .options select').nth(i).select_option(title)
    a.click('#openRoom')
    expect(a.locator('#netReady')).to_be_visible()
    code = a.url.split('#')[-1]
    assert len(code)==6 and code.isdigit()
    b = join(390,844, code)
    b.fill('#pin','7391')
    b.tap('#joinRoom')
    expect(b.locator('.member[data-self=true]')).to_be_visible()
    b.reload()
    expect(b.locator('.member[data-self=true]')).to_be_visible(timeout=20000)
    b.screenshot(path=output/'seats-390.png',full_page=True)
    b.tap('#netReady')
    a.click('#netReady')
    a.click('#netOpen')
    a.click('#netStart')
    frame = a.frames[-1]
    aim = frame.locator('body')
    expect(aim).to_have_attribute('data-phase','aim',timeout=60000)
    pin = frame.locator('#pinCall').text_content()
    frame.locator('#gameCanvas').focus()
    for _ in range(7):
        a.keyboard.press('Shift+Arrow'+('Right' if '10' in pin else 'Left'))
    frame.click('#rollButton')
    expect(frame.locator('#award')).to_be_visible(timeout=40000)
    print('First shot',frame.locator('#sportResult').inner_text(),flush=True)
    a.screenshot(path=output/'pins-1366.png')
    a.reload()
    expect(a.locator('#netStart')).to_be_visible(timeout=20000)
    a.click('#netStart')
    expect(a.frames[-1].locator('body')).to_have_attribute('data-phase','aim',timeout=60000)
    expect(a.frames[-1].locator('#sportCounter')).to_contain_text('2 / 3')
    assert len(sockets)>=4 and len(documents)>=2
    assert any('race.html' in k for k in documents)
    for url, headers in documents.items():
        assert headers['x-preview-build']==build, url
        assert 'noindex' in headers['x-robots-tag']
        assert headers['cache-control']=='private, no-store'
        assert headers.get('x-frame-options')==('SAMEORIGIN' if 'race.html' in url else 'DENY')
    assert not errors,errors[:5]
    b.context.close()
    a.context.close()
    print('GP8 packed client, loopback room, touch, seat recovery, bowling and CSP PASS', flush=True)


if __name__=='__main__':
    artifact = Path(sys.argv[1]).resolve()
    target = Path(sys.argv[2]).resolve()
    target.mkdir(exist_ok=True,parents=True)
    import json
    rev = json.loads((artifact/'report.json').read_text())['rev']
    expect.set_options(timeout=30000)
    with portal(artifact, os.environ['NEXT_PRIX_SOURCE']) as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
            args=['--disable-gpu','--disable-webgl','--no-sandbox','--disable-background-networking'])
        check(browser,origin,rev,target)
        browser.close()
