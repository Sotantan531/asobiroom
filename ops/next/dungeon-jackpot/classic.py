"""Original rules and save resumption, with all other network IO denied."""
from harness import *
with suite.browser(gl=False) as b:
    with suite.tab(b,path,SIZES[1]) as p:
        p.tap('#rules')
        expect(p.locator('#body')).to_contain_text('逆さの塔')
        p.tap('#close');p.wait_for_function('!AsobiRoom.clock.paused')
        p.tap('#start')
        phase=lambda:p.locator('body').get_attribute('data-phase')
        turns=floor=0
        for k in range(290):
            here=phase()
            if here=='ending':break
            saved=json.loads(get(p,career))['backup']
            if here=='choose':
                floor+=1
                priority=['treasure','rest','shrine','merchant','fight','trap','elite','boss']
                lane=min(enumerate(saved['choices']),key=lambda e:priority.index(e[1]['kind']))[0]
                p.locator('#options button').nth(lane).tap()
                if floor==1:
                    old=get(p,career);p.reload();p.tap('#resume')
                    assert old==get(p,career)
            elif here in ('ready','verdict','result','duel'):
                p.wait_for_timeout(155)
                if here=='duel':
                    turns+=1
                    if turns==1:
                        snapshot(p,out/'classic-boss-390.png')
                        old=get(p,career);p.reload();p.tap('#resume')
                        assert old==get(p,career) and phase()=='duel'
                    if saved['hp']<(45+2*saved['stats'][0])*.42 and saved['potions']:
                        p.tap('#tactics button[data-action=potion]')
                    elif saved['stats'][3]>=saved['stats'][1]:p.tap('#tactics button[data-action=magic]')
                    else:p.tap('#spin')
                else:p.tap('#spin')
            elif here=='spin':
                if p.locator('#skip').is_visible():p.tap('#skip')
                p.wait_for_function("document.body.dataset.phase!=='spin'")
            elif here=='live':
                p.wait_for_function("document.body.dataset.phase!=='live'")
            else:raise AssertionError(here)
        assert phase()=='ending' and floor>=4 and turns>0
        past=json.loads(get(p,career))
        assert not past['backup'] and len(past['past']['log'])==floor
        p.wait_for_function('AsobiNext.book().n===1')
        assert not get(p,abyss)
        snapshot(p,out/'classic-result-390.png')
        p.tap('#endhistory')
        expect(p.locator('#body')).to_contain_text('冒険者の装備')
        p.tap('#spireClassicOpen')
        expect(p.locator('#spireClassicCanvas')).to_be_visible()
        assert p.locator('#spireClassicBattle option').count()>=1
        p.tap('#spireClassicHit');p.wait_for_timeout(936)
        p.tap('#spireClassicPlay');snapshot(p,out/'classic-replay-390.png')
        p.tap('#spireClassicBack')
        assert json.loads(get(p,career))==past and json.loads(get(p,book))['n']==1
        p.tap('#close');p.tap('#title')
        p.tap('#spire');p.tap('#spireStart')
        p.tap('#spireEnter');check(p,'route')
        assert json.loads(get(p,career))==past and json.loads(get(p,book))['n']==1
        p.tap('#spireClose');p.tap('#past');p.tap('#close')
        assert json.loads(get(p,career))==past
        print('PASS classic resume route + battle / finish / history / separate new world',floor,turns,past['past']['won'])
    for error in ['bad','{"v":1,"other":55}']:
        with suite.tab(b,path,SIZES[1]) as p:
            for k in [career,abyss,prefs]:put(p,k,error)
            p.reload()
            p.tap('#spire');expect(p.locator('#spireAlert')).to_contain_text('保護')
            p.tap('#spireSettings');p.select_option('#spireSettingpace',index=2);p.tap('#spireReturn')
            p.tap('#spireStart');p.tap('#spireEnter');check(p,'route')
            p.tap('#spireClose');p.tap('#start');p.tap('#options button:first-child')
            for k in [career,abyss,prefs]:assert get(p,k)==error
    print('PASS malformed saved data and unknown version preserved')
