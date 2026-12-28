"""Offline Chromium check for the authenticated Sector 03 warehouse build.

python3 -B ops/next/sector-03/test-escape.py FILES.json three.module.min.js SHOTS
FILES is the candidate's private file map, without the sector-03/ prefix.
No Worker code, test controls or generated assets are part of the deployment.
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

NEXT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(NEXT / 'sector-common'))
from offline import ORIGIN, context, launch

source, engine, shots = map(Path, sys.argv[1:])
shots.mkdir(exist_ok=True, parents=True)
url = ORIGIN + '/dev/sector-03/'
files = {'sector-03/' + k: v for k, v in json.loads(source.read_text()).items()}
files['billiards/vendor/three.module.min.js'] = engine.read_text()
files['billiards/vendor/three.core.min.js'] = engine.with_name('three.core.min.js').read_text()
for folder in ('sector-common', 'sector-03', 'core'):
    for p in (NEXT / folder).rglob('*'):
        if p.suffix in ('.css', '.js'):
            files['next/' + p.relative_to(NEXT).as_posix()] = p.read_text()


def smoke(browser):
    """Start the unmodified candidate with its real animation clock."""
    ctx, page, errors = context(browser, files, {}, 900, 600)
    # A host with finish() but no activity() used to leave the title on
    # top of a live game. Also exercise a throwing progress storage hook.
    page.add_init_script("""
      localStorage.setItem('asobi.sector-03.warehouse.v1','{"quality":"low"}');
      window.AsobiNext = { finish(){} };
      window.devArcade = { record(){ throw Error('test: storage unavailable'); } };
    """)
    try:
        page.goto(url)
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
js = files['sector-03/escape.js']
assert js.count(anchor) == 1
# Avoid repeatedly rendering identical frozen frames on software WebGL.
paint = 'if(document.hidden||held||s.phase'
assert js.count(paint) == 1
js = js.replace(paint, 'if(!dirty)return;'+paint)
controlled = {**files, 'sector-03/escape.js': js.replace(anchor, hook + anchor)}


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
    ctx, page, errors = context(browser, controlled, {}, w, h, phone)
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
        assert page.evaluate('AsobiNext.book().n===0')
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
        page.wait_for_function('AsobiNext.book().n===1', timeout=3000)
        assert page.evaluate("""()=>{
          const book=AsobiNext.book();
          const old=JSON.parse(localStorage.getItem('asobi.sector-03.v1'));
          return book.wins===1 && book.best['warehouse-normal']?.won &&
            old.level==='hard' && old.best.hard===57 && old.keep===83 &&
            localStorage.getItem('asobi.sector-03.log.v1')==='9';
        }""")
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
