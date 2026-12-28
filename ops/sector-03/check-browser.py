"""Public Sector 03 regression. Serve the release files in memory and never
contact production. Run python3 -B ops/sector-03/check-browser.py SHOTS.
"""
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
shots = Path(sys.argv[1])
shots.mkdir(exist_ok=True, parents=True)
url = 'https://asobiroom.net/sector-03/'


def launch(pw):
    return pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
        args=['--enable-unsafe-swiftshader','--disable-background-networking'])


def context(browser, override, width, height, touch=False):
    ctx=browser.new_context(viewport={'width':width,'height':height},locale='ja-JP',
                            has_touch=touch,is_mobile=touch,reduced_motion='reduce',service_workers='block')
    errors=[]
    def route(r):
        u=urlsplit(r.request.url)
        if u.hostname=='asobiroom-stats.aza106302.workers.dev' and u.path.startswith('/api/'):
            return r.fulfill(json={},headers={'Access-Control-Allow-Origin':'https://asobiroom.net',
                'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'})
        name=u.path.lstrip('/')+('index.html' if u.path.endswith('/') else '')
        path=(ROOT/name).resolve()
        if r.request.method=='GET' and u.hostname=='asobiroom.net' and path.is_relative_to(ROOT) and path.is_file():
            if name in override:
                return r.fulfill(body=override[name],content_type='text/javascript; charset=utf-8')
            return r.fulfill(path=path)
        errors.append((r.request.method,u.hostname,u.path))
        r.abort()
    ctx.route('**/*',route)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    page=ctx.new_page()
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda msg:errors.append(msg.text[:300]) if msg.type=='error' else None)
    page.set_default_timeout(75000)
    return ctx,page,errors


def smoke(browser):
    """Play with the release clock and input, including failure of an optional host."""
    ctx, page, errors = context(browser, {}, 900, 600)
    page.add_init_script("""
      localStorage.setItem('asobi.sector-03.warehouse.v1','{"quality":"low"}');
    """)
    try:
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled(timeout=60000)
        assert page.locator('#menu .series-tools button').all_text_contents()==['操作ガイド','探索設定']
        page.click('asobi-controls [data-panel=help]')
        expect(page.locator('asobi-controls a[href$="/guides/sector-03/#turn"]')).to_be_visible()
        page.click('asobi-controls [data-action=close]')
        page.click('asobi-controls [data-panel=more]')
        page.click('asobi-controls [data-action=favorite]')
        assert page.evaluate("JSON.parse(localStorage.getItem('asobiroom.catalog.favorites.v1')).includes('sector-03')")
        page.click('asobi-controls [data-action=close]')
        page.click('#settings')
        page.select_option('#options select[name=level]', 'easy')
        page.click('#options .primary')
        expect(page.locator('[data-level=easy]')).to_have_attribute('aria-pressed','true')
        page.evaluate("()=>{asobiActivity.play=()=>{throw Error('test storage unavailable')}}")
        page.click('#start', timeout=60000)
        expect(page.locator('#hud')).to_be_visible()
        expect(page.locator('#menu')).to_be_hidden()
        assert page.evaluate("document.elementFromPoint(600,355).id==='world'")
        page.mouse.click(600,355)
        page.wait_for_function("document.pointerLockElement?.id==='world'", timeout=90000)
        page.mouse.move(780,355)
        page.keyboard.press('m')
        page.wait_for_function("!document.pointerLockElement && document.querySelector('#floorPlan').open")
        page.click('#floorPlan .primary')
        page.wait_for_function('!AsobiRoom.clock.paused')
        page.wait_for_function("document.querySelector('#timer').textContent !== '00:00'")
        page.keyboard.press('Escape')
        expect(page.locator('#terminal')).to_be_visible()
        page.click('#back')
        expect(page.locator('#start')).to_be_visible()
        assert not errors, errors
        print('PASS partial host, pointer lock, map, timer, pause, title', flush=True)
    finally:
        if errors:
            print(errors)
        ctx.close()


