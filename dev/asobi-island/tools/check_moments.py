"""Play an actual local CPU competition with a reproducible comeback.
Check the public UI commands, playback, one-tap rematch, persistence and pause.
Launch Vite with ISLAND_STATIC=1. Never touches the live portal.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=Path(os.getenv('SHOTS','test-results/moments'))
out.mkdir(exist_ok=True,parents=True)
port=int(os.getenv('PORT','5129'))
quality=int(os.getenv('Q','1'))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),
       args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    p=b.new_page(viewport=dict(width=1066,height=656),device_scale_factor=1)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    p.set_default_timeout(240000)
    p.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings",JSON.stringify({quality:'+str(quality)+',environment:0}))')
    p.goto(f'http://127.0.0.1:{port}/?lab&still')
    def ready():
        p.wait_for_function('window.island?.ready && !island.loading && AsobiRoom.open != null')
        assert not errors,errors
    def capture(name):
        ready()
        p.evaluate("()=>{island.render(0);return document.fonts.ready}")
        p.wait_for_function('[...document.images].every(e=>e.complete&&e.naturalWidth)')
        p.screenshot(path=out/(name+'.jpg'),quality=95,animations='disabled')
        print(name,p.evaluate('island.session.s.stage.type'),flush=True)
    def click(cmd):
        p.locator('[data-cmd="'+cmd+'"]').first.click()
        ready()
    ready()
    # Find a seed with a genuine half-time deficit, never set scores or match outcomes.
    trial=p.evaluate("""async()=>{
       const {loadSim}=await import('/src/mini/registry.ts');
       const {createMatch}=await import('/src/game/engine.ts');
       const {Session}=await import('/src/game/session.ts');
       const make=await loadSim(6);
       const config={mode:'free',humans:1,game:6,level:1,heroes:[0,1,2,3]};
       for(let n=1;n<=128;n++){
         const q=new Session(createMatch(config,n));
         q.setupSim(make);q.act({kind:'next'});q.update(120);
         const st=q.s.stage;
         if(st.comeback && st.order[0]===0 && st.comeback.start>150) {
           island.launch(createMatch(config,n));
           return {seed:n,podium:st};
         }
       }
       throw Error('No comeback found');
    }""")
    print(trial,flush=True)
    ready()
    p.evaluate('island.advance(5)')
    capture('pirates-rules')
    click('next')
    p.evaluate('island.session.poll=()=>[null,null,null,null];island.advance(6.3)')
    capture('pirates')
    p.evaluate('island.advance(120);island.advance(1.5)')
    assert p.evaluate('island.session.s.stage.scores')==trial['podium']['scores']
    assert p.evaluate('island.session.s.stage.comeback')==trial['podium']['comeback']
    capture('comeback')
    record='asobiroom.island.dev.v1.game6.r2'
    plays='JSON.parse(localStorage.getItem("'+record+'")).plays'
    assert p.evaluate(plays)==1
    p.set_viewport_size(dict(width=390,height=844))
    capture('comeback-phone')
    click('watch')
    click('highlight')
    assert p.evaluate('island.session.recorder.data.frames')==trial['podium']['comeback']['start']
    p.evaluate('island.advance(1.5)')
    capture('highlight-phone')
    p.set_viewport_size(dict(width=1066,height=656))
    capture('highlight')
    click('speed')
    assert p.evaluate('island.rate===2')
    click('endWatch')
    assert p.evaluate(plays)==1
    click('rematch')
    assert p.evaluate('island.session.playing && island.session.countdown > 3 && island.session.sim.time===0')
    p.evaluate('island.advance(3.42)')
    p.keyboard.down('Space')
    p.evaluate('island.advance(0.45)')
    assert p.evaluate('island.session.sim.powered(0)')
    p.keyboard.up('Space')
    p.evaluate('island.advance(0.085)')
    assert p.evaluate('island.session.sim.shots.some(x=>x.player===0&&x.charged)')
    p.keyboard.press('p')
    assert p.evaluate('island.shared && AsobiRoom.clock.paused')
    p.keyboard.press('Escape')
    p.evaluate('island.advance(120);island.advance(1.3)')
    assert p.evaluate(plays)==2
    click('next')
    assert p.evaluate('island.session.s.stage.type==="finish"')
    assert p.evaluate('localStorage.getItem("asobiroom.island.dev.v1.resume")') is None
    capture('recommend')
    assert p.evaluate("""()=>{
      const s=island.session.s, id=s.players[s.winner].hero;
      const face=island.host.heroes[id].root.children[2];
      return face.morphTargetInfluences[face.morphTargetDictionary.laugh]>.4;
    }"""), "A previously losing character must celebrate on the first frame of the results screen."
    p.set_viewport_size(dict(width=390,height=844))
    capture('recommend-phone')
    cmd=p.locator('.playNext').get_attribute('data-cmd')
    new_id=int(cmd.split(':')[1])
    config=p.evaluate('island.session.s.config')
    assert new_id!=config['game']
    click(cmd)
    assert p.evaluate('island.session.s.stage.type==="brief"')
    assert p.evaluate('island.session.s.config')=={**config,'game':new_id}
    assert p.evaluate(plays)==2
    assert not errors,errors
    print('OK. Recommendation with the same party. Visible replay, highlights, rematch, keyboard charge, pause and two independent completions.')
    b.close()
