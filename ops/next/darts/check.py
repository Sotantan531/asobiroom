"""Chromium + isolated preview files. See QA.md for commands and coverage limits."""
from pathlib import Path
import json
import subprocess
import time
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bowling'))
from offline import ROOT, ORIGIN, PREFIX, capture, client, engine, package

GAME='darts'
SIZE=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SIZE.extend([(w,h),(h,w)])

def candidate():
    files,features=package(GAME,False)
    # Use the same script ordering, actual shared client and generated QR
    # implementation as the authenticated DEV build.
    extra=subprocess.check_output(['node','--input-type=module','-e',"""
import {build,inject} from './ops/next/build.mjs';
const html=(await import('node:fs')).readFileSync(0,'utf8');
process.stdout.write(JSON.stringify({...await build({},[]),'darts/index.html':inject(html,'darts')}));
"""],input=files['darts/index.html'].encode(),cwd=ROOT)
    files.update(json.loads(extra))
    return files,features

def ready(p):
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot') && !!document.getElementById('led-DB')")
    p.wait_for_timeout(100)

def choose(p,mode):
    if not p.locator('#flightMode').is_visible():
        p.locator('#clubButton').click()
    p.select_option('#flightMode',mode)

def start(p,mode):
    choose(p,mode)
    p.click('#flightPlay')
    p.wait_for_function("() => !paused() && typeof DartClub !== 'undefined' && DartClub.active()")
    assert p.evaluate("rules.club")==mode

def view(p):
    return p.evaluate("""()=>({
        nav:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
        js:Math.round(performance.memory?.usedJSHeapSize||0),
        decoded:performance.getEntriesByType('resource').reduce((a,e)=>a+e.decodedBodySize,0)})""")

def visible_actions(p,where):
    error=p.evaluate("""where=>[...document.querySelectorAll(where)].filter(x=>x.offsetWidth>0)
      .filter(x=>{const r=x.getBoundingClientRect();
        return x.scrollWidth>x.clientWidth+2||r.left<-.5||r.right>innerWidth+1||r.top<-.5||r.bottom>innerHeight+1})
      .map(x=>[x.id,x.scrollWidth,x.clientWidth,JSON.stringify(x.getBoundingClientRect())])""",where)
    assert not error,error

def layouts(b,a):
    for i,size in enumerate(SIZE):
        w,h=size
        with client(b,GAME,a,size,flat=i not in (1,9)) as p:
            ready(p)
            visible_actions(p,'.gamebuttons button,#turn,#mode')
            choose(p,'club-out')
            p.wait_for_selector('#lounge[data-engine]')
            engine=p.get_attribute('#lounge','data-engine')
            assert engine in ('webgl','canvas')
            assert p.evaluate("document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+1")
            if i in (1,5,6,9):
                capture(p,'darts-lounge-'+str(w))
            p.fill('#flightGoal','169')
            assert p.is_disabled('#flightPlay')
            p.fill('#flightGoal','170')
            assert 'T20 → T20 → DB' in p.inner_text('#flightHint')
            p.click('[data-remain="60"]')
            start(p,'club-out')
            assert 'S20 → D20' in p.inner_text('#out')
            visible_actions(p,'.gamebuttons button,#turn,#mode,#logOpen')
            if i in (1,5,6,9):
                capture(p,'darts-range-'+str(w))
            start(p,'club-clock')
            assert len(p.locator('.led.checkout').all())==4
            visible_actions(p,'.gamebuttons button,#turn,#mode,#logOpen')
            if i in (1,5,6,9):
                capture(p,'darts-clock-'+str(w))
            print('layout',size,engine,flush=True)

