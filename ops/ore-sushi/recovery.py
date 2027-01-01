"""Test missing textures, manual recovery and Web Audio controls on loopback.
This browser never posts scores. Observe the live gain nodes without replacing
the browser mixer, audio assets or simulation clock.
"""

import sys
from collections import Counter
from pathlib import Path

from playwright.sync_api import sync_playwright

home = "http://127.0.0.1:4319/dev/ore-sushi/"
out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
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
    page = b.new_page(
        viewport={"width": 360, "height": 640}, has_touch=True, is_mobile=True
    )
    page.set_default_timeout(90000)
    blocked = {"fabric.webp"}
    errors = []
    req = Counter()

    def route(r):
        u = r.request.url
        if not u.startswith(home):
            r.abort()
            return
        name = u[len(home) :]
        req[name] += 1
        if name in blocked or name.startswith("ranks"):
            r.abort()
        else:
            r.continue_()

    page.route("**/*", route)
    page.add_init_script("""localStorage.setItem('asobiroom-community-publish-v1','off')
  if(!localStorage.getItem('ore-sushi-v1-prefs'))localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({fish:0,quality:'low'}))
  const orig=AudioContext.prototype.createGain
  window.mixer=[]
  AudioContext.prototype.createGain=function() {
    window.ac=this
    const gain=orig.call(this)
    mixer.push(gain)
    return gain
  }
 """)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(home)
    retry = page.locator("#loading button")
    retry.wait_for(state="visible")
    print("critical", page.inner_text("#loading"), flush=True)
    assert "再読み込み" in retry.inner_text() and req["fabric.webp"] == 1
    page.screenshot(path=str(out / "retry.png"))
    blocked.clear()
    blocked.update({"dining.webp", "indirect.webp"})
    with page.expect_navigation():
        retry.click()
    page.wait_for_selector("#start")
    page.screenshot(path=str(out / "fallback.png"))
    print("decorative fallback", req["dining.webp"], req["indirect.webp"], flush=True)
    assert req["dining.webp"] >= 2 and req["indirect.webp"] >= 2
    page.click("#title [data-open=settings]")
    page.wait_for_function("window.ac?.state==='running' && mixer.length>=2")
    page.wait_for_function(
        "performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.mp3')).length===3"
    )
    page.locator("#music").fill("0.25")
    page.locator("#fx").fill("0.4")

    def levels(x, y):
        page.wait_for_function(
            "v=>Math.abs(mixer[0].gain.value-v[0])<0.0004 && Math.abs(mixer[1].gain.value-v[1])<0.0004",
            arg=[x, y],
            timeout=9000,
        )
        print(
            "gains",
            page.evaluate("[mixer[0].gain.value,mixer[1].gain.value]"),
            flush=True,
        )

    levels(0.25 * 0.58, 0.4)
    page.check("#mute")
    levels(0, 0)
    page.uncheck("#mute")
    levels(0.25 * 0.58, 0.4)
    page.click("#settings [data-close]")
    page.evaluate(
        """()=>{document.querySelector('#start').click();window.dispatchEvent(new Event('blur'))}"""
    )
    page.wait_for_function(
        "window.ac.state==='suspended' && document.querySelector('#paused').open"
    )
    page.click("#resume")
    page.wait_for_function(
        "window.ac.state==='running' && !document.querySelector('#paused').open"
    )
    page.wait_for_selector("#result[open]")
    assert "非公開" in page.inner_text("#stats")
    assert req["march.mp3"] == req["dining.mp3"] == req["reactions.mp3"] == 1
    assert not any(k.startswith("ranks") for k in req)
    print(
        "pause, resume, result with missing decorative textures, audio downloads",
        req["march.mp3"],
        req["dining.mp3"],
        flush=True,
    )
    blocked.clear()
    page.reload()
    page.wait_for_selector("#start")
    page.click("#title [data-open=settings]")
    levels(0.25 * 0.58, 0.4)
    assert not errors, errors
    print("persisted, no unexpected page errors. PASS", flush=True)
    b.close()
