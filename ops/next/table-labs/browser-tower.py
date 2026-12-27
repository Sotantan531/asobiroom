"""python -B ops/next/table-labs/browser-tower.py REFRESH_JSON FEATURES_MJS LABS_JSON OUTPUT"""
from browser import *

KEY='asobiroom.dev.table.balance-tower.study.v1'

def instrument(suite):
    probe(suite)
    path='labs/table/view.js'
    anchor='const [x,y]=screen(o.getWorldPosition(v).toArray());'
    assert suite.files[path].count(anchor)==1
    suite.files[path]=suite.files[path].replace(anchor,"""
      for(const point of [[1.337,0,0],[-1.337,0,0],[0,0,.428],[0,0,-.428],[0,0,0]]){
        const [x,y]=screen(o.localToWorld(v.set(...point)).toArray());
        const clientX=Math.round(x+r.x),clientY=Math.round(y+r.y);
        if(clientX<r.x||clientY<r.y||clientX>=r.right||clientY>=r.bottom)continue;
        const hit=cast({clientX,clientY});
        if(hit&&JSON.stringify(hit.key)===tag)return [clientX,clientY];
      }
      """+anchor)
    path='labs/table/studio.js'
    anchor='  const now = () => clock.performance.now();'
    suite.files[path]=suite.files[path].replace(anchor,"""
      stage.qaStatus=()=>({selection:state.selection,busy:state.busy,ready:canAct(),over:state.over,
        p:structuredClone(journal.current())});
      """+anchor)

def exercise(suite,browser,size,out,full=False,cpu=False):
    w,h=size
    text=str(w)+'x'+str(h)+'-'
    phone=min(size)<600
    slug='balance-tower'
    with suite.tab(browser,'labs/'+slug,size,motion=cpu) as p:
        tap=p.tap if phone else p.click
        workers=[]
        p.on('worker',lambda worker:workers.append(worker.url))
        def snap(label,allow=False):
            snapshot(p,out/slug/(text+label+'.png'))
            layout(p,allow)
        def status():
            return p.evaluate("document.querySelector('#scene').qaStatus()")
        def pull(i):
            p.wait_for_function("document.querySelector('#scene').qaStatus().ready",timeout=90000)
            point(p,i,phone)
            assert status()['selection']==i,(i,status()['selection'])
            expect(p.locator('#pass')).to_be_enabled()
            snap('pull-'+str(i))
            tap('#pass')
            p.wait_for_function("""()=>{
              const x=document.querySelector('#scene').qaStatus();return x.ready||x.over
            }""",timeout=100000)
            state=status()
            assert state['p']['frame'] and not state['busy']
            if not cpu:assert state['p']['last'][0]==i
            return state
        expect(p.locator('#start')).to_be_enabled()
        snap('start')
        tap('#clubDrill')
        p.select_option('#deskSource','3')
        tap('#deskEnd')
        expect(p.locator('#deskCaption')).to_contain_text('崩壊')
        snap('end')
        assert status()['p']['win']==2
        tap('#deskHome')
        tap('#deskNext')
        assert status()['p']['frame']
        snap('lesson')
        tap('#deskExit')
        if cpu:p.select_option('#clubLevel','2')
        else:tap('button[data-mode=local]')
        p.select_option('#clubRule','1')
        tap('#start')
        frame(p)
        snap('game')
        state=pull(1)
        assert state['p']['ply']==(2 if cpu else 1)
        if not os.getenv('NO_WORKER'):
            assert any('/tower-worker.js' in u for u in workers),workers
        if full:
            result=pull(0)
            assert result['p']['ply']==2
            outcome=pull(3)
            assert outcome['p']['win']==2
            expect(p.locator('#clubSaved')).to_contain_text('8局')
            expect(p.locator('#result')).to_be_visible()
            snap('result')
            saved=p.evaluate('k=>localStorage.getItem(k)',KEY)
            record=json.loads(saved)['items'][0]
            assert record['moves']==[[1,0],[0,0],[3,1]]
            assert all(len(v)<4097 for v in record['frames'])
            tap('#clubReview')
            snap('analysis')
            tap('#deskPrev')
            assert status()['p']==result['p']
            tap('#deskPrev')
            assert status()['p']==state['p']
            tap('#deskExit')
            tap('#again')
            assert status()['p']['ply']==0
            p.reload()
            tap('#clubLibrary')
            tap('#deskEnd')
            assert status()['p']==outcome['p']
            assert p.evaluate('k=>localStorage.getItem(k)',KEY)==saved
            print('PASS physical 3 pulls / terminal fall / review / checkpoint / reload',size,flush=True)
        else:
            tap('#clubCoach')
            tap('#coachUndo')
            assert status()['p']['ply']==0
            tap('#resign')
            tap('#accept')
            tap('#again')
            assert status()['p']['ply']==0
            print('PASS tower / lesson / pull / undo / retry',size,'CPU' if cpu else 'local',flush=True)

if __name__=='__main__':
    suite=Suite(sys.argv[1],sys.argv[2],['table-labs'],sys.argv[3])
    instrument(suite)
    if os.getenv('NO_WORKER'):
        key='next/table-labs/tower-stream.js'
        suite.files[key]=suite.files[key].replace('unsupported=false','unsupported=true')
    failed=[]
    with suite.browser(os.getenv('BROWSER','chromium')) as b:
        for size in SIZES[int(os.getenv('START',0)):int(os.getenv('END',len(SIZES)))]:
            try:exercise(suite,b,size,Path(sys.argv[4]),size in SIZES[:2] and not os.getenv('QUICK'),os.getenv('CPU')=='1')
            except Exception as err:
                failed.append(size)
                print('FAIL',size,str(err)[:500],flush=True)
                if os.getenv('STOP_ON_FAIL'):raise
        assert not failed,failed