# Deterministic launch instrumentation for the flight, trajectory replay and
# scoring boundaries. No hook ships in the browser client. Other cases exercise
# unmodified touch and keyboard event handlers.
AIM="""([number,multiplier])=>{
  const [x,y]=number===25?[0,0]:polar([0,134,162,98][multiplier],rad*nums.indexOf(number));
  const start=hold({x,y:y+61}),s=.229;
  const v=[(x-start[0])/s,(y-start[1])/s-gravity*s/2,(depth-start[2])/s];
  for(let i=0;i<2;i++){
    const endpoint=DartClub.aerodynamic(start,v,false).last.pos;
    v[1]+=(y-endpoint[1])/s;
  }
  launch(start,v,s,false);
}"""
COUNT_FILL="""()=>{for(let i=0;!over&&i<48;i++) {
  if(busy){if(!finishPause())throw Error('turn stalled');}
  else play(...polar(134,0));
}return DartClub.outcome()}"""
def shoot(p,n,m):
    old=p.evaluate("impacts.length")
    p.evaluate(AIM,[n,m])
    p.wait_for_function("old=>!flight && impacts.length===old+1",arg=old)
    return p.evaluate("impacts.at(-1).h.key")

def replay(p,w):
    p.get_by_role('button',name='3Dリプレイ').click()
    p.wait_for_selector('#flightFilm[data-engine]')
    p.wait_for_function("!document.getElementById('flightToggle').disabled")
    print('replay',w,p.get_attribute('#flightFilm','data-engine'),flush=True)
    p.click('#flightCamera')
    p.locator('#flightScrub').evaluate("e=>{e.value=830;e.dispatchEvent(new Event('input'));}")
    capture(p,'darts-film-'+str(w))
    p.click('#flightCamera')
    p.select_option('#flightSpeed','1')
    p.click('#flightToggle')
    p.wait_for_function("document.getElementById('flightScrub').value==='1000'")
    if w==390:
        p.click('#movieSave')
        p.wait_for_selector('[data-next-modal] video')
        p.wait_for_function("""document.querySelector('[data-next-modal]').shadowRoot.querySelector('video').videoWidth>0""")
        assert p.locator('[data-next-modal] video').evaluate("v=>[v.videoWidth,v.videoHeight,v.muted]")==[720,1280,True]
        capture(p,'darts-vertical-'+str(w))
        p.locator('[data-next-modal] .close').click()
    p.click('#movieBack')

def checkout(b,a):
    for size in ((1440,900),(390,844),(320,568)):
        w,h=size
        with client(b,GAME,a,size,flat=w==320) as p:
            ready(p)
            print('after loading',w,view(p),flush=True)
            assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/stage.js'))")
            choose(p,'club-out')
            p.wait_for_selector('#lounge[data-engine]')
            p.locator('summary').filter(has_text='操作・音声').click()
            p.locator('#flightLeft').check()
            start(p,'club-out')
            p.locator('#stage').focus()
            p.keyboard.down('Space');p.wait_for_timeout(190)
            capture(p,'darts-hand-left-'+str(w))
            p.keyboard.up('Space')
            p.wait_for_function("impacts.length===1&&!!impacts[0].shot")
            first=p.evaluate("impacts[0].shot")
            assert first['speed']>0 and first['seconds']>.15
            while p.evaluate("round===1"):
                p.evaluate("busy?finishPause():play(230,0)")
            assert p.evaluate('scores[0]===60')
            assert shoot(p,20,1)=='O20'
            assert shoot(p,20,2)=='D20'
            p.evaluate('finishPause()')
            assert p.evaluate("scores[0]===60 && round===3")
            # Trigger 3 more legal checkouts through the real scoring path.
            p.evaluate("""()=>{for(let i=0;i<3;i++) {
                play(...polar(134,0));play(...polar(162,0));finishPause();
            }}""")
            p.wait_for_selector('#nextGame')
            summary=p.evaluate("DartClub.outcome()")
            assert 4<=summary['payload']['score']<=5
            assert p.evaluate("!localStorage.getItem('fl-pending')")
            p.wait_for_function('AsobiNext.book().n===1')
            capture(p,'darts-score-'+str(w))
            p.locator('.dart-details summary').click()
            p.locator('.dart-report ol').scroll_into_view_if_needed()
            assert 'フィニッシュ率' in p.inner_text('.dart-report')
            capture(p,'darts-stats-'+str(w))
            replay(p,w)
            p.get_by_role('button',name='挑戦状を送る').click()
            invite=p.locator('[data-next-modal] input[readonly]').input_value()
            assert invite.startswith(ORIGIN+PREFIX+'darts/#ch=')
            p.goto(invite)
            p.reload()
            ready(p)
            assert p.locator('#flightMode').input_value()=='club-out'
            assert str(summary['payload']['score']) in p.inner_text('#flightChallenge')
            assert p.locator('#flightLeft').is_checked()
            assert p.evaluate('AsobiNext.book().n')==1
            print('checkout, replay, challenge, reload',size,flush=True)

