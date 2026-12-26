"""Load every lazy stage through the authenticated local preview fixture.
Use the actual DEV debug selector. Validate the active renderer and first HUD frame.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import time,json,os
host='http://127.0.0.1:'+str(int(os.getenv('PORT','5141')))
out=Path(os.getenv('SHOTS','test-results/preview-all'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 t=b.new_context(viewport={'width':844,'height':460},device_scale_factor=1)
 p=t.new_page()
 p.set_default_timeout(210000)
 errors=[];js=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else js.append(r.url.rsplit('/',1)[-1]) if r.url.endswith('.js') else None)
 p.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings",JSON.stringify({quality:1,environment:0}))')
 assert t.request.post(host+'/fixture-login').status==204
 def until(expr):
    end=time.monotonic()+240
    while time.monotonic()<end:
        if errors:raise AssertionError(errors)
        if p.evaluate(expr):return
        p.wait_for_timeout(60)
    raise RuntimeError(expr)
 p.goto(host+'/dev/asobi-island/?debug&lab&still')
 until('window.island?.ready&&document.querySelector("#lab-gameplay")')
 print('loaded shell',js,flush=True)
 initial=js[:]
 p.evaluate('document.getElementById("lab").hidden=true')
 results=[]
 def Go(i):
    p.evaluate("""i=>{
      const field=document.getElementById('lab-game');
      field.value=String(i-1);
      field.dispatchEvent(new Event('change',{bubbles:true}));
      document.getElementById('lab-gameplay').click();
    }""",i)
    until('!island.loading')
    if errors: raise Exception(errors)
    val=p.evaluate("""()=>{
      const s=island.session;
      if(!island.stage||!s.sim)throw Error('missing stage');
      s.poll=()=>[null,null,null,null];
      island.advance(4.32);
      return {id:s.s.challenge.id,playing:s.playing,t:s.sim.time,name:document.querySelector('.miniHud .bandeau .ink')?.textContent};
    }""")
    assert val['id']==i and val['playing'] and val['t']>0 and val['name'],val
    return val
 for i in range(1,71):
    val=Go(i)
    p.evaluate('island.render(0)')
    results.append(val)
    if i%10==0:print('loaded stages',i,'scripts',len(js),flush=True)
    (out/'modules.json').write_text(json.dumps({'games':results,'initial':initial,'scripts':js,'errors':errors},ensure_ascii=False,indent=2))
 assert len({r['name'] for r in results})==70
 assert not errors, errors
 print('all independent stages passed',flush=True)
 for i in [70,66,33,45,51,36,18,9,70]:
    Go(i)
    p.evaluate('island.advance(1.12);island.render(0)')
    p.screenshot(path=out/('mobile-'+str(i)+'.jpg'),quality=93,animations='disabled')
    assert not errors, errors
    print(i,p.evaluate('island.host.stats().memory'),flush=True)
 p.evaluate('document.getElementById("lab-end").click()')
 assert p.evaluate('!island.devMode&&!island.session&&!localStorage.getItem("asobiroom.island.dev.v1.resume")')
 print('done',len(js),errors)
 b.close()
