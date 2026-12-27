"""python -B ops/next/table-labs/browser-dice.py REFRESH FEATURES LABS OUT"""
from browser import *

def exercise(suite,browser,size,out):
    w,h=size
    phone=min(size)<600
    with suite.tab(browser,'labs/backgammon',size,motion=size in (SIZES[0],SIZES[1])) as p:
        tap=p.tap if phone else p.click
        def snap(label):
            if w in (1366,390,320,568):
                snapshot(p,out/('backgammon/'+str(w)+'x'+str(h)+'-'+label+'.png'))
            layout(p)
        def wait_dice():
            p.wait_for_timeout(1350 if size in (SIZES[0],SIZES[1]) else 145)
            frame(p)
        expect(p.locator('#start')).to_be_enabled()
        snap('home')
        tap('#clubDrill')
        expect(p.locator('#desk')).to_be_visible()
        p.select_option('#deskSource','0')
        tap('#deskNext')
        tap('#deskNext')
        expect(p.locator('#deskMove')).to_contain_text('8 → 5')
        expect(p.locator('#deskMove')).to_contain_text('2操作目')
        snap('lesson')
        tap('#deskHome')
        tap('#chances')
        expect(p.locator('#oddsPairs')).to_contain_text('ヒットできる')
        tap('#oddsGrid button:last-child')
        expect(p.locator('#oddsPairs')).to_contain_text('6-6')
        expect(p.locator('#oddsGrid button:last-child')).to_contain_text('16.7%')
        snap('odds')
        p.select_option('#die1','3')
        p.select_option('#die2','1')
        tap('#useDice')
        expect(p.locator('#deskTitle')).to_have_text('分岐研究')
        expect(p.locator('#detail')).to_contain_text('3・1')
        wait_dice()
        snap('dice')
        point(p,[7],phone)
        point(p,[4],phone)
        expect(p.locator('#deskMove')).to_contain_text('8 → 5')
        p.wait_for_timeout(390)
        point(p,[5],phone)
        point(p,[4],phone)
        expect(p.locator('#deskMove')).to_contain_text('6 → 5')
        tap('#deskReset')
        tap('#deskExit')
        tap('button[data-mode=local]')
        p.select_option('#clubRule','1')
        tap('#start')
        tap('#roll')
        expect(p.locator('#detail')).to_contain_text('残り')
        wait_dice()
        snap('play')
        tap('#clubCoach')
        expect(p.locator('#coachMoves')).to_contain_text('出目')
        tap('#coachUndo')
        expect(p.locator('#detail')).to_contain_text('サイコロを振る')
        tap('#roll')
        wait_dice()
        tap('#resign')
        tap('#accept')
        tap('#clubReview')
        expect(p.locator('#deskMove')).to_contain_text('出目')
        tap('#deskExit')
        tap('#again')
        expect(p.locator('#detail')).to_contain_text('ピップ 167 / 167')
        print('PASS backgammon / dice / odds / chosen variation / strict roll / resign / retry',size,flush=True)


if __name__=='__main__':
    suite=Suite(sys.argv[1],sys.argv[2],['table-labs'],sys.argv[3])
    probe(suite)
    failed=[]
    with suite.browser(os.getenv('BROWSER','chromium')) as b:
        for size in SIZES[int(os.getenv('START',0)):int(os.getenv('END',len(SIZES)))]:
            try:exercise(suite,b,size,Path(sys.argv[4]))
            except Exception as err:
                print('FAIL',size,str(err)[:500],flush=True)
                failed.append(size)
                if os.getenv('STOP_ON_FAIL'):raise
    assert not failed,failed
