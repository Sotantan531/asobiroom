"""Interactive CPU, options, recovery, small screens, puzzle responses."""
from browser import *

def run_cpu(suite,browser,out,slug):
    with suite.tab(browser,'labs/'+slug,(390,844),motion=True) as p:
        expect(p.locator('#start')).to_be_enabled()
        p.select_option('#clubLevel','2')
        p.tap('#start')
        frame(p)
        if slug=='backgammon':
            p.tap('#roll')
            expect(p.locator('#detail')).to_contain_text('残り')
            p.wait_for_timeout(1150)
            while p.locator('#turn').get_attribute('data-count')=='1手目':
                # Choose real moves via the hint, without writing either score or roll.
                p.tap('#clubCoach')
                p.tap('#coachHint')
                expect(p.locator('#coachMessage')).to_contain_text('候補')
                import re
                pair=re.search(r'(\d+) → (\d+)',p.locator('#coachMessage').inner_text())
                assert pair
                p.tap('#coachClose')
                point(p,[int(pair.group(1))-1],True)
                point(p,[int(pair.group(2))-1],True)
                p.wait_for_timeout(500)
        else:play(p,slug,moves(slug)[0],True)
        expect(p.locator('#turn')).to_have_attribute('data-count','3手目',timeout=40000)
        expect(p.locator('#clubCoach')).to_be_enabled()
        p.tap('#clubCoach')
        p.tap('#coachUndo')
        expect(p.locator('#turn')).to_have_attribute('data-count','1手目')
        p.set_viewport_size({'width':844,'height':390})
        frame(p)
        layout(p)
        p.tap('#zoomIn')
        p.tap('#zoomOut')
        p.tap('#top')
        snapshot(p,out/slug/'after-rotation.png')
        print('PASS advanced CPU response / undo / motion / rotation',slug,flush=True)


def run_forced(suite,browser,out,slug,index):
    with suite.tab(browser,'labs/'+slug,(390,844)) as p:
        p.tap('#clubDrill')
        p.select_option('#deskSource',str(index))
        frame(p)
        plan=p.evaluate("""async ([slug,i])=>{
           const lib=await import('/dev/refresh/next/table-labs/library.js');
           return (await lib.lessons(slug,await lib.openRules(slug)))[i].proof;
        }""",[slug,index])
        assert len(plan)==5
        for i in range(0,5,2):
            play(p,slug,plan[i],True)
            if i!=4:expect(p.locator('#deskMove')).to_contain_text(str(i+2)+'手目')
        expect(p.locator('#deskCaption')).to_contain_text('正解')
        snapshot(p,out/slug/'five-actions.png')
        print('PASS 5-action tactic',slug,flush=True)


def extras(suite,browser,out):
    with suite.tab(browser,'labs/gomoku',(390,844)) as p:
        p.tap('[data-mode=local]')
        p.select_option('#clubRule','1')
        p.tap('#start')
        frame(p)
        for q in [111,60,113,62,127,64,97,66,112]:
            play(p,'gomoku',q,True)
        expect(p.locator('#status')).to_contain_text('三三')
        expect(p.locator('#turn')).to_have_attribute('data-count','9手目')
        snapshot(p,out/'gomoku/renju.png')
        play(p,'gomoku',96,True)
        expect(p.locator('#turn')).to_have_attribute('data-count','10手目')
        print('PASS forbidden double three / alternate legal action',flush=True)
    for size in ['13','19']:
        with suite.tab(browser,'labs/go',(390,844)) as p:
            p.tap('[data-mode=local]')
            p.select_option('#size',size)
            p.tap('#start')
            frame(p)
            play(p,'go',(3,3),True)
            expect(p.locator('#turn')).to_have_attribute('data-count','2手目')
            p.tap('#clubCoach')
            p.tap('#coachStudy')
            expect(p.locator('#deskMove')).to_contain_text('4の4')
            p.tap('#deskPoints')
            point(p,[3,3],True)
            expect(p.locator('#deskCaption')).to_contain_text('石0＋地0')
            p.tap('#deskExit')
            p.tap('#pass')
            p.wait_for_timeout(120)
            p.tap('#pass')
            expect(p.locator('#resultText')).to_contain_text(str(int(size)**2))
            print('PASS go',size,'analysis-only dead stone exclusion / resume / final score',flush=True)
    with suite.tab(browser,'labs/chess',(390,844)) as p:
        key='asobiroom.dev.table.chess.study.v1'
        p.evaluate('k=>localStorage.setItem(k,"{broken")',key)
        p.tap('[data-mode=local]')
        p.tap('#start')
        frame(p)
        play(p,'chess','d2d4',True)
        p.tap('#resign')
        p.tap('#accept')
        expect(p.locator('#clubSaved')).to_contain_text('保存できない')
        assert p.evaluate('k=>localStorage.getItem(k)',key)=='{broken'
        print('PASS corrupt storage preserved',flush=True)

if __name__=='__main__':
    suite=Suite(sys.argv[1],sys.argv[2],['table-labs'],sys.argv[3])
    probe(suite)
    failures=[]
    out=Path(sys.argv[4])
    with suite.browser(os.getenv('BROWSER','chromium')) as b:
        for slug in os.getenv('SLUGS',' '.join(ALL+['backgammon'])).split():
            try:
                run_cpu(suite,b,out,slug)
                if slug in ('chess','gomoku','cube-four','connect-four'):
                    run_forced(suite,b,out,slug,24 if slug=='chess' else 16)
            except Exception as err:
                print('FAIL',slug,str(err)[:640],flush=True)
                failures.append(slug)
                if os.getenv('STOP_ON_FAIL'):raise
        if not os.getenv('SKIP_EXTRAS'):extras(suite,b,out)
    assert not failures,failures
