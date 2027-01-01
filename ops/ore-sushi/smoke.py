"""Real-clock browser smoke. No application code, scores or clocks are overridden.
Run only against the loopback server from local.mjs, with its in-memory database.
"""

import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:4319/dev/ore-sushi/"
dest = Path(sys.argv[1])
dest.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=[
            "--use-gl=angle",
            "--use-angle=gl-egl",
            "--ignore-gpu-blocklist",
            "--enable-webgl",
            "--enable-gpu",
        ],
    )
    page = browser.new_page(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page.set_default_timeout(60000)
    failures = []
    ranks = []
    calls = []
    offline = False

    def handle(r):
        u = r.request.url
        if not u.startswith(url):
            failures.append(u)
            return r.abort()
        if "/ranks" in u:
            ranks.append((r.request.method, u[len(url) :]))
            if offline:
                return r.abort()
        r.continue_()

    page.route("**/*", handle)

    def console(m):
        if (m.type == "error" and not offline) or "request credentials mode" in m.text:
            failures.append(m.text[:500])

    page.on("console", console)
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.on("response", lambda r: calls.append((r.url[len(url) :], r.status)))

    def wait(sel):
        page.wait_for_selector(sel, state="visible")
        print(sel, round(time.perf_counter() - t, 2), flush=True)

    def wait_capture():
        event = page.wait_for_selector(
            "#paused[open],#cinema:not([hidden]),#result[open]"
        )
        if event.get_attribute("id") == "paused":
            print("Unexpected pause", page.inner_text("#score"), failures, flush=True)
            page.screenshot(path=str(dest / "unexpected-pause.png"))
            page.tap("#resume")
            wait("#cinema")

    routes = []
    scores = []

    def check_result(label):
        wait("#result[open]")
        # Reconstruct the expected idle result from this run's stored
        # draw. Never change the route or trust a hard-coded opening.
        seed, score, distance, who = page.evaluate("""async()=>{
          const {Run,guestName}=await import('./rules.js')
          const seed=JSON.parse(localStorage.getItem('ore-sushi-v1-last-route'))
          const expected=new Run(0,undefined,seed)
          while(!expected.caught)expected.step(0)
          return [seed,expected.score,expected.distance.toFixed(1),guestName(expected.caught)]
        }""")
        assert seed and (not routes or routes[-1] % 8 != seed % 8)
        routes.append(seed)
        scores.append(score)
        assert 27 <= score <= 30 and who in page.inner_text("#last")
        page.wait_for_function(
            "n=>document.querySelector('#total').textContent===n+' 点' && !document.querySelector('#stats').textContent.includes('集計中')",
            arg=score,
        )
        info = page.inner_text("#stats")
        assert label in info, info
        assert "0 周" in info and distance + " m" in info and "0 回" in info
        print(info.replace("\n", " "), flush=True)

    t = time.perf_counter()
    page.goto(url)
    wait("#start")
    print("Title ready", time.perf_counter() - t, flush=True)
    images = [
        "fabric.webp",
        "food-color.webp",
        "food-normal.webp",
        "dining.webp",
        "coats.webp",
        "indirect.webp",
        "reflection.png",
    ]
    texture_loads = sorted(name for name, _ in calls if name in images)
    print("Texture requests", texture_loads, flush=True)
    assert texture_loads == sorted(images)
    assert not any(name == "guests.webp" for name, _ in calls)
    assert page.locator("#title header a").get_attribute("href") == "/dev/#builds"
    assert page.locator("#title span").inner_text() == "開発中"
    page.tap("#start")
    wait("#game")
    # The first run is played through to the end without a skipped cinematic.
    wait_capture()
    assert len(ranks) == 2, ranks
    check_result("位")
    page.screenshot(path=str(dest / "natural-end.png"))
    assert all(status == 200 for _, status in calls), calls
    assert sorted(name for name, status in calls if name.endswith(".mp3")) == [
        "dining.mp3",
        "march.mp3",
        "reactions.mp3",
    ]
    assert len(ranks) == 2
    page.tap("#retry")
    wait("#game")
    page.wait_for_function("+document.querySelector('#score strong').textContent>=3")
    page.keyboard.press("Escape")
    wait("#paused")
    score = page.inner_text("#score strong")
    page.wait_for_timeout(550)
    assert page.inner_text("#score strong") == score
    page.tap("#resume")
    wait_capture()
    wait("#skip")
    page.tap("#skip")
    check_result("位")
    assert len(ranks) == 4
    # A new run must remain playable even when the ranking service is unavailable.
    offline = True
    page.tap("#retry")
    wait_capture()
    wait("#skip")
    page.tap("#skip")
    check_result("未登録")
    page.tap("#result [data-open=ranking]")
    page.wait_for_function(
        "document.querySelector('#ranking ol').textContent.includes('通信できません')"
    )
    page.tap("#ranking [data-close]")
    offline = False
    page.tap("#result [data-open=ranking]")
    wait("#ranking li")
    page.tap("#ranking [data-close]")
    page.tap("#result [data-home]")
    wait("#start")
    assert (
        page.evaluate("JSON.parse(localStorage.getItem('ore-sushi-v1-best'))[0]") == max(scores)
    )
    assert page.evaluate(
        "JSON.parse(localStorage.getItem('ore-sushi-v1-titles')).includes('即完売')"
    )
    page.reload()
    wait("#start")
    page.tap("#title [data-open=ranking]")
    page.wait_for_function("n=>document.querySelector('#pb').textContent.includes(n)",arg=str(max(scores)))
    wait("#ranking li")
    page.tap("#ranking summary")
    assert "即完売" in page.inner_text("#titles")
    print("requests", ranks, "errors", failures, flush=True)
    assert not failures
    print("PASS", flush=True)
    browser.close()
