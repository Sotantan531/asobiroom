"""Loopback-only Miniflare. Requires NODE_PATH and paths to the approved DEV modules."""
from pathlib import Path
import json,re,sys
sys.path.insert(1,str(Path(__file__).resolve().parents[1]/'billiards'))
from local_room import local_room,action
from check import GAME,engine,candidate,capture,press,wait,snap,token,idle
from features import chart,win,shoot,local

def screen(p,label):
    snap(p,label,p.viewport_size['width'])

def desk(p):
    wait(p,'#crOpen:enabled');press(p,'crOpen');wait(p,'#crGo')

def speed(p):
    p.select_option('#crSpeed','4')

def send(p,kind):
    t=chart()[p.inner_text('#crTag')][kind]
    token(p,t);press(p,'crFire')

def lobby(p,mode):
    desk(p)
    p.click('#crTab3')
    p.click('#crRelay' if mode=='clock-relay' else '#crRace')
    p.click('#crGo')
    p.wait_for_selector('[data-next-modal] dialog[open]')

def key(p,pattern):
    return p.locator('[data-next-modal]').get_by_role('button',name=re.compile(pattern))

def room(p):
    return p.locator('[data-next-modal] dialog[open]')

def group(hub,mode,count,route=None):
    host=hub.page((390,844))
    if route:
        prefix=hub.base.replace('http:','ws:')+'/dev/platform/next/rooms/'
        host.route_web_socket(re.compile('^'+re.escape(prefix)),route)
    lobby(host,mode)
    key(host,'新しい部屋を作る').click()
    host.get_by_text('招待リンクとQRコード',exact=True).click()
    url=room(host).locator('input[readonly]').first.input_value()
    assert '#nr=' in url and mode in url
    peers=[host]
    for i in range(1,count):
        page=hub.page((1366,768) if i%2 else (390,844),url=url)
        page.wait_for_selector('#crGo')
        assert page.locator('#crRelay' if mode=='clock-relay' else '#crRace').get_attribute('aria-pressed')=='true'
        page.click('#crGo')
        action(page,'番号で参加').click()
        peers.append(page)
    for page in peers:action(page,'準備完了').click()
    screen(host,'room-'+mode)
    key(host,'開始').click()
    for page in peers:
        page.wait_for_selector('#crLive')
        speed(page)
        assert page.evaluate('AsobiRoom.isLive()')
        assert not page.evaluate('AsobiRoom.pause()')
    return peers

def restore(p,mode):
    p.reload()
    if '#nr=' not in p.url:lobby(p,mode)
    else:
        p.wait_for_selector('#crGo')
        p.click('#crGo')
    action(p,'この部屋に復帰').click()
    p.wait_for_selector('#crLive')
    speed(p)
    idle(p)
    print('reconnected',mode,p.inner_text('#crStage'))

def rematch(peers):
    for p in peers:
        room(p).wait_for()
        p.wait_for_function('AsobiNext.book().n===1')
    host=peers[0]
    screen(host,'room-results')
    key(host,'同じメンバーで').click()
    for p in peers:action(p,'準備完了').click()
    key(host,'開始').click()
    for p in peers:p.wait_for_selector('#crLive')
    host.locator('[data-next-room] button').click()
    action(host,'退出・終了').click()
    action(host,'部屋を解散').click()
    for p in peers:p.wait_for_selector('#crGo')

