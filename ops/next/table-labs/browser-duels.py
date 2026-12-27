"""python -B ops/next/table-labs/browser-duels.py REFRESH_JSON FEATURES_MJS LABS_JSON OUTPUT"""
import subprocess
from browser import *

FIXTURE=Path(__file__).with_name('test-duels.mjs')
DATA=json.loads(subprocess.check_output(['node',str(FIXTURE),'--browser-lines']))
QUICK=['kingdom-wars','gravity-balance','labyrinth-duel','marble-push','checkers','diamond-game']

def watch(suite):
    probe(suite)
    key='labs/table/studio.js'
    anchor='  const now = () => clock.performance.now();'
    assert suite.files[key].count(anchor)==1
    suite.files[key]=suite.files[key].replace(anchor,"""
    stage.qaJournal=()=>structuredClone(journal.current());
    stage.qaReady=()=>canAct();
    """+anchor)

def ready(p):
    p.wait_for_function("()=>document.querySelector('#scene').qaReady()")

def data(p):
    return p.evaluate("document.querySelector('#scene').qaJournal()")

def check_equal(p,row):
    result=data(p)
    assert [result[k] for k in ('last','turn','ply','win')]==[row[k] for k in ('q','turn','ply','win')], (
      result['last'],row,p.locator('#status').inner_text(),p.locator('#detail').inner_text())

def enact(p,row,phone,slug):
    ready(p)
    tap=p.tap if phone else p.click
    aim=row['aim']
    if aim[0]=='pass':
        tap('#pass')
    elif slug=='gravity-balance':
        p.select_option('#action',str(aim[0]))
        point(p,aim[1],phone)
    elif slug=='labyrinth-duel':
        p.select_option('#action',aim[0])
        point(p,aim[1],phone)
        if aim[0]!='move':
            expect(p.locator('#pass')).to_be_visible()
            tap('#pass')
    else:
        for key in aim:point(p,key,phone)
    check_equal(p,row)

def verify(suite,browser,slug,out,size,complete,cpu=False):
    w,h=size
    phone=min(size)<600
    tag=str(w)+'x'+str(h)
    line=DATA[slug]['finish']
    key='asobiroom.dev.table.'+slug+'.study.v1'
    with suite.tab(browser,'labs/'+slug,size,motion=cpu) as p:
        tap=p.tap if phone else p.click
        def snap(label,allow=False):
            if w in (390,1366,320,568):
                snapshot(p,out/slug/(tag+'-'+label+'.png'))
            layout(p,allow)
        expect(p.locator('#start')).to_be_enabled()
        if cpu:
            p.select_option('#clubLevel','2')
            p.select_option('#clubRule','1')
            tap('#start')
            frame(p)
            n=0
            while line[n]['side']==1:
                enact(p,line[n],phone,slug)
                n+=1
            ready(p)
            after=data(p)
            assert after['turn']==1 and after['ply']==2, (slug,after['ply'],after['turn'])
            tap('#clubCoach')
            tap('#coachUndo')
            assert data(p)==DATA[slug]['home']
            p.set_viewport_size({'width':h,'height':w})
            frame(p)
            snap('rotation')
            p.set_viewport_size({'width':w,'height':h})
            frame(p)
            tap('#resign')
            tap('#accept')
            tap('#again')
            assert data(p)==DATA[slug]['home']
            print('PASS CPU / real motion / undo / rotation / retry',slug,size,flush=True)
            return

        snap('home')
        tap('#clubDrill')
        expect(p.locator('#desk')).to_be_visible()
        index=23 if complete else 0
        p.select_option('#deskSource',str(index))
        ready(p)
        frame(p)
        snap('task')
        proof=DATA[slug]['proof'][index]
        attacker=proof[0]['side']
        for n,row in enumerate(proof):
            if row['side']!=attacker:
                ready(p)
                check_equal(p,row)
            else:enact(p,row,phone,slug)
        expect(p.locator('#deskCaption')).to_contain_text('正解')
        snap('solved')
        assert p.evaluate('k=>!localStorage.getItem(k)',key)
        tap('#deskAgain')
        tap('#deskHint')
        tap('#deskShow')
        tap('#deskEnd')
        check_equal(p,proof[-1])
        snap('proof')
        tap('#deskExit')
        tap('button[data-mode=local]')
        p.select_option('#clubRule','1')
        expect(p.locator('#clubRules')).to_be_visible()
        snap('assist',True)
        tap('#start')
        frame(p)
        snap('play')
        enact(p,line[0],phone,slug)
        tap('#clubCoach')
        tap('#coachHint')
        expect(p.locator('#coachMessage')).to_contain_text('候補')
        tap('#coachUndo')
        assert data(p)==DATA[slug]['home']
        if not complete:
            tap('#resign')
            tap('#accept')
            tap('#again')
            assert data(p)==DATA[slug]['home']
            print('PASS solve / first action / assist / undo / retry',slug,size,flush=True)
            return
        for n,row in enumerate(line):
            enact(p,row,phone,slug)
            if n in (5,len(line)//2):snap('turn'+str(n))
        expect(p.locator('#result')).to_be_visible()
        expect(p.locator('#clubSaved')).to_contain_text('棋譜を保存')
        saved=p.evaluate('k=>localStorage.getItem(k)',key)
        stored=json.loads(saved)['items'][0]
        assert stored['moves']==[m['q'] for m in line]
        assert stored['winner']==line[-1]['win']
        snap('result')
        tap('#clubReview')
        expect(p.locator('#deskCaption')).not_to_contain_text('比較しています')
        if slug in ('checkers','diamond-game'):
            expect(p.locator('#deskMove')).to_contain_text(str(len(line))+'操作目')
            expect(p.locator('#deskChart input')).to_have_attribute('aria-label','棋譜の操作数を選ぶ')
        snap('review')
        tap('#deskHome')
        assert data(p)==DATA[slug]['home']
        enact(p,line[0],phone,slug)
        expect(p.locator('#deskTitle')).to_have_text('分岐研究')
        tap('#deskReset')
        tap('#deskEnd')
        check_equal(p,line[-1])
        with p.expect_download() as dl:tap('#deskFile')
        assert 'Asobiroom' in Path(dl.value.path()).read_text()
        tap('#deskExit')
        tap('#again')
        assert data(p)==DATA[slug]['home']
        p.reload()
        tap('#clubLibrary')
        tap('#deskEnd')
        check_equal(p,line[-1])
        assert p.evaluate('k=>localStorage.getItem(k)',key)==saved
        print('PASS solve / assist / finish / replay / variation / export / retry / reload',slug,size,len(line),flush=True)


if __name__=='__main__':
    suite=Suite(sys.argv[1],sys.argv[2],['table-labs'],sys.argv[3])
    watch(suite)
    out=Path(sys.argv[4])
    failed=[]
    with suite.browser(os.getenv('BROWSER','chromium')) as b:
        for size in SIZES[int(os.getenv('START',0)):int(os.getenv('END',len(SIZES)))]:
            for slug in os.getenv('SLUGS',' '.join(QUICK)).split():
                try:
                    verify(suite,b,slug,out,size,not os.getenv('QUICK') and size in SIZES[:2],os.getenv('CPU')=='1')
                except Exception as err:
                    failed.append((slug,size))
                    print('FAIL',slug,size,str(err)[:600],flush=True)
                    if os.getenv('STOP_ON_FAIL'):raise
    assert not failed,failed
