"""Exercise two or four real browser clients against local workerd (KYUDO-ONLINE.md).

Uses the shipped HTML and modules unchanged. Blocks public HTTP requests.
Optional KYUDO_SHOTS directory captures the client views for visual review.
"""
import argparse
import json
import time
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("port", type=int, default=8771, nargs="?")
cases = ("individual", "team", "enteki", "enteki-team")
parser.add_argument("--case", choices=(*cases, "both", "far", "group", "all"), default="both",
                    help="both = near cases, far = both 60 m cases, group = teammates and observer, all = all five")
parser.add_argument("--gl", action="store_true", help="Use WebGL2 on the first screen")
args = parser.parse_args()
host = f"http://127.0.0.1:{args.port}/"
backend = "http://127.0.0.1:8791/kyudo-online/"
out = os.getenv("KYUDO_SHOTS")
errors = []

# Observe public snapshots and close one transport for the recovery exercise.
# Never send a packet from this test harness, including during shoot-offs.
observe = """
window.WebSocket = class extends WebSocket {
  constructor(...args) {
    super(...args);
    if (!String(args[0]).includes('/kyudo-online/socket/')) return;
    window.testSocket = this;
    this.addEventListener('message', e => {
      if (e.data === 'pong') return;
      const s = JSON.parse(e.data);
      if (s.type === 'state') window.matchState = s;
    });
  }
};
localStorage.setItem('asobiroom-kyudo-audio-v1','0');
"""
club = """
localStorage.setItem('asobiroom-kyudo-equipment-v1', JSON.stringify({
  division: 'separate', lanes: 6,
  roster: ['松','竹','梅','霞','楓','葵'].map((name, i) => ({
    name, gender: i % 2 ? 'female' : 'male', style: i % 2 ? 'shomen' : 'shamen',
    kg: i === 2 ? 40 : 16, model: i % 2 ? 'chikucho' : 'sojin'
  }))
}));
"""


def capture(page, name):
    if out:
        Path(out).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=Path(out) / f"online-{name}.png")


def wait_for_state(page, expression):
    # Playwright wait_for_function uses eval, blocked by the preview CSP.
    deadline = time.monotonic() + (90 if args.gl else 30)
    while not page.evaluate(expression):
        if time.monotonic() > deadline:
            raise TimeoutError((expression, page.evaluate('window.matchState?.turn'), page.locator('#kyudoLive').inner_text() if page.locator('#kyudoLive').count() else errors))
        page.wait_for_timeout(60)


def local_only(route):
    if route.request.url.startswith((host, backend)):
        route.continue_()
    else:
        route.abort()


def open_game(browser, index, size, case):
    w, h = size
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1,
                              reduced_motion="reduce", has_touch=bool(index), is_mobile=bool(index))
    p = ctx.new_page()
    p.set_default_timeout(90000 if args.gl else 30000)
    p.add_init_script(observe + (club if case.endswith("team") else ""))
    p.on("pageerror", lambda e: (print(e,flush=True),errors.append(str(e))))
    p.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    p.route("**/*", local_only)
    p.goto(host + "kyudo.html", wait_until="domcontentloaded")
    p.wait_for_selector("#onlineOpen:enabled")
    if args.gl and not index:
        assert "互換3D" not in p.inner_text("#loadMessage")
    if case == "enteki" and not index:
        p.click("[data-mode=enteki]")
    p.click("#onlineOpen")
    p.fill("[data-key=name]", ["桜庭", "藍川"][index])
    return p


def options(p, **values):
    for key, value in values.items():
        p.select_option("[data-key=" + key + "]", str(value))


def far_options(p, target):
    p.click('[data-distance="60"]')
    options(p, target=target)
    assert p.locator("[data-key=tie]").is_visible() != (p.input_value("[data-key=battle]") == "team")
    assert p.locator("[data-key=tieRule]").is_visible() == (p.input_value("[data-key=battle]") == "team")
    assert p.locator("[data-part=scale]").is_visible() == (target == "enteki")
    p.click('[data-distance="28"]')
    assert p.input_value("[data-key=target]") in ("standard", "star")
    p.click('[data-distance="60"]')
    assert p.input_value("[data-key=target]") == target
    assert p.evaluate("""['#kyudoNet','#kyudoNet [data-page=setup]'].every(q => {
        const e = document.querySelector(q); return e.scrollWidth <= e.clientWidth + 1;
    })""")


