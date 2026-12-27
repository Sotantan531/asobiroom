"""Loopback-only Miniflare. Requires NODE_PATH and paths to the approved DEV modules."""
from pathlib import Path
import json,re,sys
sys.path.insert(1,str(Path(__file__).resolve().parents[1]/'billiards'))
from local_room import local_room,action
from check import GAME,engine,candidate,capture,press,wait,snap
from features import hit,shift,local,current

def screen(p,label):
    snap(p,label)

def desk(p):
    wait(p,'#smOpen:enabled');press(p,'smOpen');wait(p,'#smStart')

def speed(p):
    p.select_option('#smRate','2')

def lobby(p,mode):
    desk(p)
    p.click('#smTab3')
    p.click('#smTeam' if mode=='forge-team' else '#smDuel')
    p.click('#smStart')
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
        page.wait_for_selector('#smStart')
        assert page.locator('#smTeam' if mode=='forge-team' else '#smDuel').get_attribute('aria-pressed')=='true'
        page.click('#smStart')
        action(page,'番号で参加').click()
        peers.append(page)
    for page in peers:action(page,'準備完了').click()
    screen(host,'room-'+mode)
    key(host,'開始').click()
    for page in peers:
        page.wait_for_selector('#smReady')
        speed(page)
        assert page.evaluate('AsobiRoom.isLive()')
        assert not page.evaluate('AsobiRoom.pause()')
    return peers

def restore(p,mode,done=False):
    p.reload()
    if '#nr=' not in p.url:lobby(p,mode)
    else:
        p.wait_for_selector('#smStart')
        p.click('#smStart')
    action(p,'この部屋に復帰').click()
    if done:
        p.wait_for_selector('#smResult')
        p.wait_for_function('AsobiNext.book().n===1')
    else:
        p.wait_for_selector('#smReady')
        speed(p)
    print('reconnected',mode,p.inner_text('#smBadge'))

def rematch(peers):
    for p in peers:
        room(p).wait_for()
        p.wait_for_function('AsobiNext.book().n===1')
    if not key(peers[0],'同じメンバーで').count():screen(peers[0],'transferred')
    host=next(p for p in peers if key(p,'同じメンバーで').count())
    print('host seat after reconnect',peers.index(host)+1)
    screen(host,'room-results')
    key(host,'同じメンバーで').click()
    for p in peers:action(p,'準備完了').click()
    key(host,'開始').click()
    for p in peers:p.wait_for_selector('#smReady')
    host.locator('[data-next-room] button').click()
    action(host,'退出・終了').click()
    action(host,'部屋を解散').click()
    for p in peers:p.wait_for_selector('#smStart')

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
        a,b=peers=group(hub,'forge-shift',2,interrupted(sent))
        assert current(a)==current(b)
        points=shift(a)
        hit(b,False);press(b,'smAgain')
        prior=current(b)
        restore(b,'forge-shift')
        assert current(b)==prior and b.inner_text('#smBadge')=='2 / 3球'
        a.wait_for_function('AsobiNext.book().n===1')
        assert len(sent)==2
        restore(a,'forge-shift',True)
        assert a.inner_text('#smTotal')==points
        hit(b);press(b,'smAgain');other=hit(b)
        for p in peers:
            room(p).wait_for()
            assert local(p) is None
        assert len(sent)==2 and sent[0]==sent[1]
        assert '1位' in a.inner_text('#smChange')
        assert int(points.replace(',','')[:-1])>=int(other.replace(',','')[:-1])
        print('reconnected, identical post resent',points,other)
        rematch(peers)

def team(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        peers=group(hub,'forge-team',4)
        assert len(set(current(p) for p in peers))==1
        values=[]
        for i,p in enumerate(peers):
            points=shift(p,perfect=i%2==0)
            values.append(int(points.replace(',','')[:-1]))
            assert local(p) is None
        for i,p in enumerate(peers):
            room(p).wait_for()
            total=values[i%2]+values[2+i%2]
            assert f'{total:,}点' in p.inner_text('#smChange'),p.inner_text('#smChange')
            if i%2==0:assert '1位' in p.inner_text('#smChange')
        print('team scores',values)
        rematch(peers)

def league(browser,assets):
    with local_room(browser,GAME,assets,capture) as hub:
        p=hub.page((390,844))
        desk(p);p.click('#smTab1');p.click('#smStart')
        pts=shift(p).split('点')[0]
        p.wait_for_selector('#smLeague')
        result=local(p)['monthly']
        assert len(result['rows'])==3
        p.click('#smLeague')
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
        for mode in sys.argv[4:] or ['duel','team','league']:globals()[mode](browser,assets)