# Keep the real renderer, controls, simulation and event handlers. Advance
# simulation time explicitly for reproducible capture of short attack poses.
anchor = 'function boot(){'
hook = """
const advance=game.update;
game.update=()=>{};
window.state03=s;
window.turn03=()=>game.look(Math.PI,0);
window.step03=t=>{
  dirty=true;
  while(t>1e-8){
    const dt=Math.min(.05,t);
    advance(dt,input.poll());
    t-=dt;
  }
};
"""
js = (ROOT/'sector-03/escape.js').read_text()
assert js.count(anchor) == 1
# Avoid repeatedly rendering identical frozen frames on software WebGL.
paint = 'if(document.hidden||held||s.phase'
assert js.count(paint) == 1
js = js.replace(paint, 'if(!dirty)return;'+paint)
controlled = { 'sector-03/escape.js': js.replace(anchor, hook + anchor)}


def check_layout(page):
    result = page.evaluate("""()=>{
      const nodes=[...document.querySelectorAll(
        '#menu button, #stick, #directory, .mission, #timer, #pause, .actions button'
      )].filter(el=>el.getClientRects().length);
      const errors=[];
      const name=el=>el.id||el.className||el.innerText;
      nodes.forEach((el,i)=>{
        const r=el.getBoundingClientRect();
        if(r.x<-.5||r.right>innerWidth+.5||r.y<-.5||r.bottom>innerHeight+.5||
            el.scrollWidth>el.clientWidth+3)errors.push([name(el),r.toJSON()]);
        for(const other of nodes.slice(i+1)){
          const b=other.getBoundingClientRect();
          if(Math.min(r.right,b.right)>Math.max(r.left,b.left)+2 &&
              Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top)+2)
            errors.push([name(el),name(other)]);
        }
      });
      return errors;
    }""")
    assert not result, (page.viewport_size, result)