def ready(a, b):
    a.click("[data-op=ready]")
    b.tap("[data-op=ready]")
    for p in (a, b):
        p.wait_for_selector("#kyudoLive")
        # Record the visibility changes in the page, so that slow rendering
        # or a screenshot cannot hide a too-short confirmation.
        p.eval_on_selector("#landingView", """view => {
            window.landings = [];
            new MutationObserver(() => {
                const open = landings.at(-1);
                if (open && open.end == null) {
                    if (!view.hidden && view.dataset.turn === open.turn) return;
                    open.end = performance.now();
                }
                if (view.hidden) return;
                landings.push({
                    turn: view.dataset.turn, start: performance.now(), wall: Date.now(),
                    label: view.querySelector('.landing-label').innerText,
                    distance: view.querySelector('.landing-distance').innerText,
                    width: view.getBoundingClientRect().width,
                    paper: !!view.querySelector('canvas').getBoundingClientRect().width
                });
            }).observe(view, {attributeFilter: ['hidden', 'data-turn']});
        }""")
    assert a.evaluate("matchState.players") == b.evaluate("matchState.players")
    assert a.evaluate("matchState.options") == b.evaluate("matchState.options")


def check_landing(shooter, opponent, result, name, dismiss=None):
    serial = result["turn"]["id"]
    seen = f"landings.filter(l => l.turn === '{serial}')"
    wait_for_state(shooter, seen + ".length > 0")
    row = shooter.evaluate(seen + "[0]")
    assert row["label"] and row["width"] > 0, row
    if result["shot"]["ground"]:
        assert not row["paper"] and "手前" in row["label"], row
    else:
        assert row["paper"] and row["distance"].endswith(" cm"), row
        cm = float(row["distance"].split()[-2])
        assert abs(cm - result["distance"] / 10) < .051, (row, result["distance"])
        if result["turn"]["target"] == "enteki":
            assert row["label"] == str(result["verdict"]["points"]) + "点"
    # Local workerd and Chromium share the system clock. Allow for the
    # client's clock estimation when comparing against the public packet.
    impact = result["at"] + result["shot"]["contactTime"] * 1000
    assert row["wall"] >= impact - 100, (row, impact)
    if result["turn"].get("next"):
        seat = result["turn"]["seat"]
        assert shooter.evaluate(f"matchState.turns[{seat}].id !== {serial}")
    shooter.wait_for_selector("#stage.impact-inspect #skipLanding", timeout=2500)
    shooter.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
    capture(shooter, name)
    if dismiss:
        # Skipping the camera must not skip preparation or send a begin
        # command to the next archer, even if the controller is unchanged.
        before = shooter.evaluate("[matchState.turns, matchState.round]")
        assert all(t["began"] is None for t in before[0])
        if dismiss == "key":
            shooter.keyboard.down("s")
            shooter.keyboard.down("s")  # auto-repeat
            shooter.keyboard.up("s")
        elif dismiss == "touch":
            shooter.tap("#skipLanding", timeout=2000)
        else:
            shooter.click("#skipLanding", timeout=2000)
        shooter.wait_for_selector("#landingView", state="hidden", timeout=1200)
        shooter.wait_for_selector("#stage.impact-inspect", state="detached", timeout=1200)
        shooter.wait_for_timeout(350)
        for page in (shooter, opponent):
            assert page.evaluate("[matchState.turns, matchState.round]") == before
        capture(shooter, name + "-return")
    wait_for_state(shooter, seen + "[0].end != null")
    [row] = shooter.evaluate(seen)
    duration = row["end"] - row["start"]
    if dismiss:
        assert duration < 2700, row
    else:
        assert 2700 <= duration < 4500, row
    assert shooter.is_hidden("#skipLanding") and not shooter.locator("#stage.impact-inspect").count()
    assert not opponent.evaluate(seen), "opponent saw the shooter's personal landing panel"
    print(name, row["label"], row["distance"], dismiss or "auto", round(duration), "ms", flush=True)


