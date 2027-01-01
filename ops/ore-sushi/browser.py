"""Run with node ops/ore-sushi/local.mjs <build> 4319. The clock and inspection
hooks only exist in this test tab. Gameplay and worker run the actual bundle."""

import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright
from fixtures import route_draws

out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
url = "http://127.0.0.1:4319/dev/ore-sushi/"
args = [
    "--use-gl=angle",
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--enable-gpu",
]
hook = """
window.qa={
  game:()=>({state,fish,ready:!!view,stats:view.stats(),ticks:run.ticks,x:run.x,y:run.y,d:run.distance,hits:run.hits,avoids:run.avoids,score:run.score,laps:run.laps}),
  advance:t=>frame(last+t*1000),
  ticks(n){while(run.ticks<n&&!run.caught)tick();hud();if(run.caught&&state==='game')caught()},
  render(){view.draw(run,time,.12,state==='title'||state==='selection',end,state==='selection')},
  drive(){
    const next=run.events.find(e=>!e.plate&&!e.done)
    const eta=(next.contact-run.distance)/run.v
    const k=next.pair ? (eta<.22&&eta>.17&&!run.y?4:0) : next.side>0?1:2
    run.step(k)
  },
  fly(laps){
    while(!run.caught&&run.laps<laps)this.drive()
    hud()
  },
  seek(move,laps,seconds){
    run=new Run(0,onEvent,13)
    while(!run.caught && run.laps<=laps){
      const e=run.events.find(e=>!e.done&&!e.plate)
      if(run.laps===laps && e.move===move && run.eta(e)<seconds){
        hud()
        view.draw(run,run.clock,.6)
        return [guestName(e),run.eta(e),document.querySelector('#reaction').innerText]
      }
      this.drive()
    }
    throw Error('Missing action: '+move)
  },
  approach(person){
    // Use a complete run and steering from the warning, without moving
    // a seat or hand to stage any of the poses.
    const limit=run.laps+10
    let e
    while(!run.caught&&run.laps<limit){
      e=run.events.find(v=>!v.plate&&!v.done)
      if(e.person===person&&e.pair===(person===5)&&!e.missed&&run.eta(e)<.233)break
      this.drive()
    }
    if(run.caught||run.laps>=limit||!e.warned)throw Error('No telegraphed approach for '+person)
    time=run.ticks/120
    hud()
    view.draw(run,time,.48)
    return [guestName(e),run.laps,run.ticks,e.side,run.eta(e),e.pair,run.avoids,run.points]
  },
  dodge(){
    const e=run.events.find(v=>!v.plate&&!v.done)
    while(!run.caught&&!e.done)this.drive()
    if(run.caught)throw Error('Unavoidable reach on lap '+run.laps)
    hud()
    view.draw(run,run.ticks/120,.18)
    return [run.avoids,run.points,document.querySelector('#bonus').textContent]
  },
  preview(lap=0){
    run=new Run(0,onEvent,13)
    const limit=lap+1
    while(!run.caught&&run.laps<limit){
      const {current,next,banner,following,red,glint}=signals(run)
      if(run.laps===lap&&next&&current.side!==next.side&&!current.pair&&!next.pair&&run.eta(current)<.29){
        time=run.ticks/120
        hud()
        view.draw(run,time,.48)
        return [banner,following,run.laps+1,run.eta(current),run.eta(next),red,glint]
      }
      this.drive()
    }
    throw Error('No consecutive warnings')
  },
  taste(lap,seat){
    // Reach this diner through normal movement. The clock and camera are
    // then sampled at the same point in each eating animation.
    run = new Run(0)
    while(!run.caught&&run.laps<=lap){
      const next=run.events.find(e=>!e.plate&&!e.done)
      if(Math.floor(next.d/LENGTH)===lap && next.seat.index===seat)
        run.step(next.side>0?2:1)
      else this.drive()
    }
    if(!run.caught || run.caught.seat.index!==seat || run.laps!==lap)
      throw Error('Wrong diner for seat '+seat)
    show('cinema')
    end=3.67
    document.querySelector('#cinema b').textContent='ごちそうさまでした。'
    view.draw(run,run.ticks/120+end,.2,false,end)
    return [guestName(run.caught),run.score]
  }
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=args)
    page = b.new_page(
        viewport={"width": 390, "height": 844}, has_touch=True, accept_downloads=True
    )
    page.set_default_timeout(90000)
    errors = []
    requests = []

    def route(r):
        if not r.request.url.startswith(url):
            errors.append("outbound " + r.request.url)
            r.abort()
            return
        requests.append(r.request.url[len(url) :])
        if r.request.url.endswith("main.js"):
            res = r.fetch()
            r.fulfill(
                response=res,
                body=res.text().replace("requestAnimationFrame(frame)", "void 0")
                + hook,
            )
        else:
            r.continue_()

    page.route("**/*", route)
    # 1 and 3 keep the original opening for the drift, bump and
    # first-contact photographs. 13 and 14 exercise both animals.
    page.add_init_script(route_draws([1, 2, 3, 1, 13, 14]))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console",
        lambda m: print("console", m.text[:300], flush=True)
        if m.type == "error"
        else None,
    )
    page.add_init_script("""window.open=url=>{window.intent=url}
      localStorage.setItem('asobiroom.dev.profile.v2',JSON.stringify({name:'試食係'}))
      localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'medium'}))""")
    t = time.time()
    page.goto(url)
    page.wait_for_function("window.qa && document.querySelector('#loading').hidden")
    print("startup", time.time() - t, flush=True)

    def game():
        return page.evaluate("qa.game()")

    def shot(name):
        page.screenshot(path=str(out / (name + ".png")))
        print(name, game(), flush=True)

    def render(name):
        page.evaluate("qa.render()")
        shot(name)

    def click(selector):
        page.locator(selector).first.click()

    def advance(dt):
        # Keep ordinary manual frames within the same cap used in play.
        # The stall checks below call qa.advance directly for a single gap.
        while 0.1 < dt <= 0.25:
            page.evaluate("qa.advance(.1)")
            dt -= .1
        page.evaluate("t=>qa.advance(t)", dt)

    def size(w, h):
        page.set_viewport_size({"width": w, "height": h})

    render("title")
    click("#favorite")
    assert page.get_attribute("#favorite", "aria-pressed") == "true"
    click("#choose")
    for i in range(1, 6):
        click("#next")
        assert game()["fish"] == i
    render("choose")
    click("#next")
    click("#decide")
    assert game()["fish"] == 0
    click("[data-open=guide]")
    page.evaluate("Promise.all(document.querySelector('#guide').getAnimations().map(a=>a.finished))")
    assert page.locator("#guide").evaluate("d=>d.scrollTop===0")
    assert "片側の手は空中" in page.inner_text("#guide")
    assert "両側" in page.inner_text("#guide .escapes")
    shot("guide")
    click("#guide [data-close]")
    size(568, 320)
    click("[data-open=guide]")
    assert page.locator("#guide").evaluate("d=>d.scrollTop===0")
    click("#guide [data-close]")
    size(390, 844)
    click("[data-open=settings]")
    click("#mute")
    click("#measure")
    page.select_option("#quality", "low")
    click("#settings [data-close]")
    assert page.evaluate("JSON.parse(localStorage.getItem('ore-sushi-v1-prefs')).mute")
    page.tap("#start")
    assert game()["state"] == "game"
    assert page.locator("#game.economical").count() == 1
    assert page.locator("#alert").evaluate("el => getComputedStyle(el).backgroundImage") == "none"
    cdp = page.context.new_cdp_session(page)

    def center(name, i):
        r = page.locator(name).bounding_box()
        return {"id": i, "x": r["x"] + r["width"] / 2, "y": r["y"] + r["height"] / 2}

    def touch(t, points):
        cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": points})

    left, jump = center("#left", 1), center("#jump", 2)
    touch("touchStart", [left])
    touch("touchStart", [left, jump])
    advance(0.18)
    assert game()["x"] < -0.04 and game()["y"] > 0.08
    touch("touchEnd", [])
    shot("touch")
    assert page.evaluate("scrollY===0 && visualViewport.scale===1")
    page.keyboard.press("Escape")
    assert game()["state"] == "paused"
    n = game()["ticks"]
    advance(0.5)
    assert game()["ticks"] == n
    size(844, 390)
    shot("pause")
    page.keyboard.press("Escape")
    assert game()["state"] == "game"
    page.keyboard.down("d")
    advance(0.23)
    advance(0.23)
    page.keyboard.down("Space")
    advance(0.2)
    assert game()["x"] > 0.08 and game()["y"] > 0.07
    assert page.locator("#jump.down, #right.down").count() == 2
    page.keyboard.up("Space")
    page.keyboard.up("d")
    assert not page.locator("#controls .down").count()
    shot("landscape")
    page.keyboard.down("ArrowLeft")
    # Hold the turn across the possible first cat warning.
    for _ in range(5):
        advance(0.10)
    page.keyboard.up("ArrowLeft")
    assert game()["x"] < 0 and game()["hits"] == 0
    page.keyboard.down("ArrowRight")
    for _ in range(5):
        advance(0.09)
    page.keyboard.up("ArrowRight")
    assert game()["hits"] == 1
    assert page.inner_text("#meter").endswith(" fps")
    page.keyboard.press("Escape")
    click("#paused [data-home]")
    size(390, 844)
    click("#start")
    left, right, jump = center("#left", 1), center("#right", 2), center("#jump", 3)
    touch("touchStart", [left])
    advance(0.10)
    assert game()["x"] < 0
    touch("touchStart", [left, jump])
    touch("touchMove", [dict(right, id=1), jump])
    page.wait_for_selector("#right.down")
    assert not page.locator("#left.down").count()
    assert page.locator("#jump.down").count()
    advance(0.22)
    assert game()["x"] > 0 and game()["y"] > 0.1
    touch("touchEnd", [])
    assert not page.locator("#controls .down").count()
    touch("touchStart", [right])
    touch("touchStart", [right, left])
    advance(0.24)
    assert game()["x"] < 0
    touch("touchEnd", [])
    page.keyboard.down("a")
    page.keyboard.down("d")
    advance(0.20)
    assert game()["x"] > 0
    assert page.locator("#right.down").count() and not page.locator("#left.down").count()
    page.keyboard.up("d")
    assert page.locator("#left.down").count()
    for _ in range(3):
        advance(0.07)
    assert game()["x"] < 0
    page.keyboard.up("a")
    print("slide, jump and overlapping directions passed", flush=True)
    page.keyboard.press("Escape")
    click("#paused [data-home]")
    click("#start")
    start_ticket = time.monotonic()
    page.evaluate("qa.ticks(314)")
    render("danger")
    page.wait_for_timeout(max(1, 3300 - (time.monotonic() - start_ticket) * 1000))
    advance(0.1)
    advance(0.1)
    assert game()["state"] == "cinema"
    shot("capture")
    advance(1.17)
    advance(1.42)
    shot("eat")
    click("#skip")
    page.wait_for_function(
        "!document.querySelector('#stats dd:nth-child(4)').textContent.includes('集計')"
    )
    page.wait_for_timeout(600)
    shot("result")
    assert "1位" in page.inner_text("#stats"), page.inner_text("#stats")
    for w, h in [(1152, 648), (844, 390), (568, 320), (320, 568)]:
        size(w, h)
        page.wait_for_timeout(180)
        bounds = page.evaluate("""()=>{
          const r=document.querySelector('#result')
          r.scrollTop=0
          return [r.scrollHeight,r.clientHeight,r.querySelector('#slip').getBoundingClientRect().top-r.getBoundingClientRect().top]
        }""")
        print("result bounds", w, h, bounds, flush=True)
        page.screenshot(path=str(out / f"result-{w}.png"))
        assert bounds[0] == bounds[1] and bounds[2] >= -1 and page.locator("#retry").is_enabled()
    size(390, 844)
    click("#share")
    message = parse_qs(urlsplit(page.evaluate("window.intent")).query)["text"][0]
    assert all(
        x in message for x in ["28", "サーモン", "0周", "即完売", "#俺は回転寿司"]
    )
    with page.expect_download() as download:
        click("#save")
    download.value.save_as(out / "social.png")
    click("#result [data-open=ranking]")
    page.wait_for_selector("li")
    assert "試食係" in page.inner_text("ol")
    page.select_option("#period", "week")
    page.select_option("#board", "0")
    page.wait_for_selector("li")
    shot("ranking")
    click("#ranking [data-close]")
    click("#retry")
    assert game()["state"] == "game" and game()["ticks"] == 0 and game()["score"] == 0
    size(1280, 720)
    page.evaluate("qa.ticks(304)")
    render("desktop")
    size(390, 844)
    page.keyboard.down("a")
    advance(0.09)
    advance(0.09)
    page.keyboard.up("a")
    advance(0.09)
    assert game()["avoids"] == 1
    page.evaluate("qa.fly(11)")
    render("lap12")
    assert game()["laps"] == 11
    page.keyboard.press("Escape")
    click("#paused [data-home]")
    size(320, 568)
    render("small")
    page.evaluate("document.documentElement.setAttribute('data-asobi-theme','light')")
    click("[data-open=settings]")
    page.wait_for_timeout(300)
    shot("settings-light")
    click("#publish")
    click("#settings [data-close]")
    n_before = len([r for r in requests if r.startswith("ranks")])
    click("#start")
    page.evaluate("qa.ticks(395)")
    render("small-grip")
    page.evaluate("qa.advance(4)")
    assert game()["state"] == "result"
    assert "非公開" in page.inner_text("#stats")
    click("#retry")
    advance(0.07)
    page.evaluate("qa.advance(2)")
    assert game()["state"] == "game" and 36 <= game()["ticks"] <= 39
    # At 0.85 s the old fixed start window had expired. There is no
    # warning yet, so a slow initial resize must not open a pause dialog.
    page.evaluate("qa.ticks(102)")
    assert not page.locator("#alert").is_visible()
    page.evaluate("qa.advance(.8)")
    assert game()["state"] == "game" and game()["ticks"] == 114
    # On the very first visible cue a long stall must preserve every tick.
    page.evaluate("""()=>{
        for(let i=115; i<=240 && document.querySelector('#alert').hidden; i++) qa.ticks(i)
    }""")
    assert page.locator("#alert").is_visible()
    warned = game()["ticks"]
    page.evaluate("qa.advance(.8)")
    assert game()["state"] == "paused" and game()["ticks"] == warned
    click("#resume")
    page.evaluate("qa.ticks(240)")
    assert page.locator("#alert").is_visible()
    page.evaluate("qa.advance(2)")
    assert game()["state"] == "paused"
    assert game()["ticks"] == 240
    click("#resume")
    advance(0.07)
    advance(0.07)
    assert game()["state"] == "game" and 255 <= game()["ticks"] <= 258
    size(390, 844)
    # In draw 14 the visitor precedes the cat. Catch the child on lap 2
    # while that family is still in the restaurant.
    def unguided():
        assert not page.locator("#alert").is_visible()
        assert not page.locator("#hand-next").is_visible()
        assert page.locator("#hand-now").text_content() == ""
        assert page.locator("#hand-next b").text_content() == ""
        assert not page.locator("#game.leap, #controls .escape, #alert.urgent, #alert.prepare").count()
        return page.locator("#stage").get_attribute("aria-label")

    for kind in [9, 7, 1, 8, 0, 5, 3, 2, 6, 4]:
        who, lap, tick, side, eta, pair, avoids, points = page.evaluate(
            "p=>qa.approach(p)", kind
        )
        warning = page.inner_text("#alert")
        print(who, lap + 1, tick, round(eta, 4), warning, flush=True)
        assert 0.21 < eta < 0.234
        if lap:
            assert ("両側" if pair else "右" if side > 0 else "左") + "に赤い波、接近" in unguided()
        else:
            assert ("ジャンプ" if pair else "左へ" if side > 0 else "右へ") in warning
            if kind in (7, 8):
                assert ("猫" if kind == 7 else "犬が2回") in warning
            if kind == 9:
                assert "宇宙人" in warning
        page.screenshot(path=out / f"reach-{kind}.png")
        after, pts, bonus = page.evaluate("qa.dodge()")
        assert after - avoids == (2 if pair else 1)
        assert bonus.endswith("+" + str(pts - points))
        if pair:
            assert "ダブル" in bonus
            page.screenshot(path=out / "double.png")
    now, following, lap, eta, future, red, glint = page.evaluate("qa.preview()")
    print("cue order", lap, now, following, round(eta, 3), round(future, 3))
    assert now and now in page.inner_text("#hand-now") and following and red != glint
    assert following == page.inner_text("#hand-next b")
    assert future > eta > 0
    for width, height in [(320, 568), (390, 844), (568, 320), (844, 390), (1280, 720)]:
        size(width, height)
        render("preview-" + str(width))
        current = page.locator("#hand-now").bounding_box()
        nxt = page.locator("#hand-next").bounding_box()
        assert current["x"] >= 0 and current["x"] + current["width"] < nxt["x"]
        assert nxt["x"] + nxt["width"] <= width and nxt["y"] + nxt["height"] <= height
    size(390, 844)
    page.evaluate("qa.dodge()")
    assert following in page.inner_text("#hand-now")
    page.screenshot(path=out / "preview-after.png")
    now, following, lap, eta, future, red, glint = page.evaluate("qa.preview(1)")
    assert lap == 2 and not now and not following and red != glint
    assert red + "に赤い波" in unguided() and "奥の" + glint + "に予兆" in unguided()
    for width, height in [(320, 568), (390, 844), (844, 390), (1280, 720)]:
        size(width, height)
        render("wave-" + str(width))
    size(390, 844)
    page.evaluate("qa.dodge()")
    assert glint + "に赤い波" in unguided()
    render("wave-after")
    for move, lap, seconds, label in [
        ("alien", 0, 1.02, "宇宙人"),
        ("feint", 1, 0.91, "フェイント客"),
        ("chase", 1, 0.64, "欲張り客"),
        ("choice", 1, 0.88, "優柔不断な客"),
        ("family", 2, 1.19, "親子連れ"),
        ("steal", 2, 0.32, "横取り客"),
        ("staff", 3, 0.94, "店員"),
        ("feint", 4, 0.89, "フェイント客"),
        ("pair", 9, 0.51, "グループ客"),
    ]:
        who, eta, dialogue = page.evaluate(
            "args=>qa.seek(...args)", [move, lap, seconds]
        )
        assert label == who and seconds - 0.01 < eta <= seconds
        assert page.locator("#reaction").is_visible() and dialogue
        print("gesture", move, lap + 1, round(eta, 3), dialogue, flush=True)
        if lap:
            assert "赤い波" in unguided()
        if move == "pair":
            assert "全員" in dialogue and "両側に赤い波、接近" in unguided()
        if move == "family":
            assert "取って" in dialogue
        page.screenshot(path=out / f"gesture-{move}-{lap + 1}.png")
    for style, (lap, seat) in enumerate(
        [(0, 9), (0, 33), (0, 22), (0, 46), (0, 38), (3, 33), (3, 1), (2, 7)]
    ):
        who, score = page.evaluate("([lap,seat])=>qa.taste(lap,seat)", [lap, seat])
        print("meal", style, who, score, flush=True)
        page.screenshot(path=out / f"meal-{style}.png")
    assert len([r for r in requests if r.startswith("ranks")]) == n_before
    assert not errors, errors
    print("ranks requests", [r for r in requests if r.startswith("ranks")])
    print("PASS", flush=True)
    b.close()
