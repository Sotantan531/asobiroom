"""Four players, a real disconnect and same-tab rejoin, submits and rematch."""
from playwright.sync_api import expect
from check import GAME,candidate,capture,engine,ready,shoot_course
from local_room import local_room,action

def select(p):
    p.click('#studioOpen')
    p.click('#roomMenu')
    p.click('#poolAccept')

def seats(hub):
    a=hub.page()
    ready(a)
    select(a)
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert url.startswith(hub.home+'#nr=') and url.endswith('.cue-cup')
    for size in [(390,844),(320,568),(768,1024)]:
        p=hub.page(size,url)
        ready(p)
        expect(p.locator('#studioHeading')).to_have_text('通信カップ')
        assert not p.locator('[data-next-modal]').count()
        p.click('#poolAccept')
        action(p,'番号で参加').click()
        action(p,'準備完了').click()
        action(p,'準備を取り消す').wait_for()
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    capture(hub.pages[1],'billiards-join')
    action(a,'対戦開始').click()
    for p in hub.pages:
        p.wait_for_function("AsobiNext.roomActive() && !!document.querySelector('.studioPlaying #studioBegin:enabled')")
        assert p.is_hidden('#studioGuide')
    capture(hub.pages[1],'billiards-room')
    print('4-player start OK',flush=True)

def stages(hub):
    a,b,c,d=hub.pages
    chosen=[]
    for i in range(5):
        # Verify that all seats see the same course, then type the very
        # same demonstrated stroke through each client's ordinary controls.
        ids=[]
        for p in hub.pages:
            p.wait_for_selector('#studioBegin:enabled')
            p.click('#studioInfo')
            ids.append(int(p.inner_text('#studioHeading').split()[0]))
            p.click('#returnToShot')
        assert len(set(ids))==1,ids
        chosen.append(ids[0])
        if i==2:
            shoot_course(b,ids[0],True)
            b.wait_for_selector('#shotMap')
            b.click('#retryPool')
        for p in hub.pages:
            shoot_course(p,ids[0])
        for p in hub.pages:
            p.wait_for_selector('#shotMap')
        if i!=4:
            for p in hub.pages:
                p.click('#nextTable')
        if not i:
            b.reload(wait_until='domcontentloaded')
            ready(b)
            b.click('#poolAccept')
            action(b,'この部屋に復帰').click()
            b.wait_for_selector('#studioBegin:enabled')
            assert '2 / 5' in b.inner_text('#statusMessage') and '1000点' in b.inner_text('#statusMessage')
            capture(b,'billiards-resume')
            print('restored same player, stage and score',flush=True)
    for p in hub.pages:
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for()
        text=p.locator('[data-next-modal] dialog').inner_text()
        assert text.count('1位　5,000点')==3 and '4位　4,700点' in text,text
        assert p.evaluate('AsobiNext.book().n')==1
        assert not p.locator('#cupRank').count()
    capture(b,'billiards-results-room')
    print('courses and tie places OK',chosen,flush=True)
    action(a,'同じメンバーで再戦').click()
    for p in hub.pages:
        action(p,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    action(a,'対戦開始').click()
    for p in hub.pages:
        p.wait_for_selector('#studioBegin:enabled')
        assert '1 / 5' in p.inner_text('#statusMessage') and '0点' in p.inner_text('#statusMessage')
    a.click('#studioExit')
    assert a.locator('#poolCard li').count()==5
    a.click('#studioClose')
    a.click('#studioRoom button')
    action(a,'退出・終了').click()
    action(a,'部屋を解散').click()
    for p in hub.pages:
        p.wait_for_function('!AsobiNext.roomActive()')
        p.wait_for_selector('#studioChapter')
        if p.locator('[data-next-modal]').count():
            action(p,'閉じる').click()
    print('rematch and exit OK',flush=True)

def monthly(p):
    p.click('#cupMenu')
    ids=[int(b.inner_text()) for b in p.locator('#poolFive b').all()]
    p.click('#poolAccept')
    for i,n in enumerate(ids):
        shoot_course(p,n)
        p.wait_for_selector('#shotMap')
        if i<4:p.click('#nextTable')
    p.click('#cupRank')
    action(p,'この得点で参加する').click()
    action(p,'この月の参加を取り消す').wait_for()
    assert '5,000 点' in p.locator('[data-next-modal] dialog').inner_text()
    capture(p,'billiards-league')
    action(p,'この月の参加を取り消す').click()
    action(p,'取り消しを確定').click()
    action(p,'この得点で参加する').wait_for()
    action(p,'閉じる').click()
    print('local monthly league join and withdraw OK',flush=True)

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        with local_room(browser,GAME,assets,capture) as hub:
            seats(hub)
            stages(hub)
            monthly(hub.pages[0])
