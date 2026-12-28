"""Browser checks with disposable contexts. Only the local DEV Durable Object is reachable."""
from pathlib import Path
from urllib.parse import urlsplit
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
import json,os,sys,subprocess
from qa import Trial,matrix
shelf='/dev/home-library/'
social='/dev/platform/social/'
features='/dev/platform/features/'
sheet='#devJourney '
def tap(page,el):
    if isinstance(el,str):el=page.locator(sheet+el)
    if page.evaluate('navigator.maxTouchPoints>0'):el.tap()
    else:el.click()

class Club(Trial):
    def route(self,r):
        url=r.request.url
        path=urlsplit(url).path
        if url.startswith(self.origin+social):
            self.visits.append(path)
            return r.continue_()
        if url.startswith(self.origin+'/dev/refresh/') and r.request.resource_type=='document':
            key=path.removeprefix('/dev/refresh/')
            if key.endswith('/'):key+='index.html'
            if key in self.files:
                self.visits.append(path)
                return r.fulfill(body=self.files[key],content_type='text/html; charset=utf-8')
        return super().route(r)
    def setup(self):
        old=Path(sys.argv[4])
        island=Path(os.environ['NEXT_ISLAND_CANDIDATE'])
        self.files.update(json.loads((old/'images.json').read_text()))
        self.custom[shelf]=((old/'after.html').read_text(),'text/html; charset=utf-8')
        self.custom[shelf+'popularity']=('{}','application/json')
        self.custom['/dev/platform/icon-192.png']=(Path('icon-192.png').read_bytes(),'image/png')
        tile='thumbs/asobi-island-tile.webp'
        self.custom['/dev/asobi-island/'+tile]=((island/tile).read_bytes(),'image/webp')
        for path,body in self.files.items():
            if path.startswith('next/awards/') and path!='next/awards/listen.js':
                mime='text/css' if path.endswith('.css') else 'text/javascript'
                self.custom[features+path.split('/')[-1]]=(body,mime+'; charset=utf-8')
    def show(self,w=390,h=844,init=None,reduce=True):
        p=self.launch(shelf+'#journey',w=w,h=h,init=init,reduce=reduce)
        self.ready(p)
        return p
    def ready(self,p):
        p.locator(sheet+'#arcadeDisplayName').wait_for()
        p.wait_for_function("!!document.querySelector('#devJourney>div')?.shadowRoot?.querySelector('link')?.sheet")
        assert p.locator('#devJourney').get_attribute('aria-label').startswith('48作品')
    def safe(self):
        assert not any('/api/' in k or k.startswith(social) for k in self.visits),self.visits[-5:]

