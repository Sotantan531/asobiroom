"""Local-only tests of actual three-dart releases, replay and skip."""
from pathlib import Path
from time import time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
import argparse,json

ROOT=Path(__file__).resolve().parents[1]
BASE='http://localhost/dev/platform/'
KEY='asobiroom.grand-prix.v1'
parser=argparse.ArgumentParser()
parser.add_argument('--screens',type=Path)
parser.add_argument('--browser',default='/usr/bin/chromium')
args=parser.parse_args()

def run(browser,touch):
    errors=[]
    sound=[]
    def serve(route):
        url=route.request.url
        path=(ROOT/urlsplit(url).path.removeprefix('/dev/platform/')).resolve()
        if path.is_dir(): path /= 'index.html'
        if (url.startswith(BASE) and route.request.method=='GET' and
                path.is_relative_to(ROOT) and path.is_file()):
            if path.suffix=='.mp3': sound.append(url)
            return route.fulfill(path=path)
        errors.append(url)
        return route.abort()
    ctx=browser.new_context(viewport={'width':390,'height':844} if touch else {'width':1366,'height':768},
        has_touch=touch,is_mobile=touch,service_workers='block',locale='ja-JP',
        reduced_motion='reduce' if touch else 'no-preference')
    ctx.route('**/*',serve)
    p=ctx.new_page()
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.add_init_script("""if (window===top) {
      window.writes=0;
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(...args){window.writes++;return write.apply(this,args)}
    }""")
    p.goto(BASE+'grand-prix/')
    def click(selector):
        control=p.locator(selector)
        if touch: control.tap()
        else: control.click()
    def storage():
        return p.evaluate("JSON.stringify([localStorage,sessionStorage,window.writes])")
    p.select_option('#length','2')
    p.select_option('#selection','manual')
    p.locator('#picks select').nth(0).select_option('darts')
    click('#create')
    cdp=ctx.new_cdp_session(p)
    scores=[]
    for seat in [1,2]:
        click('#start')
        f=p.frames[-1]
        expect(f.locator('#mode')).to_have_text('COUNT-UP')
        for i in range(3):
            expect(f.locator('#ammo')).to_have_text('残り'+str(3-i)+'投')
            if touch:
                rect=f.locator('#stage').bounding_box()
                x,y=rect['x']+rect['width']*(.50+.08*i),rect['y']+rect['height']/2
                when=time()-.08
                for kind,dy,dt in [('touchStart',.34,0),('touchMove',.12,.05),('touchEnd',None,.055)]:
                    points=[] if dy is None else [dict(x=x,y=y+dy*min(rect['width'],rect['height']))]
                    cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points,timestamp=when+dt))
            else:
                p.keyboard.press('ArrowRight')
                p.keyboard.press('Space',delay=280+140*i)
        expect(f.locator('#ammo')).to_have_text('残り0投')
        shots=f.evaluate("impacts.map(({x,y,h})=>({x,y,label:h.label,v:h.v}))")
        assert len(shots)==3
        scores.extend(shots)
        expect(p.locator('[data-replay=best]')).to_be_visible()
        if seat==1: expect(p.locator('#start')).to_be_enabled()
        else: expect(p.locator('#content')).to_contain_text('次の種目へ')
        before=storage()
        assert len(json.loads(p.evaluate("k=>localStorage.getItem(k)",KEY))['turns'])==seat
        initial_audio=len(sound)
        for kind,expected in [('last',scores[-1]),('best',max(scores,key=lambda item:item['v']))]:
            button='[data-replay='+kind+']'
            expect(p.locator(button)).to_contain_text(expected['label'])
            click(button)
            dialog=p.locator('.gp-replay')
            expect(dialog).to_be_visible()
            if kind=='last':
                click('.gp-replay header button')
                expect(dialog).to_have_count(0)
                click(button)
            expect(dialog).to_have_attribute('data-phase','done')
            expect(dialog.locator('[role=status]')).to_contain_text(expected['label'])
            replay=p.frame_locator('.gp-replay iframe')
            expect(replay.locator('#stage')).to_be_visible()
            inner=p.locator('.gp-replay iframe').element_handle().content_frame()
            assert inner.evaluate('over && !impacts.length && !darts.length && !scores[0]')
            assert inner.evaluate('''()=>{ AsobiGrandPrix.finish(180); return over; }''')
            pos=inner.evaluate("stuck.length && stuck.at(-1) && [stuck.at(-1).x,stuck.at(-1).y]")
            if expected['x']**2+expected['y']**2<204**2:
                assert pos==[expected['x'],expected['y']],(pos,expected)
            if kind=='best':
                click('.gp-replay footer button')
                expect(dialog).to_have_attribute('data-phase','done')
                assert p.evaluate('document.querySelectorAll("iframe").length')<=2
                if args.screens:
                    p.wait_for_timeout(800)
                    p.screenshot(path=args.screens/('gp-replay-touch.png' if touch else 'gp-replay-pc.png'))
            if touch: click('.gp-replay header button')
            else: p.keyboard.press('Escape')
            expect(dialog).to_have_count(0)
            assert storage()==before
            assert len(sound)==initial_audio
            assert len(p.frames)==(2 if seat==1 else 1)
        print('verified seat',seat,'touch' if touch else 'desktop')
    click('#content .primary')
    expect(p.locator('[data-replay=best]')).to_be_visible()
    p.reload()
    click('#restore')
    assert not p.locator('.gp-highlights').count()
    assert len(json.loads(p.evaluate("k=>localStorage.getItem(k)",KEY))['turns'])==2
    assert not errors,errors
    ctx.close()

with sync_playwright() as pw:
    expect.set_options(timeout=15000)
    browser=pw.chromium.launch(executable_path=args.browser,args=['--disable-webgl'])
    for touch in [False,True]: run(browser,touch)
    browser.close()
    print('PASS')
