"""NODE_PATH=... python -B ops/next/table-room/browser.py REFRESH FEATURES LABS OUTPUT
A private SQLite workerd on loopback serves the HTML and protocol. All other
HTTP and socket destinations are blocked. No game outcomes are injected.
"""
import contextlib
from contextlib import contextmanager, ExitStack
import importlib.util
import json
import mimetypes
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit

BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'table-labs'))
sys.path.insert(0,str(BASE/'table-core'))
from isolated import Suite,ROOT,REFRESH,FEATURES,expect,snapshot
import browser as labs

def load(path):
    spec=importlib.util.spec_from_file_location('local_'+path.replace('/','_'),BASE/path)
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

duels=load('table-labs/browser-duels.py')
tower=load('table-labs/browser-tower.py')
DISC='reversi'
SHOGI='shogi'
IDS=[DISC,SHOGI,*labs.ALL,*duels.QUICK,'backgammon','balance-tower']

def route(game):
    return REFRESH+('' if game in (DISC,SHOGI) else 'labs/')+game+'/'

def probe(suite):
    tower.instrument(suite)
    suite.files['next/core/start.js']=(BASE/'core/start.js').read_text()
    for g in IDS:
        key=route(g)[len(REFRESH):]+'index.html'
        html=suite.files[key]
        assert html.count('</head>')==1 and 'next/core/start.js' not in html
        suite.files[key]=html.replace('</head>','<script data-game="'+g+'" src="/dev/refresh/next/core/start.js"></script></head>')
    path='labs/table/studio.js'
    anchor='  const now = () => clock.performance.now();'
    suite.files[path]=suite.files[path].replace(anchor,"""
      stage.qaDice=()=>journal.game.actions(journal.current())[0];
      """+anchor)
    path='next/table-room/session.js'
    anchor='  const ui=lobby('
    assert suite.files[path].count(anchor)==1
    suite.files[path]=suite.files[path].replace(anchor,"""
      document.querySelector('#scene').qaRoom=()=>{
        const c=context();
        return {match:c?.match,seat:c?.seat,member:c?.me?.id,active:c?.active,online:c?.online,ready:canAct(),
          players:c?.room?.members?.length,points:c?.room?.members?.map(row=>row.points),host:c?.room?.host,game:c?.room?.game,plan:c?.room?.plan,done:ended,loading:drawing,shown:seen,paused};
      };
      """+anchor)
    path='reversi/game.js'
    anchor='const roomLast='
    suite.files[path]=suite.files[path].replace(anchor,"""
      host.qaDiscs=()=>({p:board,turn,ready:canPlay(),first:legal(board,turn)[0]?.i});
      """+anchor)
    path='shogi/game.js'
    anchor='let roomTimer=0;'
    suite.files[path]=suite.files[path].replace(anchor,"""
      host.qaShogi=()=>({board:st.b,hand:st.h,ready:canAct(),turn:st.turn});
      host.qaPoint=i=>viewer.center(i);
      """+anchor)

@contextmanager
def localhost(refresh,suite):
    docs={route(g):suite.files[route(g)[len(REFRESH):]+'index.html'] for g in IDS}
    with tempfile.TemporaryDirectory() as td:
        dest=Path(td)/'docs.json'
        dest.write_text(json.dumps(docs))
        proc=subprocess.Popen(['node',str(BASE/'table-room/local.mjs'),refresh,str(dest)],stdout=subprocess.PIPE,text=True)
        try:
            while True:
                url=proc.stdout.readline().strip()
                if not url and proc.poll() is not None:raise RuntimeError('workerd startup failed')
                if re.fullmatch('http://127[.]0[.]0[.]1:[0-9]+',url):break
            yield url
        finally:
            proc.terminate()
            try:proc.wait(timeout=10)
            except subprocess.TimeoutExpired:proc.kill();proc.wait()

