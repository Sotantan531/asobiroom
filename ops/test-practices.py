"""Exercise the catalog and practice guides in a clean, local-only browser.

Run with Playwright for Python (the same setup as ops/capture-covers.py):
    python3 ops/test-practices.py --browser /usr/bin/chromium
Optionally pass --site <unpacked GitHub Pages directory>. No live requests.
"""

import argparse
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://localhost"
LESSONS = {"bowling", "crystal-pop", "new-year-jump", "sector-02", "darts", "reversi", "kyudo", "zero-dive"}
LOCAL = {"yacht", "gunman", "reversi", "shogi", "bowling", "darts", "billiards", "gravity-crash"}
ONLINE = (LOCAL - {"shogi", "bowling"}) | {"kyudo", "homerun-impact"}


def visit(browser, root, width, height, touch):
    errors = []

    def files_only(route):
        request = route.request
        path = unquote(urlsplit(request.url).path)
        target = (root / path.lstrip("/")).resolve()
        if target.is_dir():
            target = target / "index.html"
        if (request.method != "GET" or not request.url.startswith(ORIGIN + "/")
                or not target.is_relative_to(root) or not target.is_file()
                or request.resource_type in {"fetch", "xhr", "ping"}):
            errors.append(f"Unexpected {request.method} {request.url}")
            route.abort()
            return
        route.fulfill(path=target)

    ctx = browser.new_context(viewport={"width": width, "height": height}, has_touch=touch,
                              is_mobile=touch, locale="ja-JP", reduced_motion="reduce",
                              service_workers="block", color_scheme="dark" if touch else "light")
    ctx.route("**/*", files_only)
    page = ctx.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(10000)
    locate = page.locator

    def press(selector):
        item = locate(selector)
        item.tap() if touch else item.click()

    def check():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url
        assert not errors, errors

    def mode(name, games):
        press(".finder #" + name)
        expect(locate(".finder #" + name)).to_have_attribute("aria-pressed", "true")
        ids = locate(".game-entry:visible").evaluate_all("items => items.map(item => item.id)")
        assert set(ids) == games, (name, ids)
        check()

    try:
        page.goto(ORIGIN + "/games.html")
        expect(locate(".game-entry:visible")).to_have_count(20)
        press('#ore-sushi a[href="/guides/ore-sushi/"]')
        expect(page).to_have_url(ORIGIN + "/guides/ore-sushi/")
        expect(locate('main a[href="/ore-sushi/"]').first).to_be_visible()
        expect(locate("#boss li")).to_have_count(5)
        expect(locate("#practice")).to_have_count(0)
        check()
        page.go_back()
        mode("local", LOCAL)
        expect(locate(".start-pair p.local:visible")).to_have_count(len(LOCAL))
        mode("online", ONLINE)
        # Home Run Impact lists the instructions directly. The others use details.
        expect(locate(".start-pair p.online:visible")).to_have_count(len(ONLINE - {"homerun-impact"}))
        expect(locate("#homerun-impact p.online")).to_be_visible()
        press('.guide-index a[href="#quiz"]')
        expect(locate(".game-entry:visible")).to_have_count(20)
        mode("practice", LESSONS)
        expect(locate(".try-it:visible")).to_have_count(len(LESSONS))
        before = ctx.storage_state()
        for game in sorted(LESSONS):
            press("#" + game + " .try-it")
            expect(page).to_have_url(ORIGIN + "/guides/" + game + "/#practice")
            play = "/kyudo.html" if game == "kyudo" else "/" + game + "/"
            expect(locate(f'#practice a[href="{play}"]').first).to_be_attached()
            if game == "bowling":
                press("#spareRight")
                expect(locate("#spareAim")).to_have_value("1")
                expect(locate("#spareResult")).to_contain_text("10番をカバー")
                press("#spareReplay")
                expect(locate("#spareReplay")).to_contain_text("2/5")
            elif game == "crystal-pop":
                press('.gem-directions [data-direction="右"]')
                expect(locate(".gem-note strong")).to_contain_text("180点")
                press('.gem-directions [data-direction="下"]')
                expect(locate(".gem-note strong")).to_contain_text("240点")
            elif game == "darts":
                press('.out-targets [value="T20"]')
                expect(locate('[data-out="double"]')).to_contain_text("バースト")
                expect(locate('[data-result="win"]')).to_have_count(2)
                press(".out-undo")
                for code in ("S20", "S20", "D10"):
                    press(f'.out-targets [value="{code}"]')
                expect(locate('[data-result="win"]')).to_have_count(3)
            elif game == "kyudo":
                for scene, choice in (("wind", 1), ("kai", 1), ("target", 2)):
                    press(f'.kyudo-scenes button[value="{scene}"]')
                    press(f".kyudo-choices button >> nth={choice}")
                    expect(locate("#kyudoCount")).to_contain_text("4 / 4")
                    expect(locate(".kyudo-feedback.success")).to_be_visible()
                    press("#kyudoReset")
                    expect(locate("#kyudoReset")).to_be_disabled()
            elif game == "zero-dive":
                for i, steps in enumerate((-2, 1, 3)):
                    press(f".dive-steps button >> nth={i}")
                    press(".dive-check")
                    expect(locate(".dive-result")).to_contain_text("押しすぎ" if steps < 0 else "足りない")
                    press(".dive-check")
                    for _ in range(abs(steps)):
                        press(".dive-more" if steps > 0 else ".dive-less")
                    press(".dive-check")
                    expect(locate(".dive-result")).to_contain_text("正解！")
                    expect(locate("#dive-answer")).to_be_visible()
            elif game == "new-year-jump":
                press('.jump-examples [value="0"]')
                expect(locate(".jump-output")).to_contain_text("地面")
                press('.jump-examples [value="-300"]')
                expect(locate(".jump-output")).to_contain_text("頂点")
                press(".jump-start")
                press(".jump-cancel")
                expect(locate(".jump-start")).to_be_visible()
            elif game == "reversi":
                press(".rv-steps button:first-child")
                press(".rv-spot:not([hidden]) >> nth=0")
                press(".rv-corner")
                expect(locate(".rv-counts span").first).to_have_attribute("aria-label", "黒4枚、白8枚")
                press(".rv-reset")
                expect(locate(".rv-counts span").first).to_have_attribute("aria-label", "黒4枚、白6枚")
            elif game == "sector-02":
                press(".hall-subtitles")
                press(".hall-next")
                expect(locate(".hall-label")).to_have_text(re.compile("^[左右].+"))
                press('.hall-answers [value="0"]')
                expect(locate(".hall-answers [data-correct]")).to_have_count(1)
                press(".hall-back")
                expect(locate(".hall-next")).to_be_enabled()
            check()
            assert ctx.storage_state() == before, f"Practice changed storage: {game}"
            page.go_back()
            expect(locate(".try-it:visible")).to_have_count(len(LESSONS))
            check()
        print(f"PASS {width}x{height} catalog, all {len(LESSONS)} exercises, no API or stored records")
    finally:
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--browser", help="Path to a Chromium executable")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=args.browser)
        try:
            visit(chromium, args.site.resolve(), 390, 844, True)
            visit(chromium, args.site.resolve(), 1366, 768, False)
        finally:
            chromium.close()
