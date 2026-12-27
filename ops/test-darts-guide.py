"""Offline checks for the actual checkout game. No remote HTTP or test accounts."""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = 'http://localhost'
DRILL = SITE + '/darts/practice.html?remaining='


def check(browser, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=width < 800,
                            color_scheme='dark' if width == 1440 else 'light', service_workers='block')
    errors, forbidden = [], []
    page.set_default_timeout(7000)
    page.on('pageerror', lambda e: errors.append(str(e)))

    def intercept(route):
        req = route.request
        u = urlsplit(req.url)
        if u.hostname != 'localhost' or req.method != 'GET' or u.path.startswith('/api/'):
            forbidden.append(u.path)
            return route.abort()
        path = (ROOT / u.path.lstrip('/')).resolve()
        if path.is_dir():
            path /= 'index.html'
        if not path.is_relative_to(ROOT) or not path.is_file():
            errors.append('Missing '+u.path)
            return route.abort()
        return route.fulfill(path=path)

    def screenshot(key):
        folder = os.environ.get('DARTS_SCREEN_DIR')
        if folder:
            page.screenshot(path=Path(folder) / f'darts-{width}-{key}.png')

    def verify():
        assert not errors, errors
        assert not forbidden, forbidden
        assert page.evaluate('writes.length===0 && before===JSON.stringify([localStorage,sessionStorage])')
        assert page.evaluate('''() => !["asobiPlayer","asobiActivity","AsobiOnline","recordResults","syncRanks"]
            .some(k=>k in window) && !document.querySelector("#ranking, #onlineButton")''')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.evaluate('''() => [...document.querySelectorAll("nav a, nav button, .gamebuttons button, #scores, #out")]
            .every(n=>{const r=n.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})''')

    page.route('**/*', intercept)
    page.add_init_script("""if(location.pathname==='/darts/practice.html'){
        localStorage.setItem('fl-pending','[{"id":"pending-before-practice"}]');
        localStorage.setItem('asobiroom-player-v1','{"xp":800,"starts":30}');
        localStorage.setItem('flightline-kit','{"weight":20,"volume":0}');
        window.before=JSON.stringify([localStorage,sessionStorage]);
        window.writes=[];
        for(const key of ['clear','setItem','removeItem']){
            const orig=Storage.prototype[key];
            Storage.prototype[key]=function(...args){writes.push(key);return orig.apply(this,args)};
        }
    }""")
    page.goto(DRILL+'60')
    assert not errors, errors
    expect(page.locator('#mode')).to_have_text('ダブルアウト')
    expect(page.locator('.score strong')).to_have_text('60')
    expect(page.locator('#out')).to_contain_text('S20 → D20')
    expect(page.locator('.checkout')).to_have_count(2)
    assert page.evaluate("solo() && !aiTurn() && cap()===1 && rules.out==='double' && online===null")
    page.evaluate("dispatchEvent(new Event('online'))")
    if width==667:
        for w,h in [(568,320),(844,390),(932,430),(390,844),(768,1024),(1024,768),(667,375)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.wait_for_function('w=>innerWidth===w',arg=w)
            verify()
    verify()
    screenshot('play')
    page.locator('#sound').click()
    page.locator('#help').click()
    expect(page.locator('#modal')).to_be_visible()
    page.locator('#drillResume').click()

    # Ordinary keyboard release or a browser touch drag exercises the input handler.
    if width >= 800:
        page.keyboard.press('ArrowUp')
        page.keyboard.press('Space', delay=380)
    else:
        rect = page.locator('#stage').bounding_box()
        x, y = rect['x']+rect['width']/2, rect['y']+rect['height']/2
        cdp = page.context.new_cdp_session(page)
        for kind, delta in [('touchStart', 0.34), ('touchMove', 0.10), ('touchEnd', None)]:
            points = [] if delta is None else [dict(x=x, y=y+delta*min(rect['height'], rect['width']))]
            cdp.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))
    page.wait_for_function('impacts.length===1')
    page.locator('#settings').click()
    expect(page.locator('#ammo')).to_have_text('残り3投')
    verify()

    # Use the game's own deterministic flight path to test exact segment hits.
    # Never write score or call the result handler directly.
    def throw(n, multiplier):
        expected = page.evaluate('impacts.length+1')
        page.evaluate('([n,m])=>cpuFlight(...targetCenter(n,m))', [n,multiplier])
        page.wait_for_function('n=>impacts.length===n', arg=expected)

    def result(expected):
        page.locator('#stage').click()
        expect(page.locator('#modalTitle')).to_have_text(expected)
        verify()

    throw(20, 1)
    expect(page.locator('.score strong')).to_have_text('40')
    expect(page.locator('#led-D20')).to_have_class(re.compile('checkout'))
    throw(20, 2)
    result('2投で成功！')
    screenshot('finish')
    page.locator('#nextGame').click()
    throw(20, 3)
    result('バースト')
    expect(page.locator('#feedback')).to_contain_text('ダブルかインブル')
    expect(page.locator('.score strong')).to_have_text('60')
    page.locator('#nextGame').click()
    page.locator('#otherDrill').click()
    expect(page).to_have_url(DRILL+'21')
    expect(page.locator('.score strong')).to_have_text('21')
    expect(page.locator('#out')).to_contain_text('S1 → D10')
    throw(20, 1)
    result('バースト')
    expect(page.locator('#feedback')).to_contain_text('1点')
    page.locator('#nextGame').click()
    throw(1, 1)
    throw(10, 2)
    result('2投で成功！')
    page.locator('#nextGame').click()
    for _ in range(3):
        throw(3, 1)
    result('残り12点')
    page.locator('#nextGame').click()
    page.reload()
    expect(page.locator('.score strong')).to_have_text('21')
    verify()
    page.goto(DRILL+'-500&online=1')
    expect(page.locator('.score strong')).to_have_text('60')
    verify()
    page.locator('nav a').click()
    expect(page).to_have_url(SITE+'/guides/darts/#practice')
    expect(page.locator('#practice')).to_be_visible()
    page.close()
    print('PASS practice', width, height)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
        for size in [(320,568),(1440,900),(667,375)]:
            check(browser,*size)
        browser.close()
