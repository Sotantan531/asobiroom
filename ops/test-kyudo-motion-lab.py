"""Offline Chromium test of the private motion inspector.

Run python3 ops/test-kyudo-motion-lab.py [--gl] [--preview /tmp/preview/site].
With no --preview, only the in-memory HTML gets the build's private loader.
Set KYUDO_SHOTS to keep the visual checkpoints in a chosen directory.
"""
import argparse
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


parser = argparse.ArgumentParser()
parser.add_argument('--gl', action='store_true')
parser.add_argument('--preview', type=Path)
args = parser.parse_args()
root = (args.preview or Path(__file__).resolve().parents[1]).resolve()
out = Path(os.environ.get('KYUDO_SHOTS', '/tmp/kyudo-motion-lab'))
out.mkdir(parents=True, exist_ok=True)
origin = 'https://local-motion-lab.invalid'
errors = []
page_html = (root / 'kyudo.html').read_text()
if not args.preview:
    # The public HTML must never open the inspector.
    assert 'motion-lab.js' not in page_html
    game = re.search(r"import\('/kyudo-range/game\.js[^']*'\)", page_html)[0]
    page_html = page_html.replace('data-game="kyudo"', 'data-game="kyudo" data-experimental')
    page_html = page_html.replace(game, "import('/kyudo-range/motion-lab.js').then(m=>m.openMotionLab())")
    page_html = re.sub(r'<script\b[^>]*src="/asobi-(?:player|activity)\.js[^"]*"></script>', '', page_html)
assert 'motion-lab.js' in page_html and 'data-experimental' in page_html


def intercept(route):
    # Fulfil every request from disk. No HTTP server, CDN or account needed.
    url = route.request.url
    if not url.startswith(origin + '/'):
        return route.abort()
    name = urlsplit(url).path
    if name == '/guard':
        return route.fulfill(content_type='text/html', body='<body></body>')
    if name == '/kyudo.html':
        return route.fulfill(content_type='text/html; charset=utf-8', body=page_html)
    file = (root / name.lstrip('/')).resolve()
    if file.is_relative_to(root) and file.is_file():
        return route.fulfill(path=file)
    return route.fulfill(status=404)


