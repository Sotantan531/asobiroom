"""Offline sector 04 integration. Usage from the repository root
  SECTOR_MATRIX=1 python3 -B ops/next/sector-04/test-browser.py DEV_REFRESH_JSON DEV_FEATURES_MJS SHOT_DIR
SECTOR_LIVE_ONLY, SECTOR_FALLBACK_ONLY, SECTOR_RUN_ONLY, SECTOR_TOUCH_ONLY and
SECTOR_DESKTOP_ONLY each run one independent part of this test.
"""
from pathlib import Path
import sys
import os
import json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'sector-common'))
from offline import bundle,launch,context,ORIGIN
from playwright.sync_api import sync_playwright,expect

files,assets=bundle(sys.argv[1],sys.argv[2],'sector-04')
core=Path(__file__).resolve().parents[1]/'core/start.js'
files['next/core/start.js']=core.read_text()
path='labs/sector-04/'
files[path+'index.html']=files[path+'index.html'].replace('</head>',
  '<script src="/dev/refresh/next/core/start.js" data-game="sector-04"></script></head>')
standard=dict(files)
shots=Path(sys.argv[3]);shots.mkdir(parents=True,exist_ok=True)
url=ORIGIN+'/dev/refresh/'+path

def patch(name,anchor,repl):
    key=path+name
    assert files[key].count(anchor)==1,anchor
    files[key]=files[key].replace(anchor,repl)

# Freeze the render loop and instrument only this browser context. The
# standalone rules suite performs full unmodified route and puzzle tests.
patch('render.js','    get gl() {','    stats:()=>gpu?.info.render,resources:()=>gpu?.info.memory,\n    get gl() {')
patch('blackout.js','  advance(stamp);','  // fixed clock')
patch('blackout.js','  if (active()) schedule();','  // request only when changed')
patch('blackout.js','function tick(stamp) {',"""
import {hint} from '/dev/refresh/next/sector-04/circuits.js';
import {rooms} from './route.js';
window.fixture={
  state:()=>game,phase:()=>mode,current:()=>game.operator?.current(),
  help:()=>hint(game.operator.current()),
  stats:()=>[stage.gl,stage.stats(),stage.resources()],
  sync(){last=now();},
  step(sec=0){
    while(sec>0){
      const z=Math.min(.18,sec);
      advance(last+z*1000);
      sec-=z;
    }
    stage.invalidate();schedule();
  },
  pose(x,z,yaw,pitch=0){
    game.player.x=x;game.player.z=z;
    game.yaw=yaw;game.pitch=pitch;
    stage.invalidate();schedule();
  },
  room(n){
    const r=game.room=rooms[n-1];
    game.lastRoom=n;game.visited.add(n);
    this.pose(r.left?3.48:11.52,r.z+1.547,Math.PI,-.063);
    this.step(.12);
  },
  blackout(){
    game.room=null;
    this.pose(7.68,9,Math.PI,-.16);
    game.cycle.start=game.time-game.cycle.cut-.13;
    game.tick(1/60);
    game.enemies.forEach((e,i)=>{
      const p={x:6.69+i*.86,z:[14.74,18.21,23,24][i]};
      Object.assign(e,p,{heading:Math.PI,home:p});
    });
    this.step(.082);
  },
  escape(){
    game.room=null;
    this.pose(7.5,110.52,Math.PI);
    this.step(.12);
  },
  catch(){
    this.blackout();
    Object.assign(game.enemies[0],game.player);
    this.step(.05);
  },
  end(){since=now()-1800;stage.invalidate();schedule();}
};
function tick(stamp) {
""")

def trace(*args):
    if os.getenv('SECTOR_TRACE'): print(*args,flush=True)

def primary(browser):
    ctx,p,errors=context(browser,standard,assets,844,488)
    try:
        p.add_init_script("""
           localStorage.setItem('sector04-blackout','{old');
           localStorage.setItem('asobiroom.sector04.escapes.v1','broken');
        """)
        p.goto(url)
        p.click('#settings')
        p.click('#options [type=submit]')
        p.click('#reverse');p.click('#start-shift')
        p.keyboard.press('q');p.keyboard.down('w')
        p.wait_for_function("document.getElementById('here').textContent==='廊下'",timeout=18000)
        p.keyboard.up('w')
        p.keyboard.press('Escape')
        expect(p.locator('asobi-controls dialog')).to_be_visible()
        p.keyboard.press('Escape')
        p.wait_for_function('!AsobiRoom.clock.paused')
        p.wait_for_function("document.getElementById('alert').textContent==='消灯中'",timeout=45000)
        assert p.evaluate("localStorage['sector04-blackout']==='{old'&&localStorage['asobiroom.sector04.escapes.v1']==='broken'")
        assert not errors,errors
        print('PASS real clock, motion, pause and first blackout',flush=True)
    finally: ctx.close()