@contextmanager
def tab(suite,browser,host,size,name,out):
    w,h=size
    touch=min(size)<600
    ctx=browser.new_context(viewport={'width':w,'height':h},locale='ja-JP',
        reduced_motion='reduce',has_touch=touch,is_mobile=touch and browser.browser_type.name!='firefox',service_workers='block')
    blocked=[];errors=[];calls=[]
    def serve(r):
        req=r.request
        u=urlsplit(req.url)
        if u.hostname=='cdn.jsdelivr.net' and u.path.endswith('/three.module.js'):return r.abort()
        if req.url.startswith(host+'/') and not u.query:
            if req.method=='GET' and u.path in [route(g) for g in IDS]:return r.continue_()
            if req.method=='POST' and u.path=='/dev/platform/table/ticket':
                calls.append('post')
                return r.continue_()
        if req.url.startswith(host+'/') and req.method=='GET':
            if u.path.startswith(REFRESH):
                key=u.path[len(REFRESH):]
                if key in suite.files:
                    return r.fulfill(body=suite.files[key],content_type=(mimetypes.guess_type(key)[0] or 'text/plain')+'; charset=utf-8')
                file=(ROOT/key).resolve()
                if file.is_relative_to(ROOT) and file.is_file() and file.suffix in ('.png','.webp','.ico','.svg'):
                    return r.fulfill(path=file)
            elif u.path.startswith(FEATURES):
                key=u.path[len(FEATURES):]
                if key in suite.features:
                    mime,data=suite.features[key]
                    return r.fulfill(body=data,content_type=mime)
        blocked.append((req.method,u.hostname,u.path));return r.abort()
    ctx.route('**/*',serve)
    allow=host.replace('http://','ws://')+'/dev/platform/table/'
    def deny(ws):
        blocked.append(('WS',urlsplit(ws.url).path))
        ws.close()
    ctx.route_web_socket(re.compile(r'^(?!'+re.escape(allow)+r'[0-9]{6}$).*'),deny)
    p=ctx.new_page()
    p.set_default_timeout(30000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('websocket',lambda ws:calls.append('ws'))
    try:
        p.qaName=name;p.qaTouch=touch;p.qaCalls=calls;p.qaOut=out
        yield p
    except BaseException:
        with contextlib.suppress(Exception):
            print('Stopped at',name,room(p),'head',p.locator('dialog.table-room .log').all_text_contents(),flush=True)
            p.screenshot(path=str(out/('error-'+name+'.png')))
        raise
    finally:
        ctx.close()
        if errors or blocked:print('Diagnostics',name,errors,blocked,flush=True)
    assert not errors and not blocked,(errors,blocked)

def tap(p,selector):
    l=p.locator(selector) if isinstance(selector,str) else selector
    (l.tap if p.qaTouch else l.click)()

def room(p):
    return p.evaluate("document.querySelector('#scene')?.qaRoom?.()")

def wait(p,condition,args=None,timeout=45000):
    p.wait_for_function("""a=>{
      const g=document.querySelector('#scene');
      const m=g?.qaRoom?.();
      return !!m&&("""+condition+""");
    }""",arg=args,timeout=timeout)

def shot(p,game,label):
    if os.environ.get('NO_SHOTS'):return
    if os.environ.get('QUICK') and label not in ('start','result','rank','observe','active'):return
    file=p.qaOut/game/(p.qaName+'-'+label+'.png')
    snapshot(p,file)
    if p.locator('.table-room[open]').count():
        issues=p.locator('.table-room[open]').evaluate("""dlg=>{
          return [dlg,...dlg.querySelectorAll('button,input,select,a')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2&&e.tagName!=='INPUT'&&e.tagName!=='SELECT').map(e=>[e.className,e.scrollWidth,e.clientWidth]);
        }""")
        assert not issues,issues
    elif game not in (DISC,SHOGI):
        labs.layout(p,True)

def enter(p,host,game,code='',watch=False,rank=True,capacity=2):
    invite=('#table='+code+('.watch' if watch else '')) if code else ''
    p.goto(host+route(game)+invite)
    if not code:
        if game in (DISC,SHOGI):
            expect(p.locator('#start')).to_be_enabled()
            tap(p,'label:has([name=mode][value=online])')
            shot(p,game,'menu')
            tap(p,'#start')
        else:
            expect(p.locator('#clubRoom')).to_be_enabled()
            shot(p,game,'menu')
            tap(p,'#clubRoom')
        tap(p,'#tableCreate')
        if capacity!=2:p.select_option('.table-room select',str(capacity))
        tap(p,p.get_by_text('観戦者を受け入れる',exact=False))
        if game=='shogi':tap(p,p.get_by_text('持ち時間3分と秒読み30秒',exact=True))
    else:
        expect(p.locator('#tableCode')).to_have_value(code)
    assert not p.qaCalls,p.qaCalls
    p.fill('#tablePin','2916')
    if rank and not watch:tap(p,'#tableRank')
    shot(p,game,'join' if code else 'create')
    tap(p,'#tableConnect')
    expect(p.locator('#tableNumber')).to_be_visible(timeout=32000)
    code=p.locator('#tableNumber').inner_text()
    assert re.fullmatch(r'[0-9]{6}',code)
    assert p.qaCalls==['post','ws'],p.qaCalls
    return code

def start(a,b,w,game):
    pages=[a,b]+([w] if w else [])
    for p in pages:wait(p,'m.players===a',len(pages))
    if not os.environ.get('QUICK'):
        tap(a,'#tableInvite')
        expect(a.locator('.table-room canvas')).to_be_visible()
        expect(a.locator('.table-room input[readonly]')).to_have_value(a.url)
        assert '2916' not in a.url.split('#')[0]
        a.wait_for_function("""()=>document.querySelector('[data-next-modal]')?.shadowRoot.querySelector('canvas')?.getContext('2d').getImageData(0,0,196,196).data.some((x,i)=>i%4===3&&x===255)""")
        shot(a,game,'invite')
        tap(a,'dialog.table-room button.close')
        tap(b,b.get_by_role('button',name='スタンプ',exact=True))
        shot(b,game,'stamps')
        tap(b,b.get_by_role('button',name='よろしく！',exact=True))
        expect(a.locator('dialog.table-room .log')).to_contain_text('よろしく！')
    tap(b,'#tableReady')
    tap(a,'#tableReady')
    expect(a.locator('#tableBegin')).to_be_enabled()
    shot(a,game,'lobby')
    if w:shot(w,game,'watch')
    tap(a,'#tableBegin')
    for p in pages:
        wait(p,'m.active&&!m.loading&&m.online')
        expect(p.locator('.table-room[open]')).to_have_count(0)
    wait(a,'m.ready')
    assert not room(b)['ready']
    if w:assert room(w)['seat']==0 and not room(w)['ready']
    shot(a,game,'start')
    shot(b,game,'start')

def reconnect(a,b,game):
    count=room(a)['match']['index']
    b.reload()
    expect(b.locator('#tableConnect')).to_have_text('席に戻る')
    assert b.qaCalls==['post','ws']
    shot(b,game,'resume')
    tap(b,'#tableConnect')
    wait(b,'m.online&&!m.loading&&m.shown===a',count)
    assert room(b)['seat']==2
    assert room(a)['match']['id']==room(b)['match']['id']
    assert b.qaCalls==['post','ws','post','ws']

def at(p,point):
    (p.touchscreen.tap if p.qaTouch else p.mouse.click)(*point)

def enact(p,game,n):
    wait(p,'m.ready&&m.shown===a',n)
    if game==DISC:
        wait(p,'g.qaDiscs().ready')
        spot=p.evaluate("""async () => {
          const {projection,spot}=await import('/dev/refresh/reversi/motion.js?v=20261220');
          const g=document.querySelector('#scene'),b=g.getBoundingClientRect();
          const v=projection(b.width,b.height,1.224,0);
          const [x,y]=v.xy(...spot(g.qaDiscs().first));
          return [x+b.x,y+b.y];
        }""")
        at(p,spot)
    elif game==SHOGI:
        wait(p,'g.qaShogi().ready')
        line=[(56,47),(4,13),(64,24),(5,4),(24,4),(6,15),('G',14)]
        def target(i):
            d=p.evaluate("i=>document.querySelector('#scene').qaPoint(i)",i)
            at(p,[d['x'],d['y']])
        u,v=line[n]
        if isinstance(u,str):tap(p,'#bottomHand [data-drop='+u+']')
        else:target(u)
        target(v)
        if n in (2,4):tap(p,'#promoteNo')
    else:
        wait(p,'g.qaStatus().ready')
        if game in labs.ALL:
            labs.play(p,game,labs.moves(game)[n],p.qaTouch,False)
        elif game in duels.QUICK:
            aim=duels.DATA[game]['finish'][n]['aim']
            if aim[0]=='pass':tap(p,'#pass')
            elif game=='gravity-balance':
                p.select_option('#action',str(aim[0]))
                labs.point(p,aim[1],p.qaTouch)
            elif game=='labyrinth-duel':
                p.select_option('#action',aim[0])
                labs.point(p,aim[1],p.qaTouch)
                if aim[0]!='move':tap(p,'#pass')
            else:
                for key in aim:labs.point(p,key,p.qaTouch)
        elif game=='balance-tower':
            labs.point(p,[1,0,3][n],p.qaTouch)
            tap(p,'#pass')
        elif game=='backgammon':
            m=p.evaluate("document.querySelector('#scene').qaDice()")
            if m[0]==0:tap(p,'#roll')
            else:
                if m[1]==-1:tap(p,'#bar')
                else:labs.point(p,[m[1]],p.qaTouch)
                if m[2]==24:tap(p,'#off')
                else:labs.point(p,[m[2]],p.qaTouch)
        else:raise AssertionError(game)

def mirror(p,game):
    what='g.qaDiscs().p' if game==DISC else '[g.qaShogi().board,g.qaShogi().hand]' if game==SHOGI else 'g.qaStatus().p'
    return p.evaluate("()=>{const g=document.querySelector('#scene');return "+what+";}")

def verify(suite,browser,host,game,out):
    sizes=[(1366,768),(390,844),(320,568)]
    with ExitStack() as stack:
        tabs=[stack.enter_context(tab(suite,browser,host,size,n,out)) for size,n in zip(sizes,['pc','phone','watch'])]
        a,b,w=tabs
        code=enter(a,host,game)
        enter(b,host,game,code)
        enter(w,host,game,code,True)
        print('seated',game,flush=True)
        start(a,b,w,game)
        key='asobiroom.dev.'+(game if game in (DISC,SHOGI) else 'table.'+game)+'.study.v1'
        for n in range(1201):
            current=room(a)
            if not current['active']:break
            actor=tabs[current['match']['turn']-1]
            enact(actor,game,n)
            for p in tabs:
                wait(p,'m.shown===a&&!m.loading&&!m.paused',n+1,75000 if game=='balance-tower' else 30000)
            if n<=2 or n%10==0 or not room(a)['active']:
                assert mirror(a,game)==mirror(b,game)==mirror(w,game),n
            if n==0:
                if not os.environ.get('NO_RESUME'):reconnect(a,b,game)
                shot(w,game,'observe')
            if n==1:shot(b,game,'active')
            if n%20==19:print('progress',game,n+1,flush=True)
        assert n and n<1200
        for p in tabs:
            wait(p,"m.done&&m.match?.rating?.status==='ok'")
            expect(p.locator('#result')).to_be_visible()
            if game in ('checkers','diamond-game','backgammon'):
                expect(p.locator('#recap')).to_contain_text(str(n)+'操作')
            shot(p,game,'result')
            data=p.evaluate('k=>localStorage.getItem(k)',key)
            book=p.evaluate("k=>localStorage.getItem('asobiroom:next:v1:'+k)",game)
            if p==w:assert not data and not book
            else:
                assert book and json.loads(book)['n']==1,book
                assert data,key
                rows=json.loads(data)['items']
                assert len(rows)==1 and len(rows[0]['moves'])==n
        assert room(a)['match']['win'] in (0,1,2)
        if game in (DISC,SHOGI):
            pid='#study' if game==DISC else '#salon'
            tap(w,'#studyResult' if game==DISC else '#shogiReview')
            expect(w.locator(pid)).to_be_visible()
            expect(w.locator('#studyRecords' if game==DISC else '#salonList')).to_have_value('observed')
            if w.locator(pid+'Begin').is_enabled():tap(w,pid+'Begin')
            tap(w,pid+'End')
            expect(w.locator(pid+'Ply')).to_contain_text(str(n))
            shot(w,game,'temporary-study')
            tap(w,'#studyClose' if game==DISC else '#salonExit')
            expect(w.locator('#result')).to_be_visible()
            assert not w.evaluate('k=>localStorage.getItem(k)',key)
            assert not w.evaluate("k=>localStorage.getItem('asobiroom:next:v1:'+k)",game)
        tap(a,'#retry' if game in (DISC,SHOGI) else '#again')
        expect(a.locator('#tableNumber')).to_be_visible()
        shot(a,game,'rank')
        tap(a,a.get_by_role('button',name='解散する',exact=True))
        tap(a,a.get_by_role('button',name='解散する',exact=True))
        for p in tabs:expect(p.locator('#start')).to_be_visible()
        print('PASS Chromium 2 players + watch / PIN / close / reload / match / rank / archive',game,n,flush=True)

if __name__=='__main__':
    fixture,features,source,destination=sys.argv[1:]
    suite=Suite(fixture,features,['reversi','shogi','table-labs','table-room'],source)
    probe(suite)
    out=Path(destination)
    out.mkdir(exist_ok=True,parents=True)
    failures=[]
    with localhost(fixture,suite) as base,suite.browser(os.getenv('BROWSER','chromium')) as browser:
        for game in os.environ.get('GAMES',','.join(IDS)).split(','):
            try:verify(suite,browser,base,game,out)
            except Exception as e:
                failures.append(game)
                print('FAIL',game,str(e)[:650],flush=True)
                if os.environ.get('STOP_ON_FAIL'):raise
    assert not failures,failures
