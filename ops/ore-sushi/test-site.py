"""Run from the repo with Chromium, Playwright and Node 24; no network traffic.
Every asset is served from disk. Every API response comes from a new in-memory
copy of the actual stats Worker. No game code, animation clocks or scores are
replaced. Optionally pass a directory for screenshots.
"""
import json
import os
from pathlib import Path
from subprocess import PIPE, Popen
import sys
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
out = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
if out:
    out.mkdir(parents=True, exist_ok=True)
origin = 'https://asobiroom.net'
api = 'https://asobiroom-stats.aza106302.workers.dev'
requests, errors = [], []


def serve(route):
    req = route.request
    u = urlsplit(req.url)
    if req.url.startswith(origin + '/') and req.method in ('GET', 'HEAD'):
        path = (root / unquote(u.path).lstrip('/')).resolve()
        if path.is_dir():
            path /= 'index.html'
        if path.is_relative_to(root) and path.is_file():
            return route.fulfill(path=path)
    if req.url.startswith(api + '/api/'):
        headers = {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type',
                   'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'}
        if req.method == 'OPTIONS':
            return route.fulfill(status=204, headers=headers)
        suffix = u.path + ('?' + u.query if u.query else '')
        requests.append((req.method, suffix))
        print(json.dumps(dict(path=suffix, method=req.method, body=req.post_data)),
              file=proc.stdin, flush=True)
        res = json.loads(proc.stdout.readline())
        if res['status'] != 200:
            errors.append((u.path, res['status']))
        return route.fulfill(status=res['status'], headers=headers, body=res['body'],
                             content_type='application/json')
    errors.append((u.hostname, u.path))
    return route.abort()


def shot(name):
    if out:
        page.screenshot(path=out / (name + '.png'), timeout=60000)


def capture():
    for _ in range(30):
        page.wait_for_selector('#paused[open],#skip:visible,#result[open]', timeout=60000)
        if page.is_visible('#paused'):
            # Shader compilation on a CPU renderer can trigger the same stall
            # protection as returning from another app on a slow phone.
            page.tap('#resume')
        else:
            break
    if page.is_visible('#skip'):
        page.tap('#skip')
    page.wait_for_selector('#result[open]')
    page.wait_for_function("!document.querySelector('#stats').textContent.includes('集計中')")
    print(page.inner_text('#stats').replace('\n', ' '), flush=True)


def ranks():
    return [pair for pair in requests if pair[1].startswith('/api/ore-sushi')]