def other_modes(b,a):
    with client(b,GAME,a,(1366,768),flat=True) as p:
        ready(p)
        start(p,'club-clock')
        outcome=p.evaluate("""()=>{for(const n of [...Array.from({length:20},(_,i)=>i+1),25]){
          if(n===25)play(0,0);else play(...polar(130,rad*nums.indexOf(n)));
          if(busy)finishPause();
        }return DartClub.outcome()}""")
        assert outcome['payload']['score']==36 and outcome['payload']['won']
        assert p.locator('.finalHead').get_by_text('一周達成！').count()==1
        p.click('#nextGame')
        outcome=p.evaluate(COUNT_FILL)
        assert outcome['payload']['score']==0 and not outcome['payload']['won']
        p.get_by_role('button',name='クラブ競技',exact=True).click()
        start(p,'club-double')
        rotation=p.evaluate("""()=>Array.from({length:4},()=>{
          const name=$('turn').textContent;
          for(let i=0;i<3;i++)play(220,0);
          finishPause();return name;
        })""")
        assert [x.split()[0] for x in rotation]==['A1','B1','A2','B2'],rotation
        start(p,'club-cr')
        assert p.is_visible('#marks') and p.evaluate('cricket()')
        p.evaluate('play(...polar(98,0))')
        assert p.evaluate('marks[0][20]===3')
        for n in [701,501,301]:
            choose(p,'club-'+str(n))
            p.select_option('#flightTier','6')
            p.click('#flightPlay')
            assert p.evaluate('scores[0]')==n and p.evaluate("effectiveLevel()") == 6
        p.evaluate('()=>{for(let i=0;i<3;i++)play(188,0);finishPause();}')
        p.wait_for_function('impacts.some(h=>h.p===1)')
        assert p.evaluate("player===1")
        p.click('#clubButton');p.wait_for_selector('#flightMode')
        before=p.evaluate("impacts.length")
        p.wait_for_timeout(900)
        assert p.evaluate("impacts.length")==before
        start(p,'club-count')
        assert p.evaluate("DartClub.weight()===20")
        assert shoot(p,25,2)=='DB'
        shoot(p,25,2)
        contacts=p.evaluate("impacts.at(-1).shot.contacts")
        assert len(contacts)>=1,contacts
        assert p.evaluate("Math.hypot(impacts[0].x-impacts[1].x,impacts[0].y-impacts[1].y)>0")
        print('contacts',contacts,flush=True)
        outcome=p.evaluate(COUNT_FILL)
        assert 490<=outcome['payload']['score']<=540,outcome
        previous=p.evaluate("AsobiNext.book().n")
        p.wait_for_function("AsobiNext.book().n===3")
        p.get_by_role('button',name='クラブ競技',exact=True).click()
        assert '1 試合' in p.inner_text('.dart-details summary >> nth=0')
        p.get_by_text('クラブ記録',exact=False).click()
        assert 'Rt.' in p.inner_text('.dart-details >> nth=0')
        capture(p,'darts-career')
        p.click('#flightBack')
        p.get_by_role('button',name='設定変更').click()
        p.select_option('#category','01')
        p.select_option('#gm','501')
        p.click('#start')
        assert p.evaluate('!DartClub.active() && scores[0]===501')
        p.evaluate("swipeFlight(hold({x:0,y:80}),0,-1)")
        assert p.evaluate("!flight.path")
        p.wait_for_function('impacts.length===1')
        print('clock completed + failed, rotation, CPU, cricket, collision, legacy switch PASS',flush=True)

