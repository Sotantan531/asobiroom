"""python -B ops/next/table-labs/browser.py REFRESH_JSON FEATURES_MJS LABS_JSON OUTPUT
Fixtures never contact the public site. Board clicks are real pointer/touch events.
"""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'table-core'))
from isolated import Suite, snapshot, expect

SIZES=[(1366,768),(390,844),(320,568),(568,320),(1440,900),(1920,1080),
       (768,1024),(1024,768),(375,667),(667,375),(393,852),(852,393),
       (430,932),(932,430),(844,390)]
ALL=['chess','go','gomoku','connect-four','cube-four']

# Read-only world-to-screen projection in test copies only. It checks the real
# raycast and never calls choose(), sets turn, writes the board or emits a win.
PROBE="""
  stage.qaPoint=key=>{
    const tag=JSON.stringify(key);
    const r=target.getBoundingClientRect();
    world.updateMatrixWorld(true);
    const objects=state.targets.filter(o=>JSON.stringify(o.userData.hit)===tag);
    const offsets=[[0,0],[2,0],[-2,0],[0,2],[0,-2],[4,4],[-4,-4],[0,-7],[0,7],[-7,0],[7,0]];
    for(const o of objects){
      const [x,y]=screen(o.getWorldPosition(v).toArray());
      for(const [dx,dy] of offsets){
        const clientX=Math.round(x+r.x+dx),clientY=Math.round(y+r.y+dy);
        if(clientX<r.x||clientY<r.y||clientX>=r.right||clientY>=r.bottom)continue;
        const hit=cast({clientX,clientY});
        if(hit&&JSON.stringify(hit.key)===tag)return [clientX,clientY];
      }
    }
    return null;
  };
"""

def probe(suite):
    path='labs/table/view.js'
    anchor='  return {\n    fit,'
    assert suite.files[path].count(anchor)==1
    suite.files[path]=suite.files[path].replace(anchor,PROBE+anchor)


def layout(p,allow_scroll=False):
    issues=p.evaluate("""allow=>{
      const issues=[];
      const selectors='#desk,#menu,#foot,#scene,#hud,#result,#coachSheet,.desk-row button,#clubLinks button,#gameTools button';
      for(const e of document.querySelectorAll(selectors)){
        const r=e.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        if(r.x<-1||r.right>innerWidth+1||r.y<-1||r.bottom>innerHeight+1||
            e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2&&
            !['coachSheet','result'].includes(e.id)&&!(allow&&['menu','desk'].includes(e.id)))
            issues.push([e.id,r.x,r.y,r.width,r.height,e.clientHeight,e.scrollHeight,e.scrollWidth]);
      }
      return issues;
    }""",allow_scroll)
    assert not issues,issues


def frame(p):
    p.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')


def point(p,key,phone):
    pos=p.evaluate("key=>document.querySelector('#scene').qaPoint(key)",key)
    assert pos,(key,p.locator('#turn').inner_text(),p.locator('#status').inner_text())
    (p.touchscreen.tap if phone else p.mouse.click)(*pos)


def coords(s):
    return [8-int(s[1]),ord(s[0])-97]

