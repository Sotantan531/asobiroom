"""Browser QA for the Sector 11 interface and sound, no app origin or network.
Use python3 with Playwright and CHROMIUM set to a local browser. The harness
supplies the documented simulation contract, never a score/network backend.
"""
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit
import os
import re
import sys

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
ORIGIN = 'http://localhost/'
URL = ORIGIN + 'sector-11/'
SIZES = [(667,375),(812,375),(844,390),(852,393),(932,430),(1024,768),
         (1366,768),(1920,1080),(2560,1440),(1672,941),(390,844),(320,568),(667,300),(812,291),(1024,600),(600,1024)]
ERRORS = []

def route_local(route):
    request = route.request
    relative = urlsplit(request.url).path.lstrip('/')
    path = (ROOT / relative).resolve()
    if request.url.startswith(ORIGIN) and path.is_relative_to(ROOT):
        if relative == 'sector-11/':
            html = (path/'index.html').read_text()
            # Keep the real shared mixer and clock, silence unrelated portal scripts.
            html = re.sub(r'<script\b(?![^>]*\bgame\.js)[^>]*>.*?</script>', '', html, flags=re.S)
            html = html.replace('</head>', '<script src="../asobi-runtime.js" data-game="sector-11"></script></head>')
            route.fulfill(body=html, content_type='text/html')
            return
        if relative == 'sector-11/game.js':
            route.fulfill(path=HERE/'fixture.js',content_type='text/javascript')
            return
        if path.is_file():
            route.fulfill(path=path)
            return
    ERRORS.append('Blocked request ' + request.url)
    route.abort()


def new_page(browser, touch=False, js=''):
    p = browser.new_page(viewport=dict(width=844,height=390) if touch else dict(width=1366,height=768),
                         has_touch=touch,is_mobile=touch,device_scale_factor=1)
    p.set_default_timeout(5500)
    p.set_default_navigation_timeout(25000)
    p.on('pageerror',lambda e: ERRORS.append(str(e)))
    p.on('console',lambda m: ERRORS.append(m.text) if m.type in ['warning','error'] else None)
    p.route('**/*',route_local)
    p.add_init_script('''window.audioContexts=[];
    const RealContext=window.AudioContext;
    window.AudioContext=class extends RealContext {
      constructor(...args) { super(...args); window.audioContexts.push(this); }
    };''' + js)
    p.goto(URL)
    p.wait_for_function("window.test && document.body.dataset.phase==='menu'")
    p.evaluate("document.fonts.ready.then(()=>true)")
    return p