def snap(name):
    page.evaluate('() => new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
    page.screenshot(path=out / (name + '.png'))


def pose(name, row=0, fraction=0):
    return page.evaluate('''a=>{
        motionLab.phase(...a);
        const s=motionLab.snapshot();
        return {...s, holds:s.arrows.map(a=>a.hold)};
    }''', [name, row, fraction])


def check_layout(width, height):
    page.set_viewport_size({'width': width, 'height': height})
    snap(f'layout-{width}x{height}')
    assert page.evaluate('''()=>{
        const root=document.querySelector('#motion-lab').shadowRoot;
        return [...root.querySelectorAll('*')].every(e=>!e.clientWidth||e.scrollWidth<=e.clientWidth+1)
            && root.getElementById('scene').clientHeight>100;
    }''')


with sync_playwright() as p:
    flags = ['--disable-dev-shm-usage']
    flags += ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] if args.gl else ['--disable-webgl']
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'), args=flags)
    page = browser.new_page(viewport={'width': 1152, 'height': 828}, service_workers='block')
    page.route('**/*', intercept)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + '/guard?motion=1')
    assert page.evaluate("""async()=>{
        const mod=await import('/kyudo-range/motion-lab.js');
        await mod.openMotionLab();
        return !window.motionLab&&!document.getElementById('motion-lab');
    }""")
    page.goto(origin + '/kyudo.html?motion=1')
    page.wait_for_function('!!window.motionLab', timeout=30000)
    ui = page.locator('#motion-lab')
    initial = pose('entry')
    assert initial['holds'] == ['right'] * 4
    assert initial['triangleDiff'] < .0001, initial['triangleDiff']
    snap('entry')
    page.evaluate("""motionLab.guides(['state','arrows','floor','knee','skeleton','ik','bow','string','normal','fingers'])""")
    assert abs(pose('place', 0, .53)['upperToFloor']) < .0001
    placed = pose('place', 0, .79)
    assert placed['holds'][2:] == ['floor', 'floor']
    ui.locator('#measure').scroll_into_view_if_needed()
    snap('placed')
    for row in range(4):
        flip = pose('flip', row, .56)
        assert abs(flip['upperToFloor']) < .0001
        first = pose('feed1', row, .5)
        middle = pose('switch', row, .5)
        second = pose('feed2', row, .5)
        assert first['holds'][row] == second['holds'][row] == 'feed'
        assert middle['holds'][row] == 'left'
        assert first['arrows'][row]['nock']['z'] > middle['arrows'][row]['nock']['z'] > second['arrows'][row]['nock']['z']
        wait = pose('wait', row, .8)
        assert wait['holds'][row] == 'serving' and abs(wait['nockZ']) < .0001
        assert abs(wait['lowerToKnee']) < .0001
        hook = pose('hook', row, .93)
        assert abs(hook['midpointZ']) < .0001 and abs(hook['lowerToKnee']) < .0001
        assert pose('release', row, .27)['holds'][row] == 'flying'
        assert pose('lower', row, .7)['holds'][:row+1] == ['shot'] * (row+1)
    retrieval = pose('retrieve', 2, .56)
    assert retrieval['holds'] == ['shot', 'shot', 'floor', 'floor']
    assert all(a['nock'] is None and not a['visible'] for a in retrieval['arrows'][:2])
    assert pose('retrieve', 2, .82)['holds'] == ['shot', 'shot', 'right', 'right']
    assert pose('place', 0, .79)['arrows'] == placed['arrows']
    assert pose('retrieve', 2, .56)['arrows'] == retrieval['arrows']
    pose('place', 0, .79)
    page.evaluate("motionLab.camera('diagonal')")
    snap('placement-guides')
    ui.locator('#clear').click()
    assert not ui.locator('#overlay').is_visible()
    page.evaluate("motionLab.camera('upperTip')")
    neutral = pose('wait', 2, .7)
    snap('upper-nami-kise')
    ui.locator('#glove').select_option('4')
    ui.locator('#bowSize').select_option('nobi')
    ui.locator('#bowString').select_option('yuki')
    long = pose('wait', 2, .7)
    assert long['equipment']['glove'] == 4 and long['equipment']['bowLength'] == 2.27
    assert long['equipment']['stringColor'] != neutral['equipment']['stringColor']
    assert long['points']['upper']['y'] > neutral['points']['upper']['y'] + .03
    assert abs(long['nockZ']) < .0001 and abs(long['lowerToKnee']) < .0001
    snap('upper-nobi-yuki')
    assert pose('entry', 0, .6)['triangleDiff'] < .0001
    pose('wait', 2, .7)
    page.evaluate("motionLab.camera('lowerTip')")
    snap('lower-nobi-yuki')
    ui.locator('#bowString').select_option('kohaku')
    ui.locator('#model').select_option('sojin')
    ui.locator('#arrow').select_option('carbon')
    end = pose('kai', 3, .42)
    assert end['thumbToMiddle'] < .0005
    assert end['equipment']['model'] == 'sojin' and end['equipment']['arrow'] == 'carbon'
    assert end['equipment']['stringColor'] not in [
        neutral['equipment']['stringColor'], long['equipment']['stringColor']]
    for view in ['leftHand', 'rightHand', 'front', 'back', 'left', 'right', 'top', 'target', 'first', 'free']:
        ui.locator('[data-camera="' + view + '"]').click()
        if view.endswith('Hand') or view == 'first':
            snap(view)
    pose('retrieve', 2, .58)
    ui.locator('[data-camera="feet"]').click()
    snap('retrieval')
    pose('nock', 3, .36)
    ui.locator('[data-camera="nock"]').click()
    snap('nocking')
    ui.locator('#next').click()
    t = page.evaluate('motionLab.time')
    ui.locator('#prev').click()
    assert abs(t - page.evaluate('motionLab.time') - 1/60) < 1e-8
    ui.locator('#loop').check()
    pose('release', 2, .96)
    for speed in ['0.1', '0.25', '0.5', '1', '2']:
        ui.locator('#speed').select_option(speed)
        assert page.evaluate('motionLab.speed') == float(speed)
    ui.locator('#play').click()
    page.wait_for_function("motionLab.time < motionLab.snapshot().clip.end - .01")
    ui.locator('#play').click()
    assert page.evaluate("!motionLab.playing&&motionLab.snapshot().row===2&&motionLab.snapshot().clip.id==='release'")
    ui.locator('#all').click()
    assert page.evaluate('motionLab.time===0')
    page.evaluate("motionLab.camera('front');motionLab.guides(['state','arrows'])")
    pose('uchi', 3, .7)
    check_layout(320, 600)
    check_layout(664, 330)
    assert not errors, errors
    browser.close()
    print('四つ矢・弭の接触・筈と弓弦の中心・装備・視点・反復・画面幅 OK', out)
