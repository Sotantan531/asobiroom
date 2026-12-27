"""Offline sector 01 integration, keyboard/touch, game events and screenshots.
python3 -B ops/next/sector-01/test-browser.py REFRESH.json FEATURES.mjs SHOTS
By default test two interactive contexts. Set SECTOR_MATRIX=1 for the full list
of viewport bounds checks. All game probes exist only in intercepted responses.
"""
from pathlib import Path
import os
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'sector-common'))
from offline import ORIGIN, bundle, launch, context
from playwright.sync_api import sync_playwright,expect

files,assets=bundle(sys.argv[1],sys.argv[2],'sector-01')
shots=Path(sys.argv[3]);shots.mkdir(parents=True,exist_ok=True)
def patch(path,marker,code):
    assert files[path].count(marker)==1,marker
    files[path]=files[path].replace(marker,code+marker)

# Frame advancement on software WebGL is deterministic. Actor positions in
# result probes are deliberate fixtures, never counted as a natural clear.
patch('sector-01/game.js','  game = simulation.g;',"""
  window.__garden=simulation;
  window.__exitGarden=()=>{
    for (const s of game.switches) s.on=true;
    game.found=game.switches.length;game.clock=103;
    game.outcome='escape';event('finish','escape',game);
    mode('end');modal.show('escape',game,record);
  };
""")
patch('next/sector-01/pump.js','    input=bindInput',"""
    window.__shift=sim;
    window.__readRadio=()=>field?.refresh(true);
    window.__drawAt=t=>view.draw(g,t);
    window.__step=(steps,draw=false)=>{
      for(let i=0;i<steps && active;i++)sim.step(input.read());
      refresh(); if(draw)view.draw(g,g.time*1000);
    };
    window.__tele=(name)=>{
      const o=g.objects.find(o=>o.kind===name||o.tag===name);
      g.player.x=Math.round(o.x/3.3)*3.3;
      g.player.z=Math.round(o.z/3.3)*3.3;
      g.player.yaw=Math.atan2(o.x-g.player.x,g.player.z-o.z);
      window.__step(11);
    };
""")
patch('next/sector-01/pump.js','      raf=0;\n      if(!active||signal.aborted) return;', '      raf=0; return;\n')
patch('next/sector-01/plant.js','    renderer.render(scene,camera);','')
files['next/sector-01/plant.js']=files['next/sector-01/plant.js'].replace('    renderer.render(scene,camera);',
    '    renderer.render(scene,camera);window.__gpu=renderer.info.render;')

