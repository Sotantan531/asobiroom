"""Photograph the lap-one handover, a reversal and two successive pairs.
Only the test tab fixes the route and advances the clock. No external traffic.
"""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from fixtures import route_draws

out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scale = int(sys.argv[2]) if len(sys.argv) > 2 else 1
url = "http://127.0.0.1:4319/dev/ore-sushi/"
args = [
    "--use-gl=angle",
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--enable-gpu",
]
hook = """
window.qa = {
  shot(quality){
    if(quality)settings.quality=quality
    time=run.ticks*STEP
    hud()
    view.draw(run,time,.6)
    const {red,closing,glint,banner,following}=signals(run)
    return {lap:run.laps+1,tick:run.ticks,seed:run.seed,red,closing,glint,banner,following,
      combo:run.combo,bumps:run.hits,score:run.score,d:run.distance}
  },
  advance(which,seed=13){
    if(run.seed!==seed)run=new Run(0,onEvent,seed)
    while(!run.caught && run.laps<9){
      const {current:e,next,closing,red,glint}=signals(run)
      const left=e && run.eta(e)
      const lap=run.laps+1
      if(
        (which==='tutorial' && lap===1 && red && !e.pair && left<.26) ||
        (which==='now' && lap===1 && e?.pair && closing) ||
        (which==='seam' && lap===1 && e?.d>LENGTH) ||
        (which==='lesson' && lap===2 && run.ticks-run.lapStart>24) ||
        (which==='single' && lap===2 && e?.move==='chase' && left<.23) ||
        (which==='both' && lap===2 && e?.pair && left<.64) ||
        (which==='bright' && lap===2 && e?.pair && left<.46) ||
        (which==='jump' && lap===2 && e?.pair && left<.10) ||
        (which==='bend' && lap===2 && red==='左' && glint==='右' && left<.2) ||
        (which==='switch' && lap===2 && e?.move==='dog' && left<.59) ||
        (which==='paw' && lap===2 && e?.move==='dog' && e.missed) ||
        (which==='alien' && lap===2 && e?.move==='alien' && left<.49) ||
        (which==='repeat' && lap===7 && e?.pair && next?.pair && left<.10) ||
        (which==='spread' && lap===8 && e?.pair && !closing) ||
        (which==='close' && lap===8 && e?.pair && closing)
      )break
      const k=!e?0:e.pair?(left<.35 && !run.y?4:0):e.side>0?1:2
      run.step(k)
    }
    if(run.caught || run.laps>=9)throw Error('missed '+which)
    return this.shot()
  }
}
"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=args)
    page = browser.new_page(
        viewport={"width": 360, "height": 640},
        device_scale_factor=scale,
        has_touch=True,
    )
    page.set_default_timeout(65000)
    errors = []

    def route(r):
        if not r.request.url.startswith(url) or "/ranks" in r.request.url:
            errors.append(r.request.url)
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

    page.route("**/*", route)
    page.add_init_script(route_draws([13, 1]))
    page.add_init_script("""
      localStorage.setItem('asobiroom-community-publish-v1','off')
      localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'high',mute:true}))
    """)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.tap("#start")

    def shot(name, expr):
        info = page.evaluate("qa." + expr)
        print(name, info, flush=True)
        if name != "lesson":
            # When skipping seconds of play, also expire real-time UI toasts.
            page.evaluate("""() => {
              for(const el of document.querySelectorAll('#message,#bonus,#lesson'))
                for(const a of el.getAnimations())a.finish()
            }""")
        if name in ("tutorial", "now", "retry"):
            assert info["banner"] and info["lap"] == 1
            assert page.locator("#alert").is_visible()
            assert page.locator("#game.leap, #controls .escape").count() == 1
        else:
            assert not info["banner"] and not info["following"]
            assert not page.locator("#alert").is_visible()
            assert not page.locator("#game.leap, #controls .escape").count()
            assert not page.locator("#hand-next").is_visible()
        desc = page.locator("#stage").get_attribute("aria-label")
        labels = info["lap"] >= 2
        assert page.locator("#left span").is_visible() == labels
        assert page.locator("#right span").is_visible() == labels
        assert page.locator("#jump svg").is_visible() == labels
        assert page.locator("#jump i").is_visible() != labels
        for button in ["#left", "#right"]:
            chevron = page.locator(button).evaluate(
                "el => getComputedStyle(el,'::before').display"
            )
            assert (chevron == "none") == labels
        assert info["red"] and info["red"] + "に赤い波" in desc
        assert ("接近" in desc) == info["closing"]
        assert ("予兆" in desc) == bool(info["glint"])
        page.screenshot(path=out / (name + ".png"))
        return info

    for name in [
        "tutorial",
        "now",
        "seam",
        "lesson",
        "single",
        "both",
        "bright",
        "jump",
        "bend",
    ]:
        info = shot(name, f"advance('{name}')")
        if name == "seam":
            assert info["lap"] == 1
        if name == "lesson":
            assert "赤い波" in page.inner_text("#lesson")
        if name == "both":
            assert not info["closing"]
        if name == "bright":
            assert info["closing"] and "二重" in page.locator("#stage").get_attribute(
                "aria-label"
            )
        if name == "bend":
            assert info["red"] == "左" and info["glint"] == "右"
    for w, h, q in [(320, 568, "low"), (844, 390, "medium"), (1280, 720, "auto")]:
        page.set_viewport_size({"width": w, "height": h})
        shot(f"bend-{w}", f"shot('{q}')")
    page.set_viewport_size({"width": 360, "height": 640})
    page.evaluate("qa.shot('high')")
    for name in ["switch", "paw", "alien"]:
        shot(name, f"advance('{name}')")
    for name in ["repeat", "spread", "close"]:
        x = shot(name, f"advance('{name}',0x9e3779b9)")
        assert x["red"] == "両側" and x["closing"] == (name != "spread")
        if name == "repeat":
            assert x["glint"] == "両側"
    page.keyboard.press("Escape")
    assert "今だ" not in page.inner_text("#paused")
    page.tap("#resume")
    shot("resumed", "shot()")
    page.keyboard.press("Escape")
    page.tap("#paused [data-home]")
    page.tap("#start")
    shot("retry", "advance('tutorial',1)")
    assert not errors, errors
    print("PASS")
    browser.close()