def shoot(pages, serial, target):
    a, b = pages
    wait_for_state(a, f"window.matchState?.turn?.id === {serial}")
    turn = a.evaluate("matchState.turn")
    p = pages[turn["seat"]]
    other = pages[1 - turn["seat"]]
    if target in ("star", "enteki"):
        p.wait_for_selector("[data-hud=skip]")
        assert not other.locator("[data-hud=skip]").is_visible()
        if p == a:
            p.keyboard.press("s")
        else:
            p.tap("[data-hud=skip]")
        for client in pages:
            wait_for_state(client, f"matchState.turn?.id === {serial} && matchState.turn.skipped")
            assert client.evaluate("matchState.turn.began") is None
    p.wait_for_selector("[data-hud=hold][aria-disabled=false]")
    assert turn["kind"] == ("regular" if serial <= 4 else "enkin")
    assert turn["target"] == ("line" if serial > 4 else target)
    # Ground both sides until enkin at 28 m. At 60 m score on the phone
    # during regulation so the browser scorebook must accumulate points.
    far = target == "enteki"
    full = p == b and (far or serial > 4)
    if p == a:
        p.keyboard.down("Space")
    else:
        cdp = p.context.new_cdp_session(p)
        def touch(kind, points):
            cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        touch("touchStart", [{"x": 300, "y": 600}])
    wait_for_state(p, "matchState.turn.began != null")
    if full:
        # Same three-part gesture as the practice game. Open 18% of 390
        # CSS pixels, reach daisan horizontally, then open and settle.
        span = 390 * .18 * 1.02
        x, y = 300, 600
        for dx, dy, ms in [(0,-1,1400),(-.62,0,880),(-.49,.69,1780)]:
            p.wait_for_timeout(ms)
            x += span * dx
            y += span * dy
            touch("touchMove", [{"x": x, "y": y}])
        wait_for_state(p, "document.querySelector('[data-hud=phase]').textContent.startsWith('会')")
        start = turn["initial"]
        # Same pixels/radian as the UI. Aim, charge, contact and hit are
        # still calculated by the deployed modules and the room itself.
        drift = turn["wind"] * (0.0068 if far else 0.002)
        touch("touchMove", [{"x": x - (start["x"] + drift) * 390 / 0.115,
                             "y": y + start["y"] * 390 / 0.115}])
        wait_for_state(p, "document.querySelector('[data-hud=phase]').textContent.startsWith('会')")
        # The sight positions two marks around a zero-size origin.
        assert p.locator("#onlineSight i").is_visible() == far
        assert other.locator("#onlineSight i").is_hidden()
        capture(p, "enteki-kai-mobile" if far else "kai-mobile")
        wait_for_state(p, "document.querySelector('[data-hud=help]').textContent.includes('100%')")
        p.wait_for_timeout(160)
    if p == a:
        p.keyboard.up("Space")
    else:
        touch("touchEnd", [])
        cdp.detach()
    for client in (other, p):
        wait_for_state(client, f"matchState.last?.turn.id === {serial}")
    result = other.evaluate("matchState.last")
    assert result == p.evaluate("matchState.last")
    assert result["early"] != full
    if full:
        assert result["verdict"]["charge"] > 98 and result["distance"] is not None
        assert abs(result["turn"]["aim"]["y"]) < 0.0001
    else:
        assert result["shot"]["ground"]
    if full or p.evaluate("matchState.phase === 'ended'"):
        check_landing(p, other, result, f"landing-{target}-{serial}")
    if far:
        assert result["shot"]["target"]["z"] == -60
        assert result["verdict"]["hit"] == full
        points = result["verdict"]["points"]
        assert points in ((3, 5, 7, 9, 10) if full else (0,))
        book = p.evaluate("matchState.round")
        assert book == other.evaluate("matchState.round")
        assert book["scores"][turn["seat"]][0][-1] == points
        assert book["points"] == [0, sum(book["scores"][1][0])]
        if full and serial <= 2:
            for seat, client in enumerate(pages):
                count = f"自 {book['points'][seat]}点 ／ 相 {book['points'][1-seat]}点"
                wait_for_state(client, f"document.querySelector('[data-hud=count]').textContent === '{count}'")
                capture(client, f"enteki-hit-{seat}")
    print("shot", serial, turn["kind"], turn["seat"], "mm", result["distance"], flush=True)


