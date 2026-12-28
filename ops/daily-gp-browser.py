"""Run against loopback workerd, never a published Worker.

python ops/daily-gp-browser.py --prepare ../scratch/daily-assets
WRANGLER_SEND_METRICS=false wrangler dev --local -c ops/daily-gp-wrangler.jsonc --ip 127.0.0.1 --port 8796 --persist-to ../scratch/daily-state --assets ../scratch/daily-assets --var GP_LOCAL:1 --inspector-port 9896
python ops/daily-gp-browser.py --screens ../scratch
"""
import argparse
import json
import runpy
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
ACTIONS=runpy.run_path(str(ROOT/'grand-prix/test-daily-browser.py'))
parser=argparse.ArgumentParser()
parser.add_argument('--prepare',type=Path)
parser.add_argument('--inline-page',action='store_true')
parser.add_argument('--screens',type=Path)
parser.add_argument('--browser',default='/usr/bin/chromium')
parser.add_argument('--port',type=int,default=8796)
args=parser.parse_args()
if args.prepare:
    path=args.prepare/'dev/platform/grand-prix/index.html'
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text((ROOT/'grand-prix/index.html').read_text().replace(
        '<head>','<head><meta name="asobi-daily" content="v1">'))
    raise SystemExit()
BASE=f'http://127.0.0.1:{args.port}/dev/platform/'
errors=[]