def routeRun(browser):
    # A complete corridor run using the actual keyboard listeners. No
    # teleport, model edits, actor overrides or blackout-cycle changes.
    ctx,p,errors=context(browser,files,assets,960,600)
    try:
        p.add_init_script("localStorage.setItem('sector04-blackout',JSON.stringify({soft:true}))")
        p.goto(url)
        p.click('#reverse');p.click('#start-shift')
        p.wait_for_function('!document.getElementById("shift-console").open')
        seen=p.evaluate("""async()=>{
          const f=window.fixture,g=f.state(),seen=[];
          const panel=document.getElementById('shift-console');
          const press=(code,type='keydown')=>window.dispatchEvent(new KeyboardEvent(type,{key:code.slice(-1),code,bubbles:true,cancelable:true}));
          const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
          for(let i=1;i<=10;i++){
            const r=g.room;
            if(g.end||r?.index!==i)throw Error('missed '+i+' / '+g.time+' / '+JSON.stringify(g.player));
            seen.push(i);
            if([2,3,5,6,8,9,10].includes(i)){
              press('KeyE');press('KeyE','keyup');
              if(!panel.open)throw Error('missing control panel');
              if(f.current()){
                let n=28;
                while(f.help()&&n-->0){
                  const h=f.help();
                  let target='[data-pin="'+h.index+'"]';
                  if(i===9)target+='[data-jog="'+h.sign+'"]';
                  panel.querySelector(target).click();
                }
                panel.querySelector('[data-check]').click();
                if(g.shift.restored!==i)throw Error('repair failed');
              }
              const closed=new Promise(r=>panel.addEventListener('close',r,{once:true}));
              panel.querySelector(i===10?'[data-transmit]':'.primary').click();
              await closed;
            }
            f.sync();
            if(i>1){
              const old=g.cycle;
              for(let j=0;j<135&&old===g.cycle;j++)f.step(.16);
              if(g.power.dark||g.cycle===old)throw Error('timeout');
            }
            press('KeyW');
            for(let n=0;n<70&&!g.end&&(!g.room||g.room===r);n++){
              if(n%2===0){press('KeyQ');press('KeyQ','keyup');}
              f.step(.125);
            }
            press('KeyW','keyup');
            await frame();
          }
          if(g.end!=='clear'||g.shift.assisted||g.shift.resumed||g.shift.papers!==7||!g.shift.signal)
            throw Error('missed destination');
          f.end();
          return {seen,time:g.time,cuts:g.cuts};
        }""")
        expect(p.locator('#verdict')).to_contain_text('礼拝堂')
        p.wait_for_function("AsobiNext.book().wins===1")
        p.screenshot(path=shots/'sector-04-960-run.png')
        p.click('#movement')
        p.screenshot(path=shots/'sector-04-960-run-trace.png')
        assert seen['seen']==list(range(1,11)) and seen['cuts']>=9
        assert not errors,errors
        print('PASS keyboard walk 01 to exit',seen,flush=True)
    finally:ctx.close()

def matrix(p,phone,w,h,label):
    sizes=[]
    if os.getenv('SECTOR_MATRIX'):
        if phone:
            sizes=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)]
            sizes+=[(b,a) for a,b in sizes]
        else:
            sizes=[(1366,768),(1440,900),(1920,1080)]
    for a,b in sizes+[(w,h)]:
        p.set_viewport_size({'width':a,'height':b})
        issues=p.evaluate("""()=>{
          const inside=document.querySelector('#shift-console[open]');
          const probe=inside||document.getElementById('ward');
          const all=[...probe.querySelectorAll('#title button,#title h1,#title h2,.brief,#difficultyNote,#caution,#operations button,#hud .goal,#hud .light,#stick,#breath,#align,#radio:not(:empty),#result button,section button,.tr-duty strong,.tr-head h2')]
            .filter(a=>a.getClientRects().length&&!a.classList.contains('shortcut'));
          const bad=[];
          if(probe.scrollWidth>probe.clientWidth+2)bad.push(['x-overflow',probe.scrollWidth,probe.clientWidth]);
          for(const [i,a] of all.entries()){
            const r=a.getBoundingClientRect();
            const desc=x=>x.id||x.className||x.textContent.slice(0,18);
            if(r.left<-.5||r.right>innerWidth+.5||a.scrollWidth>a.clientWidth+2||
              (!inside&&!a.closest('#result')&&(r.top<-.5||r.bottom>innerHeight+.5))){
              bad.push(['bounds',desc(a),r.toJSON(),a.scrollWidth,a.clientWidth]);
            }
            for(const el of all.slice(i+1)){
              if(a.contains(el)||el.contains(a))continue;
              const t=el.getBoundingClientRect();
              if((Math.min(t.right,r.right)-Math.max(t.left,r.left))>1.3&&
                 (Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top))>1.3)bad.push(['overlap',desc(a),desc(el)]);
            }
          }
          return bad;
        }""")
        if issues:
            p.screenshot(path=shots/f'sector-04-{a}-{label}-problem.png')
            raise AssertionError((a,b,label,issues[:4]))
    print('PASS',label,len(sizes) or 1,flush=True)