def play(p,slug,move,phone,brief=True):
    tap=p.tap if phone else p.click
    def at(k): point(p,k,phone)
    if slug=='chess':
        at(coords(move[:2]))
        at(coords(move[2:4]))
        if len(move)==5:
            tap('dialog[aria-label="ポーンの昇格先"] button:nth-child('+str('qrbn'.index(move[4])+1)+')')
    elif slug=='connect-four':
        at([1,move%7])
    elif slug=='cube-four':
        z=move//16
        if p.locator('#layer').input_value()!=str(z):
            tap('#floors button:nth-child('+str(z+1)+')')
        at([move//4%4,move%4])
    elif slug=='gomoku':at([move//15,move%15])
    elif slug=='go':
        if move==-1:tap('#pass')
        elif isinstance(move,tuple):at(list(move))
        else:
            size=int(p.locator('#size').input_value())
            at([move//size,move%size])
    else:raise AssertionError(slug)
    if brief:p.wait_for_timeout(105)


def moves(slug):
    return {
      'chess':['f2f3','e7e5','g2g4','d8h4'],
      'go':[(3,2),(3,3),(2,3),(6,6),(3,4),(6,5),(4,3),-1,-1],
      'gomoku':[112,127,113,128,114,129,115,130,116],
      'connect-four':[3,2,3,2,3,2,3],
      'cube-four':[0,2,21,7,42,22,63],
    }[slug]


def study(p,slug,phone,snap):
    tap=p.tap if phone else p.click
    tap('#clubDrill')
    expect(p.locator('#desk')).to_be_visible()
    p.select_option('#deskSource','0')
    frame(p)
    if slug=='go':
        tap('#deskNext')
        expect(p.locator('#deskCaption')).to_contain_text('左上')
        tap('#deskPoints')
        expect(p.locator('#deskCaption')).to_contain_text('コミ6.5')
        point(p,[3,3],phone)
        expect(p.locator('#deskCaption')).to_contain_text('石0＋地0')
        tap('#deskPoints')
        snap('lesson')
    else:
        tap('#deskHint')
        expect(p.locator('#deskCaption')).to_contain_text('候補')
        snap('task')
        q={'chess':'g2g8'}
        if slug not in q:
            q[slug]=p.evaluate("""async slug=>(await import('/dev/refresh/next/table-labs/line-book.js')).shots[slug][0].proof[0]""",slug)
        play(p,slug,q[slug],phone)
        expect(p.locator('#deskCaption')).to_contain_text('正解')
        tap('#deskAgain')
        tap('#deskShow')
        tap('#deskNext')
    snap('solution')
    tap('#deskExit')
    expect(p.locator('#start')).to_be_visible()


def flow(suite,browser,out,slug,size,complete=True):
    phone=min(size)<600
    w,h=size
    tag=str(w)+'x'+str(h)
    key='asobiroom.dev.table.'+slug+'.study.v1'
    with suite.tab(browser,'labs/'+slug,size) as p:
        def snap(label):
            if w in (320,568,390,1366):
                snapshot(p,out/slug/(tag+'-'+label+'.png'))
            layout(p)
        tap=p.tap if phone else p.click
        expect(p.locator('#start')).to_be_enabled()
        snap('home')
        study(p,slug,phone,snap)
        tap('button[data-mode=local]')
        tap('#start')
        frame(p)
        line=moves(slug)
        snap('play')
        play(p,slug,line[0],phone)
        expect(p.locator('#turn')).to_have_attribute('data-count','2手目')
        tap('#clubCoach')
        tap('#coachUndo')
        expect(p.locator('#turn')).to_have_attribute('data-count','1手目')
        if not complete:
            tap('#resign')
            tap('#accept')
            tap('#again')
            expect(p.locator('#result')).to_be_hidden()
            print('PASS viewport / drill / first action / undo / retry',slug,size,flush=True)
            return
        for n,m in enumerate(line):
            play(p,slug,m,phone)
            if n<len(line)-1:expect(p.locator('#turn')).to_have_attribute('data-count',str(n+2)+'手目')
        expect(p.locator('#result')).to_be_visible()
        expect(p.locator('#clubSaved')).to_contain_text('棋譜を保存')
        snap('result')
        saved=p.evaluate('k=>localStorage.getItem(k)',key)
        row=json.loads(saved)['items'][0]
        assert len(row['moves'])==len(line) and row['winner'] in (1,2),row
        tap('#clubReview')
        expect(p.locator('#deskMove')).to_contain_text(str(len(line))+'手目')
        expect(p.locator('#deskCaption')).not_to_contain_text('比較しています')
        snap('review')
        tap('#deskHome')
        tap('#deskAuto')
        expect(p.locator('#deskMove')).to_contain_text('1手目')
        tap('#deskAuto')
        tap('#deskHome')
        play(p,slug,line[0],phone)
        expect(p.locator('#deskTitle')).to_have_text('分岐研究')
        tap('#deskReset')
        tap('#deskEnd')
        with p.expect_download() as dl:tap('#deskFile')
        text=Path(dl.value.path()).read_text()
        if slug=='chess':assert 'Qh4#' in text and '0-1' in text,text
        elif slug=='go':assert 'SZ[9]' in text and 'W[];B[]' in text,text
        else:assert 'Asobiroom' in text,text
        tap('#deskExit')
        expect(p.locator('#result')).to_be_visible()
        tap('#again')
        expect(p.locator('#turn')).to_have_attribute('data-count','1手目')
        p.reload()
        tap('#clubLibrary')
        tap('#deskEnd')
        expect(p.locator('#deskMove')).to_contain_text(str(len(line))+'手目')
        assert p.evaluate('k=>localStorage.getItem(k)',key)==saved
        print('PASS legal finish / review / variation / download / retry / reload',slug,size,flush=True)


def run():
    suite=Suite(sys.argv[1],sys.argv[2],['table-labs'],sys.argv[3])
    probe(suite)
    out=Path(sys.argv[4])
    failed=[]
    with suite.browser(os.getenv('BROWSER','chromium')) as b:
        for slug in os.getenv('SLUGS',' '.join(ALL)).split():
            for size in SIZES[int(os.getenv('START',0)):int(os.getenv('END',len(SIZES)))]:
                try:
                    flow(suite,b,out,slug,size,size in SIZES[:2])
                except Exception as err:
                    failed.append((slug,size))
                    print('FAIL',slug,size,str(err)[:700],flush=True)
                    if os.getenv('STOP_ON_FAIL'):raise
    assert not failed,failed


if __name__=='__main__':
    run()
