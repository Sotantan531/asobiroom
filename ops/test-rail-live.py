"""Real clock smoke and diagnostics with local Chromium and SwiftShader."""
from playwright.sync_api import sync_playwright
from pathlib import Path
origin='http://127.0.0.1:3022'
game=origin+'/treasure-rail/'
src=Path('treasure-rail/game.js').read_text()
anchor='view = createView(' if 'view = createView(' in src else 'view=createView('
assert src.count(anchor)==1
src=src.replace(anchor,'window.diagnostics=()=>view.stats();'+anchor)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--enable-precise-memory-info'])
    pg=b.new_page(viewport=dict(width=390,height=844))
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    pg.on('request',lambda r:errors.append(r.url) if not r.url.startswith(origin) else None)
    pg.route(game+'game.js',lambda r:r.fulfill(body=src,content_type='text/javascript'))
    pg.goto(game)
    pg.wait_for_function('!!window.diagnostics')
    print(pg.evaluate("""()=>{
        const gl=document.querySelector('canvas').getContext('webgl2')
        return {renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
          readyMs:performance.now(), dpr:devicePixelRatio}
    }"""),flush=True)
    pg.locator('#start').click(timeout=60000)
    pg.wait_for_selector('#left')
    pg.keyboard.press('ArrowLeft')
    assert pg.locator('#left').get_attribute('aria-pressed')=='true'
    print(pg.evaluate("""()=>new Promise(resolve=>{
      let n=diagnostics().draws,start=performance.now()
      function check(){
        const ms=performance.now()-start
        if(ms<4600)return requestAnimationFrame(check)
        resolve({seconds:ms/1000,drawsPerSec:1000*(diagnostics().draws-n)/ms,heap: performance.memory.usedJSHeapSize,
          stats:diagnostics(),phase:document.getElementById('app').dataset.scene})
      }
      requestAnimationFrame(check)
    })"""),flush=True)
    pg.keyboard.press('ArrowRight')
    pg.keyboard.press('Enter')
    pg.wait_for_function("['got','fail','result','launch'].includes(document.getElementById('app').dataset.scene)",timeout=20000)
    assert not errors,errors
    print('PASS real-time')
    b.close()
