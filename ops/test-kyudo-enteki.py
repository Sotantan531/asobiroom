"""Run against the local game or a built preview. No public requests.
The test browser alone drives the match clock and a repeatable archer.
"""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

host = 'http://127.0.0.1:' + str(int(sys.argv[1])) + '/'
out = os.getenv('KYUDO_SHOTS')
driver = """
window.checkRange = (op, ticks=0, dx=0) => {
  const require=(yes,what)=>{ if (!yes) throw Error(what+' at '+state+' '+stateAge) };
  if(op==='hold') {
    require(atDrawStart() && !held && !flight,'not waiting for input');
    beginHold('keyboard');
    require(stroke.part===1 && state==='hiki','skipped to wrong position');
  }
  if(op==='shoot') {
    require(state==='kai' && charge===100,'incorrect timing');
    // Aim at a prescribed radius using a stationary test player. Never
    // change the world, velocity, intersections, paper score or wind.
    aim={x:0,y:0};
    for(let i=0;i<5;i++){
      const {form,sway}=liveForm();
      const sample=solveRelease(equipment(), form, aim, wind, charge, kai, sway, ()=>.5);
      aim.x+=(dx-sample.offset.x)/60;
      aim.y-=sample.offset.y/60;
    }
    release();
  }
  if (op==='drop') {
    beginHold('touch',265,310);
    dragDraw(stroke,stroke.side*stroke.span,0);
    require(stroke.fault===1,'missing fast sweep');
    hazukobore(stroke.fault);
  }
  for(let i=0;i<ticks;i++){
    if (state==='hiki') {
      arrows.clear();
      arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity);
    }
    runUpdate(1/120);
  }
  sizeBuffers();
  if(transition!==state)transitionTo(state);
  syncBoardBatch();
  pose(1/30);
  renderHUD();
  renderer.last=-1;
  paintWorld(clock);
  ink.draw(camera,state,stateAge,flight,impactReview);
  return [state,match?.kind,records.map(r=>r.points),targetType(),TARGET.z,!!atDrawStart()];
};
"""
def intercept(route):
    if not route.request.url.startswith(host):
        route.abort()
    elif route.request.url.split('?')[0] == host + 'kyudo-range/game.js':
        response = route.fetch()
        src = response.text().replace('function frame(now) {', 'function frame(now) { if (session) return;')
        route.fulfill(response=response, body=src + '\n' + driver)
    else:
        route.continue_()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader' if '--gl' in sys.argv else '--disable-webgl'])
    page = browser.new_page(viewport={'width':1200,'height':760})
    page.set_default_timeout(65000)
    page.route('**/*',intercept)
    errors = []
    page.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
    page.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
    page.goto(host+'kyudo.html',wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled')
    def choose(id,value):
        page.select_option('#'+id,str(value))
    def click(id):
        page.click('#'+id)
    def run(ticks=0,op='',dx=0):
        result=page.evaluate('args=>checkRange(...args)',[op,ticks,dx])
        assert not errors, errors
        return result
    def snap(tag):
        if out:
            Path(out).mkdir(exist_ok=True,parents=True)
            page.screenshot(path=Path(out)/(tag+'.jpg'),quality=95)
    click('rulesOpen')
    choose('ruleArrows',12)
    choose('ruleTarget','star')
    choose('ruleBattle','team')
    click('rulesDone')
    page.click('[data-mode="enteki"]')
    click('rulesOpen')
    choose('farArrows',4)
    snap('rules')
    click('rulesDone')
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled')
    snap('menu')
    click('start')
    assert run(26)[0]=='process'
    click('skipPrep')
    assert run(10)==['breathe','haya',[],'enteki',-60,True]
    snap('skip')
    for number,dist in enumerate([0,.15,.35]):
        assert run(100,'hold')[0]=='hiki'
        assert run(815)[0]=='kai'
        snap('kai'+str(number))
        assert run(74,'shoot',dist)[0]=='flight' and page.is_hidden('#landingView')
        snap('flight'+str(number))
        assert run(106)[0]=='aftermath'
        assert page.is_visible('#landingView') and page.is_visible('#landingView canvas')
        assert page.inner_text('.landing-label') == str([10,9,5][number])+'点'
        snap('hit'+str(number))
        # Keep the target camera for 3 seconds after contact, then allow
        # the original 2.2 seconds for zanshin and lowering.
        assert run(230)[0]=='aftermath' and page.is_visible('#stage.impact-inspect #landingView')
        assert run(140)[0]=='aftermath' and not page.is_visible('#landingView')
        status=run(245)
        assert status[0]=='review' and status[2]==[10,9,5][:number+1],status
        snap('review'+str(number))
        if number==1:
            click('formReplay')
            assert run(990)[0]=='review'
            assert run(401)[0]=='review'
            click('nextArrow')
        nextup=run(363)
        assert nextup[0]=='prep' and nextup[1]==('haya' if number==1 else 'otoya'),nextup
        page.keyboard.press('s')
        assert run()[5]
    assert run(25,'drop')[0]=='aftermath' and page.is_hidden('#landingView')
    assert run(695)[:3]==['review','otoya',[10,9,5,0]]
    click('nextArrow')
    assert run(450)[0]=='result'
    assert page.inner_text('#resultPoints')=='24 / 40'
    assert page.locator('#windRows section div').count()==4
    assert page.inner_text('#windRows b')=='1立目　24点'
    page.wait_for_timeout(350)
    snap('result')
    click('backMenu')
    assert page.inner_text('#bestText')=='24点 / 40'
    click('rulesOpen')
    choose('farTarget','entekiKasumi')
    choose('farArrows',2)
    page.uncheck('#sightEnabled')
    click('rulesDone')
    assert page.inner_text('#bestText')=='—'
    choose('prepareFrom','hiki')
    page.uncheck('#autoNext')
    click('start')
    assert run(2)==['breathe','haya',[],'entekiKasumi',-60,True]
    assert run(913,'hold')[0]=='kai'
    assert page.is_hidden('#sight')
    assert run(194,'shoot',.24)[2]==[1]
    snap('kasumi')
    assert run(1234)[0]=='review'
    click('nextArrow')
    assert run(100)[5]
    run(910,'hold')
    final=run(1000,'shoot',.65)
    assert final[0]=='review' and final[2]==[1,0], final
    # The test advances 1,910 simulation ticks in less than the real 300 ms
    # duplicate-tap guard. Wait before pressing the same button for arrow 2.
    page.wait_for_timeout(320)
    click('nextArrow')
    assert run(450)[0]=='result'
    assert page.inner_text('#resultHits')=='1 / 2'
    click('backMenu')
    page.click('[data-mode="school"]')
    assert run()[3:5]==['star',-28]
    click('rulesOpen')
    assert [page.input_value('#rule'+k) for k in ['Arrows','Target','Battle']]==['12','star','team']
    choose('ruleBattle','individual')
    click('rulesDone')
    choose('prepareFrom','torikake')
    click('start')
    assert run(22)[0]=='prep' and page.inner_text('#phaseName')=='取り懸け'
    click('skipPrep')
    assert run(12)[5]
    assert not errors,errors
    print('PASS entry / nocking / skip / auto / replay / fault / 24 of 40 / kasumi / 28m restoration')
    browser.close()
