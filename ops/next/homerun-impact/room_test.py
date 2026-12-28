"""Ephemeral local Durable Object and two independent browsers."""
import json
import os
import re
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import expect
from check import ROOT,GAME,HERE,candidate,automate,ready,capture,engine,screen
sys.path.insert(0,str(HERE.parent/'billiards'))
from local_room import LocalRoom,action

@contextmanager
def room(browser,assets):
    key=GAME+'.html'
    with tempfile.TemporaryDirectory() as work:
        fixture=Path(work,'fixture.json')
        # Chromium checks the address space of the document initiating a
        # socket. Serve both the catalog URL and the versioned game via HTTP.
        scoped={k:v for k,v in assets[0].items() if re.fullmatch(r'next/homerun-impact/match-[a-f0-9]{10}/index\.html',k)}
        fixture.write_text(json.dumps({key:assets[0][key],**scoped}))
        proc=subprocess.Popen(['node','ops/next/arena/local.mjs','0',str(fixture)],cwd=ROOT,
            env={**os.environ,'WRANGLER_SEND_METRICS':'false'},stdout=subprocess.PIPE,text=True)
        try:
            origin=proc.stdout.readline().strip()
            assert re.fullmatch(r'http://127\.0\.0\.1:\d+',origin)
            class BaseballRoom(LocalRoom):
                def serve(self,r):
                    if any(r.request.url.split('?')[0]==origin+'/dev/refresh/'+k for k in scoped):
                        return r.continue_()
                    return super().serve(r)
            hub=BaseballRoom(browser,GAME,origin,assets)
            hub.game_path='/dev/refresh/'+key
            hub.home=origin+hub.game_path
            try:
                yield hub
                assert not hub.failures,hub.failures
            except BaseException:
                print('browser errors',hub.failures)
                for i,p in enumerate(hub.pages):
                    print(i,p.inner_text('#stage'),p.evaluate('window.checkStrokes?.records'))
                    screen(p,'fault-'+str(i))
                raise
        finally:
            proc.terminate()
            proc.wait(timeout=12)

def join(hub):
    a=hub.page((390,844))
    ready(a)
    a.click('#strong')
    a.click('#nightOpen')
    a.click('#night-battle')
    a.click('#nightGo')
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert url.startswith(hub.home+'#nr=') and url.endswith('.plate-battle')
    b=hub.page((900,540),url)
    ready(b)
    assert b.get_attribute('#night-battle','aria-pressed')=='true'
    assert not b.locator('[data-next-modal]').count()
    b.click('#nightGo')
    action(b,'番号で参加').click()
    action(b,'準備完了').click()
    action(b,'準備を取り消す').wait_for()
    action(b,'閉じる').click()
    b.wait_for_selector('#nightJoin')
    assert not b.is_visible('#nightOpen')
    b.click('#nightJoin')
    action(b,'準備を取り消す').wait_for()
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    screen(a,'room')
    action(a,'対戦開始').click()
    for p in hub.pages:p.wait_for_function('AsobiNext.roomActive()')
    print('room ready')
    return a,b