@contextmanager
def local():
    process=subprocess.Popen(['node',str(Path(__file__).with_name('server.mjs'))],stdout=subprocess.PIPE,text=True)
    try:
        origin=process.stdout.readline().strip()
        assert origin.startswith('http://127.0.0.1:')
        with sync_playwright() as pw:
            kind=os.environ.get('NEXT_BROWSER','chromium')
            options={'executable_path':'/usr/bin/chromium','args':['--disable-webgl','--disable-dev-shm-usage','--disable-background-networking']} if kind=='chromium' else {}
            if sys.argv[5] in ('island','step'):
                options['args']=['--disable-dev-shm-usage','--disable-background-networking',
                    '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
            b=getattr(pw,kind).launch(**options)
            t=Club(b,origin,sys.argv[1:4])
            t.setup()
            try:
                yield t
                assert not t.errors,t.errors[:5]
            except Exception:
                t.shutdown()
                raise
            finally:b.close()
    finally:
        process.terminate()
        process.wait(timeout=10)
def nav(p,n):tap(p,p.locator(sheet+'nav button').nth(n))
def layout(p):
    return p.locator(sheet+'.scroll').evaluate("""e=>[e.clientWidth,e.scrollWidth,
      Array.from(e.querySelectorAll('button:enabled,select,input')).filter(b=>b.offsetHeight&&b.getBoundingClientRect().right>e.getBoundingClientRect().right+1).map(b=>b.id||b.textContent)]""")
def check(t,p,name):
    t.snap(p,name)
    width,scroll,over=layout(p)
    assert width+1>=scroll and not over,(name,width,scroll,over[:3])
def inspect(t):
    for w,h in [(390,844),(1366,768),(320,568)]:
        p=t.show(w,h)
        check(t,p,'profile-'+str(w))
        print(w,p.locator(sheet+'#arcadeProfile').inner_text()[:205])
        tap(p,p.locator(sheet+'.journey-panel summary').first)
        print('items',p.locator(sheet+'.journey-item').count())
        check(t,p,'wardrobe-'+str(w))
        nav(p,2)
        print('achievements',p.locator(sheet+'[data-award]').count(),'games',p.locator(sheet+'#journeyGame option').count())
        check(t,p,'honors-'+str(w))
        nav(p,1)
        print('missions',p.locator(sheet+'[data-mission]').count())
        check(t,p,'missions-'+str(w))
        t.safe()
        p.context.close()


def me(p):
    return p.evaluate("""()=>{const p=asobiPlayer.get();return {
      xp:p.xp,seconds:p.journey.seconds,earned:p.journey.earned,starts:p.starts,clears:p.clears,level:p.level,
      best:p.journey.best,fav:p.journey.favorites,outfit:p.journey.outfit,
      public:p.public,loggedOut:!!p.loggedOut,safe:!p.storageWarning,games:p.games
    }}""")
def reopen(t,p):
    p.goto(t.origin+shelf+'#journey',wait_until='domcontentloaded')
    t.ready(p)
def wait_sync(p):
    tap(p,'.sync button')
    p.locator(sheet+'#arcadeName').wait_for()
    assert p.locator(sheet+'.sync span').inner_text().startswith('DEVに同期しました')
def closet(p):
    tap(p,p.locator(sheet+'.journey-panel summary').first)

def flow(t):
    # New visitor, complete the port course using its actual touch controls.
    p=t.launch('/dev/refresh/next/gymkhana/index.html',w=390,h=844,reduce=False)
    p.set_default_timeout(35000)
    p.tap('#portStart')
    # The race clock follows simulation time and limits its catch-up step.
    # Use the monotonic browser clock for the independent foreground sum.
    p.evaluate("""()=>{
      window.markers={};
      document.addEventListener('click',e=>{
        const id=e.target.closest('button')?.id;
        if(['portDrive','abort','portResume'].includes(id))markers[id]=performance.now();
      },true);
      document.addEventListener('asobi-next-result',()=>markers.finish=performance.now());
    }""")
    p.tap('#portDrive')
    p.wait_for_function("Number(document.querySelector('#elapsed').innerText)>.5")
    # This title already loads the profile to offer a name on the postcard.
    assert t.visits.count(features+'dev-player.js')==1 and me(p)['starts']==0
    t.safe()
    p.tap('#abort')
    p.locator('#portResume').wait_for()
    frozen=p.locator('#elapsed').inner_text()
    p.wait_for_timeout(2200)
    assert frozen==p.locator('#elapsed').inner_text()
    p.tap('#portResume')
    p.wait_for_selector('#portFilm',timeout=65000)
    assert '★★★' in p.locator('.port-result').inner_text()
    p.wait_for_function('window.asobiPlayer?.get()?.starts===1',timeout=7000)
    earned=me(p)
    print('drive',earned['xp'],earned['starts'],earned['clears'],list(earned['earned']))
    assert earned['xp']==35 and earned['clears']==1 and earned['best']['gymkhana.full']==1 and earned['safe']
    measured=earned['seconds']
    marks=p.evaluate('markers')
    total=marks['finish']-marks['portDrive']
    held=marks['portResume']-marks['abort']
    active=(total-held)/1000
    print('foreground seconds',measured,'observation',round(active,2),'excluded',round(held/1000,2))
    assert held>=2200 and 8<=measured<=int(active+.3) and measured<total/1000-1.9
    t.snap(p,'port-win')
    reopen(t,p)
    assert me(p)==earned
    t.safe()
    assert '1 / 48'==p.locator(sheet+'#arcadePlayedCount').inner_text()
    closet(p)
    p.locator(sheet+'#wardrobeState').select_option('earned')
    assert not p.locator(sheet+'.journey-item[data-earned=false]').count()
    tap(p,'[data-key=triad-favorite]')
    tap(p,'[data-key=triad-equip]')
    tap(p,'[data-key=seed-equip]')
    assert me(p)['outfit']==dict(title='triad',icon='seed')
    assert p.locator(sheet+'#arcadeAvatar svg').count()==1
    check(t,p,'port-earned')
    nav(p,2)
    p.locator(sheet+'#journeyGame').select_option('gymkhana')
    assert p.locator(sheet+'[data-award^="gymkhana."]').count()==4
    p.locator(sheet+'#journeyStatus').select_option('earned')
    assert p.locator(sheet+'[data-award="gymkhana.full.1"]').count()==1
    check(t,p,'port-honors')
    nav(p,1)
    tap(p,'#journeyClaim')
    won=me(p)
    print('missions',won['xp']-earned['xp'],'xp','level',won['level'])
    assert won['xp']>35 and won['level']>1
    assert p.locator(sheet+'#journeyClaim').is_disabled()
    assert p.evaluate('asobiPlayer.claimAll()')==0
    check(t,p,'port-claim')
    p.reload(wait_until='domcontentloaded')
    t.ready(p)
    assert me(p)==won
    check(t,p,'port-profile')
    t.safe()
    print('real completion, levels, unlocks, gear and one-time mission rewards PASS')
    p.context.close()

def prior():
    return """(()=>{if(localStorage.getItem('asobiroom-player-v1'))return;
     const old={id:crypto.randomUUID(),xp:1273,starts:9,clears:4,name:'海の灯',public:false,games:{darts:7,bowling:2},claimed:{},recent:[]};
     localStorage.setItem('asobiroom-player-v1',JSON.stringify(old));
     const save=(id,mode,score)=>{
       const result={mode,score,at:Date.now()-604800000,won:true,highlight:true};
       const book={v:1,n:1,wins:1,best:{[mode]:result},history:[result],months:{},badges:{}};
       localStorage.setItem('asobiroom:next:v1:'+id,JSON.stringify(book));
     };
     save('kanji-travelers','traveler-route',14000);
     save('treasure-rail','express',580);
    })()"""

def take(t,p):
    previous=me(p)
    assert previous['xp']==1273 and previous['public']==False and previous['safe']
    assert 'kanji-travelers.exact.1' not in previous['earned']
    click=lambda x:tap(p,'.journey-join '+x)
    raw=p.evaluate("localStorage.getItem('asobiroom:next:v1:kanji-travelers')")
    click('summary');click('.find')
    assert p.locator(sheet+'.journey-join input').count()==2
    assert p.locator(sheet+'.journey-join .take').is_disabled()
    click('[value=kanji-travelers]')
    click('.cancel')
    assert me(p)==previous
    click('.find');click('[value=kanji-travelers]')
    t.snap(p,'import-picker')
    click('.take')
    p.wait_for_function("asobiPlayer.get().journey.earned['kanji-travelers.exact.1']===0")
    now=me(p)
    for k in ('xp','starts','games','clears','public','level','seconds'):assert now[k]==previous[k],k
    assert 'treasure-rail.perfect.1' not in now['earned']
    assert p.evaluate("localStorage.getItem('asobiroom:next:v1:kanji-travelers')")==raw
    click('.find')
    assert p.locator(sheet+'.journey-join input').count()==1
    click('.cancel')
    click('summary')
    closet(p)
    tap(p,'[data-key=lunar-preview]')
    assert p.locator(sheet+'[data-item=lunar] svg').count()==1
    check(t,p,'whale-try')
    tap(p,'[data-key=lunar-favorite]')
    tap(p,'[data-key=lunar-equip]')
    tap(p,'#journeyFavorites')
    assert p.locator(sheet+'.journey-item').count()==1
    after=me(p)
    assert after['outfit']['icon']=='lunar' and after['fav']['lunar']
    p.reload(wait_until='domcontentloaded')
    t.ready(p)
    assert me(p)==after
    t.safe()
    print('consent, per-title import, unknown unlock time, previous XP & private choice, try-on, favorites and reload PASS')
    return after

def backup(t):
    p=t.show(init=prior())
    before=take(t,p)
    wait_sync(p)
    assert me(p)==before
    tap(p,'.arcade-backup summary')
    tap(p,'#arcadeBackupCreate')
    p.locator(sheet+'#arcadeBackupKey').wait_for()
    key=p.locator(sheet+'#arcadeBackupKey').input_value()
    assert len(key)>20
    q=t.show(1366,768)
    wait_sync(q)
    tap(q,'.arcade-backup summary')
    q.locator(sheet+'#arcadeRestoreKey').fill(key)
    with q.expect_navigation(wait_until='domcontentloaded'):
        tap(q,'#arcadeRestoreForm button')
    t.ready(q)
    restored=me(q)
    print('restored',restored['xp'],restored['public'],restored['outfit'])
    assert restored==before,[(k,str(restored[k])[:50]) for k in before if restored[k]!=before[k]]
    check(t,q,'whale-backup')
    assert all(k==social+'player' for k in t.visits if k.startswith(social))
    # Check logout in the old context on explicit resync. The server rejects
    # the old session without modifying the original device book.
    assert not t.errors
    with p.expect_navigation(wait_until='domcontentloaded'):
        tap(p,'.sync button')
    t.ready(p)
    assert me(p)['loggedOut']
    assert len(t.errors)==1 and t.errors[0][0]==401,t.errors
    t.errors.pop()
    print('explicit sync and one-use transfer, old session rejection PASS')
    p.context.close()
    q.context.close()


def full(t):
    # Every target viewport. No active sync, no account or external storage.
    for w,h in matrix:
        p=t.show(w,h,reduce=w!=393)
        p.set_default_timeout(6500)
        def verify(part):
            width,scroll,overflow=layout(p)
            assert width+1>=scroll and not overflow,(w,h,part,width,scroll,overflow[:4])
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            assert p.locator(sheet+'.scroll').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1&&e.clientHeight>=112')
        verify('profile')
        closet(p)
        assert p.locator(sheet+'.journey-item').count()==26
        p.locator(sheet+'#wardrobePart').select_option('background')
        assert p.locator(sheet+'.journey-item').count()==5
        tap(p,'[data-key=coast-preview]')
        check(t,p,'beacon-'+str(w))
        assert p.locator(sheet+'[data-key=coast-equip]').is_disabled()
        assert p.locator(sheet+'[data-item=coast] .journey-play').get_attribute('href').startswith('/dev/')
        assert p.locator(sheet+'#journeyPreview').evaluate("""e=>{
          const n=e.nextElementSibling;
          return e.getBoundingClientRect().bottom<=n.getBoundingClientRect().top+1;
        }""")
        p.locator(sheet+'#wardrobePart').select_option('effect')
        tap(p,'[data-key=stellar-preview]')
        verify('effect')
        p.locator(sheet+'#wardrobePart').select_option('frame')
        tap(p,'[data-key=world-preview]')
        verify('frame')
        p.locator(sheet+'#wardrobeState').select_option('worn')
        assert p.locator(sheet+'.journey-item').count()==0
        closet(p)
        tap(p,p.locator(sheet+'.journey-panel summary').nth(1))
        assert p.locator(sheet+'#journeyStyle').inner_text()=='未測定'
        verify('chart')
        tap(p,'.arcade-game-history summary')
        assert p.locator(sheet+'[data-title]').count()==48
        links=p.locator(sheet+'[data-title]').evaluate_all("a=>a.map(e=>[e.dataset.title,e.getAttribute('href')])")
        assert len({k for k,v in links})==48
        assert all(v.startswith('/dev/') or k=='sector-11' and v.startswith('https://asobiroom-test.') for k,v in links),[(k,v[:90]) for k,v in links if not v.startswith('/dev/')]
        verify('48 links')
        nav(p,2)
        p.locator(sheet+'#journeyGame').select_option('all')
        assert p.locator(sheet+'[data-award]').count()==208
        verify('all')
        p.locator(sheet+'#awardQuality').select_option(label='シークレット')
        assert 0<p.locator(sheet+'[data-award]').count()<208
        assert not p.locator(sheet+'[data-award] progress').count()
        verify('secret')
        p.locator(sheet+'#journeyStatus').select_option('earned')
        assert p.locator(sheet+'#journeyEmpty').is_visible()
        for i in (1,3,4,5):
            nav(p,i)
            verify('panel '+str(i))
        if w==390:
            p.set_viewport_size({'width':h,'height':w})
            verify('rotation')
            p.set_viewport_size({'width':w,'height':h})
        tap(p,'header button')
        assert p.locator('#devJourney').is_hidden()
        t.safe()
        assert not t.errors,t.errors[:3]
        print('PASS',w,h)
        p.context.close()

def corrupt(t):
    for raw in ['{broken','{"journey":{"v":2}}']:
        p=t.show(init='localStorage.setItem("asobiroom-player-v1",'+json.dumps(raw)+')')
        assert not me(p)['safe']
        tap(p,'.journey-join summary')
        tap(p,'.journey-join .find')
        assert '安全' in p.locator(sheet+'.journey-join [role=status]').inner_text()
        tap(p,'.sync button')
        p.wait_for_function("document.querySelector('#devJourney>div').shadowRoot.querySelector('.sync button').disabled===false")
        assert p.evaluate("localStorage.getItem('asobiroom-player-v1')")==raw
        assert p.evaluate("localStorage.getItem('asobiroom-player-v1-recovery')")==raw
        t.safe()
        p.context.close()
    p=t.show(init="""Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Disabled storage','SecurityError')}})""")
    assert not me(p)['safe']
    t.safe()
    p.context.close()
    print('invalid and future saves preserved, no storage or disabled sync PASS')


def island(t):
    # The island DEV gateway supplies the unchanged Vite chunks from
    # its existing service. Supply the checked build and the exact overlay.
    import mimetypes
    directory=Path(os.environ['NEXT_ISLAND_CANDIDATE']).resolve()
    base='/dev/asobi-island/'
    original=t.route
    def asset(r):
        if r.request.url.startswith(t.origin+base):
            path=urlsplit(r.request.url).path
            t.visits.append(path)
            name=path.removeprefix(base) or 'index.html'
            mime=mimetypes.guess_type(name)[0] or 'application/octet-stream'
            key='next/asobi-island/'+name
            if key in t.files:
                data=t.files[key]
                if isinstance(data,dict):data=bytes(data['data'])
                return r.fulfill(body=data,content_type=mime+'; charset=utf-8')
            local=(directory/name).resolve()
            if local.is_relative_to(directory) and local.is_file():
                return r.fulfill(path=local)
        return original(r)
    t.route=asset
    # Smallest quality preset is set explicitly for software-rendered Three.
    init="""localStorage.setItem('asobiroom.island.dev.v1.settings',JSON.stringify({quality:0,environment:0}))"""
    step=sys.argv[5]=='step'
    p=t.launch(base+('?lab&still' if step else ''),w=390,h=844,init=init)
    p.on('requestfailed',lambda r:print('failed resource',urlsplit(r.url).path))
    p.evaluate("""()=>{
      window.debugCounts={airmail:0,receipt:0};
      document.addEventListener('asobi:airmail',()=>{debugCounts.airmail++;console.log('flight completed')});
      document.addEventListener('asobi:ledger',()=>debugCounts.receipt++);
    }""")
    p.set_default_timeout(180000)
    def press(cmd):p.locator('[data-cmd="'+cmd+'"]:visible').first.tap()
    p.wait_for_function("document.getElementById('boot')?.hidden&&!!document.querySelector('[data-cmd=menu]')")
    assert p.evaluate('!!window.island')==step
    print('island start')
    press('menu')
    press('postal')
    press('delivery:route')
    press('delivery:start')
    p.locator('[data-dial=eta]').wait_for()
    assert features+'dev-player.js' not in t.visits
    p.keyboard.down('ArrowRight')
    if step:p.evaluate("()=>{for(let i=0;i<25;i++){island.time+=1/60;island.advance(1/60)}island.render(0)}")
    p.wait_for_function("""parseFloat(document.querySelector('[data-dial=p]').getAttribute('transform').split('(')[1])>1""")
    p.keyboard.up('ArrowRight')
    press('delivery:hold')
    t.snap(p,'flight-pause')
    press('delivery:resume')
    print('flight resumed')
    if step:
        p.evaluate("""()=>{
          for(let i=0;i<2400&&island.postal?.page==='flight';i++){
            island.time+=1/60;island.advance(1/60);
          }
          island.render(0);
        }""")
    try:
        p.wait_for_function("window.asobiPlayer?.get()?.starts===1",timeout=20000 if step else 660000)
    finally:
        print('signals',p.evaluate("({...debugCounts,profiles:!!window.asobiPlayer?.festival,count:window.asobiPlayer?.get()?.starts})"),
            [k for k in t.visits if 'features/' in k or 'next/awards' in k])
    assert p.evaluate('debugCounts.receipt===1&&debugCounts.airmail===1')
    m=me(p)
    assert m['safe'] and m['games']['asobi-island']==1
    assert m['xp']==10+25*m['clears']
    assert m['best']['asobi-island.observed']==1
    p.wait_for_timeout(280)
    t.snap(p,'flight-score')
    reopen(t,p)
    assert me(p)==m
    t.safe()
    print('PASS island service, real flight, hold, landing, lazy receipt',m['xp'],m['clears'])
    p.context.close()

if __name__=='__main__':
    with local() as t:
        {'inspect':inspect,'flow':flow,'backup':backup,'full':full,'corrupt':corrupt,'island':island,'step':island}[sys.argv[5]](t)
