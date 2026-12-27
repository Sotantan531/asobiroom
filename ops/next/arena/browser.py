"""NODE_PATH=... python -B ops/next/arena/browser.py candidate.json features.mjs screenshots/
Uses only a disposable loopback workerd instance and isolated storage.
"""
import base64
import gzip
import json
import mimetypes
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

files=json.loads(Path(sys.argv[1]).read_text())
features=json.loads(Path(sys.argv[2]).read_text().splitlines()[1][13:-1])
out=Path(sys.argv[3]).resolve()
out.mkdir(exist_ok=True,parents=True)
server=subprocess.Popen(['node','ops/next/arena/local.mjs','0',sys.argv[1]],stdout=subprocess.PIPE,text=True)
errors=[]
def client(browser,w,h,url):
    context=browser.new_context(viewport={'width':w,'height':h},has_touch=w<600,
        is_mobile=w<600,reduced_motion='reduce',locale='ja-JP',service_workers='block')
    def route(r):
        path=urlsplit(r.request.url).path
        if r.request.url.startswith(origin+'/'):
            if path=='/dev/platform/next/league' or path in ['/dev/refresh/bowling/','/dev/refresh/darts/']:return r.continue_()
            if path.startswith('/dev/refresh/'):
                p=path.removeprefix('/dev/refresh/')
                if p.endswith('/'):p+='index.html'
                if p in files:
                    mime=mimetypes.guess_type(p)[0] or 'text/plain'
                    return r.fulfill(body=files[p],content_type=mime+'; charset=utf-8')
            k=path.removeprefix('/dev/platform/features')
            if k in features:
                mime,data=features[k]
                return r.fulfill(body=gzip.decompress(base64.b64decode(data)),content_type=mime)
        if urlsplit(r.request.url).hostname=='cdn.jsdelivr.net':return r.abort()
        if path.startswith('/dev/refresh/') and path.endswith(('.png','.webp','.svg')):
            asset=Path(path.removeprefix('/dev/refresh/')).resolve()
            if asset.is_relative_to(Path.cwd()) and asset.is_file():return r.fulfill(path=asset)
        print('missing resource',path)
        errors.append(path)
        r.abort()
    context.route('**/*',route)
    import re
    context.route_web_socket(re.compile('^(?!'+re.escape(origin.replace('http:','ws:')+'/dev/platform/next/rooms/')+')'),lambda ws:ws.close())
    page=context.new_page()
    page.set_default_timeout(22000)
    page.on('pageerror',lambda e:(print(e.stack),errors.append(str(e))))
    page.on('console',lambda msg:print('console',msg.text[:200]) if msg.type=='error' else None)
    page.goto(url,wait_until='domcontentloaded')
    expect(page.locator('#newGame')).to_be_enabled(timeout=18000)
    return page
def action(p,text):
    return p.locator('[data-next-modal]').get_by_role('button',name=text,exact=True)
def snap(p,title):
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.screenshot(path=str(out/(title+'.png')))
def roll(p,x):
    expect(p.locator('main')).to_have_attribute('data-screen','ready')
    p.evaluate("""x=>{
      for(const [k,v] of Object.entries({position:x,manualAim:0,manualSpeed:9.6,manualSpin:0})) {
        const el=document.getElementById(k);el.value=v;el.dispatchEvent(new Event('input'));
      }
    }""",x)
    if p.evaluate('navigator.maxTouchPoints>0'):p.tap('#rollButton')
    else:p.click('#rollButton')
def play(browser):
    a=client(browser,1366,768,origin+'/dev/refresh/bowling/')
    a.select_option('#modeSetting','hundred')
    a.click('#clubDuel')
    a.locator('[data-next-modal] input[type=password]').fill('0427')
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    snap(a,'lobby-pc')
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert '#nr=' in url and '.hundred' in url
    (out/'qr-target.txt').write_text(url)
    a.locator('[data-next-modal] canvas').screenshot(path=str(out/'invite.png'))
    b=client(browser,390,844,url)
    b.locator('[data-next-modal] input[type=password]').fill('0427')
    action(b,'番号で参加').tap()
    action(b,'準備完了').tap()
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    snap(b,'joined-phone')
    print('joined')
    action(a,'対戦開始').click()
    for p in [a,b]:
        expect(p.locator('#pinsCount')).to_have_text('100',timeout=18000)
        assert p.evaluate('AsobiNext.roomActive()')
    roll(a,-4)
    roll(b,5)
    for p in [a,b]:
        p.wait_for_function("document.querySelector('main').dataset.screen!=='rolling'",timeout=110000)
        if p.locator('#skipWait').is_visible():p.locator('#skipWait').evaluate('e=>e.click()')
    for p in [a,b]:
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for(timeout=35000)
    numbers=[p.evaluate("AsobiNext.book().history[0].score") for p in [a,b]]
    assert all(0<=score<=100 for score in numbers)
    for p in [a,b]:
        results=p.locator('[data-next-modal] li').all_text_contents()
        print('rank',results)
        for score in numbers:assert any(str(score) in row for row in results)
    snap(a,'rank-pc');snap(b,'rank-phone')
    action(a,'閉じる').click()
    action(b,'閉じる').click()
    for p in [a,b]:
        p.get_by_role('button',name='月間リーグ').click()
        action(p,'この得点で参加する').click()
        action(p,'この月の参加を取り消す').wait_for()
    action(a,'再読込').click()
    a.get_by_text('2人参加',exact=False).wait_for()
    snap(a,'league-pc');snap(b,'league-phone')
    action(b,'この月の参加を取り消す').click()
    action(b,'取り消しを確定').click()
    action(b,'この得点で参加する').wait_for()
    action(a,'閉じる').click()
    a.locator('[data-next-room] button').click()
    action(a,'同じメンバーで再戦').click()
    action(b,'準備完了').wait_for()
    print('scores',numbers,'rematch after league PASS')

try:
    origin=server.stdout.readline().strip()
    assert origin.startswith('http://127.0.0.1:')
    with sync_playwright() as playw:
        browser=playw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-webgl','--disable-dev-shm-usage'])
        try:
            play(browser)
        except:
            for i,context in enumerate(browser.contexts):
                for p in context.pages:
                    try:snap(p,'failed-'+str(i))
                    except:pass
            raise
        finally:browser.close()
    assert not errors,errors
finally:
    server.terminate()
    server.wait(timeout=10)
