"""Offline Chromium integration for 隔離区画03. No game test hooks ship.
python3 -B ops/next/sector-03/test-browser.py REFRESH.json FEATURES.mjs COMMON03.json PLAY.webp SHOTS
SECTOR_MATRIX=1 checks all viewport sizes. Probe positions are deliberate
fixtures. Full normal-input routes are exercised separately in test.mjs.
"""
from pathlib import Path
import json
import os
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'sector-common'))
from offline import ORIGIN,bundle,launch,context
from playwright.sync_api import sync_playwright,expect

files,assets=bundle(sys.argv[1],sys.argv[2],'sector-03')
files.update({'sector-03/'+name:body for name,body in json.loads(Path(sys.argv[3]).read_text()).items()})
shots=Path(sys.argv[5]);shots.mkdir(parents=True,exist_ok=True)
unmodified=dict(files)
def change(path,anchor,replacement):
    assert files[path].count(anchor)==1
    files[path]=files[path].replace(anchor,replacement)
path='sector-03/game.js'
change(path,'  const dt=last==null?0:clamp((now-last)/1000,0,.5);','  if(!dirty)return;const dt=0;')
change(path,'function boot(){',"""
window.__s=s;
window.__g=game;
window.__step=(n=0)=>{
  while(n>0){game.update(Math.min(n,.1),input.poll());n-=.1;}
  dirty=true;
};
window.__aim=(x,z,bx,bz,pitch=-.04)=>{
  s.player={x,z,yaw:Math.atan2(bx-x,z-bz),pitch};
  window.__step(.025);
};
window.__locate=(i,kind)=>{
  const b=s.shift.badges[i],p=shops[b.shop].panel,a=kind==='switch'?p:b;
  const z=a.z+(a.z<0?1.28:-1.28);
  window.__aim(a.x,z,a.x,a.z,a===p?-.21:-.26);
};
window.__render=()=>renderer.renderer.info.render;
window.__allocated=()=>({...renderer.renderer.info.memory});
function boot(){
""")