def layout(browser):
    p = new_page(browser,touch=True,js='window.AudioContext=undefined')
    # A consistent non-black diagnostic backdrop is used for CSS inspection.
    p.evaluate("document.getElementById('world').style.background='#192535'")
    for w,h in SIZES:
        p.set_viewport_size(dict(width=w,height=h))
        # Check without insets and with a landscape camera island/home bar.
        pad = (44,21,0) if 800 <= w <= 940 and h <= 450 else (0,0,0)
        if w<h and w<=430: pad = (0,34,47)
        p.evaluate("""([x,b,t])=>{
          const style=document.documentElement.style;
          style.setProperty('--left',x+'px');
          style.setProperty('--right',x+'px');
          style.setProperty('--bottom',b+'px');
          style.setProperty('--top',t+'px');
          test.show('menu');
        }""",pad)
        metrics = p.evaluate("""() => {
          const box = selector => {
            let r=document.querySelector(selector).getBoundingClientRect();
            return [r.x,r.y,r.width,r.height];
          };
          let issues=[];
          const bounds=(el, name) => {
            const r=el.getBoundingClientRect();
            if(r.width<1 || r.x < -1 || r.y < -1 || r.bottom>innerHeight+1 || r.right>innerWidth+1)
              issues.push([name, 'bounds',...box(name)]);
            // The round controls intentionally reach 7px beyond their edge.
            const allowance = el.matches('.round,#stick') ? 7 : name==='#dot' ? 5 : 1;
            if(el.scrollWidth>el.clientWidth+allowance) issues.push([name,'overflow',el.scrollWidth-el.clientWidth]);
          }
          for (const name of ['#start','#guide','#difficulty','#settings','#records','#leave','#sound','#menu']) {
            bounds(document.querySelector(name),name);
          }
          if(menu.scrollHeight>menu.clientHeight+2) issues.push(['title scroll',menu.scrollHeight-menu.clientHeight]);
          const overlaps = (a,b) => {
            const [x,y,w,h]=box(a),[X,Y,W,H]=box(b);
            if(x<X+W && X<x+w && y<Y+H && Y<y+h) issues.push([a,b,'overlap']);
          };
          overlaps('#sound','#start');
          overlaps('.notice','#leave');
          if(document.getElementById('quietCaptions').offsetWidth){
            bounds(document.getElementById('quietCaptions'),'#quietCaptions');
            for(const id of ['#sound','#wordmark','#start','.notice','#leave'])overlaps('#quietCaptions',id);
          }
          test.show('play',test.expose());
          test.set({found:2});
          test.ux.prefs.captionMode='on';
          test.ux.prefs.chart='always';
          test.set({time:test.expose().time+.1});
          const hero=test.expose().player;
          test.event('stoneFoot',{x:hero.x+3,y:hero.y+3.45,z:hero.z+3,id:0,material:'stone'});
          test.event('escape',{});
          bounds(document.getElementById('stoneSound'),'#stoneSound');
          for(const el of ['#stamina','#use','#stick','#run','#message','#miniature','#pause','#objective','#dot'])overlaps('#stoneSound',el);
          for(const name of ['#objective','#stick','#stamina','#dot','#pause','#run','#use']) {
            bounds(document.querySelector(name),name);
          }
          for(const pair of [['#stick','#stamina'],['#run','#use'],['#dot','#use'],['#objective','#pause']]) overlaps(...pair);
          const anchors=['#stick','#run','#use','#pause','#stamina','#dot'].map(box);
          test.finish(true);
          // Keep the maximum first-clear reward line in every viewport.
          const badge = document.getElementById('awarded');
          window.earned ??= badge.cloneNode(true);
          badge.replaceChildren(...window.earned.cloneNode(true).children);
          for(const name of ['#retry','#return','#share','#end']) bounds(document.querySelector(name),name);
          if(end.scrollHeight > end.clientHeight+3) issues.push(['result scroll',end.scrollHeight-end.clientHeight]);
          return {anchors,issues};
        }""")
        print('layout',w,h,'insets',pad,'issues',metrics['issues'],flush=True)
        if metrics['issues']: ERRORS.append((w,h,metrics['issues']))
        if (w,h)==(1672,941):
            expected=[[40,631,192,192],[1528,624,94,94],[1433,711,94,94],[1598,19,52,52],[31,878,249,15],[833,467.5,6,6]]
            for a,b in zip(metrics['anchors'],expected):
                assert max(abs(x-y) for x,y in zip(a,b))<1.25,(a,b)
    p.close()


def coaching(browser):
    p = new_page(browser)
    checks = p.evaluate("""()=>{
      const s=test.expose(), first=s.hunters[0];
      const log=[];
      const check=props=>{
        test.set(props);
        const q=document.querySelector('#message');
        log.push(q.classList.contains('active') ? q.textContent : null);
      };
      test.show('play');
      Object.assign(first,{room:'nave',z:2,visible:true});
      check({time:5});
      first.visible=false;
      check({time:6,level:'easy'});
      first.visible=true;
      check({time:7,focus:{label:'扉を開ける',available:true}});
      first.z=12;
      check({time:8,focus:null});
      first.z=2;
      check({time:9});
      test.show('paused');
      test.show('play');
      check({time:9.6});
      check({time:12.2});
      test.show('menu');
      test.show('play');
      check({time:5});
      return log;
    }""")
    assert checks==[None]*4+['石像を見たまま、横へ逃げる']*2+[None,None],checks
    p.close()
    p = new_page(browser, touch=True)
    script = """()=>{
      const s=test.expose(), a=s.hunters[0], p=s.player;
      const out=[];
      test.show('play');
      Object.assign(a,{room:'nave',z:-8.2,x:1.32,visible:true});
      const check=(time,z,yaw=0,x=0)=>{
        Object.assign(p,{z,yaw,x});
        test.set({time});
        const q=document.querySelector('#message');
        out.push(q.classList.contains('active') ? q.textContent : null);
      };
      check(4,10);
      check(5,8,Math.PI);
      check(6,7,0,2.1);
      check(7,2.65);
      a.visible=false;
      check(8,6);
      test.show('paused'); test.show('play');
      a.visible=true;
      check(9,6);
      check(12.2,7);
      return out;
    }"""
    assert p.evaluate(script)==[None]*5+['石像を見たまま、横の通路へ',None]
    p.reload()
    p.wait_for_function('()=>window.test!==undefined')
    assert p.evaluate(script)==[None]*7
    p.close()
    print('EASY and first NORMAL crossing tip, visibility, heading, prompt, pause and revisit passed',flush=True)


