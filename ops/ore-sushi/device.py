"""Chromium-only local tests for cutouts, one-tick taps, WebGL restoration
and scene reuse across retries. Use with local.mjs. No ranking calls.
"""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from fixtures import route_draws

url = "http://127.0.0.1:4319/dev/ore-sushi/"
out = Path(sys.argv[1])
out.mkdir(exist_ok=True)
hook = """
window.qa = {
  step: t=>frame(last+t*1000),
  draw: ()=>view.draw(run,time,.1,state==='title',end),
  sample: ()=>({ticks:run.ticks,x:run.x,y:run.y,vx:run.vx,state,pressed,keys:keys.size,touches:touches.size}),
  memory: ()=>({dom:document.getElementsByTagName('*').length,...view.stats()}),
  finish: ()=>{
    let i=0
    while(state==='game'&&i++<700) tick()
    if(!run.caught || run.distance!==run.caught.contact ||
        run.avoids!==0 || run.score!==Math.floor(run.caught.contact*10) ||
        run.score<27 || run.score>30) throw Error('Unexpected score on retry')
    caught()
    view.draw(run,time,.1,false,0)
    document.querySelector('#skip').click()
    if(!document.querySelector('#result').open) throw Error('Missing result')
  },
}
"""

with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=[
            "--use-gl=angle",
            "--use-angle=gl-egl",
            "--ignore-gpu-blocklist",
            "--enable-webgl",
            "--enable-gpu",
        ],
    )
    p = b.new_page(
        viewport={"width": 393, "height": 852},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=1,
    )
    p.set_default_timeout(90000)
    # Warm both guest meshes before checking allocation stability.
    p.add_init_script(route_draws([13, 2, 5, 3, 14, 1] * 6))
    errors = []

    def route(r):
        if not r.request.url.startswith(url) or "/ranks" in r.request.url:
            errors.append("unexpected " + r.request.url)
            r.abort()
        elif r.request.url.endswith("main.js"):
            res = r.fetch()
            r.fulfill(
                response=res,
                body=res.text().replace("requestAnimationFrame(frame)", "void 0")
                + hook,
            )
        else:
            r.continue_()

    p.on("pageerror", lambda err: errors.append(str(err)))
    p.route("**/*", route)
    c = p.context.new_cdp_session(p)

    def area(width, height, top, right, bottom, left):
        p.set_viewport_size({"width": width, "height": height})
        insets = {"top": top, "right": right, "bottom": bottom, "left": left}
        c.send(
            "Emulation.setSafeAreaInsetsOverride",
            {"insets": insets | {k + "Max": v for k, v in insets.items()}},
        )
        return [left, top, width - right, height - bottom]

    def check(names, safe):
        vals = p.evaluate(
            """names=>Object.fromEntries(['main',...names].map(n=>{
    const r=document.querySelector(n).getBoundingClientRect()
    return [n,[r.left,r.top,r.right,r.bottom].map(Math.round)]
   }))""",
            names.split(),
        )
        assert vals.pop("main") == safe
        for selector, (x, y, r, d) in vals.items():
            assert safe[0] <= x < r <= safe[2] and safe[1] <= y < d <= safe[3], (
                selector,
                vals,
            )
            for other, (a, b, c, e) in vals.items():
                if other == selector:
                    continue
                assert min(r, c) <= max(x, a) or min(d, e) <= max(y, b), (
                    selector,
                    other,
                    vals,
                )
        assert p.evaluate("!scrollX && !scrollY && visualViewport.scale===1")
        print("inside", safe, names, flush=True)

    def game(name, safe):
        p.evaluate("qa.draw()")
        check("#score #best #gauge #lap #pause #left #right #jump", safe)
        p.screenshot(path=str(out / (name + ".png")))

    vertical = (393, 852, 59, 0, 34, 0)
    wide = (852, 393, 0, 59, 21, 59)
    safe = area(*vertical)
    p.add_init_script("""localStorage.setItem('asobiroom-community-publish-v1','off')
   localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'low',mute:true}))
   localStorage.setItem('ore-sushi-v1-best','[744928]')""")
    p.goto(url)
    p.wait_for_function("window.qa && document.querySelector('#loading').hidden")
    check("#title>header #sign #start .icons", safe)
    p.tap("#start")
    p.keyboard.press("ArrowRight")
    p.keyboard.press("Space")
    assert p.evaluate("qa.sample().ticks===0")
    p.evaluate("qa.step(.0084)")
    sample = p.evaluate("qa.sample()")
    assert (
        sample["ticks"] == 1
        and sample["x"] > 0
        and sample["y"] > 0
        and sample["state"] == "game"
    )
    assert not any(sample[key] for key in ("pressed", "keys", "touches"))
    print("first step", sample, flush=True)
    game("portrait", safe)
    p.tap("#left")
    p.evaluate("qa.step(.0084)")
    assert p.evaluate("qa.sample().vx<0 && !document.querySelector('.down')")
    game("landscape", area(*wide))
    p.tap("#pause")
    assert p.evaluate("qa.sample().state==='paused'")
    p.tap("#resume")
    safe = area(*vertical)
    p.evaluate("qa.step(.2)")
    assert p.evaluate("qa.sample().state==='game'")
    game("portrait-again", safe)
    # In a browser with the standard test extension, lose the graphics
    # context during live play. The pause must survive restoration.
    lost = p.evaluate("""()=>{
  const canvas=document.querySelector('#stage')
  window.loss=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
  if(!loss)return false
  canvas.addEventListener('webglcontextrestored',()=>window.restored=true,{once:true})
  loss.loseContext()
  return true
 }""")
    if lost:
        p.wait_for_function("qa.sample().state==='paused'")
        before = p.evaluate("qa.sample().ticks")
        p.evaluate("loss.restoreContext()")
        p.wait_for_function("window.restored")
        assert p.evaluate("qa.sample().ticks") == before
        p.tap("#resume")
        p.evaluate("qa.step(.1)")
        assert p.evaluate("qa.sample().ticks") > before
        assert p.evaluate("qa.memory().triangles") > 5000
        p.screenshot(path=str(out / "restored.png"))
        print("context restored", flush=True)
    else:
        print("WEBGL_lose_context unavailable", flush=True)
    p.evaluate("qa.finish()")
    check("#retry #share #save #clip #result>a", safe)
    snapshots = []
    for i in range(1, 31):
        p.evaluate("""()=>{
   document.querySelector('#retry').click()
   const s=qa.sample()
   if(s.ticks||s.x||s.y||s.state!=='game')throw Error('Stale retry')
   qa.step(0.1)
   qa.finish()
  }""")
        if i in (1, 5, 10, 20, 30):
            c.send("HeapProfiler.collectGarbage")
            mem = p.evaluate("qa.memory()")
            heap = c.send("Runtime.getHeapUsage")["usedSize"]
            snapshots.append((mem["dom"], mem["geometries"], mem["textures"]))
            print("retry", i, snapshots[-1], heap, flush=True)
    assert len(set(snapshots[1:])) == 1, snapshots
    # Exercise the direct WebGL path used if colour attachments cannot
    # store floating point values. Keep image fetching and drawing real.
    p.add_init_script("""const gl2=WebGL2RenderingContext.prototype
       const extension=gl2.getExtension
       const list=gl2.getSupportedExtensions
       const supported=k=>!/^EXT_color_buffer_(half_)?float$/i.test(k)
       gl2.getExtension=function(k){return supported(k)?extension.call(this,k):null}
       gl2.getSupportedExtensions=function(){return list.call(this).filter(supported)}
    """)
    p.reload()
    p.wait_for_function("window.qa && document.querySelector('#loading').hidden")
    p.tap("#start")
    p.evaluate("qa.step(.1)")
    stats = p.evaluate("qa.memory()")
    assert stats["triangles"] > 5000
    assert p.evaluate("""()=>{
      const g=document.querySelector('#stage').getContext('webgl2')
      return !g.getExtension('EXT_color_buffer_float') &&
        !g.getExtension('EXT_color_buffer_half_float') && g.getError()===g.NO_ERROR
    }""")
    p.screenshot(path=str(out / "direct.png"))
    p.evaluate("qa.finish()")
    assert p.evaluate("qa.sample().state==='result'")
    print("direct rendering fallback", flush=True)
    assert not errors, errors
    b.close()
    print("PASS")