def pitch(p,n,k,where=4):
    p.wait_for_selector('#nightThrow',timeout=110000)
    assert str(1+n//2)+' / 3球' in p.inner_text('#nightPanel')
    p.select_option('#nightPitch',str(k))
    p.click('#nightSpot'+str(where))
    p.locator('#nightMPH').focus()
    p.keyboard.press('Home')
    if n<2:screen(p,'pick')
    p.click('#nightThrow')
    p.wait_for_selector('#nightThrow',state='hidden')
    print('pitched',n,k,where)

def resume(b):
    b.reload(wait_until='domcontentloaded')
    ready(b)
    b.click('#nightGo')
    action(b,'この部屋に復帰').click()
    b.wait_for_selector('#nightThrow')
    assert '残り 4' in b.inner_text('#play'),b.inner_text('#stage')
    assert b.inner_text('#nightStat').startswith('1P 4'),b.inner_text('#stage')
    screen(b,'rejoin')
    print('rejoined from two completed appearances')

def battle(hub,a,b):
    automate(a)
    b.wait_for_selector('#nightThrow')
    assert b.evaluate('AsobiRoom.isLive()')
    b.keyboard.press('KeyP')
    b.get_by_role('heading',name='通信対戦中').wait_for()
    assert not b.evaluate('AsobiRoom.clock.paused')
    b.keyboard.press('Escape')
    for w,h in ((320,568),(568,320),(900,540)):
        b.set_viewport_size({'width':w,'height':h})
        screen(b,'serve')
        assert b.evaluate("""()=>{
          const room=document.querySelector('#nightBeacon').getBoundingClientRect();
          const buttons=[...document.querySelectorAll('#nightPanel button')];
          return buttons.every(b=>{
            const r=b.getBoundingClientRect();
            return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight
              &&(r.right<=room.left||r.left>=room.right||r.bottom<=room.top||r.top>=room.bottom);
          });
        }""")
    # In the first at-bat one client swings with real pointer event handlers.
    # In the next two at-bats the other player executes a real early key-down.
    pitch(b,0,0)
    a.wait_for_function("document.querySelector('#stage').dataset.phase==='flight'")
    screen(a,'attack')
    b.wait_for_function("document.querySelector('#stage').dataset.phase==='flight'")
    screen(b,'same')
    pitch(a,1,2,7)
    b.wait_for_function("document.querySelector('#stage').dataset.phase==='windup'")
    b.keyboard.press('Space')
    b.wait_for_selector('#nightThrow',timeout=110000)
    print('first inning',b.inner_text('#nightStat'))
    resume(b)
    assert a.inner_text('#nightStat')==b.inner_text('#nightStat')
    automate(a,False)
    for n,k in enumerate([6,3,4,1],2):
        pitcher,batter=(b,a) if n%2==0 else (a,b)
        pitch(pitcher,n,k,n)
        if n==3:
            batter.wait_for_function("document.querySelector('#stage').dataset.phase==='windup'")
            batter.keyboard.press('Space')
    for p in hub.pages:
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for(timeout=110000)
        text=p.locator('[data-next-modal] dialog').inner_text()
        assert '1位　4塁打' in text and '2位　0塁打' in text,text
        assert p.evaluate('AsobiNext.book().n')==1
    screen(a,'rank')
    print('rankings after six pitches OK')
    action(a,'閉じる').click()
    screen(a,'reviews')
    a.click('#nightDuel-0')
    a.click('#nightHit')
    a.select_option('#nightLens','barrel')
    screen(a,'duel-impact')
    a.click('#nightEnd')
    a.click('#nightBeacon button')
    action(a,'同じメンバーで再戦').click()
    for p in hub.pages:action(p,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    action(a,'対戦開始').click()
    b.wait_for_selector('#nightThrow')
    assert b.inner_text('#nightStat')=='1P 0 − 0 2P'
    a.click('#nightBeacon button')
    action(a,'退出・終了').click()
    action(a,'部屋を解散').click()
    for p in hub.pages:
        p.wait_for_function('!AsobiNext.roomActive()')
        p.wait_for_selector('#nightOpen')
        if p.locator('[data-next-modal]').count():action(p,'閉じる').click()
    print('rematch and exit OK')

def matched(hub):
    for dims in ((390,844),(768,1024)):
        p=hub.page(dims)
        ready(p)
        p.click('#nightOpen')
        p.click('#night-battle')
        p.click('#nightGo')
        action(p,'ランダム対戦').wait_for()
    a,b=hub.pages
    action(a,'ランダム対戦').click()
    action(a,'探すのをやめる').click()
    for p in hub.pages:action(p,'ランダム対戦').click()
    for p in hub.pages:action(p,'準備完了').click()
    host=next(p for p in hub.pages if action(p,'対戦開始').count())
    expect(action(host,'対戦開始')).to_be_enabled()
    action(host,'対戦開始').click()
    for p in hub.pages:p.wait_for_function('AsobiNext.roomActive()')
    pitch(b if b.is_visible('#nightThrow') else a,0,1)
    for p in hub.pages:p.wait_for_function("document.getElementById('nightStat').textContent.includes('1P')")
    a.wait_for_function("document.getElementById('left').textContent==='5'")
    b.wait_for_function("document.getElementById('left').textContent==='5'")
    host.click('#nightBeacon button')
    action(host,'退出・終了').click()
    action(host,'部屋を解散').click()
    for p in hub.pages:p.wait_for_selector('#nightOpen')
    print('Random join, opening pitch and early exit OK')

def monthly(p):
    automate(p)
    p.click('#nightOpen')
    p.click('#night-yard')
    p.select_option('#nightPark','1')
    p.click('#nightGo')
    p.wait_for_selector('#nightLeague',timeout=250000)
    text=p.inner_text('#nightBody')
    print(text)
    assert p.locator('#nightRows li').count()==7
    screen(p,'derby-clear')
    p.click('#nightLeague')
    action(p,'この得点で参加する').click()
    action(p,'この月の参加を取り消す').wait_for()
    dialog=p.locator('[data-next-modal] dialog').inner_text()
    assert 'BAY FIELD' in dialog,dialog
    screen(p,'league')
    action(p,'この月の参加を取り消す').click()
    action(p,'取り消しを確定').click()
    action(p,'この得点で参加する').wait_for()
    action(p,'閉じる').click()
    print('monthly entry and withdrawal OK')

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        if len(sys.argv)==4:
            from match_test import contact_game,network
            contact_game(browser,assets)
            network(browser,assets)
            sys.exit(0)
        with room(browser,assets) as hub:
            if 'random' in sys.argv:matched(hub)
            elif 'only-month' in sys.argv:
                p=hub.page((390,844));ready(p);p.click('#strong');monthly(p)
            else:
                a,b=join(hub)
                battle(hub,a,b)
                if 'only-room' not in sys.argv:monthly(a)
        # Historical fixture options above exercise the archived league.