def individual(a, b, far):
    if far:
        assert a.locator('[data-distance="60"]').get_attribute("aria-pressed") == "true"
        assert b.locator('[data-distance="28"]').get_attribute("aria-pressed") == "true"
        far_options(a, "enteki")
        options(a, arrows=2)
        capture(a, "enteki-setup")
    else:
        options(a, arrows=2, target="star", tie="enkin")
        capture(b, "setup")
    a.click("[data-op=private]")
    a.wait_for_selector("[data-part=code]")
    code = a.inner_text("[data-part=code]")
    b.fill("[data-key=code]", code)
    b.tap("[data-op=join]")
    for p in (a, b):
        p.wait_for_selector("[data-op=ready]:enabled")
        assert ("60m" if far else "尺二・星的") in p.inner_text("[data-part=ruleSummary]")
    capture(b, "enteki-lobby" if far else "lobby")
    ready(a, b)
    for i in range(1, 5 if far else 7):
        shoot([a, b], i, "enteki" if far else "star")
    for i, p in enumerate((a, b)):
        p.wait_for_selector("[data-op=home]")
        assert p.inner_text("#kn-title") == ("勝利" if i else "敗北")
        if far:
            assert p.evaluate("matchState.reason") == "regular"
            assert p.evaluate("matchState.winner") == 1
            assert p.evaluate("matchState.round.hits") == [0, 2]
            scores = p.evaluate("matchState.round.scores[1][0]")
            cells = p.locator("[data-part=lines] td [data-points]")
            assert sorted(int(e.get_attribute("data-points")) for e in cells.all()) == sorted([0, 0, *scores])
            assert str(sum(scores)) + "点" in p.inner_text("[data-part=lines]")
        else:
            assert p.evaluate("matchState.reason") == "enkin"
            assert "遠近" in p.inner_text("[data-part=result]")
            assert p.locator(".enkin-plot canvas").is_visible()
            assert not p.locator(".enkin-plot").inner_text().find("1/1") >= 0
        capture(p, ("enteki-" if far else "") + f"result-{i}")
        if not far and i:
            with p.expect_download() as info:
                p.click('[data-op=download]')
            assert info.value.suggested_filename.endswith('.json')
            assert json.loads(info.value.path().read_text())['history'] == p.evaluate("matchState.history")
            p.click('[data-op=replay]')
            p.wait_for_selector('#shotStudio')
            p.wait_for_timeout(380)
            capture(p, "release")
            p.click('#ssClose')
            p.wait_for_selector('#shotStudio',state="detached")
        if far and i:
            p.click("[data-op=again]")
            assert p.input_value("[data-key=target]") == "enteki"
            assert p.input_value("[data-key=arrows]") == "2"
            p.click("[data-op=back]")
        else:
            p.click("[data-op=home]")


