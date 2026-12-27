from browser import page,ctl,matches,choices,pit,click,check
from qa import run
import sys,subprocess,json
from playwright.sync_api import expect

def new_key(game):return 'asobiroom:next:save:'+game+'-quiz:v1'
def play(t,game):
    p=page(t,game,390,844)
    p.evaluate("localStorage.setItem('asobiroom.library.dev.favorites.v1', JSON.stringify(['kyudo','crystal-pop']))")
    key=new_key(game)
    def correct(value):
        if game==choices:
            p.wait_for_function("phase==='play'")
            n=p.evaluate('questions[current].key')
            p.locator(['#answerA','#answerB'][n if value else 1-n]).tap()
        else:
            p.wait_for_function("phase==='play'")
            bad=p.evaluate("bank[index][3]")
            tiles=p.locator('#choices button:not(:disabled)')
            for el in tiles.all():
                if (el.get_attribute('data-word')==bad) != value:
                    el.tap()
                    return
            raise Exception('no available tile')
    if game==choices:
        p.locator('#start').tap()
        correct(True)
        p.wait_for_function("phase==='play'&&solved.includes(true)")
        p.locator('#nav button').nth(1).tap()
    else:
        p.locator('#levels button').first.tap()
        correct(True)
        p.wait_for_function("phase==='play'&&count===1")
    correct(False)
    p.wait_for_function("phase==='end'")
    p.wait_for_function("k=>JSON.parse(localStorage.getItem(k))?.missed?.length===1",arg=key)
    if game==choices:
        p.locator('#back').tap()
    else:
        p.get_by_role('button',name='解答盤に戻る').tap()
        p.locator('#home').tap(timeout=26000)
    p.locator('#studioDoor').tap()
    matches(p,'select')
    p.locator('[data-quiz] [data-tab=study]').tap()
    ctl(p,'options').get_by_text('復習ノート',exact=False).tap()
    matches(p,'play')
    uid=p.evaluate("k=>JSON.parse(localStorage.getItem(k)).missed[0]",key)
    if game==choices:
        info=p.evaluate("id=>sets.flatMap(s=>s.qs).find(q=>q.uid===id)",uid)
        assert info['q']==ctl(p,'ask').text_content()
        n=info['key']
        answers=ctl(p,'answers').locator('button')
        if info['format']=='ab':
            n=answers.locator('span').all_text_contents().index([info['a'],info['b']][n])
        answers.nth(n).tap()
    else:
        info=p.evaluate('i=>bank[i]',int(uid))
        assert ctl(p,'ask').text_content()==info[1]
        for n in range(10):
            tiles=ctl(p,'answers').locator('button:enabled')
            slot=next(i for i,v in enumerate(tiles.locator('span').all_text_contents()) if v!=info[3])
            tiles.nth(slot).tap()
            if n<9:ctl(p,'next').tap()
    ctl(p,'next').tap()
    matches(p,'result')
    p.wait_for_function("k=>JSON.parse(localStorage.getItem(k)).mastered===1",arg=key)
    assert p.evaluate('AsobiNext.book().n===0')
    ctl(p,'result').locator('summary').first.tap()
    t.snap(p,game+'-review')
    p.reload()
    assert p.evaluate("k=>JSON.parse(localStorage.getItem(k)).missed.length===0",key)
    assert p.evaluate("JSON.parse(localStorage.getItem('asobiroom.library.dev.favorites.v1')).join(',')==='kyudo,crystal-pop'")
    print('PASS original mode to notebook, master, no award, reload',game)
    p.context.close()

def guide(t):
    data=json.loads(subprocess.check_output(['node','ops/next/quiz/guide.mjs',sys.argv[2],sys.argv[1]]))
    for k,v in data.items():t.custom[k]=(v,'text/html; charset=utf-8')
    for game,tasks in [(choices,['quiz']),(pit,['last-mammals','last-primes','last-songs'])]:
        path='/dev/platform/features/guides/'+game+'/'
        p=page(t,game,390,844)
        p.goto(t.origin+path+'#quick-practice',wait_until='domcontentloaded')
        for token in tasks:
            p.locator('#quick-practice a[href$="#study-'+token+'"]').tap()
            matches(p,'play')
            assert p.url.endswith('#study-'+token)
            answers=ctl(p,'answers').locator('button:enabled')
            expect(answers).to_have_count(2)
            t.snap(p,game+'-guide-'+token)
            if game==choices:
                for n,word in enumerate(['異議','開始','オーストラリア']):
                    if n<2:
                        assert word in ctl(p,'pair').text_content()
                        answers.first.tap()
                    else:
                        answers.filter(has_text=word).tap()
                    assert '正解！' in ctl(p,'answerText').text_content()
                    ctl(p,'next').tap()
            else:
                value={'last-mammals':'カモノハシ','last-primes':'2','last-songs':'ホルスト＝惑星'}[token]
                entries=answers.locator('span').all_text_contents()
                assert value in entries
                answers.nth(entries.index(value)).tap()
                assert 'クリア！' in ctl(p,'answerText').text_content()
                ctl(p,'next').tap()
                assert p.evaluate('k=>!localStorage.getItem(k)',new_key(game))
            matches(p,'result')
            assert p.evaluate('AsobiNext.book().n===0')
            ctl(p,'guide').tap()
            p.wait_for_url('**/guides/'+game+'/**')
            print('PASS guide position',token)
        p.context.close()

def local(t,game):
    p=page(t,game,568,320,'#studio')
    p.locator('[data-quiz] [data-tab=multi]').tap()
    ctl(p,'options').locator('select').select_option('3')
    ctl(p,'options').locator('.primary').tap()
    matches(p,'play')
    for move in range(15 if game==choices else 120):
        if ctl(p,'result').is_visible():break
        if game==choices:assert ctl(p,'turn').text_content()==str(move%3+1)+'P の番'
        ctl(p,'answers').locator('button:enabled').first.tap()
        ctl(p,'next').tap()
    matches(p,'result')
    expect(ctl(p,'result').locator('.line')).to_have_count(3)
    assert p.evaluate('AsobiNext.book().n===0')
    t.snap(p,game+'-local-result')
    print('PASS local three players',game,move+1)
    p.context.close()

if __name__=='__main__':
    args=sys.argv[4:]
    with run() as t:
        if not args or 'guide' in args:guide(t)
        for game in [choices,pit]:
            if not args or game in args:play(t,game)
            if not args or 'local' in args:local(t,game)
