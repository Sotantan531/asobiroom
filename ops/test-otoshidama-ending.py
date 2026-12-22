"""Exercise the collection award in an isolated browser, without a live API.

python3 ops/test-otoshidama-ending.py --browser /usr/bin/chromium [--site PATH]
"""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://localhost"
GAME = "/otoshidama-gacha/"
KEY = "asobiroom.otoshidama.dev.v1"


def verify(browser, root, size, draws):
    errors, events, films = [], [], []
    touch = size[0] < 1024
    ctx = browser.new_context(viewport=dict(zip(("width", "height"), size)), has_touch=touch, is_mobile=touch,
                              locale="ja-JP", reduced_motion="reduce" if draws == 10 else "no-preference",
                              service_workers="block")

    def respond(route):
        req = route.request
        url = urlsplit(req.url)
        if url.path.startswith("/api/"):
            if req.method == "POST" and url.path in ("/api/community", "/api/activity"):
                events.append(req.post_data_json)
            headers = {"access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS",
                       "access-control-allow-headers": "Content-Type, Authorization"}
            route.fulfill(json={"ok": True, "name": "テスト", "role": "player", "frame": "classic",
                                "games": {}, "leaderboard": [], "feed": []}, headers=headers)
            return
        path = (root / url.path.lstrip("/")).resolve()
        if path.is_dir():
            path /= "index.html"
        if not req.url.startswith(ORIGIN + "/") or not path.is_relative_to(root) or not path.is_file():
            errors.append(url.path)
            route.abort()
        elif url.path == GAME + "showcase.js":
            # Exercise the built-in 2D fallback without fetching Three.js.
            route.fulfill(body="export function createShowcase(){return null}", content_type="text/javascript")
        elif url.path == GAME + "items.js":
            # Set only the default RNG in this test context. Last roll is item 100.
            code = path.read_text().replace("draw(random=Math.random)", "draw(random=()=>--window.left ? 0 : .999999)")
            route.fulfill(body=code, content_type="text/javascript; charset=utf-8")
        else:
            if url.path == GAME + "ending.js":
                films.append(req.url)
            route.fulfill(path=path)

    ctx.route("**/*", respond)
    page = ctx.new_page()
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(12000)
    page.add_init_script("""
        window.left = %d;
        if (!localStorage.getItem('%s')) {
          const found = {101:{count:500,first:1}};
          for (let i=1; i<=%d; i++) found[i]={count:i===28 ? 200 : 1,first:1};
          localStorage.setItem('%s',JSON.stringify({pulls:%d,money:150,found}));
        }
    """ % (draws, KEY, 99 if draws else 100, KEY, 298 if draws else 299))

    def saved():
        return page.evaluate("key => JSON.parse(localStorage.getItem(key))", KEY)

    def press(selector):
        button = page.locator(selector)
        button.tap() if touch else button.click()

    try:
        page.goto(ORIGIN + GAME)
        page.wait_for_selector("#shelf:enabled")
        before = saved()
        award = "#award .film-pass"
        if draws:
            # An unknown item and duplicates cannot substitute for a missing ID.
            press("#shelf")
            expect(page.locator("#film-library")).to_be_hidden()
            page.locator("#film-library").evaluate("el => el.click()")
            expect(page.locator("#film")).to_be_hidden()
            press("#close")
            press({1: "#open", 10: "#ten", 100: "#hundred"}[draws])
            if draws == 100:
                press("#skip-all")
            if draws > 1:
                award = "#batch-award .film-pass"
        page.wait_for_selector(award)
        collection = saved()
        assert not films
        assert collection["pulls"] == before["pulls"] + draws and collection["found"]["100"]["count"] == 1
        press(award)
        press("#film-play")
        expect(page.locator("#film-play")).to_have_text("再生")
        page.locator("#film-time").focus()
        page.keyboard.press("End")
        expect(page.locator("#film-line")).to_contain_text("肩たたき券")
        expect(page.locator("#film-line")).to_contain_text("200回")
        expect(page.locator("#film-play")).to_have_text("もう一度")
        press("#film-play")
        expect(page.locator("#film-play")).to_have_text("一時停止")
        press("#film-audio")
        expect(page.locator("#film-audio")).to_have_text("音 OFF")
        page.keyboard.press("Escape")
        page.wait_for_function("document.getElementById('film-screen').width===1")
        if draws > 1:
            expect(page.locator("#ten-results button")).to_have_count(draws)
            press("#ten-close")
        assert saved() == collection
        page.reload()
        press("#shelf")
        press("#film-library")
        expect(page.locator("#film-audio")).to_have_text("音 OFF")
        press("#film-close")
        expect(page.locator("#dialog")).to_be_visible()
        assert saved() == collection
        assert len(films) == 2
        assert sum(x.get("action") == "clear" for x in events) == int(bool(draws))
        assert sum(x.get("kind") == "otoshidama-gacha" for x in events) == int(bool(draws))
        assert not errors, errors
        print("PASS", size, draws or "existing collection", "unlock, replay, return and record counts")
    finally:
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser")
    parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser)
        for screen, batch in [((390, 844), 1), ((844, 390), 10), ((320, 568), 100), ((1366, 768), 0)]:
            verify(browser, args.site.resolve(), screen, batch)
        browser.close()
