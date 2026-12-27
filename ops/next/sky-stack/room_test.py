"""Loopback-only Miniflare. Requires NODE_PATH and NEXT_SKY_FLOORS."""
from pathlib import Path
import json,re,sys
sys.path.insert(1,str(Path(__file__).resolve().parents[1]/'billiards'))
from local_room import local_room,action
from check import PATH,engine,candidate,screen,capture,desk,drop,advance,launch,album

def lobby(p,mode):
    desk(p)
    p.click('#skTab3')
    p.click('#skCrew' if mode=='sky-crew' else '#skDuel')
    p.click('#skGo')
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
        page.wait_for_selector('#skGo')
        assert page.locator('#skCrew' if mode=='sky-crew' else '#skDuel').get_attribute('aria-pressed')=='true'
        page.click('#skGo')
        action(page,'番号で参加').click()
        peers.append(page)
    for page in peers:action(page,'準備完了').click()
    screen(host,'room-'+mode)
    key(host,'開始').click()
    for page in peers:
        page.wait_for_selector('#skLive')
        assert page.evaluate('AsobiRoom.isLive()')
        assert not page.evaluate('AsobiRoom.pause()')
    return peers

def restore(p,mode):
    p.reload()
    if '#nr=' not in p.url:lobby(p,mode)
    else:
        p.wait_for_selector('#skGo')
        p.click('#skGo')
    action(p,'この部屋に復帰').click()
    p.wait_for_selector('#skLive')
    print('reconnected',mode,p.inner_text('#skFloor'))

def rematch(peers):
    for p in peers:
        room(p).wait_for()
        p.wait_for_function('AsobiNext.book().n===1')
    host=peers[0]
    screen(host,'room-results')
    key(host,'同じメンバーで').click()
    for p in peers:action(p,'準備完了').click()
    key(host,'開始').click()
    for p in peers:p.wait_for_selector('#skLive')
    host.locator('[data-next-room] button').click()
    action(host,'退出・終了').click()
    action(host,'部屋を解散').click()
    for p in peers:p.wait_for_selector('#skGo')

def disconnect(browser,assets):
    # Interrupt the first outbound floor before it reaches the server.
    # A reconnect must replay it once. Deliberate departure then ends the
    # cooperative build without granting a score to either person.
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
    with local_room(browser,PATH,assets,capture) as hub:
        host,peer=group(hub,'sky-crew',2,route)
        drop(host)
        peer.wait_for_selector('#skDrop:enabled')
        for p in (host,peer):
            p.wait_for_function("""()=>document.querySelector('#skFloor').textContent.startsWith('1 /')""")
        assert len(sent)==2 and sent[0]==sent[1],sent
        assert host.is_disabled('#skDrop') and peer.is_enabled('#skDrop')
        assert peer.inner_text('#skScore')==host.inner_text('#skScore')
        print('transient disconnect recovered, idempotent replay',sent[0]['move'])
        peer.locator('[data-next-room] button').click()
        action(peer,'退出・終了').click()
        action(peer,'退出する').click()
        for p in (host,peer):
            p.wait_for_selector('#skGo')
            assert p.evaluate('AsobiNext.book().n')==0
            assert not p.evaluate('AsobiRoom.isLive()')
        print('intentional crew exit canceled play, neither received a score')

def coop(browser,assets):
    with local_room(browser,PATH,assets,capture) as hub:
        peers=group(hub,'sky-crew',4)
        for n in range(20):
            actor=peers[n%4]
            actor.wait_for_selector('#skDrop:enabled')
            assert all(p==actor or p.is_disabled('#skDrop') for p in peers)
            if n==1:
                restore(actor,'sky-crew')
                actor.wait_for_selector('#skDrop:enabled')
                assert actor.inner_text('#skFloor').startswith('1 /')
            if n==2:actor.click('#skFocus')
            drop(actor)
            print('crew sent',n+1)
            if n==4:screen(actor,'crew-shot')
        for p in peers:p.wait_for_selector('#skEnd')
        values=[p.inner_text('#skTotal') for p in peers]
        print('crew',values)
        assert len(set(values))==1 and '20/20' in values[0]
        rematch(peers)

def duel(browser,assets):
    with local_room(browser,PATH,assets,capture) as hub:
        peers=group(hub,'sky-route',2)
        for n,p in enumerate(peers):
            for k in range(n+1):
                drop(p)
                assert not advance(p)
            if n==1:
                restore(p,'sky-route')
                assert p.inner_text('#skFloor').startswith('2 /')
            drop(p,True)
            p.wait_for_selector('#skEnd')
            print('duel',n,p.inner_text('#skTotal'))
        room(peers[1]).wait_for()
        assert '1位' in peers[1].inner_text('#skBest')
        rematch(peers)

def league(browser,assets):
    with local_room(browser,PATH,assets,capture) as hub:
        p=hub.page((390,844))
        desk(p)
        p.click('#skTab1')
        launch(p)
        for _ in range(5):
            drop(p)
            assert not advance(p)
        drop(p,True)
        p.wait_for_selector('#skLeague')
        result=album(p)['recent']
        assert len(result['inputs'])==6
        pts=p.inner_text('#skTotal').split('点')[0]
        p.click('#skLeague')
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
    with engine() as browser:
        for mode in sys.argv[4:] or ['coop','duel','disconnect','league']:globals()[mode](browser,assets)