def exercise(browser,w,h,phone,software=False):
    ctx,p,errors=context(browser,files,assets,w,h,phone)
    suffix='cpu' if software else str(w)
    p.set_default_timeout(22000)
    p.add_init_script("""
      if(!sessionStorage.seeded){
        sessionStorage.seeded='yes';
        localStorage.setItem('sector04-blackout','{"sensitivity":140,"extra":73,"soft":true}');
        localStorage.setItem('asobiroom.sector04.escapes.v1','{"normal":{"cleared":2,"attempts":7,"fastest":81,"extra":"keep"},"oldVersion":23}');
      }
    """)
    if software:
        p.add_init_script("""
          const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(t,...a){
            return t==='webgl2'?null:get.call(this,t,...a)
          };
        """)
    def shot(label):
        p.screenshot(path=shots/f'sector-04-{suffix}-{label}.png',timeout=85000)
        trace(label)
    def click(sel):
        (p.tap if phone else p.click)(sel)
    def act(expression):
        return p.evaluate('()=>{const f=fixture,g=f.state(),q=g?.shift;return ('+expression+');}')
    def paint():
        p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    def step(t=.02):
        act('f.step('+str(t)+')')
        paint()
    def at(n):
        act('f.room('+str(n)+')')
        paint()
    def operate():
        if phone:click('#interact')
        else:p.keyboard.press('e')
    def check(label):
        if not software:matrix(p,phone,w,h,label)
    def open_game():
        p.goto(url)
        p.wait_for_function('!document.getElementById("reverse").disabled')
        paint()
    def solve(n):
        assert act('f.current().station')==n
        shot(f'phase{n}')
        check(f'phase{n}')
        if n==3:
            click('#shift-console [data-check]')
            assert act('q.misses')==1
            click('#shift-console [data-pin="0"]')
            click('#shift-console .tr-actions button:nth-child(2)')
        for _ in range(29):
            hint=act('f.help()')
            if hint is None:break
            sel='#shift-console [data-pin="'+str(hint['index'])+'"]'
            if n==9:sel+='[data-jog="'+str(hint['sign'])+'"]'
            click(sel)
        click('#shift-console [data-check]')
        expect(p.locator('#operation-title')).to_contain_text('正常')
        assert act('q.restored')==n
        click('#shift-console .primary');step()
    try:
        open_game();shot('menu')
        assert act('f.stats()[0]') != software
        if not software:
            check('menu')
            assert act("JSON.parse(localStorage['asobiroom.sector.dev.v1.clear.04']).at===null")
            click('#incidents');click('aside[data-sector-research] button')
            click('#settings')
            p.locator('#options [name=quality]').select_option('1')
            shot('quality')
            click('#options [name=left]')
            click('#options [type=submit]')
            p.wait_for_function("JSON.parse(localStorage['sector04-blackout']).quality===1")
            prefs=p.evaluate("JSON.parse(localStorage['sector04-blackout'])")
            assert prefs['extra']==73 and prefs['quality']==1
            click('#settings')
            p.locator('#options [name=quality]').select_option('0')
            click('#options [type=submit]')
            p.wait_for_function("JSON.parse(localStorage['sector04-blackout']).quality===0")
        else:
            click('#settings')
            expect(p.locator('#options [name=quality]')).not_to_be_visible()
            click('#options [type=submit]')
        click('#reverse')
        if not software:
            shot('brief')
            check('brief')
        click('#start-shift')
        step()
        shot('start');check('start')
        if not software:
            click('#align')
            step(.3)
            if phone:
                b=p.locator('#stick').bounding_box()
                touch={'x':b['x']+b['width']*.5,'y':b['y']+b['height']*.22}
                driver=ctx.new_cdp_session(p)
                driver.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[touch]})
                step(.47)
                driver.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else:
                p.keyboard.down('w');step(.47);p.keyboard.up('w')
            assert act('g.player.x')>4.76
            step(.1)
            act('f.pose(7.5,7,Math.PI,-.021)');step();shot('hall')
        act('f.blackout()');paint();shot('watch')
        trace('watch',act('f.stats()'))
        check('watch')
        click('#quiet');step()
        assert act('q.quiet')
        click('#interact');step()
        assert act('q.calls===1&&q.charge===0')
        shot('lure')
        if software:
            at(3)
            operate()
            expect(p.locator('#operation-title')).to_contain_text('受電盤')
            click('#shift-console .tr-cancel')
            assert not errors,errors
            print('PASS same-mesh CPU fallback',flush=True)
            return
        for i in [2,3,5,6,8,9]:
            at(i)
            t=act('g.time')
            operate()
            expect(p.locator('#shift-console')).to_be_visible()
            step(.1)
            assert act('g.time')==t
            if i in [2,5,8]:
                if i==2:shot('paper')
                click('#shift-console .primary')
                step()
            else:
                solve(i)
        assert act('q.done===7&&q.papers===7&&!q.assisted')
        at(10);operate()
        click('#shift-console [data-transmit]')
        step()
        assert act('q.signal')
        act('f.escape()');paint()
        assert act('f.phase()')=='exit'
        act('f.end()');paint()
        expect(p.locator('#verdict')).to_contain_text('礼拝堂')
        shot('result')
        check('result')
        p.wait_for_function('AsobiNext.book().wins===1')
        assert act("!!localStorage['asobiroom.sector.dev.v1.04.chapel']")
        click('#movement');shot('trace')
        click('.tr-tools button:nth-child(2)')
        click('.tr-tools button:first-child')
        p.wait_for_function("document.querySelector('.tr-slider').value>0")
        click('#shift-console .tr-cancel')
        click('#retry');step()
        assert act('!q.done&&!q.papers')
        act('f.catch()');paint()
        assert act('f.phase()')=='scare'
        shot('capture')
        act('f.end()');paint();shot('failure')
        click('#continue-shift');step()
        assert act('q.resumed&&g.room.index===9&&q.done===7')
        act('f.escape()');paint()
        act('f.end()');paint()
        assert act('AsobiNext.book().wins')==1
        click('#back')
        p.reload();p.wait_for_function('!document.getElementById("start").disabled')
        click('#reverse');click('#resume-shift');step()
        assert act('q.resumed&&g.room.index===9')
        act('f.escape()');paint();act('f.end()');paint()
        click('#back');click('#start');step()
        assert act('!q')
        act('f.escape()');paint();act('f.end()');paint()
        expect(p.locator('#verdict')).to_contain_text('脱出成功')
        rec=act("JSON.parse(localStorage['asobiroom.sector04.escapes.v1'])")
        fastest=act("Math.min(81,Math.round(g.time*1000))")
        assert rec['normal']==dict(cleared=3,attempts=8,fastest=fastest,extra='keep',furthest=100),rec
        assert rec['oldVersion']==23
        assert not errors,errors
        print('PASS',suffix,'desktop' if not phone else 'touch','endings, retry, resume, replay, legacy',flush=True)
    except Exception:
        shot('problem')
        print('errors',errors,flush=True)
        print('state',p.evaluate("""()=>{
          const g=window.fixture?.state();
          return [window.fixture?.phase(),g?.room,g?.shift?.done,g?.player,g?.power,g?.end];
        }"""),flush=True)
        raise
    finally:
        ctx.close()

with sync_playwright() as pw:
    browser=launch(pw)
    try:
        parts=['LIVE','RUN','DESKTOP','TOUCH','FALLBACK']
        selected=[key for key in parts if os.getenv('SECTOR_'+key+'_ONLY')] or parts
        if 'LIVE' in selected:primary(browser)
        if 'RUN' in selected:routeRun(browser)
        if 'DESKTOP' in selected:exercise(browser,1366,768,False)
        if 'TOUCH' in selected:exercise(browser,390,844,True)
        if 'FALLBACK' in selected:exercise(browser,716,460,False,True)
    finally:browser.close()
