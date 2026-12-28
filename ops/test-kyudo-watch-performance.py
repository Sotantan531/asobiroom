"""Offline WebGL diagnostic, no test code injected into the application."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import sys

host="http://127.0.0.1:"+str(int(sys.argv[1]))+"/"
out=Path(os.environ.get("KYUDO_SHOTS","/tmp/kyudo-watch"))
out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',
        args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info'])
    page=browser.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
    page.set_default_timeout(120000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(host) else r.abort())
    page.goto(host+'kyudo.html',wait_until='domcontentloaded')
    page.wait_for_selector('#localOpen:enabled')
    print(page.evaluate("""()=>{
      const gl=world.getContext('webgl2');
      const ext=gl?.getExtension('WEBGL_debug_renderer_info');
      return {ready:performance.now(),renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
          heap:performance.memory.usedJSHeapSize,resources:performance.getEntriesByType('resource').length};
    }"""),flush=True)
    page.click('#localOpen')
    page.select_option('[data-rule=play]','watch')
    page.fill('[data-rule=arrows]','20')
    page.click('#localBegin')
    page.wait_for_selector('#spectatorSpeed:visible')
    page.evaluate("""()=>{for(let i=0;i<5;i++)spectatorSpeed.click()}""")
    page.wait_for_function("spectatorSpeed.textContent==='16倍速'")
    for mode in ['wide','dual']:
        page.select_option('#watchAngle',mode)
        page.wait_for_timeout(1400)
        print(mode,page.evaluate("""()=>new Promise(done=>{
            let start,last; const list=[];
            function sample(t) {
                if(!start)start=t;
                if(t>last)list.push(t-last);
                last=t;
                if(t-start<6000||list.length<6)return requestAnimationFrame(sample);
                list.sort((a,b)=>a-b);
                done({fps:list.length*1000/(t-start), duration:t-start,
                    p50:list[Math.floor(.5*list.length)],p95:list[Math.floor(.95*list.length)],
                    n:list.length,heap:performance.memory.usedJSHeapSize,speed:spectatorSpeed.textContent,
                    field:localTable.textContent});
            }
            requestAnimationFrame(sample);
        })"""),flush=True)
        page.screenshot(path=out/('bench-'+mode+'.png'))
    assert not errors,errors
    browser.close()
