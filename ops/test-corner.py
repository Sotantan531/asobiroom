"""Offline tests for both Reversi guide positions and the ordinary start."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-webgl'])
    for w,h in [(390,844),(1440,900),(320,568),(844,390)]:
        events=[]
        def serve(r):
            u=urlsplit(r.request.url)
            # Force the repository's built-in Three.js fallback during this offline run.
            if u.hostname=='cdn.jsdelivr.net' and u.path.endswith('/three.module.js'):return r.abort()
            if u.path=='/asobi-activity.js':
                return r.fulfill(body="window.asobiActivity={play:id=>console.log('event:'+id)}",content_type='text/javascript')
            if u.path=='/asobi-player.js':
                return r.fulfill(body="window.asobiPlayer={result:id=>console.log('event:'+id)}",content_type='text/javascript')
            f=(ROOT/u.path.lstrip('/')).resolve()
            if f.is_dir():f/='index.html'
            if f.is_relative_to(ROOT) and f.is_file() and u.hostname=='localhost':return r.fulfill(path=f)
            if u.path.endswith('/adsbygoogle.js'):return r.fulfill(body='',content_type='text/javascript')
            events.append(u.path)
            r.abort()
        ctx=browser.new_context(service_workers='block',viewport={'width':w,'height':h},has_touch=w<1000,reduced_motion='reduce')
        ctx.route('**/*',serve)
        p=ctx.new_page()
        p.set_default_timeout(11000)
        p.on('console',lambda m: events.append(m.text) if m.text.startswith('event:') else None)
        p.on('pageerror',lambda e:events.append(str(e)))
        for example,ply,corner in [(1,6,'B2'),(2,8,'B1')]:
            p.goto('http://localhost/reversi/?practice=corner-'+str(example))
            expect(p.locator('#moves')).to_contain_text('第'+str(ply)+'手')
            back=p.locator('#matchText a')
            expect(back).to_be_visible()
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            for _ in range(20):
                p.keyboard.press('h')
                if p.locator('#status').inner_text().startswith(corner):break
            assert p.locator('#status').inner_text().startswith(corner)
            p.keyboard.press('Enter')
            expect(p.locator('#status')).to_contain_text('白が A1')
            p.locator('#undo').click()
            expect(p.locator('#moves')).to_contain_text('第'+str(ply)+'手')
            if example==1:
                for _ in range(20):
                    p.keyboard.press('h')
                    if p.locator('#status').inner_text().startswith('F5'):break
                p.keyboard.press('Enter')
                expect(p.locator('#status')).to_contain_text('A1 を守れました')
            if w in (390,1440,320,844) and example==1:p.screenshot(path='../scratch/corner-'+str(w)+'.png')
            back.click()
            p.wait_for_url('**/guides/reversi/#practice')
            assert not events,events
        p.goto('http://localhost/reversi/')
        p.click('#start')
        expect(p.locator('#moves')).to_contain_text('最初の一手')
        assert events==['event:reversi'],events
        print('PASS',w,h)
        ctx.close()
    browser.close()