def exercise(browser,w,h,phone):
    ctx,page,errors=context(browser,files,assets,w,h,phone)
    def shot(label):
        page.screenshot(path=shots/f'sector-01-{w}-{label}.png',timeout=90000)
    def click(sel):
        if os.getenv('SECTOR_TRACE'):
            print('CLICK',sel,page.evaluate("""()=>{
              let g=window.__shift?.g; return {at:g?.time,pending:g?.pending?.tag,activeView:!document.querySelector('.overlay'),use:document.querySelector('[data-cmd=use]')?.textContent}
            }"""),flush=True)
        (page.tap if phone else page.click)(sel,timeout=23000)
    def visible(selector):
        expect(page.locator(selector)).to_be_visible(timeout=90000)
    def probe(label):
        result=page.evaluate("""()=>{
          const all = [...document.querySelectorAll('#menu .chapter-links button,#start,#pump-room button,#pump-room .pad,#pump-room select')];
          const bad = all.filter(a=>a.getClientRects().length).filter(a=>{
            const r=a.getBoundingClientRect();
            return r.left<-.5 || r.right>innerWidth+.5 || r.top<-.5 || a.scrollWidth>a.clientWidth+2 ||
                   (!a.closest('.overlay,.intro') && r.bottom>innerHeight+.5);
          });
          return bad.map(a=>[a.className,a.id,a.textContent.slice(0,15),a.getBoundingClientRect().toJSON()]);
        }""")
        assert not result,(label,result)
    def matrix(label):
        if not os.getenv('SECTOR_MATRIX'):
            return
        sizes=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)] if phone else [(1366,768),(1440,900),(1920,1080)]
        if phone: sizes+=[(h,w) for w,h in sizes]
        for width,height in sizes+[(w,h)]:
            page.set_viewport_size({'width':width,'height':height})
            probe((label,width,height))
        print('PASS viewport bounds',label,sizes,flush=True)
    try:
        page.add_init_script("""
          if (!sessionStorage.seeded) {
            sessionStorage.seeded='1';
            localStorage.setItem('asobiroom.sector01.bestSeconds.normal','83');
            localStorage.setItem('sector09-controls',JSON.stringify({futureKey:'preserve',sensitivity:105}));
          }
        """)
        page.goto(ORIGIN+'/dev/refresh/sector-01/')
        visible('body[data-state=menu]')
        page.wait_for_function('!document.querySelector("#start").disabled')
        shot('garden')
        probe('garden')
        matrix('garden')
        click('#sector-archive')
        visible('aside[data-sector-research] dialog')
        click('aside[data-sector-research] button')
        if not phone:
            click('#settings')
            page.check('[name=steps]')
            click('#options .primary')
            assert page.evaluate("JSON.parse(localStorage['sector09-controls']).futureKey")=='preserve'
            click('#start')
            visible('body[data-state=play]')
            page.evaluate("""()=>{
              const g=__garden.g;Object.assign(g.p,{x:g.cylinder.x,z:g.cylinder.z});
              __garden.update({keys:{},x:0,y:0},1.65);
              if(!g.cylinder.on)throw Error('pickup failed');
              __exitGarden();
            }""")
            visible('#film-tools')
            click('#rerun')
            visible('#route-film output')
            shot('route')
            click('#route-film button')
            click('#after-plant')
        else:
            click('#to-plant')
        visible('[data-start]')
        shot('intro')
        probe('intro')
        matrix('intro')
        page.select_option('[name=operation]','time')
        if phone: page.select_option('[name=pair]','pair')
        click('[data-start]')
        page.wait_for_function('typeof __step==="function" && !document.querySelector(".overlay")')
        shot('corridor')
        probe('play')
        print('WebGL',w,page.evaluate('window.__gpu'),flush=True)
        matrix('play')
        if os.getenv('SECTOR_MATRIX'): page.evaluate('__step(1,true)')
        if phone:
            pad=page.locator('.pad').bounding_box()
            cdp=ctx.new_cdp_session(page)
            point={'x':pad['x']+pad['width']/2,'y':pad['y']+pad['height']*.18,'id':1}
            look={'x':w*.7,'y':h*.4,'id':2}
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[point]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[point,look]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[point,{**look,'x':w*.6}]})
            page.evaluate('__step(23)')
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            assert abs(page.evaluate('__shift.g.player.yaw'))>.01
            click('[data-pulse="0"]')
            assert page.evaluate('__shift.g.availableAt>0')
        else:
            page.keyboard.down('w')
            page.evaluate('__step(23)')
            page.keyboard.up('w')
        assert page.evaluate('__shift.g.player.z')<29.4
        click('[data-cmd=light]')
        page.evaluate('__step(14)')
        assert not page.evaluate('__shift.g.light')
        click('[data-cmd=toss]')
        page.evaluate('__step(65)')
        assert page.evaluate('__shift.g.coins')==2
        click('[data-cmd=map]')
        visible('.paper01 canvas')
        shot('map')
        click('[data-resume]')
        if not phone:
            page.keyboard.press('p')
            assert page.evaluate('AsobiRoom.clock.paused')
            page.keyboard.press('p')
            assert not page.evaluate('AsobiRoom.clock.paused')
            page.keyboard.press('Escape')
            visible('[data-resume]')
            page.keyboard.press('Escape')
            expect(page.locator('.overlay')).to_have_count(0)
        for key in ['A','B']:
            page.evaluate(f'__tele("{key}")')
            click('[data-cmd=use]')
            if phone:
                code=page.evaluate('__shift.g.pending.code')
                page.evaluate('__step(1)')
                click(f'[data-stamp="{code}"]')
        page.evaluate('__tele("panel")')
        click('[data-cmd=use]')
        assert page.evaluate('__shift.g.armed')
        page.evaluate('__tele("exit")')
        click('[data-cmd=use]')
        visible('[data-try]')
        assert page.evaluate('__shift.g.outcome')=='lone'
        assert page.evaluate("localStorage['asobiroom.sector01.bestSeconds.normal']")=='83'
        shot('result')
        click('[data-try]')
        page.wait_for_function('!document.querySelector(".overlay") && !__shift.g.outcome')
        page.evaluate("""()=>{
          const g=__shift.g;
          Object.assign(g.enemy,{x:19.8,z:27.85,yaw:Math.PI});__step(10,true);
        }""")
        shot('watchman')
        page.evaluate('__step(330)')
        visible('[data-try]')
        assert page.evaluate('__shift.g.outcome')=='caught'
        click('[data-back]')
        visible('body[data-state=menu]')
        assert page.evaluate('document.querySelectorAll("#pump-room canvas").length')==0
        page.reload()
        visible('body[data-state=menu]')
        click('#sector-archive')
        expect(page.locator('aside[data-sector-research] details').first).to_be_visible()
        count=page.locator('aside[data-sector-research] details').count()
        assert count>=(1 if phone else 2)
        assert not errors,errors
        print('PASS sector-01',w,h,'touch' if phone else 'keys','ending fixtures, replay, retry, storage; blocked network',flush=True)
    except Exception:
        print('FAIL',w,errors,page.evaluate('document.body.innerText').strip()[:470],flush=True)
        shot('error')
        raise
    finally:
        ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=launch(pw)
        try:
            if os.getenv('SECTOR_DEVICE')!='phone':exercise(browser,1366,768,False)
            if os.getenv('SECTOR_DEVICE')!='pc':exercise(browser,390,844,True)
        finally: browser.close()