def desktop(browser):
    p = new_page(browser)
    q=p.locator
    def phase(name):
        p.wait_for_function("phase=>document.body.dataset.phase===phase",arg=name)
    def keys():
        return p.evaluate("test.ux.input")
    p.keyboard.press('ArrowDown')
    assert p.evaluate('document.activeElement.id')=='start'
    q('#difficulty').click()
    assert q('[data-level=nightmare]').is_disabled()
    q('[data-level=easy]').click()
    assert p.evaluate('test.ux.prefs.level')=='easy'
    q('#difficulty').click()
    q('[data-level=normal]').click()
    q('#guide').click()
    assert q('#manual').is_visible()
    p.keyboard.press('Escape')
    q('#settings').click()
    q('input[name=invert]').check()
    q('select[name=bob]').select_option('0')
    q('[data-pane=picturePrefs]').click()
    q('select[name=quality]').select_option('low')
    q('#brightness').press('Home')
    q('[data-pane=audioPrefs]').click()
    mode=q('[name=captionMode]')
    assert mode.input_value()=='auto'
    assert p.evaluate('test.ux.prefs.captions') is False
    p.evaluate("AsobiRoom.setVolume('muted',true)")
    assert p.evaluate('test.ux.prefs.captions') is True
    p.evaluate("AsobiRoom.setVolume('muted',false)")
    assert p.evaluate('test.ux.prefs.captions') is False
    q('#volume').press('Home')
    assert p.evaluate('test.ux.prefs.captions') is True
    mode.select_option('off')
    assert p.evaluate('test.ux.prefs.captions') is False
    q('#volume').press('End')
    mode.select_option('on')
    assert p.evaluate('test.ux.prefs.captions') is True
    q('#volume').press('Home')
    assert not p.evaluate('test.ux.prefs.sound')
    q('[name=sound]').check()
    assert p.evaluate('test.ux.prefs.volume')==60
    q('#options [data-close]').click()
    p.evaluate("AsobiRoom.setVolume('muted',true)")
    q('#sound').click()
    assert q('#restoreMix').is_visible()
    q('#restoreMix').click()
    assert not p.evaluate('AsobiRoom.levels.muted')
    q('#options [data-close]').click()
    p.reload()
    p.wait_for_function('!!window.test')
    saved = p.evaluate('test.ux.prefs')
    assert saved['captionMode']=='on' and p.evaluate('test.ux.prefs.captions') is True
    assert (saved['invert'], saved['bob'], saved['quality'], saved['brightness'])==(True,0,'low',.8),saved
    q('#start').click()
    phase('intro')
    assert not q('#skip').is_visible()
    p.keyboard.press('Enter')
    phase('intro')
    p.evaluate("test.play()")
    phase('play')
    assert not q('#run').is_visible() and not q('#stick').is_visible()
    p.wait_for_function("audioContexts[0]?.state==='running'")
    p.keyboard.down('w')
    p.keyboard.down('d')
    assert keys()['keys']=={'KeyW':True,'KeyD':True}
    p.keyboard.up('w')
    p.keyboard.up('d')
    p.keyboard.press('Shift')
    p.evaluate("test.set({focus:{type:'door',id:'north',available:true,label:'扉を開ける'}})")
    p.keyboard.press('e')
    p.keyboard.down('s')
    p.keyboard.press('e')
    p.keyboard.up('s')
    p.keyboard.press('e',delay=470)
    p.evaluate("test.set({focus:{type:'dial',id:'seal',available:true,label:'石盤を回す'}})")
    p.keyboard.down('e')
    assert keys()['use']
    p.keyboard.up('e')
    assert not keys()['use']
    emitted = p.evaluate("test.events.filter(e=>Array.isArray(e))")
    assert emitted[-5:]==[['run',False],['use',False],['pull',False],['peek',True],['use',True]],emitted
    p.evaluate("test.set({focus:null})")
    p.mouse.click(442,130)
    p.wait_for_function("document.pointerLockElement?.id==='hud'")
    p.mouse.move(521,180,steps=5)
    p.wait_for_function("test.events.some(e=>e[0]==='look')")
    p.evaluate("document.exitPointerLock()")
    phase('paused')
    q('#resume').click()
    # Mouse drag when locked-pointer support is missing.
    p.evaluate('document.querySelector("#hud").requestPointerLock=undefined')
    p.mouse.move(600,330)
    p.mouse.down()
    p.mouse.move(640,340)
    p.mouse.up()
    moves = p.evaluate("test.events.filter(e=>e[0]==='look')")
    assert moves[-1][1:]==[40,10], moves
    p.keyboard.down('w')
    p.keyboard.press('Escape')
    phase('paused')
    p.keyboard.up('w')
    assert keys()==dict(x=0,y=0,keys={},use=False,direct=False),keys()
    p.wait_for_function("audioContexts[0]?.state==='suspended'")
    q('#pauseSettings').click()
    p.keyboard.press('Escape')
    phase('paused')
    q('#abandon').click()
    q('#continue').click()
    p.keyboard.press('Escape')
    phase('play')
    p.wait_for_function("audioContexts[0]?.state==='running'")
    p.evaluate("test.event('record',test.expose().sites[0]); test.expose().touched=true; test.finish(false)")
    phase('end')
    assert q('#end').get_attribute('class')=='loss'
    assert '触れて' in q('#epilogue').inner_text()
    assert not q('#share').is_visible()
    q('#retry').click()
    phase('intro')
    q('#skip').click()
    phase('play')
    p.evaluate('test.finish(true)')
    phase('end')
    assert 'NIGHTMARE' in q('#awarded').inner_text()
    assert '触れて' not in q('#epilogue').inner_text()
    assert '一度きり' not in q('#awarded').inner_text()
    p.evaluate("""Object.defineProperty(navigator,'share',{value:async(data)=>{window.sharedData=data;}})""")
    q('#share').click()
    data=p.evaluate('window.sharedData')
    assert list(data)==['text'] and '05:22.6' in data['text'] and 'http' not in data['text']
    assert not p.evaluate("test.events.some(e=>e[0]==='ranks')")
    q('#end .rankingLink').click()
    p.wait_for_function('document.getElementById("boardRows").rows.length===2')
    assert len(q('#boardRows img').all())==0
    assert q('#boardRows td').nth(1).inner_text()=='<img onerror=invalid>'
    q('#boardLevel').select_option('easy')
    p.wait_for_function("document.getElementById('refreshBoard').hidden===false")
    q('#boardLevel').select_option('hard')
    # The DEV response now distinguishes an empty period from offline storage.
    p.wait_for_function("document.getElementById('boardStatus').textContent==='この期間の脱出記録はありません。'")
    assert q('#refreshBoard').is_hidden() and q('#boardRows tr').count()==0
    q('#ranking [data-close]').click()
    q('#return').click()
    q('#records').click()
    assert [c.inner_text() for c in q('#bestList tr').nth(1).locator('td').all()]==['NORMAL','2','1','05:22.6']
    q('[data-pane=notes]').click()
    q('#notes summary').click()
    assert q('#notes details p').is_visible()
    q('[data-pane=honours]').click()
    assert len(q('#honours .earned').all())==5
    q('#archive [data-close]').click()
    q('#difficulty').click()
    q('[data-level=nightmare]').click()
    assert p.evaluate('test.ux.prefs.level')=='nightmare'
    q('#leave').click()
    assert p.evaluate("test.events.includes('leave')")
    p.evaluate("test.ux.dispose()")
    p.wait_for_function("audioContexts[0]?.state==='closed'")
    print("desktop settings, input, controls, audio state, archive, isolated ranking and share passed",flush=True)
    p.close()