def keyboard_cache(b,a):
    with client(b,GAME,a,(1440,900)) as p:
        ready(p)
        p.locator('#stage').focus()
        p.keyboard.down('Space')
        p.wait_for_function('!!charging?.art')
        assert p.evaluate("charging.art.canvas.width*charging.art.canvas.height<=1500000")
        p.keyboard.press('ArrowLeft')
        p.wait_for_function('charging.art?.px===-9')
        p.keyboard.press('Escape')
        p.keyboard.up('Space')
        assert p.evaluate('!charging && !flight && !impacts.length')
        print('held keyboard bitmap invalidation and cancellation PASS',flush=True)

def damaged(b,a):
    key='asobiroom.dev.darts.profile.v1'
    for stored in ['{broken','{"v":2}']:
        with client(b,GAME,a,(320,568),flat=True,init=f"localStorage.setItem('{key}','{stored}');") as p:
            ready(p)
            choose(p,'club-count')
            assert p.locator('.dart-setup [role=alert]').is_visible()
            start(p,'club-count')
            p.evaluate(COUNT_FILL)
            assert p.evaluate(f"localStorage.getItem('{key}')")==stored
    print('damaged/newer profile preserved',flush=True)

def lessons(b,a):
    for hash,goal in [('#study-60',60),('#study-21',21),('#study-double',40)]:
        with client(b,GAME,a,(390,844),flat=True,query=hash) as p:
            ready(p)
            assert p.locator('#flightMode').input_value()=='club-out'
            assert p.locator('#flightGoal').input_value()==str(goal)
            assert p.locator('#flightOut').input_value()=='double'
            assert p.evaluate('impacts.length===0 && !countedDartsMatch && paused()')
            assert p.get_attribute('.flight-guide','href')=='/dev/platform/features/guides/darts/index.html'
            if goal==21:capture(p,'darts-lesson-21')
            p.click('#flightPlay')
            assert p.evaluate('scores[0]')==goal
            assert 'D' in p.inner_text('#out')
            p.click('#clubButton')
            p.click('.flight-guide')
            p.wait_for_url(ORIGIN+'/dev/platform/features/guides/darts/index.html',wait_until='domcontentloaded')
            assert p.locator('h1').count()>=1
    print('study deep links PASS',flush=True)

def touch(b,a):
    with client(b,GAME,a,(390,844),reduced=False) as p:
        ready(p)
        p.tap('#clubButton');p.select_option('#flightMode','club-count')
        p.wait_for_selector('#lounge[data-engine]')
        p.tap('#flightPlay')
        p.wait_for_timeout(120)
        cdp=p.context.new_cdp_session(p)
        r=p.locator('#stage').bounding_box()
        x=r['x']+r['width']/2;y=r['y']+r['height']/2
        t=time.time()-.075
        p.evaluate('''()=>{
            globalThis.timing=[];
            for(const event of ['pointerdown','pointerup','pointercancel','pointermove'])
              rig().addEventListener(event,e=>timing.push([e.type,e.timeStamp,e.clientY,gesture?.samples.length,$('swipeHint').textContent]));
        }''')
        def point(kind,offset,n=None):
            pts=[] if n is None else [{'x':x,'y':y+n,'id':1}]
            cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts,'timestamp':t+offset})
        point('touchStart',0,147)
        point('touchMove',.02,111)
        point('touchMove',.051,55)
        point('touchEnd',.064)
        print('CDP',p.evaluate('timing'),flush=True)
        p.wait_for_function('impacts.length===1',timeout=5000)
        assert p.evaluate("impacts[0].shot.speed>0")
        p.set_viewport_size({'width':844,'height':390})
        p.wait_for_timeout(220)
        assert p.evaluate('impacts.length===1 && !gesture')
        capture(p,'darts-rotation')
        print('CDP touch, rotation PASS',flush=True)

if __name__=='__main__':
    assets=candidate()
    args=set(sys.argv[4:])
    with engine() as browser:
        if not args or 'before' in args:
            original=package(GAME,True)
            for size in ((1440,900),(390,844),(320,568)):
                with client(browser,GAME,original,size) as page:
                    ready(page)
                    print('before loading',size[0],view(page),flush=True)
                    capture(page,'darts-before-'+str(size[0]))
        for test in (keyboard_cache,lessons,checkout,other_modes,touch,damaged,layouts):
            if not args or test.__name__ in args:
                test(browser,assets)
