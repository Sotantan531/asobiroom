"""Build the guide package in memory. No external HTTP, APIs or WS."""
from base64 import b64decode
import json
import mimetypes
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = '/dev/platform/features/'
ORIGIN = 'http://localhost'
BUILD = """
import {addLessons} from './ops/dev-lessons.mjs';
import {readFileSync} from 'node:fs';
const assets = addLessons({}, readFileSync);
for (const [name, value] of Object.entries(assets))
  assets[name] = Buffer.from(value).toString('base64');
process.stdout.write(JSON.stringify(assets));
"""


def check(browser, files, width):
    errors = []
    phone = width < 800
    ctx = browser.new_context(viewport=dict(width=width, height=844 if phone else 900),
                              is_mobile=phone, has_touch=phone, service_workers='block',
                              color_scheme='dark' if phone else 'light', locale='ja-JP',
                              reduced_motion='reduce')
    page = ctx.new_page()
    page.set_default_timeout(10000)
    expect.set_options(timeout=10000)
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    def serve(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.method != 'GET' or not req.url.startswith(ORIGIN + '/dev/platform/'):
            errors.append(req.url)
            return route.abort()
        if path.endswith('/'):
            path += 'index.html'
        key = path.removeprefix(BASE)
        if key in files:
            return route.fulfill(body=files[key], content_type=mimetypes.guess_type(key)[0])
        key = key.removeprefix('/dev/platform/')
        if key.startswith(('thumbs/', 'billiards/vendor/', 'assets/home/previews/')) or key == 'icon-192.png':
            local = (ROOT / key).resolve()
            if local.is_relative_to(ROOT) and local.is_file():
                return route.fulfill(path=local)
        errors.append(path)
        return route.abort()

    ctx.route('**/*', serve)
    ctx.route_web_socket('**/*', lambda ws: ws.close())
    click = page.tap if phone else page.click
    loc = page.locator
    guides = sorted(key[:-10] for key in files if key.startswith('guides/') and key.endswith('index.html'))
    assert len(guides) == 18
    original = ctx.storage_state()
    try:
        for path in guides:
            game = path.split('/')[1]
            page.goto(ORIGIN + BASE + path)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), path
            assert page.evaluate('''[...document.querySelectorAll('a')].every(a=>
                a.origin===location.origin && a.pathname.startsWith('/dev/'))'''), path
            expect(loc('meta[name=robots]')).to_have_attribute('content', 'noindex,nofollow,noarchive')
            expect(loc('video')).to_have_attribute('preload', 'none')
            if game == 'darts':
                click('.out-targets [value="T20"]')
                expect(loc('[data-out="double"]')).to_contain_text('バースト')
            elif game == 'kyudo':
                click('.kyudo-scenes button[value="wind"]')
                click('.kyudo-choices button >> nth=1')
                expect(loc('#kyudoCount')).to_contain_text('4 / 4')
                expect(loc('a[href="/dev/kyudo/"]').first).to_be_attached()
            elif game == 'crystal-pop':
                click('.gem-directions [data-direction="右"]')
                expect(loc('.gem-note strong')).to_contain_text('180点')
            elif game == 'reversi':
                loc("#practice").scroll_into_view_if_needed()
                click('.rv-steps button:first-child')
                click('.rv-spot:not([hidden]) >> nth=0')
                click('.rv-corner')
                expect(loc('.rv-counts span').first).to_have_attribute('aria-label', '黒4枚、白8枚')
            elif game == 'bowling':
                click('#spareRight')
                expect(loc('#spareResult')).to_contain_text('10番をカバー')
            elif game == 'zero-dive':
                click('.dive-check')
                expect(loc('.dive-result')).to_contain_text('押しすぎ')
            elif game == 'sector-02':
                click('.hall-subtitles')
                click('.hall-next')
                expect(loc('.hall-label')).to_have_text(re.compile('^[左右].+'))
            elif game == 'new-year-jump':
                click('.jump-examples [value="-300"]')
                expect(loc('.jump-output')).to_contain_text('頂点')
            if game in ('choice-ten', 'darts'):
                loc('video').evaluate('video=>video.play()')
                page.wait_for_function('document.querySelector("video").currentTime > 0')
            assert not errors, errors
        print('PASS', width, '18 guides and 8 exercises, two movie samples', flush=True)
        for game in ('darts', 'reversi'):
            guide = ORIGIN + BASE + 'guides/' + game + '/#practice'
            page.goto(guide)
            for number in [1, 2]:
                if game == 'darts':
                    total = '60' if number == 1 else '21'
                    click('a[href$="remaining=' + total + '"]')
                    expect(loc('.score strong')).to_have_text(total)
                    for value, multiplier in ([(20, 1), (20, 2)] if number == 1 else [(1, 1), (10, 2)]):
                        count = page.evaluate('impacts.length + 1')
                        page.evaluate('([n,m])=>cpuFlight(...targetCenter(n,m))', [value, multiplier])
                        page.wait_for_function('n=>impacts.length===n', arg=count)
                    click('#stage')
                    expect(loc('#modalTitle')).to_have_text('2投で成功！')
                    click('.drillFoot a:first-child')
                else:
                    click(f'a[href$="corner-{number}"]')
                    expect(loc('#matchText')).to_contain_text('角の練習・記録なし')
                    page.keyboard.press('h')
                    page.keyboard.press('Enter')
                    expect(loc('#status')).to_have_text(re.compile('白が A1|A1 を守れました'))
                    click('#menu')
                expect(page).to_have_url(guide)
                assert ctx.storage_state() == original
                assert not errors, errors
            print('PASS', width, game, 'two live drills, return, no records or external requests', flush=True)
    finally:
        if errors:
            print('Errors', errors, flush=True)
        ctx.close()


if __name__ == '__main__':
    payload = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', BUILD], cwd=ROOT))
    files = {k: b64decode(v) for k, v in payload.items()}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'))
        for width in (1440, 390):
            check(browser, files, width)
        browser.close()
