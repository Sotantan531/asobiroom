"""Smoke test against local workerd, loopback only. Run from the repo root.

python ops/gp-browser.py --prepare ../scratch/gp-assets
WRANGLER_SEND_METRICS=false wrangler dev --local -c ops/gp-wrangler.jsonc --ip 127.0.0.1 --port 8795 --persist-to ../scratch/gp-state --assets ../scratch/gp-assets --var GP_LOCAL:1 --inspector-port 9895
python ops/gp-browser.py --port 8795 --screens ../scratch --darts
"""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
import argparse
from time import time

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--port',type=int,default=8795)
parser.add_argument('--screens',type=Path)
parser.add_argument('--darts',action='store_true')
parser.add_argument('--prepare',type=Path)
parser.add_argument('--browser',default='/usr/bin/chromium')
args=parser.parse_args()
if args.prepare:
    path=args.prepare/'dev/platform/grand-prix/index.html'
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text((ROOT/'grand-prix/index.html').read_text().replace(
        '<head>', '<head><meta name="asobi-room" content="v1">'))
    raise SystemExit(0)
BASE=f"http://127.0.0.1:{args.port}/dev/platform/"
errors=[]


def local(route):
    link = route.request.url
    name = urlsplit(link).path.removeprefix('/dev/platform/')
    path = (ROOT/name).resolve()
    if path.is_dir(): path /= 'index.html'
    if link.startswith(BASE) and path.is_relative_to(ROOT) and path.is_file() and route.request.method=='GET':
        if name=='grand-prix/': return route.continue_()
        if path==ROOT/'grand-prix/index.html':
            return route.fulfill(content_type='text/html;charset=utf-8',body=path.read_text().replace(
                '<head>', '<head><meta name="asobi-room" content="v1">'))
        return route.fulfill(path=path)
    errors.append(link)
    route.abort()


def client(browser,code='',touch=False):
    context=browser.new_context(viewport={'width':390,'height':844} if touch else {'width':1366,'height':768},
                                service_workers='block',reduced_motion='reduce',is_mobile=touch,has_touch=touch)
    context.route('**/*',local)
    page=context.new_page()
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.on('dialog',lambda d: d.accept())
    page.set_default_timeout(15000)
    page.goto(BASE+'grand-prix/'+('#'+code if code else ''))
    if not code: page.click('#room-entry')
    return page


def capture(page,name):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if args.screens: page.screenshot(path=args.screens/f'gp-room-{name}.png',full_page='darts' not in name)


def join(page,pin='5432'):
    page.fill('#pin',pin)
    page.click('#joinRoom')


def exchange(page):
    page.click('#netStart')
    frame=page.frame_locator('iframe')
    expect(frame.locator('#board')).to_be_visible()
    expect(frame.locator("#moves")).to_have_text("5")
    f=page.frames[-1]
    initial=f.evaluate('game.board.map(p=>p.c)')
    for _ in range(5):
        for n in range(150):
            if f.evaluate('!game.busy'): break
            page.wait_for_timeout(80)
        moves=f.evaluate('game.possible()')
        bounds=frame.locator('#board').bounding_box()
        for i in moves:
            page.mouse.click(bounds['x']+bounds['width']*(i%7+.5)/7,
                             bounds['y']+bounds['height']*(i//7+.5)/7)
        page.wait_for_timeout(160)
    return initial



def darts(page,online=False,touch=False):
    page.click('#netStart' if online else '#start')
    frame=page.frames[-1]
    expect(frame.locator('#mode')).to_have_text('COUNT-UP')
    assert frame.evaluate("kit.weight===20 && solo() && !is01() && !window.asobiPlayer && !window.asobiActivity && !window.AsobiOnline")
    frame.locator('#help').click()
    expect(frame.locator('#modal')).to_contain_text('最高180点')
    frame.locator('#continueGP').click()
    if touch:
        cdp=page.context.new_cdp_session(page)
    for i in range(3):
        expect(frame.locator('#ammo')).to_have_text('残り'+str(3-i)+'投')
        if touch:
            rect=frame.locator('#stage').bounding_box()
            x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
            # Model a 55ms stroke even when the test runner pauses between CDP calls.
            when=time()-.08
            for kind,delta,offset in [('touchStart',.34,0),('touchMove',.12,.05),('touchEnd',None,.055)]:
                points=[] if delta is None else [dict(x=x,y=y+delta*min(rect['width'],rect['height']))]
                cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points,timestamp=when+offset))
        else:
            page.keyboard.press('ArrowRight')
            page.keyboard.press('Space',delay=370)
        if i==0:
            expect(frame.locator('#ammo')).to_have_text('残り2投')
            frame.locator('#logOpen').click()
            expect(frame.locator('#modal')).to_contain_text('R1')
            frame.locator('#continueGP').click()
            assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth')
            capture(page,('net-' if online else '')+'darts-'+('touch' if touch else 'pc'))
    expect(frame.locator('#ammo')).to_have_text('残り0投')
    return int(frame.locator('#scores strong').text_content())


