"""Check the new visitor and the two escape rules on the isolated local build.
Only this browser tab controls the clock. No rank requests leave the game.
"""

import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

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
  info(){
    const e=run.caught||run.events.find(e=>!e.done&&!e.plate)
    return {state,seed:run.seed,fish,side:e.side,move:e.move,eta:run.eta(e),x:run.x,y:run.y,score:run.score,avoids:run.avoids,tick:run.ticks}
  },
  to(what,seconds,go=0){
    let e
    while(!run.caught && run.laps===0){
      e=run.events.find(e=>!e.done&&!e.plate)
      if(e.move===what && run.eta(e)<=seconds)break
      if(go && e.move===what){
        pressed=go===3?0:go
      }else if(e.pair){
        if(run.eta(e)<.33 && run.y===0)jump=true
      }else if(e.warned)pressed=e.side>0?1:2
      tick()
    }
    if(run.caught || !e || e.move!==what || !e.warned)throw Error('Missed '+what)
    hud()
    view.draw(run,time,.55)
    return this.info()
  },
  step(n){
    for(let i=0;i<n && !run.caught;i++)tick()
    hud()
    if(run.caught && state==='game')caught()
    view.draw(run,time,n/120,false,end)
    return this.info()
  },
  end(t){
    frame(last+1000*(t-end))
    return this.info()
  }
}
"""

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium", args=args)
    page = b.new_page(
        viewport={"width": 360, "height": 640},
        device_scale_factor=scale,
        accept_downloads=True,
        has_touch=True,
        reduced_motion="reduce",
    )
    page.set_default_timeout(55000)
    errors = []

    def route(r):
        if not r.request.url.startswith(url) or "/ranks" in r.request.url:
            errors.append("unexpected request " + r.request.url)
            r.abort()
            return
        if r.request.url.endswith("main.js"):
            res = r.fetch()
            r.fulfill(
                response=res,
                body=res.text().replace("requestAnimationFrame(frame)", "void 0") + hook,
            )
        else:
            r.continue_()

    page.route("**/*", route)
    page.add_init_script(route_draws([6, 1, 2, 13, 6, 2, 1]))
    page.add_init_script("""
    localStorage.setItem('asobiroom-community-publish-v1','off')
    localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'high',mute:true}))
    window.open=url=>{window.intent=url}
    """)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function("window.qa && document.querySelector('#loading').hidden")

    def shot(name, expr):
        info = page.evaluate("qa." + expr)
        page.screenshot(path=str(out / (name + ".png")))
        print(name, info, flush=True)
        return info

    def result():
        score = page.evaluate("qa.info().score")
        page.tap("#skip")
        page.wait_for_selector("#result[open]")
        page.wait_for_function(
            "score => document.querySelector('#total').textContent === score", arg=f"{score:,} 点"
        )

    page.tap("#start")
    shot("visitor", "to('alien',1.22,2)")
    assert "宇宙人" in page.inner_text("#hand-now")
    assert not page.locator("#game.economical").count()
    assert "gradient" in page.locator("#alert").evaluate("el => getComputedStyle(el).backgroundImage")
    assert page.locator("#left.escape").count() == 1
    assert page.locator("#right.escape").count() == 0
    shot("lean", "to('alien',0.74,3)")
    shot("reach", "to('alien',0.34,3)")
    page.tap("#jump")
    assert shot("high", "step(25)")["y"] > 0.15
    info = shot("pinch", "step(20)")
    assert info["move"] == "alien" and info["y"] > 0.17 and info["state"] == "cinema"
    assert info["avoids"] == 1
    assert "サンプル確保" in page.inner_text("#cinema")
    for name, t in [("rise", .75), ("table", 1.78), ("bite", 2.92), ("smile", 3.59)]:
        shot(name, f"end({t})")
    assert "地球、ウマイ" in page.inner_text("#cinema")
    result()
    assert "宇宙人" in page.inner_text("#last")
    assert "空中" in page.inner_text("#tip") and "左" in page.inner_text("#tip")
    shot("result", "info()")
    page.tap("#share")
    intent = parse_qs(urlsplit(page.evaluate("intent")).query)["text"][0]
    assert "宇宙人" in intent and "サーモン" in intent
    with page.expect_download() as download:
        page.tap("#save")
    download.value.save_as(out / "card.png")

    page.tap("#retry")
    shot("single", "to('hand',.36,3)")
    page.keyboard.press("Space")
    info = shot("caught", "step(45)")
    assert info["state"] == "cinema" and info["avoids"] == 0 and info["y"] > .17
    shot("human", "end(2.68)")
    shot("diner", "end(3.55)")
    result()

    page.tap("#retry")
    shot("reverse", "to('hand',.38,3)")
    page.tap("#jump")
    page.evaluate("qa.step(12)")
    page.keyboard.down("ArrowRight")
    info = shot("recover", "step(36)")
    page.keyboard.up("ArrowRight")
    assert info["state"] == "game" and info["y"] > .14 and info["avoids"] == 1
    shot("double", "to('pair',.84)")
    assert "準備" in page.inner_text("#hand-now")
    info = shot("now", "to('pair',.44)")
    assert "今だ" in page.inner_text("#hand-now")
    assert page.locator("#game.leap").count()
    page.tap("#jump")
    success = shot("clear", "step(54)")
    assert success["state"] == "game" and success["avoids"] == info["avoids"] + 2

    page.keyboard.press("Escape")
    page.tap("#paused [data-home]")
    page.tap("#start")
    shot("cat", "to('cat',.34,3)")
    page.tap("#jump")
    info = shot("paw", "step(42)")
    assert info["state"] == "cinema" and info["y"] > .17 and info["move"] == "cat"
    result()

    page.tap("#retry")
    page.set_viewport_size({"width": 844, "height": 390})
    shot("wide", "to('alien',.84,2)")
    info = shot("wide-catch", "step(146)")
    assert info["move"] == "alien" and info["state"] == "cinema"
    shot("wide-meal", "end(2.54)")
    result()
    page.tap("#retry")
    page.set_viewport_size({"width": 320, "height": 568})
    shot("small", "to('alien',.52,2)")
    page.tap("#jump")
    info = shot("small-catch", "step(90)")
    assert info["state"] == "cinema" and info["move"] == "alien"
    result()
    shot("small-result", "info()")
    page.tap("#retry")
    page.set_viewport_size({"width": 390, "height": 844})
    shot("left", "to('alien',.55,1)")
    assert page.locator("#right.escape").count()
    info = shot("left-catch", "step(100)")
    assert info["state"] == "cinema" and info["side"] < 0
    shot("left-meal", "end(2.53)")
    assert not errors, errors
    print("PASS")
    b.close()