with sync_playwright() as pw, Popen(
        ['node', '--no-warnings', str(Path(__file__).with_name('isolated-stats.mjs'))],
        stdin=PIPE, stdout=PIPE, text=True) as proc:
    browser = pw.chromium.launch(
        executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
        args=['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-webgl', '--enable-gpu'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True,
                            service_workers='block')
    page.context.route('**/*', serve)
    page.context.route_web_socket('**/*', lambda ws: ws.close())
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.drafts = []
      window.open = url => { drafts.push(url) }
      localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'low',measure:true}))
    """)
    page.set_default_timeout(90000)
    expect.set_options(timeout=30000)
    try:
        page.goto(origin + '/ore-sushi/')
        page.wait_for_selector('#start')
        page.evaluate('asobiPlayer.ready()')
        print('title and profile ready', flush=True)
        assert not ranks()
        assert not page.locator('#practice, #opponents, #training-result').count()
        assert 'ボス練習' not in page.inner_text('body')
        for width, height in [(320, 568), (844, 390), (1280, 720), (390, 844)]:
            page.set_viewport_size({'width': width, 'height': height})
            page.wait_for_timeout(600)
            for el in ['#choose', '#start', '#open-guide', '#open-ranking', '#open-settings']:
                box = page.locator(el).bounding_box()
                assert box and box['x'] >= 0 and box['y'] >= 0 and box['y'] + box['height'] <= height + 1
                assert box['x'] + box['width'] <= width + 1
            shot('title-' + str(width))
        page.tap('asobi-controls button[data-panel=more]')
        page.tap('asobi-controls [data-action=favorite]')
        expect(page.locator('asobi-controls [data-action=favorite]')).to_have_attribute('aria-pressed', 'true')
        page.keyboard.press('Escape')
        page.wait_for_function('!AsobiRoom.clock.paused')
        assert page.evaluate("JSON.parse(localStorage.getItem('asobiroom.catalog.favorites.v1')).includes('ore-sushi')")
        page.tap('#choose')
        page.tap('#rice-tab')
        page.tap('#names button:nth-child(2)')
        page.tap('#plate-tab')
        page.tap('#names button:nth-child(2)')
        shot('custom')
        page.tap('#decide')
        assert not ranks()
        page.tap('#start')
        page.wait_for_selector('#game')
        shot('race')
        capture()
        assert '1位' in page.inner_text('#stats'), errors
        assert ranks() == [('POST', '/api/ore-sushi/start'), ('POST', '/api/ore-sushi')], ranks()
        assert not page.evaluate('drafts.length')
        page.tap('#share')
        draft = parse_qs(urlsplit(page.evaluate('drafts[0]')).query)
        assert draft['url'] == [origin + '/ore-sushi/']
        assert all(word in draft['text'][0] for word in ('#俺は回転寿司', 'スコア', '称号', '周'))
        shot('result')
        page.tap('#result [data-open=ranking]')
        page.wait_for_selector('#ranking li')
        assert page.evaluate("document.querySelector('#ranking li').innerText.includes(asobiPlayer.get().name)")
        page.select_option('#period', 'week')
        page.wait_for_selector('#ranking li')
        shot('board')
        assert len(ranks()) == 4, ranks()
        page.tap('#ranking [data-close]')
        page.tap('#retry')
        page.wait_for_selector('#game')
        page.keyboard.press('p')
        page.wait_for_function('AsobiRoom.clock.paused')
        page.keyboard.press('p')
        page.wait_for_function('!AsobiRoom.clock.paused')
        page.keyboard.press('Escape')
        page.wait_for_selector('#resume', timeout=5000)
        page.tap('#resume')
        cdp = page.context.new_cdp_session(page)
        points = []
        for index, selector in enumerate(('#right', '#jump')):
            b = page.locator(selector).bounding_box()
            points.append(dict(x=b['x'] + b['width'] / 2, y=b['y'] + b['height'] / 2, id=index + 1))
        cdp.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=points))
        expect(page.locator('#controls .down')).to_have_count(2)
        cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        cdp.detach()
        page.keyboard.press('Escape')
        page.tap('#paused [data-home]')
        page.wait_for_selector('#start')
        assert [pair for pair in ranks() if pair[0] == 'POST'] == [
            ('POST', '/api/ore-sushi/start'), ('POST', '/api/ore-sushi'), ('POST', '/api/ore-sushi/start')]
        assert requests.count(('POST', '/api/activity')) == 2
        assert requests.count(('POST', '/api/community')) >= 2
        # A private replay can still be played and exported. Neither
        # endpoint should see a private run or receive a late result.
        n = len(ranks())
        page.evaluate("asobiPlayer.setCommunityPublish(false)")
        page.tap('#start')
        page.wait_for_selector('#game')
        page.keyboard.down('a')
        page.keyboard.down('Space')
        expect(page.locator('#controls .down')).to_have_count(2)
        page.keyboard.up('a')
        page.keyboard.up('Space')
        capture()
        assert '非公開' in page.inner_text('#stats') and len(ranks()) == n
        # Measure the actual offline mix, including the fallback recorder.
        levels = page.evaluate("""async () => {
          const { sound } = await import('/ore-sushi/audio.js')
          const track = sound({mute:false, music:0, fx:1})
          const volume = AsobiRoom.setVolume
          track.start()
          const peak = async () => {
            const buffer = await track.render(0.25, [[0.02,'jump',1]])
            return Math.max(...buffer.getChannelData(0).map(Math.abs))
          }
          const full = await peak()
          volume('effects', 50)
          volume('master', 50)
          const reduced = await peak()
          const stream = track.record()
          stream?.close()
          volume('muted', true)
          const silent = await peak()
          const muted = !track.audible() && !track.record()
          return [full,reduced,silent,muted]
        }""")
        full, reduced, silent, muted = levels
        assert full > 0 and abs(reduced / full - 0.25) < 0.001 and silent == 0 and muted, levels
        assert not errors, errors
        print('PASS privacy, recording mute and output levels', levels)
        print('PASS favorites, order, profile, score, week, X draft, retry, shared and game pause, multitouch')
    finally:
        print('API paths', requests, 'errors', errors, flush=True)
        if errors or sys.exc_info()[0]:
            shot('error')
        browser.close()
