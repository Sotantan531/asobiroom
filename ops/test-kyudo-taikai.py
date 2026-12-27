"""Run against a static 127.0.0.1 checkout. Never send test events externally.
The browser injection accelerates wall time and drives the same gameplay JS.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import sys

base='http://127.0.0.1:'+str(int(sys.argv[1] if len(sys.argv)>1 else 8771))+'/'
out=Path(os.environ.get('KYUDO_SHOTS','/tmp/kyudo-taikai'))
out.mkdir(exist_ok=True,parents=True)
gl='--gl' in sys.argv
errors=[]
driver="""
window.tournament={
  longBoard(rules){
    if(session)home();
    startLocal({...rules,seed:'long-sheet',arrows:20});
    const panel=document.getElementById('battleBoard');
    const reach=count=>{
      for(let i=0;i<240000&&!session.finished&&local.round.fields.some(f=>f.shots<count);i++)runUpdate(1/120);
      if(session.finished)throw Error('late board');
      localView.clear();
      localView.display(local,clock);
      return [...panel.querySelectorAll('.tachi-scroll')];
    };
    const visible=s=>{
      const mark=s.querySelector('.new-mark').getBoundingClientRect();
      const name=s.querySelector('td:nth-child(2)').getBoundingClientRect();
      const box=s.getBoundingClientRect();
      return s.scrollLeft>0&&name.left>=box.left-1&&name.right<=mark.left&&mark.right<=box.right+1;
    };
    const tables=reach(66);
    if(tables.length!==2 || !tables.every(visible))throw Error('latest arrow offscreen');
    tables[0].scrollLeft=3;
    panel.scrollTop=36;
    const y=panel.scrollTop;
    const [first,second]=reach(81);
    if(first.scrollLeft!==3||!visible(second)||panel.scrollTop!==y)throw Error('viewer scroll lost');
    first.scrollLeft=Number(first.dataset.follow);
    if(!reach(86).every(visible))throw Error('tracking did not resume');
  },
  scan(){
    const t=tape;
    const marked=()=>boardCells.filter(c=>Math.abs(c.g.rotation.y)>.1).length;
    const event=id=>document.getElementById(id).click();
    tapeTime.value=0;
    tapeTime.dispatchEvent(new Event('input'));
    showTape(performance.now());
    if(marked())throw Error('premature score');
    const shots=t.shots.slice(0,15);
    for(const s of shots){
      event('tapeNext');event('tapeRelease');
      if(t.focus!==s||Math.abs(t.time-s.release+.15)>1e-7)throw Error('release cursor');
    }
    for(let i=shots.length-2;i>=0;i--){
      event('tapeBack');
      if(t.focus!==shots[i])throw Error('backward cursor');
    }
    event('tapeImpact');
    if(t.time!==shots[0].landed || !t.paused || tapeAngle.value!=='target')throw Error('impact cursor');
    showTape(performance.now());
    if(marked()!==t.shots.filter(s=>s.landed<=t.time).length)throw Error('board and landing disagree');
    if(t.focus.hit && t.spot.hidden)throw Error('impact location outside camera');
    if(!t.spot.hidden && t.spot.getBoundingClientRect().bottom>document.getElementById('tape').getBoundingClientRect().top)throw Error('controls cover marker');
    return t.focus.name;
  },
  status:()=>[state,local?.round.index,manual?.side,manual?.lane,local?.round.fields.map(f=>f.shots),clock],
  run(n){for(let i=0;i<n*120&&!session.finished;i++)runUpdate(1/120);redraw()},
  meet(rules,pace) {
    if(session)home();
    startLocal({...rules,seed:'matched'});
    let stamp=10,slow=0;
    pacing.restart(stamp);
    if(pace==='skip')spectator.skipping=true;
    else spectator.speed=pace;
    while(!session.finished && stamp<5000000) {
      stamp+=80;
      const speed=watchRate();
      if(speed===1)slow++;
      pacing.advance(stamp,speed,spectator.skipping);
    }
    if(!session.finished)throw Error('stalled');
    return [local.rounds.map(r=>r.fields.map(f=>f.history.map(s=>[s.hit,s.x,s.y,s.lane,s.row,s.landed]))),local.winner,slow];
  },
  cpu(rules){startLocal(rules)},
  human(){
    const order=[];
    for(let i=0;i<240000&&!session.finished;i++){
      if(state==='prep')skipPreparation();
      if(state==='breathe'){
        order.push([manual.side,manual.lane,manual.row,local.round.name]);
        beginHold('keyboard');
      }
      if(state==='uchi'||state==='hiki'){
        arrows.clear();arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity);
      }
      if(state==='kai'&&kai>4){aim={x:0,y:0};release()}
      if(state==='review')nextShot();
      runUpdate(1/120);
    }
    if(!session.finished)throw Error('manual stalled '+state);
    redraw();
    return order;
  }
};
"""
def intercept(route):
    url=route.request.url
    if not url.startswith(base):
        route.abort()
    elif url.split('?')[0]==base+'kyudo-range/game.js':
        route.fulfill(content_type='text/javascript',body=Path('kyudo-range/game.js').read_text()+'\n'+driver)
    else:route.continue_()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader']+([] if gl else ['--disable-webgl']))
    page=browser.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
    page.set_default_timeout(90000)
    page.route('**/*',intercept)
    page.on('pageerror',lambda e:(print('ERROR',e.stack,flush=True),errors.append(e.stack)))
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    page.add_init_script('''localStorage.setItem('asobiroom-kyudo-rules-v1',JSON.stringify([
      {name:'修復検査',rules:{lanes:6,target:'enteki',lane:5,sides:[[],null],tempo:[false,1],skip:{}}}
    ]));localStorage.setItem('asobiroom-kyudo-replay-v1',JSON.stringify(
      {mode:'arena',teams:[{},{}],rounds:[{target:'star',shots:[{}]}],v:1}
    ));''')
    page.goto(base+'kyudo.html',wait_until='domcontentloaded')
    page.wait_for_selector('#localOpen:enabled')
    def capture(name):
        page.wait_for_timeout(700 if gl else 320)
        page.screenshot(path=out/(('gl-' if gl else '')+name+'.png'))
        assert not errors,errors
    click=lambda id:page.click('#'+id)
    def select(name,val):page.select_option('[data-rule="'+name+'"]',val)
    click('localOpen')
    assert page.locator('#lastMeet').is_hidden()
    page.locator('#localOptions>details').last.locator('summary').click()
    page.get_by_text('修復検査 を複製',exact=True).click()
    assert page.input_value('[data-rule=lanes]')=='3' and page.input_value('[data-rule=lane]')=='2'
    select('preset','5人立練習試合')
    select('lane','4')
    select('lanes','2')
    assert page.input_value('[data-rule=lane]')=='1'
    select('preset','5人立練習試合')
    capture('setup')
    select('play','watch')
    click('localBegin')
    page.evaluate('tournament.run(23)')
    capture('watch')
    page.select_option('#watchAngle','front')
    capture('front')
    page.select_option('#watchAngle','wide')
    capture('both')
    if gl:
        page.select_option('#watchAngle','dual')
        capture('dual')
    click('localTable')
    capture('sheet')
    click('tachiClose')
    click('spectatorSkip')
    page.wait_for_selector('#result:visible')
    capture('result')
    record=page.evaluate("localStorage.getItem('asobiroom-kyudo-replay-v1')")
    assert record
    page.click('#reviewTools button')
    page.wait_for_selector('#tape:visible')
    name=page.evaluate('tournament.scan()')
    assert name in page.inner_text('#tapeStatus')
    assert page.evaluate("getComputedStyle(tapeImpact).color!==getComputedStyle(tapeImpact).backgroundColor")
    capture('replay-impact')
    page.select_option('#tapeAngle','auto')
    page.select_option('#tapeRate','16')
    click('tapeNext')
    click('tapeRelease')
    click('tapePlay')
    click('tapeStep')
    capture('replay')
    click('tapeBack')
    click('tapeClose')
    assert record==page.evaluate("localStorage.getItem('asobiroom-kyudo-replay-v1')")
    click('again')
    click('spectatorSkip')
    page.wait_for_selector('#result:visible')
    click('backMenu')
    click('localOpen')
    click('lastMeet')
    assert page.evaluate('tournament.scan()')==name
    click('tapeClose')
    click('localOpen')
    select('lanes','1')
    select('play','both')
    select('target','enteki')
    click('localBegin')
    order=page.evaluate('tournament.human()')
    print('60m hotseat',order,flush=True)
    assert [i[0] for i in order[:8]]==[0,1]*4
    page.click('#reviewTools button:last-child')
    page.wait_for_selector('#shotStudio:visible')
    capture('form-review')
    click('ssClose')
    click('backMenu')
    click('localOpen')
    select('lanes','3')
    select('play','one')
    select('lane','2')
    click('localBegin')
    page.evaluate('tournament.run(2)')
    for i in range(3):
        page.evaluate("jumpTurn.value='mine';document.getElementById('localSkip').click()")
    page.wait_for_selector('#hold:enabled')
    capture('human')
    order=page.evaluate('tournament.human()')
    print('60m one player',order,flush=True)
    assert page.evaluate("""()=>{
        const game=JSON.parse(localStorage.getItem('asobiroom-kyudo-replay-v1'));
        return game.rounds[0].shots.every(s=>s.shot.target.x===(s.side?-5.1:5.1) &&
            Math.abs(s.shot.origin.x-s.shot.target.x-(1-s.lane)*1.6)<.1);
    }""")
    assert len(order)>=4 and all(o[1]==2 for o in order)
    click('backMenu')
    for w,h in [(390,844),(844,390),(320,568)]:
        page.set_viewport_size({'width':w,'height':h})
        click('localOpen')
        select('play','watch')
        capture('settings-'+str(w))
        click('localBegin')
        assert page.input_value('#jumpTurn')=='next'
        page.evaluate('tournament.run(23)')
        capture('watch-'+str(w))
        if gl:
            page.select_option('#watchAngle','dual')
            capture('dual-'+str(w))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        click('spectatorSkip')
        page.wait_for_selector('#result:visible')
        page.click('#reviewTools button')
        page.wait_for_selector('#tape:visible')
        name=page.evaluate('tournament.scan()')
        assert name in page.inner_text('#tapeStatus') and '点' in page.inner_text('#tapeInfo')
        capture('replay-impact-'+str(w))
        click('tapeClose')
        click('backMenu')
    if not gl:
        for target in ['standard','enteki']:
            opts=page.evaluate("""async target=>{
              const {defaults}=await import('/kyudo-range/taikai.js?v=kyudo20261227');
              const lanes=target==='enteki'?3:5;
              return {...defaults,lanes,target,play:'watch',sides:[0,1].map(()=>Array.from({length:lanes},()=>({human:false,member:-1,name:'',rate:0,form:'auto'})))};
            }""",target)
            run=lambda speed:page.evaluate('args=>tournament.meet(...args)',[opts,speed])
            regular=run(1)
            for rate in [0.25,0.5,1.5,2,4,8,16,'skip']:
                assert run(rate)[:2]==regular[:2],rate
            for name in ['リアル','標準','スピード','自分の射のみ','結果重視']:
                opts['skip']=page.evaluate("async name=>(await import('/kyudo-range/taikai.js?v=kyudo20261227')).paces[name]",name)
                opts['pace']=name
                assert run('skip')[:2]==regular[:2],name
            opts['pace']='リアル'
            opts['skip']=[]
            opts['slow']=True
            moderated=run(16)
            assert moderated[2]>0 and moderated[:2]==regular[:2]
            print(target,opts['lanes'],'PASS full stands at all rates, skip and auto slowdown',moderated[2],flush=True)
            if target=='standard':
                page.set_viewport_size({'width':1280,'height':800})
                page.evaluate('opts=>tournament.longBoard(opts)',opts)
                capture('long-board')
    assert not errors,errors
    print('PASS local match, replay, rematch, phone viewports',flush=True)
    browser.close()
