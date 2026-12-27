"""PYTHONPATH=ops/next python -B ops/next/crystal-pop/browser.py CANDIDATE FEATURES OUTPUT"""
import json
import sys
from pathlib import Path
from qa import run, matrix
from playwright.sync_api import expect
url='/dev/refresh/crystal-pop/'
solutions=json.loads((Path(__file__).parent/'atlas.json').read_text())
def home(t,w,h,fragment='',**opts):
    p=t.launch(url+fragment,w=w,h=h,**opts)
    p.locator('#orbitOpen').wait_for(state='attached')
    return p
def chart(p):
    p.click('#orbitOpen')
    p.locator('#orbit[open]').wait_for()
    expect(p.locator('#orbitNodes button')).to_have_count(25)
def move(p,pair):
    p.wait_for_function("playing && !game.busy && !paused")
    rect=p.locator('#board').bounding_box()
    n=p.evaluate('game.n')
    for i in pair:
        x=rect['x']+(i%n+.5)*rect['width']/n
        y=rect['y']+(i//n+.5)*rect['height']/n
        if p.evaluate('navigator.maxTouchPoints>0'):p.touchscreen.tap(x,y)
        else:p.mouse.click(x,y)

def screens(t,full):
    for w,h in (matrix if full else [(390,844),(1366,768),(320,568),(568,320)]):
        p=home(t,w,h)
        filename=str(w)+'x'+str(h)
        t.snap(p,filename+'-menu')
        chart(p)
        t.snap(p,filename+'-chart')
        p.click('[data-stage="25"]')
        t.snap(p,filename+'-guardian')
        assert p.evaluate("""()=>{const b=document.getElementById('orbitGo').getBoundingClientRect(),v=document.getElementById('orbit').getBoundingClientRect();
           return b.top>0 && b.bottom<=v.bottom+1}"""),filename
        p.click('#orbitGo')
        p.wait_for_function('playing && game.config.type==="guard"')
        t.snap(p,filename+'-board')
        assert p.evaluate('game.config.id===25')
        assert p.evaluate('document.getElementById("help").getBoundingClientRect().bottom<=innerHeight+1'),filename
        print(filename,p.evaluate('''()=>{let b=document.getElementById('board').getBoundingClientRect();
          return [Math.round(b.top),Math.round(b.bottom),innerHeight,document.body.scrollHeight]}'''))
        p.context.close()

def solution(level):
    path=solutions[level-1][1]
    return list(zip(path[::2],path[1::2]))

def story(t):
    p=home(t,390,844,reduce=False,init="if(location.protocol!=='about:'&&!localStorage.getItem('crystal-pop-best-easy'))localStorage.setItem('crystal-pop-best-easy','12000')")
    chart(p)
    p.click('#orbitGo')
    move(p,solution(1)[0])
    p.wait_for_function("game.won && !playing")
    p.locator('#result').evaluate('e=>Promise.all(e.getAnimations().map(a=>a.finished))')
    t.snap(p,'story-result')
    assert p.evaluate('game.score')==solutions[0][2]
    assert p.evaluate("localStorage.getItem('crystal-pop-best-easy')")==str(12000)
    p.get_by_text('次の面へ',exact=True).tap()
    p.wait_for_function('playing&&game.config.id===2')
    move(p,solution(2)[0])
    p.wait_for_function("!game.busy && game.actions.length===1 && JSON.parse(localStorage.getItem('asobiroom:next:save:crystal-pop:v1'))?.pause?.id===2")
    board=p.evaluate('JSON.stringify(game.board)')
    p.reload(wait_until='domcontentloaded')
    chart(p)
    p.tap('#orbitContinue')
    p.wait_for_function('playing&&game.config.id===2')
    assert board==p.evaluate('JSON.stringify(game.board)')
    move(p,solution(2)[1])
    p.wait_for_function('!playing&&game.won')
    p.tap('#choose')
    p.tap('[data-tab=journal]')
    t.snap(p,'book')
    p.get_by_text('1面　ベストを再生').click()
    p.get_by_text('再生終了',exact=True).wait_for()
    assert p.evaluate('AsobiNext.book().n')==2
    p.tap('#choose')
    p.tap('#orbitClose')
    p.tap('[data-mode=easy]')
    p.wait_for_function('playing&&!game.config&&game.mode==="easy"')
    move(p,p.evaluate('game.possible()'))
    p.wait_for_function('game.score>0&&!game.busy')
    assert p.evaluate('AsobiNext.book().n')==2
    p.goto('about:blank')
    p.goto(t.origin+url+'#study-chain',wait_until='domcontentloaded')
    p.wait_for_function('playing&&game.config?.id===1')
    p.tap('#orbitHint')
    p.wait_for_function('!playing&&game.won')
    assert p.evaluate('AsobiNext.book().n')==2
    t.snap(p,'practice')
    p.get_by_text('ガイドへ戻る',exact=True).click()
    p.wait_for_url('**/guides/crystal-pop/index.html')
    print('PASS story, pause, restore, best replay, original mode, practice, return, prior record')
    p.context.close()

def room(t):
    a=home(t,1366,768)
    chart(a)
    a.click('[data-tab=party]')
    a.get_by_text('通信で協力',exact=False).click()
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    dest=a.locator('[data-next-modal] input[readonly]').input_value()
    b=home(t,390,844,dest[dest.index('#'):])
    b.get_by_text('通信で協力',exact=False).tap()
    button=lambda p,s:p.locator('[data-next-modal]').get_by_role('button',name=s,exact=True)
    button(b,'番号で参加').click()
    button(b,'準備完了').click()
    button(a,'準備完了').click()
    button(a,'対戦開始').click()
    def equal():
        assert a.evaluate('JSON.stringify(game.board)')==b.evaluate('JSON.stringify(game.board)')
        assert a.evaluate('game.score')==b.evaluate('game.score')
    for p in (a,b):
        p.wait_for_function("playing && game.config.mode==='relay'")
    equal()
    move(b,b.evaluate('game.possible()'))
    assert b.evaluate('game.actions.length')==0
    for i in range(23):
        p=(a,b)[i%2]
        assert p.evaluate('document.getElementById("status").textContent.includes("あなた")')
        pair=p.evaluate('game.possible()')
        move(p,pair)
        for r in (a,b):
            r.wait_for_function('n=>game.actions.length===n&&!game.busy',arg=i+1,timeout=24000)
        equal()
        if a.evaluate('game.dead'):break
        if i==1:
            b.reload(wait_until='domcontentloaded')
            b.get_by_text('通信で協力',exact=False).tap()
            b.locator('[data-next-modal] button').filter(has_text='復帰').first.click()
            b.wait_for_function('playing&&game.actions.length===2&&!game.busy',timeout=26000)
            equal()
            t.snap(b,'coop-resume')
            t.snap(a,'coop-desktop')
    else:raise Exception('no end')
    for p in (a,b):
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for()
        assert p.evaluate('AsobiNext.book().n===1')
    t.snap(b,'coop-result')
    for p in (a,b):
        button(p,'閉じる').click()
        p.locator('[data-next-room] button').click()
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for()
    print('PASS relay, wrong seat rejected, rejoin and boards match',a.evaluate('({score:game.score,moves:game.actions.length})'))
    a.context.close()
    b.context.close()

def duel(t):
    a=home(t,1366,768)
    b=home(t,375,667)
    for p in (a,b):
        chart(p);p.click('[data-tab=party]')
        p.get_by_text('通信で対戦',exact=False).click()
    button=lambda p,s:p.locator('[data-next-modal]').get_by_role('button',name=s,exact=True)
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    dest=a.locator('[data-next-modal] input[readonly]').input_value()
    code=dest.split('#nr=')[1].split('.')[0]
    b.locator('[data-next-modal] input:not([type=password])').first.fill(code)
    button(b,'番号で参加').click()
    for p in (a,b):button(p,'準備完了').click()
    button(a,'対戦開始').click()
    for p in (a,b):p.wait_for_function("playing && game.config.mode==='duel'")
    for i in range(15):
        assert a.evaluate('JSON.stringify(game.board)')==b.evaluate('JSON.stringify(game.board)')
        pair=a.evaluate('game.possible()')
        for p in (a,b):move(p,pair)
        for p in (a,b):p.wait_for_function('n=>game.actions.length===n&&!game.busy',arg=i+1,timeout=40000)
    for p in (a,b):
        p.locator('[data-next-modal]').get_by_text('対戦結果',exact=True).wait_for()
        assert p.evaluate('AsobiNext.book().n===1')
        assert all('1位' in r for r in p.locator('[data-next-modal] li').all_text_contents())
    print('PASS identical 15-move duel, tie',a.evaluate('game.score'))
    t.snap(b,'duel')
    a.context.close()
    b.context.close()

if __name__=='__main__':
    with run(arena=True) as t:
        if 'story' in sys.argv:story(t)
        if 'room' in sys.argv:room(t)
        if 'duel' in sys.argv:duel(t)
        if not {'room','story','duel'}.intersection(sys.argv):screens(t,'matrix' in sys.argv)