def exercise(browser,w,h,phone):
    ctx,page,errors=context(browser,files,assets,w,h,phone)
    ctx.route('**/sector-03/covers/play.webp',lambda r:r.fulfill(path=Path(sys.argv[4]).resolve()))
    def shot(label):
        page.screenshot(path=shots/f'sector-03-{w}-{label}.png',timeout=90000)
        if os.getenv('SECTOR_TRACE'): print(label,flush=True)
    def click(sel):
        (page.tap if phone else page.click)(sel,timeout=16000)
    def check(sel):
        expect(page.locator(sel)).to_be_visible(timeout=12000)
    def wait():
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    def step(t=.02):
        page.evaluate('(t)=>window.__step(t)',t);wait()
    def state(expr):
        return page.evaluate('()=>{const s=window.__s,q=s.shift,p=s.player;return ('+expr+');}')
    def aim(*args):
        page.evaluate('(v)=>window.__aim(...v)',args);wait()
    def use():
        if phone:click('#use')
        else:page.keyboard.press('e')
        step()
    def matrix(label):
        sizes=[]
        if os.getenv('SECTOR_MATRIX'):
            sizes=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)] if phone else [(1366,768),(1440,900),(1920,1080)]
            if phone:sizes+=[(h,w) for w,h in sizes]
        for width,height in sizes+[(w,h)]:
            page.set_viewport_size({'width':width,'height':height})
            result=page.evaluate("""()=>{
              const visible=el=>el.getClientRects().length;
              const all=[...document.querySelectorAll('#late-shift button,#start,#menu .pair button,#journal,#directory,.mission,#stick,.actions button,#late-order button,#terminal button')].filter(visible);
              const bad=all.filter(a=>{
                const r=a.getBoundingClientRect();
                return r.left<-.5||r.right>innerWidth+.5||a.scrollWidth>a.clientWidth+3||
                 (!a.closest('dialog,#menu')&&(r.top<-.5||r.bottom>innerHeight+.5));
              });
              const pairs=[];
              all.forEach((a,i)=>{
                const r=a.getBoundingClientRect();
                for(const b of all.slice(i+1)){
                  if(a.closest('dialog')!==b.closest('dialog'))continue;
                  const t=b.getBoundingClientRect();
                  if(Math.min(t.right,r.right)-Math.max(t.left,r.left)>2 && Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>2)
                    pairs.push([a.id||a.className,b.id||b.className]);
                }
              });
              return [bad.map(a=>[a.id,a.textContent.slice(0,15),a.getBoundingClientRect().toJSON()]),pairs];
            }""")
            assert not any(result),(label,width,height,result)
        print('PASS',label,len(sizes) or 1,flush=True)
    try:
        page.add_init_script("""
          if(!sessionStorage.seeded){
            sessionStorage.seeded='1';
            localStorage.setItem('asobi.sector-03.v1','{"level":"normal","best":{"hard":57,"future":987},"other":32,"reduce":true}');
            localStorage.setItem('asobi.sector-03.log.v1','255');
          }
        """)
        page.goto(ORIGIN+'/dev/sector-03/')
        page.wait_for_function('!document.querySelector("#start").disabled',timeout=19000)
        shot('menu')
        matrix('menu')
        assert page.evaluate("JSON.parse(localStorage['asobiroom.sector.dev.v1.clear.03']).at===null")
        click('#read-case')
        check('aside[data-sector-research] dialog')
        click('aside[data-sector-research] button')
        click('[data-level=easy]')
        click('#play-late');check('#late-order')
        expect(page.locator('#late-order .primary')).to_have_text('勤務を始める')
        shot('order')
        matrix('order')
        click('#late-order .primary');step()
        shot('floor')
        matrix('floor')
        click('#directory');check('#floorPlan');shot('map')
        assert '未回収' in page.locator('#late-ledger').inner_text()
        click('#floorPlan .primary')
        if not phone:
            page.keyboard.down('w');step(.32);page.keyboard.up('w')
            assert state('p.z<13.5')
        else:
            rect=page.locator('#stick').bounding_box()
            driver=ctx.new_cdp_session(page)
            touch={'x':rect['x']+rect['width']*.5,'y':rect['y']+rect['height']*.21}
            driver.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[touch]})
            step(.37)
            driver.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            assert state('p.z<13.6')
        for i in range(3):
            for kind in ['take','switch']:
                page.evaluate('(p)=>window.__locate(...p)',[i,kind]);wait()
                if kind=='take':
                    if i==0:shot('ticket')
                    assert state('window.__g.target()')==i+9
                use()
        assert state('s.count===3 && q.badges.every(b=>b.picked)')
        aim(0,-13.49,0,-15)
        use()
        step(1.17)
        assert state('q.upper')
        shot('studio')
        print('render',page.evaluate('window.__render()'),flush=True)
        page.keyboard.press('Escape')
        assert '録音再生' in page.locator('#report').inner_text()
        click('#confirm');step()
        click('#directory');check('#floorPlan');shot('reel-map')
        click('#floorPlan .primary')
        aim(-3.17,-.57,-6.19,.2)
        shot('mirror')
        aim(4.79,1.58,5.92,1.46,-.24)
        click('#lamp');step()
        shot('employee')
        use()
        assert state('q.employee')
        click('#lamp')
        order=state('q.order')
        points=[(-4.61,-3.97,-6.15,-3.97),(0,-5.48,0,-7.09),(4.64,-3.98,6.23,-3.97)]
        aim(*points[order[1]],-.17);shot('reel');use()
        assert state('q.mistakes===1 && q.queue.length===0')
        for index in order:
            step(.47);aim(*points[index],-.17);use()
        assert state('q.queue.length===3')
        shot('recovered')
        aim(3.63,2.49,3.63,3.93,-.23)
        shot('booth');use();assert state("q.choice==='voice'")
        aim(0,5.75,0,7.45)
        use()
        step(1.26)
        shot('lift')
        step(1.43)
        shot('arrival')
        if not phone:
            for branch in ['voice','erase']:
                page.evaluate('(b)=>{const q=window.__s.shift;q.choice=b;q.rescued=false;}',branch)
                step();shot(branch)
            page.evaluate('()=>{const q=window.__s.shift;q.choice="voice";q.rescued=true;}')
        step(3.5)
        check('#terminal[open]');shot('result')
        assert '十年' in page.locator('#result').inner_text()
        assert page.evaluate("!!localStorage['asobiroom.sector.dev.v1.03.mother']")
        click('#confirm');step()
        assert state('!!q && !q.upper && s.count===0')
        page.keyboard.press('Escape');click('#back')
        check('#menu')
        click('#start');step()
        assert state('!q')
        page.evaluate('window.__aim(0,10,1.45,10,-.12)')
        use()
        assert state('s.count===1')
        page.keyboard.press('Escape');click('#back')
        check('#menu')
        page.reload()
        page.wait_for_function('!document.querySelector("#start").disabled',timeout=19000)
        stored=page.evaluate("JSON.parse(localStorage['asobi.sector-03.v1'])")
        assert stored['other']==32 and stored['best']=={'future':987,'hard':57}
        assert page.evaluate("localStorage['asobi.sector-03.log.v1']")=='255'
        assert not errors,errors
        print('PASS',w,h,'phone',phone,flush=True)
    except Exception:
        shot('failure')
        print('errors',errors,'state',page.evaluate("""()=>{const s=window.__s;return [s?.phase,s?.player,s?.shift?.badges,s?.shift?.order,s?.shift?.queue]}"""),flush=True)
        raise
    finally:
        ctx.close()

