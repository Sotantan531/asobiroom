"""Regression tests for the timed shared-device handover on the far range.
Start a checkout or preview on 8772. Inject the simulated clock in this page only.
"""
import sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright
port=int(sys.argv[1])
out=Path(os.getenv('KYUDO_SHOTS','/tmp/kyudo-handoff'))
out.mkdir(exist_ok=True,parents=True)
gl='--gl' in sys.argv
host=f'http://127.0.0.1:{port}/'
errors=[]
driver="""
pacing.advance=()=>{};
window.debug={
  async start(params={}){
    if(session)home();
    const {defaults}=await import('./taikai.js?v=kyudo20261229');
    const side=h=>Array.from({length:params.lanes??3},(_,i)=>({human:h,member:i,name:['八木 葵','中村 凜','落合 蒼'][i],rate:0,form:'auto'}));
    Object.assign(cfg.roster[0],{arrow:'bamboo',thread:'gold',feather:'hawk'});
    Object.assign(cfg.roster[1],{arrow:'carbon',thread:'black',feather:'blue'});
    cfg.prepareFrom=params.full?'full':'hiki';cfg.autoNext=false;
    startLocal({...defaults,lanes:3,target:'enteki',arrows:2,time:'person',seconds:17,seed:'target',play:'all',sides:[side(true),side(params.both||false)],skip:['entry','feet'],teamTie:'draw',...params});
  },
  run(n){for(let i=0;i<n&&!session.finished;i++)runUpdate(1/120);redraw()},
  shoot(x=.001){
    for(let i=0;i<120*80&&!session.finished;i++){
      if(state==='prep')skipPreparation();
      if(state==='breathe'&&!landing.current)beginHold('keyboard');
      if(state==='uchi'||state==='hiki'){arrows.clear();arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity)}
      if(state==='kai'&&kai>5.8){aim={x,y:0};release()}
      if(state==='review')nextShot();
      const n=records.length;
      runUpdate(1/120);
      if(records.length>n)break;
    }
    redraw()
  },
  until(s){for(let i=0;i<120*90&&!session.finished&&state!==s;i++)runUpdate(1/120);redraw()},
  status(){return {state, lane:manual?.lane, arrow:manual?.person.arrow,
    timers:local.round.fields.map(f=>f.remaining), shots:records.length, inspecting:!!landing.current,
    shafts:arrowPool.slice(0,3).map(a=>a.finish?.shaft?.material.color.getHexString()), held:!!held}},
};
"""
def intercept(route):
    url=route.request.url
    if not url.startswith(host): route.abort()
    elif url.split('?')[0]==host+'kyudo-range/game.js':
        r=route.fetch(); route.fulfill(response=r,body=r.text()+'\n'+driver)
    else: route.continue_()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
    p=b.new_page(viewport={'width':390,'height':844})
    p.set_default_timeout(90000)
    p.route('**/*',intercept)
    p.on('pageerror',lambda err: errors.append(err.stack))
    p.goto(host+'kyudo.html',wait_until='domcontentloaded')
    p.wait_for_selector('#start:enabled')
    def go(expr,shot=None):
        p.evaluate('async()=>{'+expr+';await new Promise(requestAnimationFrame)}')
        assert not errors, errors
        if shot: p.screenshot(path=out/(shot+'.png'))
        return p.evaluate('debug.status()')

    go('await debug.start();debug.run(10)')
    for width,height in [(320,568),(732,360),(1240,800),(390,844)]:
        p.set_viewport_size({'width':width,'height':height})
        go('debug.run(1)',f'prepare-{width}')
        wind=p.locator('.wind').bounding_box()
        score=p.locator('#localTable').bounding_box()
        assert score['y']>=wind['y']+wind['height'], (width, wind, score)

    first=go('debug.shoot();debug.run(150)','first')
    assert first['inspecting'] and first['lane']==1 and first['arrow']=='carbon', first
    assert '大前' in p.locator('.landing-archer').inner_text()
    p.keyboard.press('n')
    late=go('debug.run(200)')
    assert late['inspecting'] and late['shots']==1, late
    assert late['timers'][0]==first['timers'][0]==17 and late['timers'][1]<first['timers'][1], late
    active=go('debug.run(35)','handover')
    assert not active['inspecting'] and 16<active['timers'][0]<17, active
    second=go('debug.shoot();debug.run(60)','second')
    assert '中村' in p.locator('.landing-archer').inner_text()
    assert second['shafts'][:2]==['c9955a','30343a'], second
    p.keyboard.press('s')
    assert not go('debug.run(1)')['inspecting']
    go('debug.shoot(.015);debug.run(90)','miss')
    go('debug.run(271);debug.shoot();debug.run(120)','fourth')
    go('debug.shoot();debug.shoot();debug.until("review")','review')
    assert not p.locator('#localSkip').is_visible()
    result=go('document.getElementById("nextArrow").click();debug.until("result")')
    assert result['state']=='result' and result['shots']==6, result
    headers=p.locator('#windRows section b').all_text_contents()
    assert len(headers)==3 and all('1立目' in h for h in headers), headers
    assert all(p.locator('#windRows section').nth(i).locator('div').count()==2 for i in range(3))
    if not gl:
        go('await debug.start({full:true,time:"none"});debug.run(12)','prep')
        z=p.locator('#skipPrep').bounding_box()
        p.mouse.dblclick(z['x']+z['width']/2,z['y']+z['height']/2,delay=30)
        ready=go('debug.run(136)','double-tap')
        assert ready['state']=='breathe' and not ready['held'] and not ready['shots'], ready
    timed=go('await debug.start({seconds:5,arrows:1,both:true});debug.until("result")')
    assert timed['state']=='result' and timed['shots']==6, timed
    assert '時間超過' in p.locator('#resultAim').inner_text()
    assert p.locator('#windRows').inner_text().count('時間超過')==6
    assert 'NaN' not in p.locator('#result').inner_text()
    p.wait_for_timeout(400)
    p.screenshot(path=out/'timeout.png')
    b.close()
    print('PASS 60m 3名×2射、射手別の弓具と矢所、引き継ぎ、制限時間、両射場の時間超過', headers)