def disconnect(browser,assets):
    # Interrupt the first outbound shot. Resending it must not spend two
    # balls. Leaving on the following turn cancels the cooperative run.
    sent=[]
    def route(ws):
        remote=ws.connect_to_server()
        def send(payload):
            parsed=json.loads(payload)
            if parsed.get('type')=='move':
                sent.append(parsed)
                if len(sent)==1:
                    ws.close(code=1001,reason='test disconnect')
                    remote.close(code=1001)
                    return
            remote.send(payload)
        ws.on_message(send)
    with local_room(browser,GAME,assets,capture) as hub:
        host,peer=group(hub,'clock-relay',2,route)
        send(host,'hit')
        for p in (host,peer):
            p.wait_for_function("""()=>document.querySelector('#crStage').textContent==='1 / 3 段'""")
            idle(p)
            assert '5球' in p.inner_text('#crLeft')
        assert len(sent)==2 and sent[0]==sent[1],sent
        assert host.is_disabled('#crFire') and peer.is_enabled('#crFire')
        assert peer.inner_text('#crScore')==host.inner_text('#crScore')
        print('transient disconnect recovered, idempotent replay',sent[0]['move'])
        peer.locator('[data-next-room] button').click()
        action(peer,'退出・終了').click()
        action(peer,'退出する').click()
        for p in (host,peer):
            p.wait_for_selector('#crGo')
            assert p.evaluate('AsobiNext.book().n')==0
            assert not p.evaluate('AsobiRoom.isLive()')
        print('intentional exit canceled play, neither received a score')


def coop(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        peers=group(hub,'clock-relay',4)
        for i,kind in enumerate(['hit','miss','hit','miss','miss','hit']):
            actor=peers[i%4]
            for p in peers:
                idle(p)
            assert actor.inner_text('#crFire')=='発射'
            assert all(p==actor or p.is_disabled('#crFire') for p in peers)
            if i==2:
                restore(actor,'clock-relay')
                actor.wait_for_function("document.querySelector('#crFire').textContent==='発射'")
                assert actor.inner_text('#crStage')=='1 / 3 段'
                assert '4球' in actor.inner_text('#crLeft')
            if i==3:screen(actor,'crew-shot')
            send(actor,kind)
            print('crew sent',i+1,kind)
            # Wait for every simulated peer to consume the move before
            # inspecting results. Each can skip their own animation.
            for p in peers:
                p.wait_for_function("""n=>!document.querySelector('#crResult').hidden||
                    document.querySelector('#crLeft').textContent.includes(n+'球')""",arg=5-i)
                idle(p)
        for p in peers:p.wait_for_selector('#crResult')
        values=[p.inner_text('#crTotal') for p in peers]
        print('crew',values)
        assert len(set(values))==1 and all('突破！' in p.inner_text('#crGrade') for p in peers)
        for p in peers:assert local(p) is None
        rematch(peers)


def duel(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        peers=group(hub,'clock-drive',2)
        assert peers[0].inner_text('#crTag')==peers[1].inner_text('#crTag')
        for n,p in enumerate(peers):
            if n==0:
                shoot(p,'miss')
            else:
                shoot(p,'hit')
                result=p.inner_text('#crScore')
                restore(p,'clock-drive')
                assert p.inner_text('#crStage')=='1 / 3 段'
                assert p.inner_text('#crScore')==result
            win(p)
            assert local(p) is None
            print('duel',n,p.inner_text('#crTotal'))
        room(peers[1]).wait_for()
        assert '1位' in peers[1].inner_text('#crRecord')
        rematch(peers)


def league(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        p=hub.page((390,844))
        desk(p)
        p.click('#crTab1');p.click('#crGo')
        speed(p);win(p)
        p.wait_for_selector('#crLeague')
        result=local(p)['cup']
        assert len(result['inputs'])==3
        pts=p.inner_text('#crTotal').split('点')[0]
        p.click('#crLeague')
        action(p,'この得点で参加する').click()
        action(p,'この月の参加を取り消す').wait_for()
        assert pts in room(p).inner_text()
        screen(p,'league')
        action(p,'この月の参加を取り消す').click()
        action(p,'取り消しを確定').click()
        action(p,'この得点で参加する').wait_for()
        print('league',pts,'entry, withdraw')


if __name__=='__main__':
    assets=candidate()
    assert len(chart())==108
    with engine() as browser:
        for mode in sys.argv[4:] or ['coop','duel','disconnect','league']:globals()[mode](browser,assets)
