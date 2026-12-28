"""Run python ops/test-flightline.py from repo root with python -m http.server 3022 --bind 127.0.0.1.
Uses isolated headless Chromium profiles. No public network, ranking or telemetry writes.
"""
import os
import time
from statistics import mean
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:3022/"
DEVICES = [(1280, 780, 1), (390, 844, 2), (844, 390, 2)]


def swipe(page, session, touch, x, y):
    """A real, repeatable gesture. Use CDP input timestamps to exclude driver jitter."""
    cx, cy, unit = page.evaluate("""() => {
      const r = rig().getBoundingClientRect();
      return [r.x + r.width/2, r.y + r.height/2, unit];
    }""")
    start = time.time() - 0.08
    for i, dy in enumerate((64, 32, 0, 0)):
        point = dict(x=cx + x * unit, y=cy + (y + dy) * unit)
        ts = start + (0, 0.04, 0.078, 0.08)[i]
        if touch:
            event = ("touchStart", "touchMove", "touchMove", "touchEnd")[i]
            session.send("Input.dispatchTouchEvent", {
                "type": event, "timestamp": ts, "touchPoints": [point] if i < 3 else [],
            })
        else:
            event = ("mousePressed", "mouseMoved", "mouseMoved", "mouseReleased")[i]
            session.send("Input.dispatchMouseEvent", {
                "type": event, "timestamp": ts, **point, "button": "left",
                "buttons": int(i < 3), "clickCount": 1,
            })


def start(page, category, game, opponent):
    page.locator("#settings").click()
    for selector, value in [("#category", category), ("#gm", game), ("#op", opponent)]:
        page.locator(selector).select_option(value)
    page.locator("#start").click()
    page.wait_for_function("canThrow()")