def live(browser):
    ctx,page,errors=context(browser,unmodified,assets,720,456,False)
    ctx.route('**/sector-03/covers/play.webp',lambda r:r.fulfill(path=Path(sys.argv[4]).resolve()))
    try:
        calls=[]
        page.on('request',lambda req:calls.append(req.url) if req.url.endswith('/sector-03/booth.js') else None)
        page.add_init_script("""
          localStorage.setItem('asobi.sector-03.v1','{broken');
          localStorage.setItem('asobi.sector-03.log.v1','NaN');
        """)
        page.goto(ORIGIN+'/dev/sector-03/')
        page.click('[data-level=easy]')
        assert not calls,calls
        page.click('#play-late')
        page.click('#late-order .primary')
        assert len(calls)==1,calls
        page.keyboard.down('w')
        page.wait_for_function('parseInt(document.getElementById("timer").textContent.slice(-2),10)>0',timeout=26000)
        page.keyboard.up('w')
        page.keyboard.press('Escape')
        page.click('#back')
        expect(page.locator('#menu')).to_be_visible()
        assert page.evaluate("localStorage['asobi.sector-03.v1']")=='{broken'
        assert page.evaluate("localStorage['asobi.sector-03.log.v1']")=='NaN'
        assert not errors,errors
        print('PASS real clock, malformed saves',flush=True)
    finally:
        ctx.close()

def offline_studio(browser):
    ctx,page,errors=context(browser,files,assets,390,844,True)
    ctx.route('**/sector-03/covers/play.webp',lambda r:r.fulfill(path=Path(sys.argv[4]).resolve()))
    ctx.route('**/sector-03/booth.js',lambda r:r.abort('failed'))
    try:
        page.goto(ORIGIN+'/dev/sector-03/')
        page.tap('#play-late')
        expect(page.locator('#late-order .primary')).to_have_text('再読み込み')
        assert page.evaluate('__s.phase==="menu"')
        page.tap('#late-order .late-close')
        page.tap('#start')
        assert page.evaluate('__s.phase==="play" && !__s.shift')
        page.keyboard.press('Escape')
        page.tap('#back')
        assert not [e for e in errors if not (isinstance(e,str) and 'ERR_FAILED' in e)],errors
        print('PASS touch, missing studio module, classic fallback',flush=True)
    finally:
        ctx.close()

