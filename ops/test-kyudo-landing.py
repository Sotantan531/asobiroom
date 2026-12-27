"""Check the actual target camera during player handoffs, in a checkout or a DEV build.

KYUDO_SHOTS=/tmp/landing python ops/test-kyudo-landing.py 8771 [--gl]
Only the test browser receives the clock/archer driver. Block all non-local requests.
"""
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

host = f'http://127.0.0.1:{int(sys.argv[1])}/'
out = Path(os.environ.get('KYUDO_SHOTS', '/tmp/landing'))
out.mkdir(exist_ok=True, parents=True)
gl = '--gl' in sys.argv
driver = r"""
pacing.advance=()=>{};
let lastArrow;
window.landingTest=async (action, ticks)=>{
  if(['team','solo','far','autoSkip','stand','quick'].includes(action)){
    if(session)home();
    if(action==='far'||action==='autoSkip'){
      const {defaults}=await import('./taikai.js?v=kyudo20261227');
      const side=human=>Array.from({length:3},()=>({human,member:-1,name:'',rate:0,form:'auto'}));
      startLocal({...defaults,target:'enteki',lanes:3,seed:'target',play:'all',sides:[side(true),side(false)],
        skip:action==='autoSkip'?['impact']:[]});
    }else{
      const team=action!=='solo', stand=action==='stand';
      Object.assign(cfg,{mode:'school',battle:team?'team':'individual',format:'normal',control:team?'all':'solo',
        lanes:stand?3:5,division:'male',coach:false,arrows:stand?12:4,position:1,field:'front',target:'standard',
        prepareFrom:stand||action==='quick'?'hiki':'full',autoNext:false});
      refreshRulesUI();
      newRound();
      if($('orderDialog').open)confirmOrder();
    }
  }
  for(let left=action==='stand'?12:action?1:0;left>0;left--){
    for(let i=0;i<120*90 && state!=='flight';i++){
      if(state==='prep')skipPreparation();
      if(state==='breathe')beginHold('keyboard');
      if(state==='uchi'||state==='hiki'){
        arrows.clear();
        arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity);
      }
      if(state==='kai' && kai>5.8){aim={x:action==='next' ? .012 : .001,y:0};release()}
      runUpdate(1/120);
    }
    if(state!=='flight')throw Error('failed to release in '+state);
    lastArrow=flight;
    while(state==='flight'){
      if(!$('landingView').hidden)throw Error('impact shown during flight');
      runUpdate(1/120);
    }
    if(left>1)for(let i=0;i<360;i++)runUpdate(1/120);
  }
  for(let i=0;i<ticks;i++)runUpdate(1/120);
  redraw();
  await new Promise(requestAnimationFrame);
  const {x,y,z}=lastArrow.shot.target;
  const projected=vec(x,y,z).project(camera);
  const tip=lastArrow.rest?.tip.clone().project(camera);
  return {state,activeLane,held:!!held,short:!!match.shortDraw,
    score:records.map(r=>[r.lane,r.hit,r.points]),inspect:$('stage').classList.contains('impact-inspect'),
    showing:!$('landingView').hidden,arrow:lastArrow.arrow.visible,
    depth:camera.position.z,range:-z,centre:[projected.x,projected.y],tip:tip && [tip.x,tip.y]};
};
"""


def intercept(route):
    url = route.request.url
    if not url.startswith(host):
        route.abort()
    elif url.split('?')[0] == host + 'kyudo-range/game.js':
        response = route.fetch()
        route.fulfill(response=response, body=response.text() + '\n' + driver)
    else:
        route.continue_()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=[
        '--disable-dev-shm-usage', '--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
    page = browser.new_page(viewport={'width': 1240, 'height': 800}, has_touch=True)
    page.route('**/*', intercept)
    page.add_init_script('let seed=527;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)')
    errors = []
    page.on('pageerror', lambda e: errors.append(e.stack))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(host + 'kyudo.html', wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled', timeout=90000)
    skip = page.locator('#skipLanding')

    def step(ticks=0, action='', close=True):
        s = page.evaluate('a=>landingTest(...a)', [action, ticks])
        assert not errors, errors
        assert s['showing'] == s['inspect'] == skip.is_visible() == close, s
        if close:
            # In the near team event, checking the old face explicitly catches
            # a close-up of the next lane with the previous arrow's 2D overlay.
            assert abs(s['depth'] + s['range']) < 4 and s['arrow'], s
            assert s.get('tip') and max(map(abs, s['centre'] + s['tip'])) < .95, s
        else:
            assert s['depth'] > -5, s
        return s

    def capture(label):
        page.screenshot(path=out / (('gl-' if gl else '') + label + '.png'))

    first = step(134, 'team')
    assert first['activeLane'] == 1 and first['score'][0][0] == 0
    capture('team')
    for w, h in [(390, 844), (320, 568), (732, 360)]:
        page.set_viewport_size({'width': w, 'height': h})
        step()
        skip.click(trial=True)
        capture(f'team-{w}')
    step(225)
    assert step(1, close=False)['score'] == first['score']
    second = step(120, 'next')
    assert second['activeLane'] == 2 and [r[0] for r in second['score']] == [0, 1]
    assert first['score'][0][1] and not second['score'][1][1], second
    capture('miss')
    page.keyboard.down('s')
    page.keyboard.down('s')  # Auto-repeat must not skip the next archer's preparation.
    page.keyboard.up('s')
    after = step(1, close=False)
    assert not after['short'] and not after['held'] and after['score'] == second['score'], after
    capture('handoff')

    page.set_viewport_size({'width': 390, 'height': 844})
    far = step(75, 'far')
    assert far['range'] == 60 and far['activeLane'] == 1, far
    capture('far')
    skip.tap()
    after = step(1, close=False)
    assert after['score'] == far['score'] and not after['short'] and not after['held'], after
    step(120, 'autoSkip', close=False)

    page.set_viewport_size({'width': 1240, 'height': 800})
    solo = step(60, 'solo')
    capture('solo')
    skip.click()
    assert step(1, close=False)['state'] == 'aftermath'
    end = step(270, close=False)
    assert end['state'] == 'review' and end['score'] == solo['score'], end
    page.click('#nextArrow')
    assert step(90, close=False)['state'] in ('prep', 'breathe')
    # A quick change of stand must not remove the last archer's arrow
    # halfway through the close-up or leave it in the next stand.
    last = step(355, 'stand')
    assert len(last['score']) == 12 and last['score'][-1][0] == 2, last
    capture('stand')
    assert not step(15, close=False)['arrow']
    page.set_viewport_size({'width': 732, 'height': 360})
    quick = step(100, 'quick')
    assert quick['state'] == 'breathe'
    bounds = skip.bounding_box()
    page.mouse.dblclick(bounds['x'] + bounds['width']/2, bounds['y'] + bounds['height']/2, delay=20)
    resumed = step(30, close=False)
    assert resumed['state'] == 'breathe' and not resumed['held'] and resumed['score'] == quick['score']
    print('PASS target projection, 3 s handoff, S + repeat, tap, automatic skip, individual click, change of stand, double click')
    browser.close()
