"""Exercise two real browser clients against local workerd (KYUDO-ONLINE.md).

Uses the shipped HTML and modules unchanged. Blocks public HTTP requests.
Optional KYUDO_SHOTS directory captures the client views for visual review.
"""
import argparse
import time
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("port", type=int, default=8771, nargs="?")
parser.add_argument("--case", choices=("individual", "team", "both"), default="both")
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
            raise TimeoutError(expression)
        page.wait_for_timeout(60)


def local_only(route):
    if route.request.url.startswith((host, backend)):
        route.continue_()
    else:
        route.abort()


def open_game(browser, index, size, team):
    w, h = size
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1,
                              reduced_motion="reduce", has_touch=bool(index), is_mobile=bool(index))
    p = ctx.new_page()
    p.set_default_timeout(90000 if args.gl else 30000)
    p.add_init_script(observe + (club if team else ""))
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    p.route("**/*", local_only)
    p.goto(host + "kyudo.html", wait_until="domcontentloaded")
    p.wait_for_selector("#onlineOpen:enabled")
    if args.gl and not index:
        assert "互換3D" not in p.inner_text("#loadMessage")
    p.click("#onlineOpen")
    p.fill("[data-key=name]", ["桜庭", "藍川"][index])
    return p


def options(p, **values):
    for key, value in values.items():
        p.select_option("[data-key=" + key + "]", str(value))


def ready(a, b):
    a.click("[data-op=ready]")
    b.tap("[data-op=ready]")
    for p in (a, b):
        p.wait_for_selector("#kyudoLive")
    assert a.evaluate("matchState.players") == b.evaluate("matchState.players")
    assert a.evaluate("matchState.options") == b.evaluate("matchState.options")


def shoot(pages, serial):
    a, b = pages
    wait_for_state(a, f"window.matchState?.turn?.id === {serial}")
    turn = a.evaluate("matchState.turn")
    p = pages[turn["seat"]]
    other = pages[1 - turn["seat"]]
    p.wait_for_selector("[data-hud=hold][aria-disabled=false]")
    assert turn["kind"] == ("regular" if serial <= 4 else "enkin")
    assert turn["target"] == "star"
    # Equal scores in regulation. In enkin the phone user drags to the
    # centre and holds through kai. Compare against a grounded PC arrow.
    full = p == b and serial > 4
    if p == a:
        p.keyboard.down("Space")
    else:
        cdp = p.context.new_cdp_session(p)
        def touch(kind, points):
            cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        touch("touchStart", [{"x": 300, "y": 600}])
    wait_for_state(p, "matchState.turn.began != null")
    if full:
        p.wait_for_timeout(250)
        start = turn["initial"]
        # Same pixels/radian as the UI. Aim, charge, contact and hit are
        # still calculated by the deployed modules and the room itself.
        touch("touchMove", [{"x": 300 - (start["x"] + turn["wind"] * 0.002) * 390 / 0.081,
                             "y": 600 + start["y"] * 390 / 0.081}])
        wait_for_state(p, "document.querySelector('[data-hud=phase]').textContent.startsWith('会')")
        capture(p, "kai-mobile")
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
    print("shot", serial, turn["kind"], turn["seat"], "mm", result["distance"], flush=True)


def individual(a, b):
    options(a, arrows=2, target="star", tie="enkin")
    capture(b, "setup")
    a.click("[data-op=private]")
    a.wait_for_selector("[data-part=code]")
    code = a.inner_text("[data-part=code]")
    b.fill("[data-key=code]", code)
    b.tap("[data-op=join]")
    for p in (a, b):
        p.wait_for_selector("[data-op=ready]:enabled")
        assert "尺二・星的" in p.inner_text("[data-part=ruleSummary]")
    capture(b, "lobby")
    ready(a, b)
    for i in range(1, 7):
        shoot([a, b], i)
    for i, p in enumerate((a, b)):
        p.wait_for_selector("[data-op=home]")
        assert p.inner_text("#kn-title") == ("勝利" if i else "敗北")
        assert p.evaluate("matchState.reason") == "enkin"
        assert "遠近" in p.inner_text("[data-part=result]")
        capture(p, f"result-{i}")
        p.click("[data-op=home]")


def team(a, b):
    for p in (a, b):
        options(p, battle="team", division="separate", lanes=6, arrows=2, target="star", tieArrows=2)
        p.click("[data-op=random]")
        p.wait_for_selector("[data-page=lobby]")
    for i, p in enumerate((a, b)):
        p.wait_for_selector("[data-op=ready]:enabled")
        assert not p.locator("[data-part=invite]").is_visible()
        entries = p.locator("[data-part=team] select")
        assert entries.count() == 6
        entries.nth(0).select_option("2")
        assert entries.nth(2).input_value() == "0"
        assert p.evaluate("""['#kyudoNet','#kyudoNet [data-page=lobby]'].every(q => {
            const e = document.querySelector(q); return e.scrollWidth <= e.clientWidth + 1;
        })""")
        capture(p, f"lineup-{i}")
    ready(a, b)
    first = a.evaluate("matchState")
    for player in first["players"]:
        roster = player["roster"]
        assert roster[0]["name"] == "梅" and roster[0]["kg"] == 40
        assert roster[0]["style"] == "shamen" and roster[1]["model"] == "chikucho"
        assert roster[1]["gender"] == "female"
    turn = first["turn"]
    assert turn["lane"] == 0 and turn["gender"] == "male"
    active, other = (a, b) if turn["seat"] == 0 else (b, a)
    active.wait_for_selector("[data-hud=hold][aria-disabled=false]")
    active.keyboard.down("Space")
    wait_for_state(other, "matchState.turn.began != null")
    for i, p in enumerate((a, b)):
        capture(p, f"team-{i}")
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
    other.reload(wait_until="domcontentloaded")
    other.click("#onlineOpen:enabled")
    other.click("[data-op=resume]")
    other.wait_for_selector("#kyudoLive")
    assert other.evaluate("matchState.turn.id") == 2
    assert other.evaluate("matchState.round.cursor") == 1
    other.click("[data-hud=score]")
    other.click("[data-op=resign]")
    other.click("[data-page=confirm] [data-op=leave]")
    active.wait_for_selector("[data-op=home]")
    assert active.inner_text("#kn-title") == "勝利"
    active.click("[data-op=home]")


def run(browsers, case):
    sizes = [(812, 375), (320, 568)] if case == "team" else [(960, 640), (390, 844)]
    pages = [open_game(browser, i, sizes[i], case == "team") for i, browser in enumerate(browsers)]
    try:
        (team if case == "team" else individual)(*pages)
        for p in pages:
            p.wait_for_selector("#menu")
            assert p.locator("#onlineOpen").is_enabled()
            assert p.evaluate("sessionStorage.getItem('asobiroom-kyudo-room-v1') === null")
            p.click("#start")
            p.wait_for_selector("#hud")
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
    for mode in ("individual", "team"):
        if args.case in (mode, "both"):
            run((pc, mobile), mode)
    if args.gl:
        pc.close()
    mobile.close()
