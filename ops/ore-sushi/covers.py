"""Photograph an actual reach just before the first capture. DEV artwork stays
inside this game's private preview package. No external artwork or fonts."""

from base64 import b64decode
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "ore-sushi/covers"
OUT.mkdir(exist_ok=True)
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
    page = b.new_page(viewport={"width": 1440, "height": 810})
    page.set_default_timeout(120000)

    def handle(r):
        uri = urlsplit(r.request.url)
        if uri.netloc != "localhost":
            r.abort()
            return
        rel = uri.path.lstrip("/")
        if rel == "ore-sushi/":
            r.fulfill(
                content_type="text/html",
                body="""<!doctype html><meta charset=utf-8><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>
<canvas></canvas><img id=logo src=logo.webp hidden>
<script type=module>
import {DefaultLoadingManager as manager} from '../billiards/vendor/three.module.min.js'
import {Run} from './rules.js'
import {makeScene} from './scene.js'
let shot=document.querySelector('canvas'),view=makeScene(shot,{quality:'high'})
let run=new Run(0)
view.select(0)
manager.onLoad=async()=>{
  await logo.decode()
  window.photo=(sw,sh,overlay,tick)=>{
    view.resize()
    run=new Run(0,undefined,47)
    while(run.ticks<tick&&!run.caught)run.step(0)
    if (run.caught) throw Error('Cover must show a playable warning')
    view.draw(run,run.ticks/120,.5)
    const canvas=document.createElement('canvas')
    canvas.width=sw; canvas.height=sh
    const g=canvas.getContext('2d')
    g.drawImage(shot,0,0,sw,sh)
    if(overlay){
      const tall=sh>sw
      // Keep the lime-green visitor's eyes and the attacking fingertips
      // in the clear, also when the integrated catalog shrinks the tile.
      const shade=g.createLinearGradient(sw*.78,0,sw*.54,sh*.34)
      shade.addColorStop(0,'#230900aa')
      shade.addColorStop(1,'#21040000')
      g.fillStyle=shade; g.fillRect(0,0,sw,sh*.47)
      const w=sw*(tall?.807:.608)
      g.shadowColor='#1a0500';g.shadowBlur=sw*.011;g.shadowOffsetY=sh*.007
      g.drawImage(logo,sw-w-sw*.016,sh*(tall?-.017:-.013),w,w*572/1800)
    }
    return canvas.toDataURL('image/webp',.88).split(',')[1]
  }
}
</script>""",
            )
        elif rel.startswith(("ore-sushi/", "billiards/vendor/")):
            r.fulfill(path=ROOT / rel)
        else:
            r.abort()

    page.route("**/*", handle)
    page.on("pageerror", lambda e: print(e, flush=True))
    page.goto("http://localhost/ore-sushi/")
    page.wait_for_function("!!window.photo")
    for name, w, h, tick in [
        ("tile", 640, 360, 308),
        ("landscape", 1280, 720, 308),
        ("play", 1344, 756, 308),
        ("portrait", 600, 800, 311),
    ]:
        page.set_viewport_size({"width": w * 2 if w <= 640 else w, "height": h * 2 if w <= 640 else h})
        encoded = page.evaluate("args=>photo(...args)", [w, h, name != "play", tick])
        if name in ["tile", "play"]:
            (OUT / (name + ".webp")).write_bytes(b64decode(encoded))
        else:
            (OUT / (name + ".svg")).write_text(
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><title>俺は回転寿司。</title><image width="{w}" height="{h}" href="data:image/webp;base64,{encoded}"/></svg>'
            )
        print(name, w, h, flush=True)
    b.close()
