"""4 contexts against the real shared room in an ephemeral loopback Miniflare.
No external HTTP, sockets, production binding or persistent database.
"""
import json
import mimetypes
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit
from playwright.sync_api import expect
from check import candidate, capture, engine, ready, ROOT, shoot

files,features=candidate()
failures=[]
def page(browser,origin,url,viewport):
    width,height=viewport
    c=browser.new_context(viewport={'width':width,'height':height},locale='ja-JP',
        reduced_motion='reduce',is_mobile=width<600,has_touch=width<600,service_workers='block')
    def route(r):
        req=r.request
        address=urlsplit(req.url)
        path=address.path
        if req.url.startswith(origin+'/'):
            if path in ('/dev/refresh/darts/','/dev/platform/next/league'):
                return r.continue_()
            if path.startswith('/dev/refresh/'):
                f=path.removeprefix('/dev/refresh/')
                if f in files:
                    mime=mimetypes.guess_type(f)[0] or 'text/plain'
                    return r.fulfill(body=files[f],content_type=mime+';charset=utf-8')
                file=(ROOT/f).resolve()
                if file.is_relative_to(ROOT) and file.is_file() and file.suffix in ('.mp3','.png','.webp','.svg'):
                    return r.fulfill(path=file)
            if path.startswith('/dev/platform/features/'):
                f=path.removeprefix('/dev/platform/features/')
                if f in features:
                    mime,data=features[f]
                    return r.fulfill(body=data,content_type=mime)
        failures.append((address.hostname,path))
        return r.abort()
    c.route('**/*',route)
    allowed=re.escape(origin.replace('http:','ws:')+'/dev/platform/next/rooms/')
    c.route_web_socket(re.compile('^(?!'+allowed+')'),lambda w:(failures.append('unexpected socket'),w.close()))
    # Test the fallback in these four contexts to keep software rendering
    # from delaying the WS harness. check.py covers the WebGL path.
    c.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...rest) {
        return type.includes('webgl')?null:get.call(this,type,...rest);
      }""")
    p=c.new_page()
    p.on('pageerror',lambda err:failures.append(str(err)))
    p.set_default_timeout(24000)
    p.goto(url,wait_until='domcontentloaded')
    ready(p)
    return p

def action(p,name):
    return p.locator('[data-next-modal]').get_by_role('button',name=name,exact=True)

def join(b,origin):
    a=page(b,origin,origin+'/dev/refresh/darts/',(1366,768))
    a.click('#clubButton')
    a.select_option('#flightMode','club-team')
    assert not a.locator('#flightPlay').is_visible()
    a.click('#flightRoom')
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert url.startswith(origin+'/dev/refresh/darts/#nr=') and url.endswith('.club-team')
    pages=[a]
    for size in [(390,844),(320,568),(768,1024)]:
        p=page(b,origin,url,size)
        expect(p.locator('#flightMode')).to_have_value('club-team')
        expect(p.locator('#flightRoom')).to_have_text('招待を確認')
        assert not p.locator('[data-next-modal]').count()
        p.click('#flightRoom')
        action(p,'番号で参加').click()
        action(p,'準備完了').click()
        action(p,'準備を取り消す').wait_for()
        pages.append(p)
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled(timeout=15000)
    capture(pages[1],'darts-2v2-join')
    action(a,'対戦開始').click()
    for p in pages:
        p.wait_for_function('AsobiNext.roomActive() && DartClub.linked() && !paused()')
        assert p.evaluate("rules.club==='club-team' && round===1")
    print('4 room seats: ready and active',flush=True)
    return pages

def match(pages):
    for i,p in enumerate(pages):
        assert shoot(p,20-i,1)=='O'+str(20-i)
    b=pages[1]
    # Actual disconnect, same-tab page reload, rejoin and restoration of
    # the first dart's score and pose for subsequent collision checks.
    b.reload(wait_until='domcontentloaded')
    ready(b)
    b.tap('#flightRoom')
    action(b,'この部屋に復帰').tap()
    b.wait_for_function("AsobiNext.roomActive() && DartClub.linked() && !paused()")
    assert b.evaluate("scores[0]===19 && stuck.length===1 && impacts.length===1 && darts.length===1")
    expect(b.locator('.who small')).to_have_text('2P · B組')
    capture(b,'darts-2v2-resume')
    print('resume',b.evaluate("({round,number:darts.length,score:scores[0]})"),flush=True)
    values=[]
    for i,p in enumerate(pages):
        # Fast forward later darts in the game's real scoring path, to
        # exercise all four result callbacks and team combination logic.
        score=p.evaluate("""n=>{
          while(!over) {
            if(busy){if(!finishPause())throw Error('Stalled');}
            else play(...polar(132,rad*nums.indexOf(n)));
          }
          return DartClub.outcome().payload.score;
        }""",20-i)
        assert score==(20-i)*24
        values.append(score)
    for p in pages:
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for()
        panel=p.locator('[data-next-modal] dialog').inner_text()
        assert 'A組　1位　912' in panel and 'B組　2位　864' in panel,panel
        assert p.evaluate('AsobiNext.book().n')==1
    capture(pages[0],'darts-2v2-results')
    capture(pages[1],'darts-2v2-phone')
    print('team scores verified',values,flush=True)
    for p in pages:
        action(p,'閉じる').click()
    for p in pages[:2]:
        p.get_by_role('button',name='月間リーグ').click()
        action(p,'この得点で参加する').click()
        action(p,'この月の参加を取り消す').wait_for()
    a=pages[0]
    action(a,'再読込').click()
    a.get_by_text('2人参加',exact=False).wait_for()
    capture(a,'darts-league')
    for p in pages[:2]:
        action(p,'この月の参加を取り消す').click()
        action(p,'取り消しを確定').click()
        action(p,'この得点で参加する').wait_for()
        action(p,'閉じる').click()
    a.click('#nextGame')
    action(a,'同じメンバーで再戦').click()
    for p in pages:
        action(p,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    action(a,'対戦開始').click()
    for p in pages:
        p.wait_for_function('AsobiNext.roomActive() && !over && !paused() && scores[0]===0 && !impacts.length')
    a.click('#clubButton')
    action(a,'退出・終了').click()
    action(a,'部屋を解散').click()
    for p in pages:
        p.wait_for_function('!AsobiNext.roomActive() && !DartClub.linked()')
    print('monthly join and withdrawal, rematch, closed room PASS',flush=True)

def run():
    # Build a temporary top-level document only. All other assets remain
    # in memory in the isolated browser route.
    with tempfile.TemporaryDirectory() as work:
        fixture=Path(work,'client.json')
        fixture.write_text(json.dumps({'darts/index.html':files['darts/index.html']}))
        process=subprocess.Popen(['node','ops/next/arena/local.mjs','0',str(fixture)],cwd=ROOT,
            env={**os.environ,'WRANGLER_SEND_METRICS':'false'},stdout=subprocess.PIPE,text=True)
        try:
            origin=process.stdout.readline().strip()
            assert re.fullmatch(r'http://127\.0\.0\.1:\d+',origin)
            with engine() as b:
                try:
                    pages=join(b,origin)
                    match(pages)
                    assert not failures,failures
                except:
                    for i,c in enumerate(b.contexts):
                        for p in c.pages:
                            try:capture(p,'darts-team-fail-'+str(i))
                            except Exception:pass
                    print('browser errors',failures)
                    raise
        finally:
            process.terminate()
            process.wait(timeout=12)

if __name__=='__main__':
    run()