def visit(browser,touch=False,offline=False):
    log=[]
    def local(route):
        url=route.request.url
        path=urlsplit(url)
        asset=path.path.removeprefix('/dev/platform/')
        file=(ROOT/asset).resolve()
        if url.startswith(BASE):
            if asset=='grand-prix/' and offline: return route.fulfill(path=file/'index.html')
            if asset=='grand-prix/' and args.inline_page:
                html=(file/'index.html').read_text().replace('<head>','<head><meta name="asobi-daily" content="v1">')
                return route.fulfill(body=html,content_type='text/html;charset=utf-8')
            if asset=='grand-prix/': return route.continue_()
            if asset=='grand-prix/daily' and route.request.method=='POST' and not path.query:
                m=route.request.post_data_json
                assert set(m.keys()) <= {'action','day','id','token','ticket','score','envelope','moves','index','move'}
                log.append(m)
                if touch and m['action']=='submit' and sum(x['action']=='submit' for x in log)==1:
                    # The server accepts it but the client loses the response.
                    response=route.fetch()
                    assert response.ok
                    return route.fulfill(status=200,content_type='application/json',body='{')
                return route.continue_()
            if file==ROOT/'new-year-jump/jump.js':
                # Same private path as in the reviewed GP preview.
                source=file.read_text().replace(
                    'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
                    '../billiards/vendor/three.module.min.js')
                return route.fulfill(body=source,content_type='text/javascript')
            if file.is_relative_to(ROOT) and file.is_file(): return route.fulfill(path=file)
        errors.append(url)
        route.abort()

    context=browser.new_context(viewport={'width':390,'height':844} if touch else {'width':1366,'height':768},
        service_workers='block',reduced_motion='reduce',is_mobile=touch,has_touch=touch)
    context.route('**/*',local)
    page=context.new_page()
    page.set_default_timeout(20000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto(BASE+'grand-prix/#daily')
    expect(page.locator('#startDaily')).to_be_enabled()
    assert not log
    return page,log

def play(page,event):
    page.click('#startDaily')
    frame=page.frames[-1]
    if event in ACTIONS['SPORTS'] or event=='darts':
        initial=ACTIONS['game_before'](frame,event)
        if event=='darts':
            ACTIONS['play_simple'](page,frame,event,False)
        else:
            for index in range(4 if event=='kyudo' else 3):
                ACTIONS['play_sport'](page,frame,event,index)
                expect(frame.locator('#award')).to_be_visible()
                frame.locator('#proceed').click()
        return initial
    if event=='crystal-pop':
        expect(frame.locator('#moves')).to_have_text('5')
        initial=frame.evaluate('game.board.map(p=>p.c)')
        for _ in range(5):
            for spin in range(180):
                if frame.evaluate('!game.busy'): break
                page.wait_for_timeout(100)
            assert spin < 179
            moves=frame.evaluate('game.possible()')
            box=frame.locator('#board').bounding_box()
            for i in moves:
                page.mouse.click(box['x']+box['width']*(i%7+.5)/7,box['y']+box['height']*(i//7+.5)/7)
            page.wait_for_timeout(180)
        return initial
    if event=='gunman':
        expect(frame.locator('#arena')).to_have_attribute('data-phase','go')
        page.wait_for_timeout(200)
        page.keyboard.press('Space')
    if event=='new-year-jump':
        expect(frame.locator('#jump')).to_be_visible()
        page.wait_for_timeout(1600)
        page.keyboard.press('Space')

with sync_playwright() as pw:
    expect.set_options(timeout=20000)
    browser=pw.chromium.launch(executable_path=args.browser,args=['--disable-webgl'])
    p,log=visit(browser,offline=True)
    assert p.locator('#dailyEnter').count()==0
    assert not p.evaluate('Object.keys(localStorage).length')
    event=p.evaluate("async()=>(await import('./daily.mjs')).challenge().id")
    print('meta off and anonymous state',event)
    p.context.close()
    boards=[]
    counts=[]
    tokens=[]
    for mobile in [False,True]:
        page,log=visit(browser,mobile)
        page.check('#practice')
        expect(page.locator('#dailyEnter')).to_be_hidden()
        page.uncheck('#practice')
        page.click('#dailyRefresh')
        expect(page.locator('#dailyResults')).to_contain_text('端末')
        assert not page.evaluate('Object.keys(localStorage).length')
        if event=='otoshidama-gacha': page.select_option('#dailyContent select','2')
        page.click('#dailyEnter')
        expect(page.locator('#startDaily')).to_contain_text('公開')
        boards.append(play(page,event))
        notice=page.locator('#dailyNotice')
        if mobile:
            expect(notice).to_contain_text('再送')
            page.reload()
            expect(page.locator('#dailyRetry')).to_be_visible()
            page.click('#dailyRetry')
        expect(notice).to_contain_text('記録を確認しました')
        expect(page.locator('#dailyResults')).to_contain_text('あなた')
        tokens.append(log[-1]['token'])
        assert log[-1]['action']=='submit'
        if mobile: assert log[-1]==log[-2]
        assert not page.evaluate("sessionStorage.getItem('asobiroom.gp.daily.pending.v1')")
        counts.append(int(page.locator('#dailyResults p').first.text_content().split()[-1].replace('台','')))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if args.screens:
            page.screenshot(path=args.screens/('daily-mobile.png' if mobile else 'daily-desktop.png'),full_page=True)
        print('mobile' if mobile else 'desktop','rank and retry PASS')
        page.context.close()
    assert boards[0]==boards[1] and tokens[0]!=tokens[1] and counts[1]==counts[0]+1
    # Adversarial/invalid requests stay local. An issued ticket can replay
    # an identical result but cannot update it or disclose any identity.
    client=browser.new_context().request
    def request(payload,code=200,query='',origin=BASE.split('/dev/')[0]):
        response=client.post(BASE+'grand-prix/daily'+query,
            headers={'Origin':origin,'Content-Type':'application/json'},data=json.dumps(payload))
        assert response.status==code,(response.status,code)
        assert 'no-store' in response.headers.get('cache-control','')
        assert all(word not in response.text() for word in ['token','ticket','moves'])
        return response.json()
    request(log[-1],403,query='?unexpected=1')
    request(log[-1],403,origin='https://example.invalid')
    request(dict(log[-1],day='2000-01-01'),409)
    request(dict(log[-1],name='unexpected'),400)
    request(dict(log[-1],token='-'),400)
    request(dict(log[-1],score=-1),409)
    request(dict(log[-1],ticket='invalid'),409)
    request(dict(log[-1],moves=['a'*1200]),409)
    assert request(log[-1])['count']==counts[-1]
    assert not errors,errors
    browser.close()
    print('PASS')
