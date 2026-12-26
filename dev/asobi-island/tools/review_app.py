"""Exercise and capture the integrated shell. Never inject into a deployed site.
Use a local Vite instance with ISLAND_STATIC=1 for frame-by-frame inspection."""
import time,os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('SHOTS','test-results/review'));out.mkdir(exist_ok=True,parents=True)
port=int(os.getenv('PORT','5129'))
quality=int(os.getenv('Q','3'))
width,height=int(os.getenv('W','1280')),int(os.getenv('H','776'))
metrics={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
 p.set_default_timeout(330000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:260]))
 p.on('console',lambda m:errors.append(m.text[:260]) if m.type=='error' else None)
 p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
 p.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings",JSON.stringify({quality:'+str(quality)+',environment:0}))')
 p.goto(f'http://127.0.0.1:{port}/?debug&lab&still')
 p.wait_for_function('window.island?.ready&&document.querySelector("#lab-jump")')
 def screen(name):
    p.evaluate("()=>document.fonts.ready")
    p.wait_for_function("Array.from(document.images).every(im=>im.complete&&im.naturalWidth)")
    p.screenshot(path=out/(name+'.jpg'),quality=96,animations='disabled')
    metrics[name]=p.evaluate("island.host.stats()")
    (out/'gpu.json').write_text(json.dumps(metrics,indent=2))
    print(name,metrics[name]['calls'],metrics[name]['triangles'],flush=True)
    assert not errors,errors
 def click(key):
    p.locator('#lab-'+key).evaluate('el=>el.click()')
 def setfield(name,v):
    p.eval_on_selector('#lab-'+name,'(e,x)=>{e.value=String(x);e.dispatchEvent(new Event("change",{bubbles:true}))}',v)
 boards=os.getenv('ONLY_BOARD')
 games=os.getenv('ONLY_GAMES')
 if not boards and not games:
  setfield('tile',44);setfield('hero',2);setfield('money',33);setfield('level',3);setfield('item',1);setfield('hour',2)
  click('jump')
  assert p.evaluate('island.session.s.players[0].coins===33&&island.session.s.players[0].hero===2&&island.session.s.players[0].bag[0]===0&&island.session.s.round===7&&island.session.s.config.level===3')
  p.evaluate("island.advance(.8);island.render(0)")
  click('free')
  assert p.evaluate('island.board.freeCamera')
  click('free')
  setfield('motion',7);click('bounds');click('meter');click('toggle')
  p.evaluate('island.render(0);island.afterFrame()')
  screen('dev-panel')
  click('meter');click('bounds');setfield('motion',0)
  setfield('dice','6,6,2,3')
  click('roll')
  assert p.evaluate("island.session.s.stage.toss.total===17")
  setfield('tile',25);click('event')
  assert p.evaluate("island.session.s.stage.type==='trial'")
  setfield('game',69);click('gameplay')
  p.wait_for_function('!island.loading')
  p.evaluate('island.advance(5);island.render(0)')
  assert p.evaluate('island.session.s.challenge.id===70')
  click('end')
  assert p.evaluate('!island.devMode&&!localStorage.getItem("asobiroom.island.dev.v1.resume")')
 p.evaluate('document.querySelector("#lab").hidden=true')
 if not boards and not games:print('DEV desk pass',flush=True)
 p.evaluate("""async()=>{
 const {createMatch}=await import('/src/game/engine.ts');
 window.poseBoard=(n,phase)=>{
 const s=createMatch({humans:4,game:9,mode:'adventure',level:1,heroes:[0,1,2,3]},199);
 const i=n===44?1:n===61?2:0;
 const a=[0,2,3][i];s.active=a;s.round=[2,8,12][i];
 s.order=[a,...[0,1,2,3].filter(x=>x!==a)];s.stage={type:'turn'};
 s.players.forEach((p,j)=>{
   p.pos=[[7,8,5,3],[43,46,44,42],[63,60,59,61]][i][j];
   p.coins=[[12,15,8,6],[24,31,18,29],[32,40,27,36]][i][j];
 });
 if(n===80){s.stage={type:'treasure'};s.players[0].pos=80;s.winner=0;s.round=12}
 island.launch(s,undefined,true);
 island.time=[1.34,1.56,1.39][i];
 island.advance(n===80?4.12:1.26);
 if(phase==='map')island.showMap(n);
 island.render(0);
 };
 window.poseGame=async (id,t)=>{
   const s=createMatch({humans:1,game:id,mode:'free',level:2,heroes:[0,1,2,3]},199);
   s.challenge.seed=id===9?84:4;s.stage={type:'play'};
   island.launch(s,undefined,true);
   while(island.loading)await new Promise(r=>setTimeout(r,50));
   if([9,18,36].includes(id)){
    const m=island.stage.view.material;
    for(let i=0;m.map.isDataTexture&&i<180;i++)await new Promise(r=>setTimeout(r,50));
    if(!m.map.image.width||m.map.isDataTexture)throw new Error('Stage material failed to load');
   }
   island.session.poll=()=>[null,null,null,null];
   island.advance(t+3.242);island.render(0);
 };
 }""")
 for n,kind in [(7,'turn'),(44,'turn'),(61,'turn'),(7,'map'),(80,'treasure')]:
    if games:continue
    if boards and (kind!='turn' or (boards!='all' and str(n) not in boards.split(','))):continue
    p.evaluate('([n,k])=>poseBoard(n,k)',[n,kind])
    screen('board-'+(str(n) if kind=='turn' else kind))
 for n,t in [(9,4.05),(18,3.2),(36,0.55),(51,3.93),(60,1.27),(65,2.72),(70,2.8)]:
    if boards or (games and str(n) not in games.split(",")):continue
    p.evaluate('([n,t])=>poseGame(n,t)',[n,t])
    screen('game-'+str(n))
 assert not errors,errors
 b.close()
