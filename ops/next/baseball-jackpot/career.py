"""Original career and guide regression test. No direct state mutation."""
from browser import *

def career(suite,b,out):
    with suite.tab(b,'labs/'+slug,SIZES[1]) as p:
        def phase():return p.locator('body').get_attribute('data-phase')
        ready(p)
        p.tap('asobi-controls [data-panel=help]')
        guide=p.locator('asobi-controls dialog .content li')
        expect(guide).to_have_count(4)
        expect(guide.first).to_contain_text('12人から先発9人')
        expect(guide.nth(1)).to_contain_text('選手生活では毎年')
        expect(guide.nth(3)).to_contain_text('勝負の打席')
        snapshot(p,Path(out)/'guide-390.png')
        p.tap('asobi-controls .icon[data-action=close]')
        p.wait_for_function("!AsobiRoom.clock.paused")
        p.tap('#rules')
        expect(p.locator('#body')).to_contain_text('引退')
        snapshot(p,Path(out)/'rules-390.png')
        p.tap('#close')
        p.wait_for_function('!AsobiRoom.clock.paused')
        p.tap('#start')
        n=duels=0
        for k in range(260):
            here=phase()
            if here=='ending':break
            if here=='choose':
                p.tap('#options button:first-child');n+=1
                if n==1:
                    old=load(p,past)
                    p.reload();ready(p);p.tap('#resume')
                    assert load(p,past)==old
            elif here in ('duel','verdict','result','ready'):
                if here=='duel':duels+=1
                p.wait_for_timeout(151)
                p.tap('#spin')
            elif here=='spin':
                if p.locator('#skip').is_visible():p.tap('#skip')
                p.wait_for_function("document.body.dataset.phase!=='spin'")
            elif here=='live':
                p.tap('#spin')
                p.wait_for_function("document.body.dataset.phase!=='live'")
            else:raise AssertionError(here)
        assert phase()=='ending' and n==16 and duels==9,(phase(),n,duels)
        data=load(p,past)
        assert not data['backup'] and len(data['past']['log'])==16 and not load(p)
        assert load(p,shared)['n']==1
        snapshot(p,Path(out)/'career-390.png')
        p.tap('#endhistory');p.tap('#careerRewind')
        expect(p.locator('#careerSelect option')).to_have_count(9)
        for n in range(9):
            p.select_option('#careerSelect',str(n))
            p.tap('#careerHit')
        p.tap('#careerPlay');p.wait_for_timeout(400)
        snapshot(p,Path(out)/'career-replay-390.png')
        p.tap('#careerBack');p.tap('#close');p.tap('#title')
        p.tap('#pennant');field(p)
        p.tap('#waveInvite');p.tap('#waveStart')
        assert len(load(p)['active']['alum'])==6
        assert load(p,past)==data and load(p,shared)['n']==1
        print('PASS common guide / 16 seasons / 9 plate appearances / 9 replays / retired player / scores',flush=True)
    with suite.tab(b,'labs/dungeon-jackpot',SIZES[1]) as p:
        p.tap('#start')
        expect(p.locator('#options button').first).to_be_visible()
        p.tap('#options button:first-child')
        expect(p.locator('body')).to_have_attribute('data-phase','ready')
        print('PASS unchanged shared-room dungeon / first route',flush=True)

if __name__=='__main__':
    src,features,out=sys.argv[1:]
    suite=fixture(src,features,slug)
    with suite.browser() as b:career(suite,b,out)
