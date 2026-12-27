"""Real loopback room, fresh contexts, same-tab reconnect, league opt-in."""
from pathlib import Path
import sys
from playwright.sync_api import expect
from check import GAME,candidate,capture,engine,ready,throw

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'billiards'))
from local_room import local_room,action

def seats(hub):
    a=hub.page((844,390))
    ready(a)
    a.click('#washOpen')
    a.click('#wash-rally')
    a.click('#washOnline')
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert url.startswith(hub.home+'#nr=') and url.endswith('.rack-rally')
    for size in ((390,844),(320,568),(768,1024)):
        p=hub.page(size,url)
        ready(p)
        assert p.is_visible('#washOnline')
        assert not p.locator('[data-next-modal]').count()
        p.click('#washOnline')
        action(p,'番号で参加').click()
        action(p,'準備完了').click()
        action(p,'準備を取り消す').wait_for()
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    capture(hub.pages[1],'hanger-toss-join')
    action(a,'対戦開始').click()
    for p in hub.pages:
        p.wait_for_function("AsobiNext.roomActive() && !!document.querySelector('.washTrip #hud:not([hidden])')")
    capture(hub.pages[1],'hanger-toss-room')
    print('4 players started')

def stage(p,i):
    p.wait_for_selector('#washPlace')
    assert str(i+1)+' / 3' in p.inner_text('#washStage')
    return p.evaluate("""async i=>{
      const {venues}=await import('/dev/refresh/next/hanger-toss/catalog.js');
      const name=document.getElementById('washPlace').textContent;
      return venues.findIndex(v=>v[0]===name)*3+i;
    }""",i)

def stages(hub):
    a,b,c,d=hub.pages
    picked=[]
    for i in range(3):
        ids=[stage(p,i) for p in hub.pages]
        assert ids[0]>=0 and len(set(ids))==1,ids
        picked.append(ids[0])
        if i==1:
            throw(b,ids[0],True)
            b.wait_for_selector('#washAgain')
            b.click('#washAgain')
            assert '2 投' in b.inner_text('#washLeft')
            b.reload(wait_until='domcontentloaded')
            ready(b)
            b.click('#washOnline')
            action(b,'この部屋に復帰').click()
            assert stage(b,i)==ids[0]
            assert '1000点' in b.inner_text('#washStage') and '2 投' in b.inner_text('#washLeft')
            capture(b,'hanger-toss-resume')
            print('same player, score and attempts restored')
        for p in hub.pages:
            throw(p,ids[0])
        for p in hub.pages:
            p.wait_for_selector('#washReplay')
            assert '成功' in p.inner_text('#washResult') or i==2,p.inner_text('#washResult')
        if i<2:
            for p in hub.pages:p.click('#washNext')
    for p in hub.pages:
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for()
        text=p.locator('[data-next-modal] dialog').inner_text()
        assert text.count('1位　3,000点')==3 and '4位　2,700点' in text,text
        assert p.evaluate('AsobiNext.book().n')==1
        assert not p.locator('#washLeague').count()
    capture(b,'hanger-toss-results-room')
    print('course IDs, tie places OK',picked)
    action(a,'同じメンバーで再戦').click()
    for p in hub.pages:action(p,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    action(a,'対戦開始').click()
    for p in hub.pages:
        assert stage(p,0)>=0 and '0点' in p.inner_text('#washStage')
    a.click('#washBeacon button')
    action(a,'退出・終了').click()
    action(a,'部屋を解散').click()
    for p in hub.pages:
        p.wait_for_function('!AsobiNext.roomActive()')
        p.wait_for_selector('#washOpen')
        if p.locator('[data-next-modal]').count():action(p,'閉じる').click()
    print('rematch and exit OK')

def monthly(p):
    p.click('#washOpen')
    p.click('#wash-rally')
    p.click('#washMonth')
    for i in range(3):
        throw(p,stage(p,i))
        p.wait_for_selector('#washReplay')
        if i<2:p.click('#washNext')
    p.click('#washLeague')
    action(p,'この得点で参加する').click()
    action(p,'この月の参加を取り消す').wait_for()
    assert '3,000 点' in p.locator('[data-next-modal] dialog').inner_text()
    capture(p,'hanger-toss-league')
    action(p,'この月の参加を取り消す').click()
    action(p,'取り消しを確定').click()
    action(p,'この得点で参加する').wait_for()
    action(p,'閉じる').click()
    print('monthly entry and withdrawal OK')

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        with local_room(browser,GAME,assets,capture) as hub:
            seats(hub)
            stages(hub)
            monthly(hub.pages[0])