def storage(browser):
    p = new_page(browser,js="""window.AudioContext=undefined;
       localStorage.setItem('asobiroom.sector11.settings.v1', '{"level":"nightmare","volume":333,"bob":-1}');
       localStorage.setItem('asobiroom.sector11.archive.v1', 'unreadable');
    """)
    assert p.evaluate('test.ux.prefs.level')=='normal'
    assert p.evaluate('test.ux.prefs.volume')==80
    p.evaluate('test.play(); test.finish(true)')
    assert p.evaluate("localStorage.getItem('asobiroom.sector11.archive.v1')")=='unreadable'
    p.locator('#return').click()
    p.locator('#records').click()
    assert p.locator('#archive .storageWarning').is_visible()
    p.close()
    p = new_page(browser,js="window.AudioContext=undefined;Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}})")
    p.evaluate('test.play(); test.finish(true)')
    assert p.locator('#end').is_visible()
    print('invalid settings, corrupt data and private browsing passed',flush=True)
    p.close()


def touch(browser):
    p = new_page(browser,touch=True,js='window.AudioContext=undefined')
    p.locator('#start').tap()
    p.evaluate("test.play();test.set({focus:{id:'a',type:'record',available:true,label:'手記を読む'}})")
    cdp = p.context.new_cdp_session(p)
    def center(id):
        r = p.locator('#'+id).bounding_box()
        return [round(r['x'] + r['width']/2), round(r['y'] + r['height']/2)]
    stick,run,use = [center(id) for id in ['stick','run','use']]
    def touches(kind,*pairs):
        points=[dict(id=i+1,x=pos[0],y=pos[1]) for i,pos in enumerate(pairs)]
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
    touches('Start',stick)
    touches('Start',stick,[430,181])
    touches('Start',stick,[430,181],run)
    touches('Start',stick,[430,181],run,use)
    touches('Move',[stick[0],stick[1]-27],[472,211],run,use)
    p.wait_for_function("test.events.some(e=>e[0]==='look')")
    snapshot = p.evaluate('({input:test.ux.input,events:test.events})')
    assert snapshot['input']['y']>.8 and snapshot['input']['use'],snapshot
    assert ['run',False] in snapshot['events'] and ['use',True] in snapshot['events'],snapshot
    touches('End')
    p.wait_for_function('!test.ux.input.use && !test.ux.input.y')
    p.evaluate('test.events.length=0')
    touches('Start',run)
    touches('Move',[run[0]-35,run[1]+25])
    touches('End')
    p.wait_for_function("test.events.some(e=>e[0]==='look')")
    assert p.evaluate("test.events.some(e=>e[0]==='run')")
    # Dash must work as either the second or the third simultaneous finger.
    # A dedicated look finger takes priority over incidental motion on dash.
    p.evaluate("test.events.length=0")
    touches('Start',stick)
    touches('Start',stick,run)
    touches('Start',stick,run,[401,147])
    touches('Move',[stick[0],stick[1]+29],[run[0]-18,run[1]-11],[746,166])
    p.wait_for_function("test.events.some(e=>e[0]==='look')")
    sweep=p.evaluate("test.events.filter(e=>e[0]==='look')")
    assert 3.09 < sum(e[1] for e in sweep)*.004 < 3.22, sweep
    assert abs(sum(e[2] for e in sweep))*.002 < .035, sweep
    assert p.evaluate('test.ux.input.direct && test.ux.input.y<-.8')
    touches('End')
    p.wait_for_function('!test.ux.input.y')
    assert p.evaluate('test.ux.input.direct')  # No inertial step on lift.
    finished=p.evaluate("test.events.filter(e=>e[0]==='look')")
    assert abs(sum(e[1] for e in finished)-sum(e[1] for e in sweep)) < 1.5, finished
    # Watch the balcony, then pan along its rail without lifting the
    # finger. Horizontal travel must not pull the gaze back to eye level.
    p.evaluate("test.events.length=0")
    touches('Start',[399,251])
    path=[[399,147],[464,147],[744,147],[410,147],[399,147],[399,251]]
    for i,point in enumerate(path):
        touches('Move',point)
        p.wait_for_function("n=>test.events.filter(e=>e[0]==='look').length>=n",arg=i+1)
    touches('End')
    pan=p.evaluate("test.events.filter(e=>e[0]==='look')")
    assert abs(pan[0][2]*.002)>.23,pan
    assert all(abs(e[2])<.001 for e in pan[1:5]),pan
    assert 3.09 < sum(e[1] for e in pan[:3])*.004 < 3.22,pan
    assert abs(sum(e[1] for e in pan[:4])-11)<.5,pan
    assert abs(sum(e[1] for e in pan))+abs(sum(e[2] for e in pan))<.001,pan
    p.evaluate("test.set({focus:{type:'door',id:'west',available:true,label:'扉を開ける'}})")
    p.locator('#use').tap()
    assert p.evaluate("test.events.some(e=>e[0]==='use')")
    touches('Start',use)
    p.wait_for_function("test.events.some(e=>e[0]==='peek')")
    touches('End')
    p.locator('#pause').tap()
    assert p.locator('#pauseMenu').is_visible()
    p.locator('#resume').tap()
    touches('Start',stick)
    touches('Move',[stick[0]+25,stick[1]])
    touches('Cancel')
    p.wait_for_function('!test.ux.input.x && !test.ux.input.y')
    # Use the same displacement in both directions, with one move event
    # and with an intermediate sample. The relative turn is width based.
    for width,height in SIZES[:9]:
        p.set_viewport_size({'width':width,'height':height})
        p.wait_for_function('w=>innerWidth===w',arg=width)
        p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        for sign,steps in [(-1,1),(1,2)]:
            p.evaluate('test.events.length=0')
            y=round(.41*height)
            x=round((.50-sign*.205)*width)
            touches('Start',[x,y])
            for i in range(steps):
                touches('Move',[x+sign*.41*width*(i+1)/steps,y])
            touches('End')
            p.wait_for_function("test.events.some(e=>e[0]==='look')")
            turn=p.evaluate("test.events.filter(e=>e[0]==='look')")
            assert abs(sum(e[1] for e in turn)*sign*.004-3.141593)<.012,(width,turn)
            assert sum(abs(e[2]) for e in turn)<.001,(width,turn)
    print('touch simultaneous stick, look, dash, action, peek, cancellation, balcony pan and 18 half turns passed',flush=True)
    p.close()


