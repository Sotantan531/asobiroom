"""Local real-time diagnostic, independent of the virtual test clock.

Run at repository root, with the local server described in kanji-travelers-dev.md.
Reports draw submissions, not screen presents. Never benchmark a public origin.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ORIGIN = 'http://127.0.0.1:3022/'
SAMPLE = """() => new Promise(resolve => {
    const first = viewStats().draws, samples = []
    let last = performance.now(), start = last
    function loop(){
        const t = performance.now()
        samples.push(t-last)
        last = t
        if (t-start < 5000) return requestAnimationFrame(loop)
        resolve({uiFPS: samples.length*1000/(t-start),
          p95ms: samples.sort((a,b)=>a-b)[Math.floor(samples.length*.95)],
          jsHeap: performance.memory.usedJSHeapSize,
          drawsPerSecond: (viewStats().draws-first)*1000/(t-start),
          renderer: viewStats()})
    }
    requestAnimationFrame(loop)
})"""
# Expose counters only in this local browser session. No change to the game clock.
src = Path('kanji-travelers/game.js').read_text()
assert src.count('scene.quality(+') == 1
src = src.replace('scene.quality(+', 'window.viewStats=scene.stats;scene.quality(+')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader','--enable-precise-memory-info'])
    for w,h in [(390,844),(1440,900)]:
        page = browser.new_page(viewport=dict(width=w,height=h),device_scale_factor=1)
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN) else r.abort())
        page.route(ORIGIN+'kanji-travelers/game.js',lambda r:r.fulfill(body=src,content_type='text/javascript'))
        page.goto(ORIGIN+'kanji-travelers/')
        page.screenshot(path='/tmp/menu%d.png'%w)
        page.evaluate("window.t0=performance.now();document.querySelector('#courses button').click()")
        page.wait_for_function("document.querySelector('#clock strong').textContent && !document.querySelector('dialog').open")
        page.wait_for_function("parseFloat(document.querySelector('#clock strong').textContent)<15.9")
        print(w,page.evaluate("""()=>{
          const gl=document.querySelector('canvas').getContext('webgl2')
          return {backend: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
            navigationMs: performance.getEntriesByType('navigation')[0].loadEventEnd,
            courseStartupMs: performance.now()-t0}
        }"""))
        page.wait_for_timeout(1500)
        print(page.evaluate(SAMPLE))
        page.screenshot(path='/tmp/live%d.png'%w)
        page.wait_for_function("document.querySelector('#ready').offsetWidth>0")
        print('timeout ready',page.evaluate('performance.now()-t0'))
        assert not errors, errors
        page.close()
    browser.close()