def local_darts(browser):
    p=client(browser)
    p.goto(BASE+'grand-prix/')
    p.evaluate("localStorage.setItem('flightline-kit', JSON.stringify({weight:26}))")
    p.select_option('#length','2')
    p.select_option('#selection','manual')
    p.locator('#picks select').nth(0).select_option('darts')
    p.click('#create')
    value=darts(p)
    expect(p.locator('#content')).to_contain_text('プレイヤー2 さんの番')
    p.reload()
    p.click('#restore')
    expect(p.locator('#content')).to_contain_text('プレイヤー2 さんの番')
    assert p.evaluate("JSON.parse(localStorage.getItem('asobiroom.grand-prix.v1')).turns[0].score")==value
    assert p.evaluate("JSON.parse(localStorage.getItem('flightline-kit')).weight")==26
    assert not errors,errors
    p.context.close()
    print('local darts score and restore')


with sync_playwright() as pw:
    expect.set_options(timeout=15000)
    browser=pw.chromium.launch(executable_path=args.browser,args=['--disable-webgl'])
    if args.darts: local_darts(browser)
    a=client(browser)
    a.fill('#pin','5432')
    if args.darts:
        a.select_option('#course .count','3')
        a.locator('#course .options select').nth(2).select_option('darts')
    a.locator('#course .options select').nth(1).select_option('crystal-pop')
    a.click('#openRoom')
    expect(a.locator('#netReady')).to_be_visible()
    code=a.url.split('#')[-1]
    assert len(code)==6 and code.isdigit()
    print('created')
    b=client(browser,code,True)
    join(b,'1111')
    expect(b.locator('#room [role=status]')).to_contain_text('違います')
    join(b)
    expect(b.locator('#netReady')).to_be_visible()
    spectator=client(browser,code)
    spectator.check('#watchRoom')
    join(spectator)
    expect(spectator.locator('#room')).to_contain_text('観戦1')
    assert spectator.locator('#netReady').count()==0
    print('joined, invalid PIN rejected, spectator')
    b.get_by_text('定型スタンプ').click()
    b.get_by_text('ナイス！').click()
    expect(a.locator('#room [role=status]')).to_contain_text('ナイス！')
    a.get_by_text('ホスト移譲').click()
    expect(b.locator('#netOpen')).to_be_visible()
    b.reload()
    expect(a.locator('#netOpen')).to_be_visible()
    expect(b.locator('#netReady')).to_be_visible()
    capture(b,'mobile')
    a.click('#netReady')
    b.tap('#netReady')
    expect(a.locator('#netOpen')).to_be_enabled()
    capture(a,'desktop')
    print('host transfer and reconnect')
    a.click('#netOpen')
    expect(a.locator('#netStart')).to_be_visible()
    assert spectator.locator('#netStart').count()==0
    a.click('#netStart')
    expect(a.frame_locator('iframe').locator('#arena')).to_have_attribute('data-phase','go')
    a.wait_for_timeout(190)
    a.keyboard.press("Space")
    expect(b.locator('#netStart')).to_be_visible()
    b.reload()
    expect(b.locator('#netStart')).to_be_visible()
    b.tap('#netStart')
    expect(b.frame_locator('iframe').locator('#arena')).to_have_attribute('data-phase','wait')
    b.keyboard.press('Space')
    expect(a.locator('#netNext')).to_be_visible()
    expect(a.locator('#room')).to_contain_text('100 pt')
    print('gunman results')
    a.click('#netNext')
    x=exchange(b)
    y=exchange(a)
    assert x==y
    if args.darts:
        a.click('#netNext')
        first=darts(a,True)
        second=darts(b,True,True)
        expect(spectator.locator('.turn')).to_contain_text(str(first)+' 点')
        expect(spectator.locator('.turn')).to_contain_text(str(second)+' 点')
        print('online darts scores',first,second)
    expect(spectator.locator('.podium')).to_contain_text('P1 優勝')
    expect(a.locator('.podium')).to_contain_text('P1 優勝')
    expect(b.locator('.podium')).to_contain_text('P1 優勝')
    capture(b,'winner')
    print('crystal replay verified and winner')
    a.get_by_text('同じメンバーで再戦').click()
    a.get_by_text('再戦の準備へ').click()
    expect(b.locator('#netReady')).to_be_visible()
    a.get_by_text('解散').click()
    expect(spectator.locator('#roomNumber')).to_be_visible()
    for page in [a,b,spectator]:
        assert not page.evaluate('localStorage.getItem("asobiroom.grand-prix.v1")')
    assert not errors,errors
    print('PASS')
    browser.close()
