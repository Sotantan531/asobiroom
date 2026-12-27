from harness import *
plan=itinerary(1)
assert plan['won'] and plan['score']==5791
for width in [1366,390]:
    with suite.browser() as browser:
        with suite.tab(browser,path,next(q for q in SIZES if q[0]==width)) as p:
            p.on('pageerror',lambda err:print(str(err),flush=True))
            prefix='clear-'+str(width)+'-'
            def shot(k):
                snapshot(p,out/(prefix+k+'.png'));no_overflow(p)
            def click(id):
                if width==390:p.tap(id)
                else:p.click(id)
            def stage():
                expect(p.locator('#spireCanvas')).to_have_attribute('data-ready','1')
                expect(p.locator('#spireCanvas')).to_have_attribute('data-engine','webgl')
            old='{"pace":1,"backup":null,"past":null}'
            put(p,career,old);p.reload()
            p.click('asobi-controls [data-panel=help]')
            assert '逆さの塔' in p.locator('asobi-controls dialog .content li').first.inner_text()
            p.click('asobi-controls .icon[data-action=close]')
            p.click('#spire');check(p,'welcome');stage();shot('welcome')
            p.click('#spireGuide');check(p,'guide');no_overflow(p);p.click('#spireBack')
            p.click('#spireSettings')
            p.select_option('#spireSettingquality',index=3)
            p.select_option('#spireSettingcam',index=2)
            p.click('#spireReturn')
            p.click('#spireAudio')
            assert p.evaluate('AsobiRoom.levels.muted')
            p.click('#spireAudio')
            assert not p.evaluate('AsobiRoom.levels.muted')
            p.click('#spireStart')
            p.click('#spireToday')
            assert p.locator('#spireSeed').input_value()==p.evaluate("AsobiNext.jst(Date.now()).replaceAll('-','')")
            p.fill('#spireSeed','0');p.click('#spireEnter')
            expect(p.locator('#spireAlert')).to_contain_text('2147483647')
            p.fill('#spireSeed','1');p.click('#spireEnter');check(p,'route')
            shot('gates')
            p.click('#spireMap');p.click('#spireRegion1');shot('chart');p.click('#spireBack')
            p.click('#spireSettings');p.select_option('#spireSettingquality',index=0);p.select_option('#spireSettingcam',index=0)
            p.click('#spireReturn')
            print('keyboard',p.evaluate('[AsobiRoom.clock.paused,document.activeElement.id]'),flush=True)
            seen=set();restored=False
            for i,step in enumerate(plan['steps']):
                name,action_id,idx,kind=step
                check(p,name)
                if idx==0 and name=='supply':
                    p.click('#spireBag');check(p,'kit');p.click('#spireKit6');p.click('#spireApplyKit');check(p,'supply')
                if name=='duel' and idx%4==3 and idx not in seen:
                    seen.add(idx);shot('boss'+str(idx+1))
                    p.click('#spireLog');p.click('#spireBack')
                    if idx==3:
                        p.keyboard.press('Escape')
                        expect(p.locator('#spireRoom')).not_to_be_visible()
                        p.click('#spire');p.click('#spireStart');check(p,name);stage()
                if name=='rescue' and idx<4:shot('spirit')
                if name=='loot' and idx==7:shot('chest')
                if width==1366 and name in ['loot','route','duel','rescue']:
                    p.keyboard.press(str(1+action_id[0]))
                    if not i:print('after',p.evaluate('[AsobiRoom.clock.paused,document.activeElement.id,document.getElementById("spireShell").dataset.page]'),flush=True)
                elif width==390 and name in ['loot','route','duel','rescue']:
                    p.tap('#spirePick'+str(action_id[0]))
                else:action(p,step)
                if not restored and name=='duel' and idx==7:
                    restored=True
                    state=get(p,abyss)
                    p.reload();p.click('#spire');p.click('#spireStart');stage()
                    assert get(p,abyss)==state
                if name=='verdict':print('Floor',width,idx+1,flush=True)
            check(p,'ending');shot('ending')
            p.wait_for_function("AsobiNext.book().n===1")
            data=json.loads(get(p,abyss));assert data['active']==None and data['finished']==1 and data['ascended']==1
            assert data['runs'][0]['game']==plan['run']
            assert data['runs'][0]['points']==plan['score']
            assert not p.evaluate('AsobiRoom.active')
            changed=get(p,book)
            print('Finish',width,len(plan['steps']),data['runs'][0]['points'],list(data['trophies']),flush=True)
            p.click('#spireImage')
            for i,dimensions in enumerate([[1080,1080],[1080,1920],[1200,630]]):
                p.select_option('#spireFormat',index=i)
                assert p.locator('.spThumb').evaluate('c=>[c.width,c.height]')==dimensions
                with p.expect_download() as dl:p.click('#spireSave')
                target=out/(prefix+'portrait'+str(i)+'.png')
                dl.value.save_as(str(target))
                assert target.stat().st_size>15_000
            p.click('#spireBack')
            p.click('#spireShare')
            link=p.locator('[data-next-modal] input').input_value()
            p.click('[data-next-modal] .close')
            assert link.startswith('http://localhost/dev/refresh/labs/'+slug+'/#ch=')
            p.click('#spireReplay')
            p.click('#spireLater');p.click('#spirePrior')
            jump=p.locator('#spireJump option')
            choices=jump.all_text_contents()
            idx=next(i for i,v in enumerate(choices) if '12階　戦闘' in v)
            p.select_option('#spireJump',index=idx)
            shot('replay')
            p.click('#spirePlay');p.click('#spireHalt')
            p.click('#spirePractice');check(p,'duel')
            p.click('#spirePick0')
            p.click('#spireSettings');p.click('#spireExitPractice');check(p,'replay')
            assert get(p,book)==changed and json.loads(get(p,abyss))==data
            p.click('#spireBack');p.click('#spireBack')
            p.click('#spireHistory');p.click('#spireRun0');check(p,'ending')
            p.click('#spireBack')
            for name in ['relics','medals','stories']:
                p.click('#spireShelf'+name);no_overflow(p)
            p.click('#spireBack');p.click('#spireClose')
            assert get(p,career)==old
            p.goto(link);p.reload();p.click('#spire');p.click('#spireStart');check(p,'order')
            assert p.locator('#spireSeed').input_value()=='1'
            assert p.locator('#spireTrial').is_disabled()
            p.click('#spireEnter');check(p,'route')
            assert get(p,book)==changed and get(p,career)==old
            print('PASS archive replay practice PNG invite resume controls and old save',width,flush=True)