def team(a, b, far):
    prefix = "enteki-" if far else ""
    for p in (a, b):
        options(p, battle="team", division="separate", lanes=6, arrows=2)
        if far:
            far_options(p, "entekiKasumi")
        else:
            options(p, target="star", tieRule="pair")
        p.click("[data-op=random]")
        p.wait_for_selector("[data-page=lobby]")
    for i, p in enumerate((a, b)):
        p.wait_for_selector("[data-op=ready]:enabled")
        assert not p.locator("[data-part=invite]").is_visible()
        entries = p.locator("[data-part=team] select")
        assert entries.count() == (3 if far else 6)
        entries.nth(0).select_option("2")
        assert entries.nth(2).input_value() == "0"
        assert p.evaluate("""['#kyudoNet','#kyudoNet [data-page=lobby]'].every(q => {
            const e = document.querySelector(q); return e.scrollWidth <= e.clientWidth + 1;
        })""")
        if far:
            assert "的中制" in p.inner_text("[data-part=ruleSummary]")
        capture(p, prefix + f"lineup-{i}")
    ready(a, b)
    first = a.evaluate("matchState")
    for player in first["players"]:
        roster = player["roster"]
        assert roster[0]["name"] == "梅" and roster[0]["kg"] == 40
        assert roster[0]["style"] == "shamen" and roster[1]["model"] == "chikucho"
        assert roster[1]["gender"] == "female"
    if far:
        assert first["options"]["lanes"] == 3
        for i, t in enumerate(first["turns"]):
            assert t["targetX"] == (5.1 if i == 0 else -5.1)
            assert abs(t["shooterX"] - t["targetX"] - 1.6) < .0001
    turn = first["turn"]
    assert turn["target"] == ("entekiKasumi" if far else "star")
    assert turn["lane"] == 0 and turn["gender"] == "male"
    active, other = (a, b) if turn["seat"] == 0 else (b, a)
    assert [t["seat"] for t in first["turns"]] == [0,1]
    assert first["turns"][0]["at"] == first["turns"][1]["at"]
    if not args.gl:
        # Synthesize the follow-up press on the first usable frame. Waiting
        # for another round trip to Playwright exceeds the double-tap window
        # on slow renderers. The initial press is a real browser click.
        active.evaluate("""() => {
            const skip=document.querySelector('[data-hud=skip]');
            const hold=document.querySelector('[data-hud=hold]');
            skip.addEventListener('click', e=>{
                const observer=new MutationObserver(()=>{
                    if(hold.hidden || hold.getAttribute('aria-disabled')!=='false')return;
                    observer.disconnect();
                    const opts={clientX:e.clientX,clientY:e.clientY,pointerId:9,isPrimary:true,bubbles:true};
                    for(const type of ['pointerdown','pointerup'])hold.dispatchEvent(new PointerEvent(type,opts));
                    window.testDoubleTap=true;
                });
                observer.observe(hold,{attributes:true});
            },{once:true});
        }""")
    active.click("[data-hud=skip]")
    active.wait_for_selector("[data-hud=hold][aria-disabled=false]")
    if not args.gl:
        assert active.evaluate("window.testDoubleTap")
        active.wait_for_timeout(350)
        for p in (a,b):
            assert p.evaluate("matchState.round.cursor === 0 && matchState.turn.began == null")
        print("PASS double tap on preparation skip did not consume an arrow",flush=True)
    active.keyboard.down("Space")
    wait_for_state(other, "matchState.turn.began != null")
    for i, p in enumerate((a, b)):
        if far:
            assert "60m 的中制" in p.inner_text("[data-hud=round]")
            assert "前 0中 / 0射\n後 0中 / 0射" == p.inner_text("[data-hud=count]")
        capture(p, prefix + f"team-{i}")
    active.evaluate("testSocket.close()")
    active.keyboard.up("Space")
    wait_for_state(active, f"matchState.rev >= {first['rev'] + 3}")
    wait_for_state(active, "document.querySelector('[data-hud=notice]').textContent.includes('押し直')")
    assert active.evaluate("matchState.turn.id") == turn["id"]
    assert active.evaluate("matchState.turn.began") == other.evaluate("matchState.turn.began")
    active.keyboard.down("Space")
    active.wait_for_timeout(200)
    active.keyboard.up("Space")
    wait_for_state(other, "matchState.last?.turn.id === 1")
    assert other.evaluate("matchState.turn.seat") == 1 - turn["seat"]
    assert other.evaluate("matchState.round.cursor") == 1
    previous = other.evaluate("matchState.round")
    check_landing(active, other, other.evaluate("matchState.last"), prefix + "opening", "click")
    if far:
        assert other.evaluate("matchState.last.shot.target.z") == -60
        assert previous["scores"][turn["seat"]][0] == [0]
    # At 28 m the camera must stay at the outgoing archer's target.
    # At 60 m the centre and rear shoot at the same mat.
    for slot in ((1,2) if far else (1,)):
        active.wait_for_selector("[data-hud=skip]:visible,[data-hud=hold][aria-disabled=false]:visible")
        if active.is_visible("[data-hud=skip]"):
            active.click("[data-hud=skip]")
        active.wait_for_selector("[data-hud=hold][aria-disabled=false]")
        active.keyboard.down("Space")
        for key,ms in (("ArrowUp",1550),("ArrowLeft",970),("ArrowDown",1900)):
            active.keyboard.press(key,delay=ms)
        wait_for_state(active,"document.querySelector('[data-hud=phase]').textContent.startsWith('会')")
        capture(active,prefix+"position-"+str(slot))
        # Aim about the centre using the keyboard's normal 0.4 mrad
        # increments, with 160 ms before the first repeat at 30 Hz.
        current = active.evaluate("matchState.turns[matchState.seat]")
        initial = current["initial"]
        drift = current["wind"] * (0.0068 if far else 0.002)
        for key, offset in (("ArrowLeft", initial["x"] + drift), ("ArrowUp", -initial["y"])):
            active.keyboard.press(key, delay=round(160 + (offset / .0004 - 1) * 1000 / 30))
        wait_for_state(active, "document.querySelector('[data-hud=help]').textContent.includes('100%')")
        active.keyboard.up("Space")
        wait_for_state(other, f"matchState.round.cursor==={slot+1}")
        last = other.evaluate('matchState.last')
        assert not last["early"] and not last["shot"]["ground"]
        assert last["turn"]["slot"] == slot
        if far:
            assert last["shot"]["target"]["x"] == turn["targetX"]
            assert abs(last["shot"]["origin"]["x"] - last["turn"]["shooterX"]) < .3
        check_landing(active, other, last, prefix + f"landing-team-{slot}", None if far else "key")
    previous = other.evaluate("matchState.round")
    assert previous["count"] == [3 if far else 2,0]
    other.reload(wait_until="domcontentloaded")
    other.click("#onlineOpen:enabled")
    other.click("[data-op=resume]")
    other.wait_for_selector("#kyudoLive")
    assert other.evaluate("matchState.turn.id") == 2
    assert other.evaluate("matchState.round") == previous
    assert other.evaluate("matchState.turn.target") == turn["target"]
    other.click("[data-hud=score]")
    other.click("[data-op=resign]")
    other.click("[data-page=confirm] [data-op=leave]")
    active.wait_for_selector("[data-op=home]")
    assert active.inner_text("#kn-title") == "勝利"
    with active.expect_download() as info:
        active.click('[data-op=download]')
    data = json.loads(info.value.path().read_text())
    assert data['reason']=='leave' and data['history']==[previous]
    assert 'ticket' not in data and 'members' not in data
    active.click("[data-op=home]")


