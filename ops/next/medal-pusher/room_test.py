"""Local loopback only. Exercise actual lobby, Miniflare and pinned physics."""
from pathlib import Path
import json,re,sys
sys.path.insert(1,str(Path(__file__).resolve().parents[1]/'billiards'))
from local_room import local_room,action
from check import GAME,engine,candidate,capture,press,wait,snap
from features import guide,keep,finished

CUP='parade-cup'
CREW='parade-crew'
SEAT='asobiroom:next:medal-pusher:seat:v1'

def lobby(p,mode):
    seat='#teamRoom' if mode==CREW else '#soloRoom'
    if '#nr=' in p.url:
        wait(p,seat+'[data-invited]')
        assert p.is_visible('#parade')
    else:
        wait(p,'#paradeGate:enabled')
        p.click('#paradeGate')
    p.click(seat)
    room(p).wait_for()

def key(p,pattern):
    return p.locator('[data-next-modal]').get_by_role('button',name=re.compile(pattern))

def room(p):
    return p.locator('[data-next-modal] dialog[open]')

def state(p):
    return p.evaluate('(k)=>JSON.parse(sessionStorage.getItem(k))',SEAT)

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
        page=hub.page((844,390) if i%2 else (375,667),url=url)
        lobby(page,mode)
        action(page,'番号で参加').click()
        peers.append(page)
    for page in peers:action(page,'準備完了').click()
    snap(host,'room-'+mode)
    key(host,'開始').click()
    for i,p in enumerate(peers):
        p.wait_for_selector('#play')
        guide(p,6-i)
        assert p.evaluate('AsobiRoom.isLive()')
        assert not p.evaluate('AsobiRoom.pause()')
        assert not p.is_visible('#finish')
        assert p.locator('#inRoom [data-next-room] button').is_visible()
    return peers

def restore(p,mode,done=False):
    pre=state(p)
    p.reload()
    lobby(p,mode)
    action(p,'この部屋に復帰').click()
    if done:
        p.wait_for_selector('#results')
        assert state(p)==pre
    else:
        p.wait_for_selector('#play')
        guide(p,4)
        p.wait_for_function('()=>document.querySelector("#starter").hidden',timeout=65000)
        p.wait_for_function('(old)=>JSON.parse(sessionStorage.getItem(old.key)).proof.t>=old.t',
                            arg={'key':SEAT,'t':pre['proof']['t']},timeout=30000)
        got=state(p)
        assert got['id']==pre['id']
        rails=pre['proof']['rails']
        assert got['proof']['rails'][:len(rails)]==rails
    print('reconnected',mode,pre['proof']['t'],len(pre['proof']['rails']))

def rematch(peers):
    for p in peers:
        room(p).wait_for()
        p.wait_for_function('AsobiNext.book().n===1')
    host=next(p for p in peers if key(p,'同じメンバーで').count())
    print('host seat',peers.index(host)+1)
    snap(host,'room-results')
    key(host,'同じメンバーで').click()
    for p in peers:action(p,'準備完了').click()
    key(host,'開始').click()
    for p in peers:p.wait_for_selector('#play')
    host.locator('[data-next-room] button').click()
    action(host,'退出・終了').click()
    action(host,'部屋を解散').click()
    for p in peers:p.wait_for_selector('#start:enabled')

def interrupted(sent):
    def route(ws):
        remote=ws.connect_to_server()
        def forward(payload):
            data=json.loads(payload)
            if data.get('type')=='post':
                sent.append(data)
                assert len(payload.encode())<=760
                if len(sent)==1:
                    ws.close(code=1001,reason='offline test')
                    remote.close(code=1001)
                    return
            remote.send(payload)
        ws.on_message(forward)
    return route

def duel(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        sent=[]
        a,b=peers=group(hub,CUP,2,interrupted(sent))
        for i,p in enumerate(peers):
            p.wait_for_function('Number(document.querySelector("#score").textContent)>0',timeout=32000)
            snap(p,'online-'+str(i))
        assert state(a)['proof']['seed']==state(b)['proof']['seed']
        restore(b,CUP)
        values=[finished(p) for p in peers]
        for p in peers:
            room(p).wait_for()
            assert keep(p) is None
            assert '位' in p.inner_text('#arrival')
        assert len(sent)==2 and sent[0]==sent[1],sent
        print('scores, identical post resent',values,len(sent))
        assert min(values)>0 and '1位' in peers[values.index(max(values))].inner_text('#arrival')
        rematch(peers)

def team(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        peers=group(hub,CREW,3)
        peers[2].wait_for_function('Number(document.querySelector("#score").textContent)>0',timeout=32000)
        assert len({state(p)['proof']['seed'] for p in peers})==1
        peers[2].wait_for_function('(k)=>JSON.parse(sessionStorage.getItem(k)).proof.t>=630',arg=SEAT,timeout=91000)
        restore(peers[2],CREW)
        values=[finished(p) for p in peers]
        for p in peers:
            room(p).wait_for()
            assert keep(p) is None
            assert format(sum(values),',') in p.inner_text('#arrival'),p.inner_text('#arrival')
        print('team scores',values)
        # A result that was already accepted must survive a page reload.
        # No fresh score, replay, or placeholder image should be manufactured.
        restore(peers[-1],CREW,done=True)
        assert format(sum(values),',') in peers[-1].inner_text('#arrival')
        assert int(peers[-1].inner_text('#tally').replace(',',''))==values[-1]
        assert not any(peers[-1].is_visible('#'+id_) for id_ in ['print','lookBack'])
        rematch(peers)

def league(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        p=hub.page((390,844))
        wait(p,'#paradeGate:enabled');press(p,'paradeGate');press(p,'startNight');wait(p,'#play')
        guide(p);score=finished(p);assert score>0
        p.click('#monthly')
        action(p,'この得点で参加する').wait_for()
        assert '射出時刻・角度' in room(p).inner_text()
        action(p,'この得点で参加する').click()
        action(p,'この月の参加を取り消す').wait_for()
        assert format(score,',') in room(p).inner_text()
        snap(p,'league')
        action(p,'この月の参加を取り消す').click()
        action(p,'取り消しを確定').click()
        action(p,'この得点で参加する').wait_for()
        print('league',score,'entry, withdraw')

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        for mode in sys.argv[4:] or ['duel','team','league']:globals()[mode](browser,assets)