def exercise(browser, w, h, phone):
    ctx, page, errors = context(browser, controlled, w, h, phone)
    page.emulate_media(reduced_motion='no-preference')
    page.add_init_script("""
      localStorage.setItem('asobi.sector-03.v1','{"level":"hard","best":{"hard":57},"keep":83}');
      localStorage.setItem('asobi.sector-03.log.v1','9');
    """)
    click = page.tap if phone else page.click

    def shot(label):
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
        page.screenshot(path=shots / f'{w}-{label}.png')

    def run(code):
        return page.evaluate('()=>{const s=state03,p=s.player;' + code + '}')

    def step(seconds):
        page.evaluate('(t)=>step03(t)', seconds)

    try:
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled(timeout=60000)
        expect(page.locator('[data-level=normal]')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#best')).to_be_hidden()
        click('[data-level=normal]')
        shot('title')
        check_layout(page)
        click('#guide')
        expect(page.locator('#guideDialog')).to_be_visible()
        click('#guideDialog .primary')
        click('#start')
        expect(page.locator('#menu')).to_be_hidden()
        assert page.evaluate("document.elementFromPoint(innerWidth*.5,innerHeight*.5).id==='world'")
        step(.05)
        shot('aisle')
        check_layout(page)
        assert not page.locator('#lamp:visible, #use:visible, #lives:visible').count()
        assert run('return s.count===0 && s.enemies.length>=36 && s.keys.length===3')
        if not phone:
            page.mouse.move(w/2,h/2)
            page.mouse.down()
            page.mouse.move(w/2+100,h/2)
            page.mouse.up()
            assert run('return p.yaw>.5')
            run('p.yaw=0')
        else:
            driver = ctx.new_cdp_session(page)
            look = {'id': 4, 'x': w/2, 'y': h/2}
            driver.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [look]})
            look['x'] += 95
            driver.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [look]})
            driver.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            assert run('return p.yaw>1')
            run('p.yaw=0')
        click('#directory')
        expect(page.locator('#floorPlan')).to_be_visible()
        assert page.evaluate('AsobiRoom.clock.paused')
        shot('map')
        click('#floorPlan .primary')
        page.wait_for_function('!AsobiRoom.clock.paused')
        before = run('return p.z')
        if phone:
            def touch(target, y, ident):
                r = page.locator(target).bounding_box()
                return {'id': ident, 'x': r['x']+r['width']*.5, 'y': r['y']+r['height']*y}

            points = [touch('#stick', .13, 1), touch('#run', .5, 2)]
            driver.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': points})
            step(.32)
            driver.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            look = touch('#run', .48, 3)
            driver.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [look]})
            look['x'] += 95
            driver.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [look]})
            driver.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            page.set_viewport_size({'width': h, 'height': w})
            shot('wide')
            check_layout(page)
            page.set_viewport_size({'width': w, 'height': h})
        else:
            page.keyboard.down('w')
            page.keyboard.down('Shift')
            step(.32)
            page.keyboard.up('Shift')
            page.keyboard.up('w')
            page.mouse.move(w/2, h/2)
            page.mouse.down()
            page.mouse.move(w/2+100, h/2)
            page.mouse.up()
        assert before - run('return p.z') > 1.1
        assert run('return Math.abs(p.yaw)>.2')
        run("""
          Object.assign(p,{x:0,z:10,yaw:0,pitch:0});
          for(const e of s.enemies)e.mode='still';
          Object.assign(s.enemies[0],{x:0,z:12.8,mode:'chasing',stride:.2});
          step03(.12);
        """)
        assert run("return s.enemies[0].z < 12.8 && s.phase==='play'")
        run('turn03();step03(.04)')
        assert run("return s.enemies[0].mode==='frozen'")
        shot('turned')
        assert run("""
          const a=s.enemies[0], pose=JSON.stringify([a.x,a.z,a.stride,a.yaw]);
          turn03();step03(2);
          return a.mode==='frozen' && pose===JSON.stringify([a.x,a.z,a.stride,a.yaw]);
        """)
        run("""
          Object.assign(s.enemies[1],{x:0,z:11.2,mode:'chasing',stride:.2});
          for(let i=0;i<60 && s.phase==='play';i++)step03(.02);
          step03(.25);
        """)
        assert run("return s.phase==='scare' && !s.success")
        shot('scare')
        step(5)
        assert run("return s.phase==='end' && !s.success")
        shot('caught')
        expect(page.locator('#terminal [data-afterplay]')).to_be_visible()
        expect(page.locator('#terminal .asobi-share-result')).to_be_visible()
        assert page.evaluate('asobiPlayer.get().starts===1 && asobiPlayer.get().clears===0')
        click('#confirm')
        assert run("return s.phase==='play' && !s.count && !s.enemies.some(e=>e.stride)")
        run("""
          for(const e of s.enemies)e.mode='still';
          for(const k of s.keys){p.x=k.x;p.z=k.z;step03(.05)}
        """)
        assert run("return s.count===3 && s.keys.every(k=>k.taken)")
        run('p.x=0;p.z=14.6;p.yaw=Math.PI;step03(.2)')
        assert run("return s.phase==='escape'")
        step(6)
        assert run("return s.phase==='end' && s.success")
        shot('clear')
        assert page.evaluate("""()=>{
          const book=asobiPlayer.get();
          const old=JSON.parse(localStorage.getItem('asobi.sector-03.v1'));
          return book.starts===2 && book.clears===1 && book.games['sector-03']===2 &&
            Number(localStorage.getItem('asobiroom.sector03.bestSeconds.normal'))>0 &&
            old.keep===83 && localStorage.getItem('asobi.sector-03.log.v1')==='9';
        }""")
        expect(page.locator('#terminal [data-afterplay]')).to_be_visible()
        expect(page.locator('#terminal .asobi-share-result')).to_be_visible()
        click('#back')
        expect(page.locator('#best')).to_be_visible()
        click('#start')
        page.keyboard.press('Escape')
        expect(page.locator('#terminal')).to_be_visible()
        expect(page.locator('#terminal .asobi-share-result, #terminal [data-afterplay]')).to_have_count(0)
        click('#back')
        expect(page.locator('#start')).to_be_visible()
        assert not errors, errors
        print('PASS', w, h, 'touch' if phone else 'keys', 'dash, map, freeze, scare, retry, escape', flush=True)
    finally:
        if errors:
            print(errors)
        ctx.close()


with sync_playwright() as pw:
    browser = launch(pw)
    try:
        smoke(browser)
        exercise(browser, 1366, 768, False)
        exercise(browser, 390, 844, True)
    finally:
        browser.close()
