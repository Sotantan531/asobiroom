"""Offline campaign integration with controlled time, actual input and rendering.
python3 -B ops/next/sector-02/test-browser.py REFRESH.json FEATURES.mjs SHOTS
SECTOR_MATRIX=1 performs all viewport checks. No game probe enters DEV assets.
"""
from pathlib import Path
import os
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'sector-common'))
from offline import ORIGIN,bundle,launch,context
from playwright.sync_api import sync_playwright,expect

files,assets=bundle(sys.argv[1],sys.argv[2],'sector-02')
untouched=dict(files)
shots=Path(sys.argv[3]);shots.mkdir(parents=True,exist_ok=True)
def sub(key,anchor,out):
    assert files[key].count(anchor)==1
    files[key]=files[key].replace(anchor,out)
sub('sector-02/game.js','  clock = timeline(game, () => pause());',"""
  clock = {advance(){},start(){}};
window.__game=game;
window.__advance=seconds=>{
  for(let k=0;k<Math.round(300*seconds);k++)game.update(1/300);
  paintNeeded=true;request();
};
window.__finish=()=>{
  while(s.phase==='play'){
    if(s.look)game.look(0);
    s.lockCooldown=0;
    game.action(s.target);
  }
  window.__advance(5.8);
};
""")
def exercise(browser,w,h,phone):
    ctx,page,errors=context(browser,files,assets,w,h,phone)
    def shot(label):
        if os.getenv('SECTOR_TRACE'): print(label,flush=True)
        page.screenshot(path=shots/f'sector-02-{w}-{label}.png',timeout=60000)
    def click(sel):
        (page.tap if phone else page.click)(sel,timeout=10000)
    def check(sel):
        expect(page.locator(sel)).to_be_visible(timeout=6000)
    def step(t):
        page.evaluate('(t)=>window.__advance(t)',t)
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    def state(expr):
        return page.evaluate('()=>{const s=window.__game.state;return ('+expr+');}')
    def matrix(label):
        sizes=[]
        if os.getenv('SECTOR_MATRIX'):
            sizes=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)] if phone else [(1366,768),(1440,900),(1920,1080)]
            if phone: sizes+=[(h,w) for w,h in sizes]
        for width,height in sizes+[(w,h)]:
            page.set_viewport_size({'width':width,'height':height})
            result=page.evaluate("""()=>{
              const visible=el=>el.getClientRects().length && !el.closest('details:not([open])');
              const all=[...document.querySelectorAll('#duty-rack,#status .actions,#centralProgress,#duty-links button,#menu #start,#night-order button,#controls button')].filter(visible);
              const bad=all.filter(a=>{
                const r=a.getBoundingClientRect();
                return r.left<-.5 || r.right>innerWidth+.5 ||
                  a.scrollWidth>a.clientWidth+2 || (!a.closest('dialog,#menu')&&(r.top<-.5||r.bottom>innerHeight+.5));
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
            localStorage.setItem('sector02-records-v3','{"normal":{"clears":2,"best":42,"extra":12}}');
            localStorage.setItem('sector02-settings-v1','{"reduce":true,"volume":15,"extra":7}');
          }
          window.__panners=[];
          const original=AudioContext.prototype.createPanner;
          AudioContext.prototype.createPanner=function(){
            const p=original.call(this);window.__panners.push(p);return p;
          };
        """)
        page.goto(ORIGIN+'/dev/refresh/sector-02/')
        page.wait_for_function('!document.querySelector("#start").disabled',timeout=12000)
        shot('manor')
        matrix('manor')
        assert page.evaluate("JSON.parse(localStorage['asobiroom.sector.dev.v1.clear.02']).at===null")
        click('#duty-archive')
        check('aside[data-sector-research] dialog')
        click('aside[data-sector-research] button')
        click('#duty-select')
        check('#night-order')
        shot('selector')
        matrix('selector')
        assert page.locator('.night-pages button:disabled').count()==4
        click('.night-assist input')
        click('.night-sample summary')
        for b in page.locator('.night-sample button').all():
            (b.tap if phone else b.click)()
        assert page.evaluate('window.__panners.filter(p=>p.panningModel==="HRTF").length')>=6
        assert page.evaluate("JSON.parse(localStorage['sector02-settings-v1']).extra") == 7
        click('#night-begin')
        step(.7)
        check('body[data-duty="1"] #duty-rack')
        check('#duty-waves span:not(:empty)')
        shot('dial')
        matrix('dial')
        left=state('s.enemies[0].side===-1')
        if phone:
            click('#lookLeft' if left else '#lookRight')
            click('#duty-camera')
        else:
            page.keyboard.press('a' if left else 'd')
            page.keyboard.press('c')
        step(.49)
        check('body[data-power=cctv]')
        assert state('s.duty.photos===1')
        shot('camera')
        if not phone: page.keyboard.press('f')
        else: click('#action')
        step(.02)
        assert state('s.duty.repels===1 && !s.duty.monitor')
        if not phone:
            page.keyboard.down('r')
            step(.46)
            assert state('s.charging')
            page.keyboard.up('r')
            page.keyboard.press('Escape')
            check('#terminal[open]')
            page.keyboard.press('Escape')
            assert state("s.phase==='play'")
        page.evaluate('window.__finish()')
        check('#terminal[open]')
        shot('first')
        click('#confirm')
        step(4.2)
        assert state('s.duty.night===2')
        left=state('s.enemies[1].side===-1')
        click('#lookLeft' if left else '#lookRight')
        click('#duty-camera')
        step(.5)
        assert state('s.duty.photos===2')
        shot('mask')
        click('#lookRight' if left else '#lookLeft')
        click('#duty-camera')
        step(.5)
        assert state('s.duty.photos===3')
        assert page.evaluate("!!localStorage['asobiroom.sector.dev.v1.02.receiver']")
        page.evaluate('window.__finish()')
        click('#confirm')
        assert state('s.duty.night===3')
        # Wait for the first real outage. Give the two actors additional
        # approach time here so this probe isolates grid restoration.
        page.evaluate("""()=>{
          const s=window.__game.state;
          for(const e of s.enemies)e.remaining=21;
          for(let i=0;i<220 && !s.duty.fault;i++)window.__advance(.05);
        }""")
        step(.05)
        check('body[data-power=blackout]')
        shot('outage')
        if phone: click('#duty-backup')
        else: page.keyboard.press('b')
        step(.05)
        assert state('!s.duty.reserve && !s.duty.fault')
        page.evaluate("""()=>{
          const e=window.__game.state.enemies[1];
          e.stage=4;e.remaining=.08;
        }""")
        step(.21)
        check('body[data-phase=scare]')
        shot('mask-close')
        step(1.24)
        check('#terminal[open]')
        click('.duty-log summary')
        shot('timeline')
        click('#confirm')
        assert state('s.duty.night===3 && s.duty.reserve')
        page.keyboard.press('Escape')
        click('#back')
        check('#menu')
        page.reload()
        page.wait_for_function('!document.querySelector("#start").disabled',timeout=15000)
        assert page.evaluate("localStorage['sector02-records-v3']")=='{"normal":{"clears":2,"best":42,"extra":12}}'
        click('#duty-select')
        assert page.locator('.night-pages button:disabled').count()==2
        click('.night-header button')
        click('#settings')
        click('[name=headphones]')
        click('#options .primary')
        before=page.evaluate('window.__panners.length')
        click('#start')
        assert state('!s.duty && s.enemies.length===1')
        step(1.91)
        assert page.evaluate('window.__panners.length')>before
        page.keyboard.press('Escape')
        click('#back')
        check('#menu')
        assert not errors,errors
        print('PASS',w,h,'phone',phone,flush=True)
    except Exception:
        shot('failure')
        print('errors',errors,flush=True)
        raise
    finally:
        ctx.close()

def realtime(browser):
    ctx,page,errors=context(browser,untouched,assets,1280,720)
    try:
        page.goto(ORIGIN+'/dev/refresh/sector-02/')
        page.click('#duty-select')
        page.click('#night-begin')
        page.wait_for_selector('#duty-rack')
        page.keyboard.press('a')
        page.keyboard.press('c')
        page.wait_for_selector('body[data-power=cctv]',timeout=9000)
        page.wait_for_function('document.getElementById("timer").textContent!=="00:00"',timeout=12000)
        page.keyboard.press('Escape')
        page.wait_for_selector('#terminal[open]')
        page.click('#back')
        page.wait_for_selector('#menu')
        assert not errors,errors
        print('PASS uninstrumented real time',flush=True)
    finally:
        ctx.close()

with sync_playwright() as pw:
    browser=launch(pw)
    try:
        if not os.getenv('SECTOR_TOUCH_ONLY'):realtime(browser)
        if not os.getenv('SECTOR_TOUCH_ONLY'):exercise(browser,1366,768,False)
        if not os.getenv('SECTOR_DESKTOP_ONLY'):exercise(browser,390,844,True)
    finally:
        browser.close()