def acoustics(browser):
    p = new_page(browser)
    report = p.evaluate("""async () => {
      const t=await import('/ops/sector-11/experience/acoustics-test.js');
      return await t.inspect();
    }""")
    print('OfflineAudioContext',report,flush=True)
    p.close()


def simulation(browser):
    p = new_page(browser)
    p.evaluate("""async () => {
      const t=await import('/ops/sector-11/experience/simulation-test.js');
      t.run();
    }""")
    p.locator('#start').click()
    p.keyboard.down('w')
    p.keyboard.press('Shift')
    start = p.evaluate('simulated.advance(90)')
    assert start['dash']==1 and start['fast'],start
    p.keyboard.press('m')
    assert p.locator('#atlas').is_visible()
    assert p.evaluate('!simulated.ux.input.keys.KeyW')
    p.keyboard.press('m')
    assert p.locator('#hud').is_visible()
    assert p.evaluate('simulated.advance(0).time')==start['time']
    p.keyboard.up('w')
    p.keyboard.press('Escape')
    assert p.locator('#pauseMenu').is_visible()
    p.locator('#resume').click()
    p.keyboard.down('w')
    long = p.evaluate('simulated.advance(510)')
    p.keyboard.up('w')
    assert not long['fast']
    for event in ('dash','step','area','stoneFoot','recharged'):
        assert event in long['events'],(event,long)
    p.keyboard.down('ArrowRight')
    p.evaluate('simulated.advance(99)')
    p.keyboard.up('ArrowRight')
    finish = p.evaluate('simulated.advance(2300)')
    assert finish['outcome']=='caught',finish
    assert p.locator('#end.loss').is_visible()
    p.keyboard.press('m')
    assert p.locator('#atlas[open]').is_visible()
    assert p.locator('#compassLabel').inner_text()=='終点'
    assert p.locator('#mapClue').inner_text()=='石像を見たまま、横や後ろへ逃げよう。'
    p.keyboard.press('Escape')
    assert p.locator('#end.loss').is_visible() and p.locator('#hud').is_hidden()
    p.locator('#retry').click()
    retry = p.evaluate('simulated.advance(1)')
    assert retry['dash']==0 and retry['time']<.1,retry
    p.evaluate('simulated.ux.dispose()')
    print('live simulation, keyboard, pause, caught, retry',finish,flush=True)
    p.close()