def exits(browser):
    wired=dict(files)
    wired['next/core/start.js']=(Path(__file__).resolve().parents[1]/'core/start.js').read_text()
    wired['sector-03/index.html']=wired['sector-03/index.html'].replace('</head>',
      '<script src="/dev/refresh/next/core/start.js" data-game="sector-03"></script></head>')
    ctx,page,errors=context(browser,wired,assets,724,472)
    ctx.route('**/sector-03/covers/play.webp',lambda r:r.fulfill(path=Path(sys.argv[4]).resolve()))
    def render(seconds):
        page.evaluate('(t)=>{window.__step(t);return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))}',seconds)
    try:
        page.add_init_script("""
            localStorage.setItem('asobi.sector-03.v1','{"level":"hard","reduce":false,"quality":"low"}');
            localStorage.setItem('asobi.sector-03.log.v1','255');
        """)
        page.goto(ORIGIN+'/dev/sector-03/')
        page.wait_for_function('!document.querySelector("#start").disabled',timeout=25000)
        render(0)
        print('before',page.evaluate('__allocated()'),flush=True)
        # The floor and title upload some shared assets on first use.
        # Compare successive runs of the same route after all exits loaded.
        prior=None
        for i,ending in enumerate(['caught','voice','erase','mother','usual','voice','voice']):
            page.click('#play-late')
            page.click('#late-order .primary')
            render(.1)
            if ending=='usual':
                page.evaluate("""()=>{
                    const s=window.__s;
                    s.off=255;s.count=8;s.opening=0;
                    s.player={x:0,z:13.82,yaw:Math.PI,pitch:0};
                    if(!window.__g.use())throw Error('Could not leave');
                }""")
            else:
                page.evaluate("""(ending)=>{
                    const s=window.__s,q=s.shift,g=window.__g;
                    for(const b of q.badges){b.picked=true;s.off|=1<<b.shop;}
                    s.count=3;
                    s.player={x:0,z:-13.66,yaw:0,pitch:0};
                    if(!g.use())throw Error('Could not enter');
                    window.__step(1.63);
                    if(ending==='caught'){
                        Object.assign(q.echo,{wake:true,x:0,z:s.player.z-.68,delay:0});
                    }else{
                        q.queue=q.order.slice();
                        q.employee=ending==='mother';
                        q.choice=q.employee?'voice':ending;
                        if(!g.use())throw Error('Could not leave');
                    }
                }""",ending)
            render(.35 if i==0 else 2.53)
            page.screenshot(path=shots/f'sector-03-final-{ending}.png')
            render(5)
            expect(page.locator('#terminal')).to_be_visible()
            page.wait_for_function('(i)=>AsobiNext.book().wins===i',arg=i)
            print(ending,page.locator('#result').inner_text(),page.evaluate('__allocated()'),flush=True)
            if i:
                assert page.evaluate('(k)=>!!localStorage["asobiroom.sector.dev.v1.03."+k]',ending)
            else:
                assert page.locator('#result').inner_text()=='放送途絶'
                assert page.evaluate('AsobiNext.book().n===0')
            page.click('#back');render(0)
            after=page.evaluate('__allocated()')
            print('after',after,flush=True)
            if i==6:
                assert after==prior,(prior,after)
            prior=after
        book=page.evaluate('AsobiNext.book()')
        assert sorted(book['best'])==['broadcast-hard','shutter-hard']
        assert not errors,errors
        print('PASS four exits + capture, allocations, shared records',flush=True)
    finally:
        ctx.close()

with sync_playwright() as pw:
    browser=launch(pw)
    try:
        if os.getenv('SECTOR_WARM_ONLY'):
            live(browser)
            offline_studio(browser)
        elif os.getenv('SECTOR_EXITS_ONLY'):
            exits(browser)
        elif not os.getenv('SECTOR_TOUCH_ONLY'):
            live(browser)
            exercise(browser,1366,768,False)
            exits(browser)
        if not any(os.getenv('SECTOR_'+flag+'_ONLY') for flag in ('DESKTOP','EXITS','WARM')):
            exercise(browser,390,844,True)
            offline_studio(browser)
    finally:
        browser.close()
