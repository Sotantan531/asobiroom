"""End to end: actual game logic, local-only ephemeral league service."""
from qa import run
from playwright.sync_api import expect
import sys,json

key='asobiroom-sports-pending-v1'
legacy='[{"id":"offline-local-only","board":"bowling-standard-v1"}]'
init='localStorage.setItem('+json.dumps(key)+','+json.dumps(legacy)+');'
def unchanged(p):
    p.evaluate('dispatchEvent(new Event("online"))')
    assert p.evaluate('k=>localStorage.getItem(k)',key)==legacy
def button(p,label):
    return p.locator('[data-next-modal]').get_by_role('button',name=label,exact=True)
def post(t,p,name):
    button(p,'この得点で参加する').click()
    expect(p.locator('[data-next-modal] .score')).to_contain_text('1 位',timeout=30000)
    t.snap(p,name+'-rank')
    button(p,'この月の参加を取り消す').click()
    button(p,'取り消しを確定').click()
    expect(p.locator('[data-next-modal] .log')).to_contain_text('取り消しました')
    button(p,'閉じる').click()
    unchanged(p)
    print(name,'voluntary post and withdrawal, legacy intact PASS')

def bowling(t):
    # Local-only time driver: use the real fixed-step simulation for all rolls.
    t.custom['/dev/refresh/bowling/game.js']=(t.files['bowling/game.js']+"""
    globalThis.__simulate = () => {
      for(let i=0;i<25&&state!=='ended';i++){
        if(state==='ready')bowl(manual());
        for(let step=0;state==='rolling'&&step<2000;step++)tick(.05);
        if(waiting())skip();
      }
      return {state,total:match.card.total,frames:match.card.frames};
    };
    """,'text/javascript;charset=utf-8')
    p=t.launch('/dev/refresh/bowling/',init=init,w=1366,h=768)
    p.set_default_timeout(35000)
    p.select_option('#modeSetting','ranked')
    p.click('#newGame')
    expect(p.locator('main')).to_have_attribute('data-screen','ready',timeout=30000)
    card=p.evaluate('__simulate()')
    print('real scorecard',card)
    assert len(card['frames'])==10 and card['state']=='ended'
    expect(p.locator('#onlineResultStatus')).to_contain_text('名前は送信しません')
    unchanged(p)
    assert not [s for s in t.visits if '/next/league' in s or '/api/sports-' in s]
    t.snap(p,'bowling-result')
    p.click('#resultRanking')
    post(t,p,'bowling')
    p.context.close()

def homerun(t):
    p=t.launch('/dev/refresh/homerun-impact.html',init=init,w=390,h=844)
    p.set_default_timeout(45000)
    p.select_option('#mode','hard')
    p.tap('#start')
    expect(p.locator('#cursor')).to_be_visible()
    p.wait_for_selector('#legacyReplay-9',timeout=175000)
    assert p.locator('#shotResults li').count()==10
    assert p.evaluate('AsobiNext.book().n')==0
    assert not [s for s in t.visits if '/next/league' in s or '/api/sports-' in s]
    expect(p.locator('#rankMessage')).to_contain_text('名前は送信しません')
    unchanged(p)
    p.locator('#rankSave').scroll_into_view_if_needed()
    t.snap(p,'homerun-result')
    p.tap('#rankSave')
    post(t,p,'homerun')
    p.locator('#result button.rankOpen').click()
    p.click('#rankNormal')
    p.locator('#rankingList button').click()
    expect(p.locator('[data-next-modal] h2')).to_contain_text('ノーマル')
    button(p,'閉じる').click()
    p.click('#rankClose')
    p.click('#again')
    expect(p.locator('#cursor')).to_be_visible()
    unchanged(p)
    p.context.close()
if __name__=='__main__':
    with run(arena=True) as t:
        {'bowling':bowling,'homerun':homerun}[sys.argv[4]](t)
