"""Offline Chromium diagnostic. Compare two local builds by passing their ports.
Reports frame timings on this machine only. No field measurements are inferred.
"""
import sys
from playwright.sync_api import sync_playwright

def measure(browser, port):
    origin = "http://127.0.0.1:" + str(int(port)) + "/"
    page = browser.new_page(viewport=dict(width=1280,height=800), device_scale_factor=1)
    page.set_default_timeout(120000)
    page.on('pageerror',lambda error:print("error",error))
    page.route("**/*",lambda route: route.continue_() if route.request.url.startswith(origin) else route.abort())
    page.goto(origin+"kyudo.html",wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled')
    print(port,page.evaluate("""()=>{
      const gl=world.getContext('webgl2');
      const debug=gl?.getExtension('WEBGL_debug_renderer_info');
      return {ready_ms:performance.now(), renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'fallback',
          heap: performance.memory.usedJSHeapSize, resources:performance.getEntriesByType('resource').length};
    }"""),flush=True)
    page.click('#start')
    page.wait_for_selector('#hold:enabled')
    page.wait_for_timeout(1200)
    print(port,page.evaluate("""()=>new Promise(ok=>{
      let last, start, times=[];
      function frame(now){
        if(!start)start=now;
        if(now>last)times.push(now-last);
        last=now;
        if(now-start<5000||times.length<5)return requestAnimationFrame(frame);
        times.sort((a,b)=>a-b);
        ok({fps:times.length*1000/(now-start),p50:times[Math.floor(times.length*.5)],
          p95:times[Math.floor(times.length*.95)], samples:times.length,heap:performance.memory.usedJSHeapSize,
          duration:now-start});
      }
      requestAnimationFrame(frame);
    })"""),flush=True)
    page.close()

with sync_playwright() as playwright:
    for port in (sys.argv[1:] or ['8771']):
        browser=playwright.chromium.launch(executable_path='/usr/bin/chromium',headless=True,
            args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info'])
        measure(browser,port)
        browser.close()