def count_up(page, session, touch):
    start(page, "トレーニング", "cu", "solo")
    page.evaluate("""() => {
      window.framesMs = [];
      window.overlapCount = 0;
      rig().addEventListener('pointerdown', () => {
        if (effect && canThrow()) overlapCount++;
      }, {capture:true});
      let prev;
      requestAnimationFrame(function sample(t) {
        if (round < 2 || !(flight || effect)) prev = undefined;
        else {
          if (prev != null) framesMs.push(t - prev);
          prev = t;
        }
        if (!over) requestAnimationFrame(sample);
      });
    }""")
    # Release offsets in board units: inner bull, outer bull, triple and single.
    shots = [(8, 90), (22, 90), (8, -12), (8, 28)]
    for index in range(24):
        assert page.evaluate("canThrow() && round === " + str(index // 3 + 1))
        swipe(page, session, touch, *shots[index % len(shots)])
        try:
            page.wait_for_function("n => impacts.length === n", arg=index + 1)
        except Exception:
            print(page.evaluate("[mode,player,round,impacts.length,busy,$('swipeHint').textContent]"))
            raise
        if index == 0:
            assert page.evaluate("""focusAmount === 1 && stuck.length===1 &&
              stuck[0].dir.join(',')==='0,0,1' && stuck[0].offset.x===0 && stuck[0].offset.y===0""")
            page.wait_for_function("focusAmount === 0 && canThrow()")
        assert page.evaluate("""scores[0] === impacts.reduce((sum, i) => sum + i.h.v, 0)
            && +$('scores').querySelector('strong').textContent === scores[0]""")
        if index % 3 == 2:
            if index == 2:
                # Let one complete turn replay run automatically before testing skips.
                page.wait_for_function("yaw > 0 && stuck.length === 3")
            elif page.evaluate("busy && !!waiting"):
                if touch:
                    page.locator("#stage").tap()
                else:
                    page.locator("#stage").click()
            page.wait_for_function("over || (canThrow() && darts.length === 0)")
            assert page.evaluate("over || (!yaw && !stuck.length)")
    page.locator("#nextGame").wait_for()
    score, labels, samples = page.evaluate("[scores[0],impacts.map(i=>i.h.label),framesMs]")
    overlaps = page.evaluate("overlapCount")
    print("COUNT-UP", score, labels, "inputs during effects", overlaps, flush=True)
    assert overlaps > 0
    assert score == 1080 and labels == ['D-BULL', 'S-BULL', 'T20', 'S20'] * 6
    assert len(samples) > 10
    print("Active rAF intervals", len(samples), "fps", round(1000 / mean(samples), 1),
          "p95 ms", round(sorted(samples)[int(.95*len(samples))], 1),
          "max ms", round(max(samples), 1), flush=True)
    page.locator("#nextGame").click()
    assert page.evaluate("canThrow() && round === 1 && !scores[0] && !impacts.length && !stuck.length")


def check_device(browser, width, height, dpr):
    touch = dpr > 1
    context = browser.new_context(
        viewport=dict(width=width, height=height), device_scale_factor=dpr,
        has_touch=touch, is_mobile=touch, service_workers="block",
    )
    context.route("**/*", lambda r: r.continue_() if r.request.method == "GET"
                  and r.request.url.startswith(BASE) else r.abort())
    context.route_web_socket("**/*", lambda ws: ws.close())
    page = context.new_page()
    failures = []
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.on("response", lambda r: failures.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(8000)
    session = context.new_cdp_session(page)
    page.goto(BASE + "darts/")
    page.wait_for_function("fieldWidth > 0 && canThrow() && !document.documentElement.hasAttribute('data-asobi-boot')")
    print("Chromium", browser.version, width, height, "DPR", dpr, "loadEventEnd ms",
          page.evaluate("performance.getEntriesByType('navigation')[0].loadEventEnd"), flush=True)
    page.wait_for_timeout(600)
    assert page.evaluate("""() => {
      const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--asobi-row'));
      return ['stage', 'scores', 'ammo', 'settings'].every(id => {
        const box = $(id).getBoundingClientRect();
        return box.width && box.height && box.x >= 0 && box.y >= bar - 1
          && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1;
      });
    }"""), 'toolbar overlaps play area or HUD clipped'
    # The complete machine fits before input, including the marquee and feet.
    assert page.evaluate("""() => {
      const r = rig().getBoundingClientRect(), frame = $('machine').getBoundingClientRect();
      const mid = frame.y+frame.height/2, px = frame.height/1600;
      return focusAmount === 0 && mid-424*px >= r.top && mid+782*px <= r.bottom
          && frame.left >= r.left && frame.right <= r.right;
    }""")
    page.locator('#stage').focus()
    page.keyboard.press('ArrowRight')
    page.wait_for_function("focusAmount === 1")
    assert page.evaluate("""Math.abs($('board').getBoundingClientRect().width - unit*426) < 1""")
    page.keyboard.press('ArrowLeft')
    page.keyboard.press('Escape')
    page.wait_for_function("focusAmount === 0 && canThrow()")
    assert page.evaluate("!impacts.length && !stuck.length")
    # The CSS perspective and pinhole projection must agree at the tip.
    assert page.evaluate("""() => {
      for (const yaw of [.12, .42, .79]) {
        setView(yaw);
        const matrix = new DOMMatrix(getComputedStyle($('face')).transform);
        for (const [x,y] of [[0,0],[-120,80],[150,-60],[0,170]]) {
          const p = new DOMPoint(x*unit, y*unit).matrixTransform(matrix);
          const tip = projectPoint({},x,y,0,camera);
          if (Math.hypot(tip.x*unit-p.x/p.w,tip.y*unit-p.y/p.w) > .02) return false;
        }
      }
      setView(0);
      return !camera;
    }""")
    count_up(page, session, touch)
    assert page.evaluate("""fxBuffer?.numberOfChannels === 2 && Object.keys(awardLayers).length === 8 &&
       Object.values(fxRegions).every(([start,len]) => start+len <= fxBuffer.duration + .002)""")
    if not touch:
        extra_checks(page)
    assert not failures, failures
    context.close()


def extra_checks(page):
    # Real keyboard release, then finish the turn and let the CPU take all three shots.
    start(page, "01", "501", "cpu")
    page.locator("#stage").focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.down("Space")
    page.wait_for_timeout(235)
    page.keyboard.up("Space")
    page.wait_for_function("impacts.length === 1 && canThrow()")
    assert page.evaluate("scores[0] === 501 - impacts[0].h.v")
    page.evaluate("play(0,-52); play(0,-52)")
    page.wait_for_function("player === 1")
    page.wait_for_function("round === 2 && canThrow()", timeout=15000)
    assert page.evaluate("impacts.length === 6 && impacts.slice(3).every(i => i.p === 1)")

    # Exercise real scoring/render handlers on reproducible fixtures in the test page only.
    page.evaluate("""() => {
      function check(ok, reason) { if (!ok) throw Error(reason) }
      function setupMode(entry) {
        rules = {entry, opponent: 'local', out:'double', bull:'split', bonus:[0, 0]};
        reset();
      }
      function award(title, next = 1) {
        check(impacts.at(-1).award === title && !$('award').hidden &&
          $('award').textContent.includes(title), title);
        check(finishPause() && player === next && canThrow(), title + ' turn');
      }
      setupMode('501');
      play(12,0); play(0,0); play(0,-2);
      check(scores[0] === 376, '25 + 50 + 50');
      award('HAT TRICK');
      for (let n = 0; n < 3; n++) play(...targetCenter(20,3));
      check(scores[1] === 321, '180 points');
      award('TON 80', 0);
      check(round === 2, 'second round');
      setupMode('cr');
      for (const n of [20,19,18]) play(...targetCenter(n,3));
      check([20,19,18].every(n => marks[0][n] === 3), 'cricket marks');
      award('WHITE HORSE');
      setupMode('501');
      scores[0] = startScore = 40;
      play(...targetCenter(20,1)); play(...targetCenter(20,1));
      check(impacts.at(-1).h.bust && scores[0] === 40, 'double-out BUST');
      check(finishPause(), 'BUST turn');
      scores[1] = startScore = 40;
      play(...targetCenter(20,2));
      check(scores[1] === 0 && $('burst').textContent.includes('CHECK OUT'), 'checkout');
      check(finishPause() && over, 'checkout dialog');
    }""")
    page.locator("#nextGame").click()
    page.emulate_media(reduced_motion="reduce")
    assert page.evaluate("!motionOK()")
    swipe(page, page.context.new_cdp_session(page), False, 8, -12)
    page.wait_for_function("impacts.length === 1")
    assert page.evaluate("impacts[0].h.key === 'T20' && scores[0] === 441")
    for game, expected in [("balloon", 1), ("treasure", 30), ("exact", 0),
                           ("territory", 25), ("multi", 50), ("jack", 50)]:
        start(page, "PARTY", game, "local")
        assert page.evaluate("() => {play(0,0); return scores[0]}") == expected, game
        if game == "balloon":
            page.evaluate("finishPause(); party.limit = party.pressure + 1; play(0,0)")
            assert page.evaluate("party.popped && finishPause() && over")
            page.locator("#nextGame").click()
        if game == "territory":
            page.evaluate("play(0,-60)")
            assert page.evaluate("!!$('partyMarks')")
        if game == "multi":
            assert page.evaluate("!$('partyMarks')")
    # Exercise the previous board choice and custom parts via the normal UI.
    page.locator("#settings").click()
    choices = page.locator("#boardColor option").evaluate_all("nodes => nodes.map(n => n.value)")
    assert {"classic", "tournament", "ocean", "sunset", "candy", "mono"} <= set(choices)
    page.locator("#boardColor").select_option("classic")
    page.locator("#kitOpen").click()
    page.locator("#part-flight").select_option("カイト")
    page.reload()
    page.wait_for_function("fieldWidth > 0 && canThrow()")
    assert page.evaluate("boardTheme === 'classic' && kit.flight === 'カイト'")
    print("Keyboard, CPU, local 01, split bull, double-out, BUST, cricket, awards, 6 party modes OK")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"))
        gpu = browser.new_browser_cdp_session().send("SystemInfo.getInfo")["gpu"]
        print("Renderer", gpu["auxAttributes"].get("glRenderer"))
        for device in DEVICES:
            check_device(browser, *device)
        browser.close()