def group_match(pc, mobile):
    pages = [open_game(browser, flag, size, "group") for browser, flag, size in (
        (pc, 0, (960,640)), (mobile,1,(390,844)), (pc,0,(812,375)), (mobile,1,(375,667)))]
    a,b,c,d = pages
    try:
        # One state packet can include two nearly simultaneous releases.
        # Exercise the spectator clock independently of network jitter.
        assert d.evaluate("""async () => {
            const {playback}=await import('/kyudo-range/online-playback.js?v=kyudo20261227');
            const buffer=playback();
            const first={at:3100,turn:{id:1,seat:0}}, second={at:3150,turn:{id:2,seat:1}};
            buffer.push({now:1000});
            buffer.push({now:3200,last:first,lasts:[first,second]});
            buffer.sample({},5000);
            buffer.action('pause',null,5000);
            return ['prev','prev','next','prev'].map(op=>{
                buffer.action(op,null,5000);
                return buffer.sample({},5000).now;
            });
        }""") == [2850,2800,2850,2800]
        options(a,battle="team",lanes=2,arrows=1,tieRule="draw")
        a.locator('[data-page=setup] details').first.locator('summary').click()
        options(a,spectators="true",timer="none",autoPrep="true")
        a.click("[data-op=save]")
        a.click("[data-op=reset]")
        a.click("[data-op=load]")
        assert a.input_value("[data-key=lanes]") == "2"
        a.click("[data-op=private]")
        a.wait_for_selector("[data-part=code]")
        code = a.inner_text("[data-part=code]")
        for p,op,name in ((b,"join","浅野"),(c,"support","矢代"),(d,"watch","観戦席")):
            p.fill("[data-key=name]",name)
            p.fill("[data-key=code]",code)
            if op != 'join':
                p.locator('[data-page=setup] details').last.locator('summary').click()
            p.click(f"[data-op={op}]")
            p.wait_for_selector("[data-page=lobby]")
        for p in (c,d):
            assert p.locator("[data-op=ready]").is_hidden()
        a.select_option('[aria-label="2番の担当"]','2')
        capture(a,"captain")
        ready(a,b)
        d.wait_for_selector("[data-hud=pause]")
        d.select_option("[data-hud=field]","2")
        d.click("[data-hud=pause]")
        d.wait_for_selector("[data-hud=live]:enabled")
        assert d.evaluate("matchState.spectator")
        for p in (a,b):
            p.wait_for_selector("[data-hud=hold][aria-disabled=false]")
            p.keyboard.down("Space")
        wait_for_state(c, "matchState.turns.every(t=>t.began!=null)")
        for p in (b,a):
            p.keyboard.up("Space")
        wait_for_state(c, "matchState.round.cursor===2")
        assert c.evaluate('matchState.turns[0].controller') == c.evaluate('matchState.id')
        assert d.inner_text('[data-hud=count]').count('0射') == 2
        capture(d,"viewer")
        check_landing(b, a, b.evaluate("matchState.lasts[1]"), "mobile-skip", "touch")
        assert c.is_hidden("#skipLanding") and d.is_hidden("#skipLanding")
        d.select_option("[data-hud=pace]","16")
        d.wait_for_selector("[data-hud=live]:disabled")
        assert d.input_value("[data-hud=pace]") == "1"
        wait_for_state(d, "document.querySelector('[data-hud=count]').textContent.includes('1射')")
        d.click('[data-hud=pause]')
        d.click('[data-hud=prev]')
        wait_for_state(d, "document.querySelector('[data-hud=count]').textContent.includes('0射')")
        capture(d,"before-release")
        d.click('[data-hud=live]')
        wait_for_state(d, "document.querySelector('[data-hud=count]').textContent.split('1射').length===3")
        d.select_option('[data-hud=field]', '0')
        d.select_option('[data-hud=camera]', 'target')
        d.wait_for_timeout(260)
        capture(d,"target-after-rewind")
        d.select_option('[data-hud=field]', '')
        d.click('[data-hud=score]')
        assert '1射' in d.inner_text('[data-part=lines]')
        capture(d,"book")
        d.click('[data-op=continue]')
        for p in (c,b):
            p.wait_for_selector("[data-hud=hold][aria-disabled=false]")
            p.keyboard.press("Space",delay=180)
            if p==c:
                wait_for_state(a, "matchState.turns[0]===null")
                wait_for_state(a, "document.querySelector('[data-hud=actor]').textContent.includes('後射場')")
        for p in pages:
            p.wait_for_selector("[data-op=home]")
            assert p.inner_text("#kn-title") == "引き分け"
            assert p.evaluate("matchState.round.count") == [2,2]
            p.click("[data-op=home]")
        assert not errors, errors[:3]
        print("PASS group (two captains, a teammate, a spectator, catch-up, scorebook)",flush=True)
    finally:
        for p in pages:
            p.context.close()


