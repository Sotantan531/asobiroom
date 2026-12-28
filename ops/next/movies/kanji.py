"""星渡り航路. One complete 10-question solo departure on the original game clock."""
import sys
from offline import NEXT

sys.path.insert(0,str(NEXT/'kanji-travelers'))
from portal_fixture import start, step, state, wait, quick, fire


def crossing(s):
    still=s.job=='cover'
    p=s.setup(1920 if still else 1280,594 if still else 396)
    # The themed day is selected before launch. The game creates the actual
    # route, questions and course transitions in a clean profile.
    day='2026-11-30T03:00:00.000Z'
    p.add_init_script("Date.now=()=>Date.parse('"+day+"')")
    s.goto('?test=1')
    p.wait_for_function('!!window.kt')
    quick(p,'#settings')
    p.select_option('#quality','1')
    quick(p,'#options .back')
    quick(p,'#to-daily')
    p.locator('#launch-route').wait_for()
    s.note('星渡り航路',timestamp=day,ports=p.locator('.route-map b').all_text_contents())
    quick(p,'#launch-route')
    wait(p,'travel')
    for i in range(9):
        row=start(p)
        assert row['index']==i and row['left']==16000
        fire(p)
        step(p,1500)
    assert state(p,'travel')['index']==9
    step(p,2450,'intro')
    assert p.inner_text('#arrival b')=='星読みの大鯨'
    rect=p.locator('#stage').bounding_box()
    s.clip=tuple(round(rect[key]) for key in ['x','y','width','height'])
    assert s.clip[2]*9==s.clip[3]*16
    s.hide('#stage > :not(canvas):not(#reading):not(#edges)')
    s.note('第10問まで９問正解',clip=s.clip)
    return p


def cover(s):
    p=crossing(s)
    t=0
    for at in [1190,1890,2370,2690,3060,3390]:
        row=step(p,at-t,'intro')
        assert row['course']==2
        t=at
        s.frame('星読みの大鯨　登場 '+str(at)+' ms')


def clip(s):
    p=crossing(s)
    row=start(p)
    assert row['course']==2 and row['word']=='麒麟' and row['reading']=='きりん'
    step(p,9400,'play')
    def inputs(i):
        if i in (8,18,28):
            key=row['reading'][i//10]
            p.locator('#keys button').filter(has_text=key).first.evaluate('button=>button.click()')
            s.note('かな',key=key)
        if i==41:
            assert state(p,'play')['input']==row['reading']
            quick(p,'#go')
            s.note('発射',word=row['word'])
        if i==53:assert state(p,'win')['index']==9
    s.collect(102,lambda n:p.evaluate('n=>kt.step(n)',n),inputs)
    assert state(p,'win')['index']==9
    step(p,2700,'result')
    assert p.inner_text('#result h2')=='星の海を突破！'
    s.note('航路突破',points=p.inner_text('.route-score'))
