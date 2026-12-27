"""Pause, deterministic rolls, gate hit testing, loading faults and stale tabs."""
from harness import *
def rolls(gl):
    with suite.browser(gl=gl) as b:
        for seed,title in [(11,'BURST'),(73,'フリーズ')]:
            with suite.tab(b,path,SIZES[1],motion=True) as p:
                start(p,seed)
                expect(p.locator('#spireCanvas')).to_have_attribute('data-engine','webgl' if gl else 'canvas')
                p.wait_for_selector('#spireCanvas[data-ready]')
                rect=p.locator('#spireCanvas').bounding_box()
                p.touchscreen.tap(rect['x']+rect['width']*.22,rect['y']+rect['height']*.51)
                check(p,'ready')
                p.evaluate("""()=>{
                    document.querySelector('#spireSpin').click();
                    document.querySelector('#spireSettings').click()
                }""")
                check(p,'rolling')
                assert p.evaluate('AsobiRoom.clock.paused')
                frozen=get(p,abyss)
                p.wait_for_timeout(3570)
                check(p,'rolling')
                assert get(p,abyss)==frozen
                p.click('#spireReturn')
                p.wait_for_function('!AsobiRoom.clock.paused')
                if seed==73:
                    expect(p.locator('#spireMark')).to_contain_text('時の凍結')
                    snapshot(p,out/('freeze-'+str(gl)+'-390.png'))
                if seed==11:p.click('#spireSkip')
                check(p,'supply')
                assert title in p.locator('#spireTitle').inner_text()
                nums=p.locator('.spReels b').all_text_contents()
                if seed==73:assert min(int(x) for x in nums)>=10
                p.reload();p.tap('#spire');p.tap('#spireStart')
                check(p,'supply')
                assert get(p,abyss)==frozen and nums==p.locator('.spReels b').all_text_contents()
                print('PASS',gl,seed,title,'pause, tap, reload',nums,flush=True)
        with suite.tab(b,path,SIZES[1],motion=True) as p:
            start(p,1);p.keyboard.press('1')
            check(p,'ready');p.keyboard.press('Space')
            check(p,'supply');p.keyboard.press('Space');check(p,'duel')
            p.keyboard.press('2')
            p.wait_for_function("document.getElementById('spireShell').dataset.page==='duel'")
            p.tap('#spireLog')
            assert '魔法' in p.locator('#spirePanel').inner_text()
            p.tap('#spireBack')
            snapshot(p,out/('duel-'+str(gl)+'-390.png'))
            before=json.loads(get(p,abyss));stale=json.loads(get(p,abyss))
            stale['active']['actions']=stale['active']['actions'][:2]
            put(p,abyss,json.dumps(stale))
            p.tap('#spirePick0');check(p,'welcome')
            expect(p.locator('#spireAlert')).to_contain_text('別のタブ')
            assert json.loads(get(p,abyss))==stale and before!=stale
            p.tap('#spireStart');check(p,'supply')
            print('PASS live duel / keyboard / stale tab recovery',gl,flush=True)
for test in sys.argv[4:] or ['gl','mini']:rolls(test=='gl')
