"""Benchmark the browser game on loopback. Exposes only read-only game stats.
Auto steering uses standard inputs per fixed step, no forced game state and no
render timestep scaling. Disable online posts before starting."""

import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
w, h = map(int, sys.argv[2:4])
q = sys.argv[4]
url = "http://127.0.0.1:4319/dev/ore-sushi/"
args = [
    "--use-gl=angle",
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--enable-gpu",
]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium", args=args)
    page = b.new_page(
        viewport={"width": w, "height": h},
        has_touch=w < 1000,
        device_scale_factor=2 if w < 1000 else 1,
    )
    page.set_default_timeout(150000)

    def route(r):
        if not r.request.url.startswith(url) or "/ranks" in r.request.url:
            r.abort()
            return
        if r.request.url.endswith("main.js"):
            res = r.fetch()
            code = res.text()
            needle = "  if (canCapture) highlights.add(run, input)"
            assert needle in code
            auto = (
                """  const next=run.events.find(e=>!e.plate&&!e.done)
  const eta=(next.contact-run.distance)/run.v
  input=next.pair ? (eta<.22&&eta>.17&&!run.y?4:0) : next.side>0?1:2
"""
                + needle
            )
            code = (
                code.replace(needle, auto)
                + """
window.sample=()=>({state:state,stats:view.stats(),ticks:run.ticks,lap:run.laps,width:canvas.width,height:canvas.height,heap:performance.memory.usedJSHeapSize})"""
            )
            r.fulfill(response=res, body=code)
        else:
            r.continue_()

    page.route("**/*", route)
    page.on("pageerror", lambda e: print("JS ERROR", e, flush=True))
    page.add_init_script(
        """localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'"""
        + q
        + """',mute:true}));localStorage.setItem('asobiroom-community-publish-v1','off')
 window.samples=[];window.breaks=0
 function step(t){if(window.sample){const s=sample();if(s.state==='paused'){breaks++;document.querySelector('#resume').click()}if(s.state==='game')samples.push({t,...s})}requestAnimationFrame(step)}
 requestAnimationFrame(step)"""
    )
    t = time.time()
    page.goto(url)
    page.wait_for_function("window.sample && document.querySelector('#loading').hidden")
    loading = time.time() - t
    gpu = page.evaluate(
        "g=stage.getContext('webgl2');g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)"
    )
    print("ready", loading, gpu, flush=True)
    page.click("#start")
    n = int(sys.argv[5]) if len(sys.argv) > 5 else 135
    page.wait_for_function("samples.length>=" + str(n), timeout=max(420000, n * 350))
    data = page.evaluate("samples")
    stalls = page.evaluate("breaks")
    print("Long interruptions", stalls, flush=True)
    out.write_text(
        json.dumps(
            {
                "quality": q,
                "stalls": stalls,
                "loading": loading,
                "renderer": gpu,
                "width": w,
                "height": h,
                "samples": data,
            }
        )
    )
    for start in [10, max(len(data) // 2, len(data) - 90)]:
        part = data[start:]
        times = sorted(b["t"] - a["t"] for a, b in zip(part, part[1:]))
        frames = len(times)
        print(
            {
                "frames": frames,
                "fps": frames * 1000 / sum(times),
                "p50": times[frames // 2],
                "p95": times[int(frames * 0.95)],
                "heap_max": max(x["heap"] for x in part),
                "end": part[-1],
            },
            flush=True,
        )
    b.close()
