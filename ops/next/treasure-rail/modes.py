"""Public UI for timed quizzes, local co-op, replays and option durability."""
from flow import *

def daily(p):
    desk(p)
    p.select_option('#skySeats','4')
    click(p,'#skyDaily');page(p,'branch')
    seed=seq(p)['active']['seed'];progress=[]
    for i in range(5):
        assert str((i%4)+1)+'P' in p.inner_text('#skyStation .stHead')
        s=depart(p,1)
        progress.append((s['question'],s['right']))
        if i==1:
            choice='#left' if s['right']==-1 else '#right'
            click(p,choice)
            assert step(p,7999,'ask')['until']==1
            step(p,1,'fork')
            step(p,1720,'got')
            step(p,2410,'station')
        else:
            answer(p,True,1200,keyboard=i%2==0)
            arrive(p,True,i)
        page(p,'result' if i==4 else 'branch')
    earned(p,1)
    db=seq(p)
    assert db['count']==[0,1,0] and db['wins']==[0,1,0]
    assert db['days'][0][1:]==[12400,1],db['days']
    assert set(db['badges'])==set('first relay clear fast steady family'.split())
    click(p,'.stTeam summary')
    assert p.locator('.stTeam div').count()==4 and '2 / 2' in p.inner_text('.stTeam')
    capture(p,'daily-score')
    print('PASS 4-seat daily; alternating turns, timeout with selection, 6 badges',db['days'])
    click(p,'#skyRetry');page(p,'branch')
    assert seq(p)['active']['seed']==seed
    st=depart(p,1)
    assert (st['question'],st['right'])==progress[0]
    step(p,8000,'fork')
    arrive(p,False,timeout=True);page(p,'yard')
    assert '2P' in p.inner_text('.stHead')
    p.focus('#skyPart0')
    p.keyboard.press('ArrowRight')
    p.keyboard.press('ArrowDown')
    expect(p.locator('#skyPart5')).to_be_focused()
    click(p,'#skyClue')
    first=p.locator('.hint').get_attribute('id')
    cell='#skyPart1' if first=='skyPart0' else '#skyPart0'
    for _ in range(14):
        if p.get_attribute('#skyStation','data-screen')!='yard':break
        click(p,cell)
    page(p,'result');earned(p,2)
    assert '0 pt'==p.inner_text('#skyScore')
    assert seq(p)['days'][0][1:]==[12400,2]
    click(p,'#skyStationHome');page(p,'home')
    click(p,'#skyNotes');page(p,'library')
    assert p.locator('.stLine').count()==1
    click(p,'#skyKnown');assert p.locator('.stLine').count()==5
    subject=p.locator('#skyTopic option').nth(1).get_attribute('value')
    p.select_option('#skyTopic',subject)
    panels=p.locator('.stLine').all_inner_texts()
    assert panels and all(subject in text for text in panels)
    p.select_option('#skyTopic','')
    click(p,'#skyQuestion0')
    step(p,1680,'ask')
    answer(p);arrive(p,True)
    page(p,'review')
    assert '+0 pt' not in p.inner_text('.stReply') and '＋0 pt' not in p.inner_text('.stReply')
    click(p,'#skyPracticeReturn');page(p,'library')
    click(p,'#skyBack');page(p,'home');click(p,'#skyBack');scene(p,'home')
    assert get(p,old)==oldText
    print('PASS timeout, keyboard, exhausted rescue, repeat, best, notes and practice')
    return seed

def classic(p):
    click(p,'#start')
    totals=0
    for i in range(5):
        s=step(p,1700,'ask')
        assert s['until']==10000
        ms=1234+i*305
        answer(p,True,ms,keyboard=True)
        totals+=1000+(10000-ms)//10
        arrive(p,True,i)
    scene(p,'result')
    db=json.loads(get(p,old))
    assert db['best']==totals and db['clears']==3 and len(db['recent'])==8
    assert db['future']=='preserve'
    earned(p,3)
    assert len(seq(p)['normal'])==1
    snapshot=get(p,key)
    capture(p,'normal-score')
    click(p,'#skyAgain');page(p,'result')
    assert p.inner_text('#skyScore')==f'{totals:,} pt'
    click(p,'#skyWatch');scene(p,'film')
    click(p,'#skyReturn');page(p,'result')
    click(p,'#skyBack');scene(p,'result')
    click(p,'#result [data-home]');scene(p,'home')
    click(p,'#practice');click(p,'#stages button:nth-child(5)')
    assert step(p,1780,'ask')['until']==15000
    answer(p,False);arrive(p,False)
    scene(p,'result')
    expect(p.locator('#skyAgain')).to_be_hidden()
    click(p,'#retry')
    step(p,1780,'ask')
    answer(p);arrive(p,True)
    scene(p,'result')
    click(p,'#result [data-home]')
    assert get(p,key)==snapshot
    assert json.loads(get(p,diary))['n']==3
    db=json.loads(get(p,old))
    assert db['best']==totals and db['clears']==3 and len(db['recent'])==10
    print('PASS classic score',totals,'5 rounds, exact replay score, practice retry, compatibility')

def options(p,gl):
    click(p,'#skyOptions')
    assert step(p)['paused']
    for name,value in zip(('music','master','effects'),(0,25,56)):
        p.focus('#'+name);p.keyboard.press('Home')
        for _ in range(value):p.keyboard.press('ArrowRight')
        assert p.evaluate('AsobiRoom.levels.'+name)==value
    p.select_option('#skyFps','30')
    click(p,'#motion')
    for quality in (('1','1.5','0','book','0','book') if gl else ('book',)):
        p.select_option('#quality',quality)
        expect(p.locator('#quality')).to_be_enabled(timeout=40000)
        assert (p.input_value('#quality')==quality)
        assert step(p)['stats']['book']==(quality=='book')
        if quality in ('1','1.5','0'):
            assert json.loads(get(p,old))['quality']==float(quality)
    click(p,'#skyClose')
    assert not step(p)['paused']
    p.reload();scene(p,'home')
    click(p,'#skyOptions')
    assert p.input_value('#quality')=='book' and p.input_value('#skyFps')=='30'
    assert not p.is_checked('#motion') and p.input_value('#effects')=='56'
    click(p,'#skyClose')
    assert not step(p)['paused']
    print('PASS real sliders, pause, display options saved and restored')

if __name__=='__main__':
    gl='gl' in sys.argv
    with browser(gl) as b:
        with tab(b,sizes[0] if 'pc' in sys.argv else sizes[1],go=False) as p:
            legacyFixture(p);visit(p)
            seed=daily(p)
            classic(p)
            options(p,gl)
        with tab(b,sizes[1]) as p:
            desk(p);click(p,'#skyDaily');page(p,'branch')
            assert seq(p)['active']['seed']==seed
            print('PASS daily same seed in fresh context',seed)
