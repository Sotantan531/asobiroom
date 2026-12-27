"""Real local Durable Object, 2 or 4 independent Chromium contexts."""
import re
import sys
from playwright.sync_api import expect
from check import GAME,HERE,ready,capture,engine,screen,candidate,select
sys.path.insert(0,str(HERE.parent/'billiards'))
from local_room import local_room,action

def join(hub,coop,count):
    mode='tower-crew' if coop else 'tower-duel'
    a=hub.page((390,844))
    ready(a)
    a.select_option('#mode','online')
    a.tap('#start')
    a.tap('#gc'+mode)
    a.tap('#gcLaunch')
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert url.startswith(hub.home+'#nr=') and url.endswith('.'+mode),url
    for size in ((900,540),(320,568),(568,320))[:count-1]:
        p=hub.page(size,url)
        ready(p)
        assert p.get_attribute('#gc'+mode,'aria-pressed')=='true'
        assert not p.locator('[data-next-modal]').count()
        p.click('#gcLaunch')
        action(p,'番号で参加').click()
        action(p,'準備完了').click()
        action(p,'準備を取り消す').wait_for()
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    screen(a,'room-'+mode)
    start(hub)
    print(mode,count,'started')

def start(hub):
    a=hub.pages[0]
    action(a,'対戦開始').click()
    for p in hub.pages:
        p.wait_for_function('AsobiNext.roomActive()')
        p.wait_for_selector('#control')
        assert p.evaluate('AsobiRoom.isLive()')
        assert not p.is_visible('#gcHalt')
        assert not p.is_visible('#gcShop')
        assert not p.is_visible('#start')

def rejoin(p):
    p.reload(wait_until='domcontentloaded')
    ready(p)
    p.click('#gcLaunch')
    action(p,'この部屋に復帰').click()
    p.wait_for_function('AsobiNext.roomActive()')
    p.wait_for_selector('#blocks button:enabled')
    screen(p,'rejoin')
    print('restored at',p.inner_text('#quota'))

def play(hub,coop):
    pages=hub.pages
    a,b=pages[:2]
    b.keyboard.press('KeyP')
    b.get_by_role('heading',name='通信対戦中').wait_for()
    assert not b.evaluate('AsobiRoom.clock.paused')
    b.keyboard.press('Escape')
    seats=len(pages)
    goal=7 if coop else 3*seats
    records=[]
    for n in range(goal):
        current=n%seats
        p=pages[current]
        p.wait_for_function("""()=>!!document.querySelector('#blocks button:enabled,#gcGradeSheet:not([hidden]) #gcReplay')""",timeout=125000)
        if p.is_visible('#gcReplay'):break
        if n==1:
            rejoin(p)
        for i,q in enumerate(pages):
            assert q.locator('#blocks button:enabled').count()>0 if i==current else q.locator('#blocks button:enabled').count()==0
            assert q.text_content('#quota')=='あと '+str(goal-n)+' 手　あなた '+str(i+1)+'P'
            if n==i:screen(q,'turn-'+str(i))
        # Pick a low-value, non-explosive support first. Only the owner of
        # the turn receives usable buttons.
        index=p.evaluate("""()=>+[...document.querySelectorAll('#blocks button:enabled')]
          .sort((a,b)=>Number(a.dataset.charge==='true')-Number(b.dataset.charge==='true')||
            Number(a.dataset.price)-Number(b.dataset.price))[0].dataset.i""")
        select(p,index)
        records.append(index)
        print('committed',current+1,index)
    scores=[]
    for p in pages:
        p.locator('[data-next-modal]').get_by_text('協力結果' if coop else '対戦結果',exact=True).wait_for(timeout=120000)
        p.wait_for_function('AsobiNext.book().n===1')
        rows=p.locator('.gcRecord .gcMark b').all_text_contents()
        if scores:assert rows==first
        else:first=rows
        points=int(re.sub('[^0-9]','',p.text_content('#gcGradeSheet .gcTotals strong')))
        scores.append(points)
        assert len(rows)==len(records),rows
        assert 0<=points<=(3000 if coop else 1000)
        assert p.evaluate("AsobiNext.book().history[0].score")==points
        assert p.get_attribute('body','data-page')=='result'
    if coop:assert min(scores)==max(scores)
    print('verified scores',scores)
    screen(a,'crew-proof' if coop else 'duel-proof')
    action(a,'閉じる').click()
    a.click('#gcReplay')
    a.click('#gcJump')
    a.select_option('#gcCamera','floor')
    screen(a,'match-review')
    a.click('#gcEnd')
    a.click('#gcRemote')
    action(a,'同じメンバーで再挑戦' if coop else '同じメンバーで再戦').click()
    for p in pages:action(p,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled()
    start(hub)
    a.wait_for_selector('#blocks button:enabled')
    a.click('#gcBeacon button')
    action(a,'退出・終了').click()
    action(a,'部屋を解散').click()
    for p in pages:
        p.wait_for_function('!AsobiNext.roomActive()')
        p.wait_for_selector('#gcOpen')
        if p.locator('[data-next-modal]').count():action(p,'閉じる').click()
    print('new start, dissolution OK')

if __name__=='__main__':
    assets=candidate()
    for checker in sys.argv[4:] or ['duel','coop']:
        coop=checker=='coop'
        with engine() as browser, local_room(browser,GAME,assets,capture) as hub:
            join(hub,coop,2 if coop else 4)
            play(hub,coop)