def events(browser):
    # Stress room transitions, the 44.1 kHz + blocked worker fallback and
    # event handling in browsers with a running Web Audio context.
    p = new_page(browser,js="""
      window.Worker=undefined;
      const BaseContext = window.AudioContext;
      window.AudioContext=class extends BaseContext {
        constructor(options) { super({...options,sampleRate:44100}) }
      };
    """)
    p.locator('#start').click()
    p.wait_for_function("audioContexts[0]?.state==='running'")
    p.evaluate("""() => {
      const s=test.expose();
      const at={x:2,y:1,z:12};
      for(const kind of ['hinge','impact','chain','quiet','stone']) test.event(kind,at);
      test.play();
      for(const kind of ['door','unlock','slam','gate','key','gear','lever','locked','secret','altar','dial','bell','shard']) {
        test.event(kind,{...at,action:'peek',bars:6,style:'exit'});
      }
      test.set({found:5});
      test.event('shard',at);
      for(const kind of ['thunder','rain','drip','creak','chain','pebble','book','page','dust','tremor','wind','candle','bell','machine','curtain','chandelier']) {
        test.event('ambient',{...at,kind});
      }
      for(const room of ['choir','cells','reading','court','tower','ossuary','procession','nave']) {
        s.player.room=room;
        test.set({time:s.time+.05});
      }
      for(const material of ['wood','stone','wet','carpet','stairs']) {
        s.player.material=material;
        test.event('step',s.player);
        for(const h of s.hunters) {
          Object.assign(h,{material,speed:2.4,frozen:false});
          test.event('stoneFoot',h);
        }
        test.set({fast:true,stamina:.3,time:s.time+.15});
      }
      for(const h of s.hunters) {
        Object.assign(h,{speed:0,frozen:true});
        test.event('freeze',h);
      }
      test.event('escape',at);
      test.set({time:s.time+3,escape:true});
      test.show('escape');
      test.event('exitDoor',at);
      test.event('stone',null);
      test.finish(true);
    }""")
    p.wait_for_function("audioContexts[0].state==='suspended'")
    assert p.evaluate('audioContexts[0].sampleRate')==44100
    p.evaluate("""() => {
      for (let i=0;i<8;i++){
        document.getElementById('retry').click();
        test.play();
        test.finish(i%2===0);
      }
    }""")
    p.wait_for_function("audioContexts[0].state==='suspended'")
    assert p.evaluate('audioContexts.length')==1
    p.evaluate("test.ux.dispose()")
    p.wait_for_function("audioContexts[0].state==='closed'")
    print('44.1 kHz worker fallback, room transitions, all foley events and 8 retries passed',flush=True)
    p.close()


if __name__=='__main__':
    digest = sha256()
    for directory in ('audio','interface'):
        for path in sorted((ROOT/'sector-11'/directory).iterdir()):
            if path.is_file():
                digest.update(path.relative_to(ROOT).as_posix().encode()+b'\0'+path.read_bytes()+b'\0')
    print('Audio and UI SHA-256',digest.hexdigest()[:16],flush=True)
    with sync_playwright() as pp:
        b=pp.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
        print('Chromium',b.version,flush=True)
        for case in [layout,coaching,desktop,storage,touch,acoustics,simulation,events]:
            if len(sys.argv)==1 or case.__name__ in sys.argv[1:]:
                case(b)
        b.close()
    assert not ERRORS, ERRORS
