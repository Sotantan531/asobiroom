"""Complete the 24 official trials using real browser button events.
No result injection, hidden test mode, timer advancing, or network access.
"""
from check import HERE, GAME, ready, select, screen, client, engine, candidate, json

save='asobiroom:next:gravity:lab:v1'
def book(page):
    return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',save)

def run(browser,data):
    with client(browser,data,(390,844),flat=True,reduced=False) as p:
        ready(p)
        routes=json.loads((HERE/'solutions.json').read_text())
        p.tap('#gcOpen')
        for stage,seq in enumerate(routes):
            # A separate screen cycle between trials confirms that later
            # 'next' and manual zone selection agree.
            if not stage%3:
                p.click('#gcZone'+str(stage//3))
            assert p.get_attribute('#gcLevel'+str(stage%3),'aria-pressed')=='true'
            p.tap('#gcLaunch')
            p.wait_for_selector('#blocks button:enabled')
            if not stage%3 or stage in [11,14,20]:
                screen(p,'run'+str(stage))
            assert p.text_content('#quota')=='あと '+str(len(seq))+' 手'
            for n,i in enumerate(seq):
                select(p,i)
                p.wait_for_function("()=>!!document.querySelector('#gcGradeSheet:not([hidden]) #gcReplay,#blocks button:enabled')")
                if n+1<len(seq):
                    assert not p.is_visible('#gcReplay'),p.inner_text('#gcGradeSheet')
                    assert p.text_content('#quota')=='あと '+str(len(seq)-n-1)+' 手'
            p.wait_for_selector('#gcReplay')
            assert '合格' in p.inner_text('.gcHeading h2'),p.inner_text('#gcGradeSheet')
            card=book(p)
            assert card['stars'][stage]==3,(stage,card)
            assert sum(card['stars'])==3*(stage+1)
            assert len([x for x in card['pb'] if x>0])==stage+1
            print(stage,card['pb'][stage],p.inner_text('#gcGradeSheet .gcHelp'))
            if stage<23:p.tap('#gcNext')
        p.click('#gcHome')
        p.reload()
        ready(p)
        assert p.inner_text('#gcStars')=='72 / 72'
        assert p.evaluate('AsobiNext.book().n')==24
        p.click('#gcOpen')
        p.click('#gcTab4')
        for k in range(6):
            p.tap('#gcPaint'+str(k))
            assert book(p)['style']==k
        screen(p,'platinum')
        p.click('#gcLaunch')
        p.reload()
        ready(p)
        assert p.get_attribute('body','data-paint')=='5'
        screen(p,'complete')
        print('all 72 stars, all 6 styles, persisted on reload')

if __name__=='__main__':
    with engine() as browser:run(browser,candidate())
