"""Run the local live clock smoke and 4.6-second telemetry window on Chromium.
Start a static server at 127.0.0.1:3022. No diagnostic globals are shipped.
"""
import json
import re,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

origin='http://127.0.0.1:3022'
game=origin+'/treasure-rail/'
src=Path('treasure-rail/game.js').read_text()
anchor=r'view\s*=\s*await\s+createView\([^;\n]+\)'
src,n=re.subn(anchor,lambda m: m.group()+';window.diagnostics=()=>view.stats()',src)
assert n==1
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--enable-unsafe-swiftshader','--enable-precise-memory-info'])
    width,height=(1366,768) if 'pc' in sys.argv else (390,844)
    pg=b.new_page(viewport=dict(width=width,height=height),locale='ja-JP',has_touch=width==390,is_mobile=width==390)
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    pg.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    pg.on('request',lambda r:errors.append(r.url) if not r.url.startswith(origin+'/') else None)
    pg.route(game+'game.js',lambda r:r.fulfill(body=src,content_type='text/javascript'))
    pg.goto(game)
    pg.wait_for_function('!!window.diagnostics&&document.getElementById("loading").hidden',timeout=60000)
    pg.evaluate("document.fonts.ready")
    print(json.dumps(pg.evaluate("""()=>{
        const gl=document.querySelector('canvas').getContext('webgl2')
        return {renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
          readyMs:performance.now(), width:innerWidth, bytes:[...performance.getEntriesByType("navigation"),...performance.getEntriesByType("resource")].reduce((t,a)=>t+a.encodedBodySize,0), dpr:devicePixelRatio}
    }""")),flush=True)
    # Use the same window as the previous DEV measurement. Only count submitted
    # frames. A rAF skipped by the GL fence is not a draw.
    pg.evaluate("""()=>{
      window.sample = new Promise(resolve=>{
        function begin() {
          if(document.getElementById('app').dataset.scene!=='ANSWERING')return requestAnimationFrame(begin)
          const start=performance.now(),samples=[]
          let prior=start,draws=diagnostics().draws,raf=0
          function check(){
            const now=performance.now(),ms=now-start,stats=diagnostics()
            raf++
            if(stats.draws!==draws){
              samples.push(now-prior)
              draws=stats.draws
              prior=now
            }
            if(ms<4600)return requestAnimationFrame(check)
            samples.sort((a,b)=>a-b)
            resolve({seconds:ms/1000,drawsPerSec:1000*samples.length/ms,rafPerSec:raf*1000/ms,
              meanFrameMs:(prior-start)/samples.length,p95FrameMs:samples[Math.floor(samples.length*.95)],
              worstMs:samples.at(-1),heap:performance.memory.usedJSHeapSize,stats,
              phase:document.getElementById('app').dataset.scene})
          }
          requestAnimationFrame(check)
        }
        begin()
      })
    }""")
    if pg.locator('#wake').is_visible(): pg.locator('#wake').click()
    pg.wait_for_selector('#start:visible',timeout=60000)
    pg.locator('#start').press('Enter',timeout=60000)
    pg.wait_for_selector('#left:enabled',timeout=30000)
    # Keep the whole 4.6 s window in the questionnaire. The first input now
    # ends it immediately, so exercise the real input path on retry instead.
    sample=pg.evaluate('window.sample')
    assert sample['drawsPerSec']>0
    print(json.dumps(sample),flush=True)
    pg.wait_for_selector('#retry:visible',timeout=60000)
    assert pg.locator('#result h2').inner_text()=='時間切れ'
    # On a busy software renderer a Playwright round trip can consume
    # several seconds. Dispatch both inputs as soon as the real HUD enables
    # the choices, and inspect the resulting DOM in the same browser task.
    pg.evaluate("""()=>{
        const app=document.getElementById('app')
        const left=document.getElementById('left'), right=document.getElementById('right')
        const timer=document.getElementById('timer')
        const observer=new MutationObserver(()=>{
          if(app.dataset.scene!=='ANSWERING'||left.disabled||right.disabled)return
          observer.disconnect()
          window.keyResults=['ArrowLeft','ArrowRight'].map(code=>{
            window.dispatchEvent(new KeyboardEvent('keydown',{key:code,code,bubbles:true,cancelable:true}))
            return [app.dataset.scene,timer.hidden,left.getAttribute('aria-pressed'),
                    right.getAttribute('aria-pressed')]
          })
        })
        observer.observe(app,{attributes:true,attributeFilter:['data-scene']})
    }""")
    pg.locator('#retry').press('Enter')
    pg.wait_for_function('!!window.keyResults',timeout=30000)
    left,right=pg.evaluate('window.keyResults')
    assert left==['ANSWER_LOCKED',True,'true','false'],left
    assert right==left,right
    pg.wait_for_function("['CORRECT','WRONG','RESULT','TRANSITION'].includes(document.getElementById('app').dataset.scene)",timeout=30000)
    assert not errors,errors
    print('PASS real-time')
    b.close()