def run(browsers, case):
    group = case.endswith("team")
    sizes = [(812, 375), (320, 568)] if group else [(960, 640), (390, 844)]
    pages = [open_game(browser, i, sizes[i], case) for i, browser in enumerate(browsers)]
    try:
        (team if group else individual)(*pages, case.startswith("enteki"))
        for i, p in enumerate(pages):
            p.wait_for_selector("#menu")
            assert p.locator("#onlineOpen").is_enabled()
            assert p.locator("#onlineSight i").is_hidden()
            assert p.locator("#landingView").is_hidden()
            assert p.evaluate("sessionStorage.getItem('asobiroom-kyudo-room-v1') === null")
            if case.startswith("enteki"):
                expected = "enteki" if case == "enteki" and not i else "school"
                assert p.locator('.mode[aria-pressed=true]').get_attribute("data-mode") == expected
                p.click("[data-mode=school]")
            p.click("#start")
            p.wait_for_selector("#hud")
            assert "28m" in p.inner_text("#stageName")
        assert not errors, errors[:3]
        print("PASS", case, "and return to offline game", flush=True)
    finally:
        for p in pages:
            p.context.close()


with sync_playwright() as playwright:
    def launch(gl):
        flags = ["--disable-dev-shm-usage", "--enable-unsafe-swiftshader" if gl else "--disable-webgl"]
        return playwright.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), args=flags)
    mobile = launch(False)
    pc = launch(True) if args.gl else mobile
    for mode in cases:
        if args.case in (mode, "all", "far" if mode.startswith("enteki") else "both"):
            run((pc, mobile), mode)
    if args.case in ("group","all"):
        group_match(pc,mobile)
    if args.gl:
        pc.close()
    mobile.close()
