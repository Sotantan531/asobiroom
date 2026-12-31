"""Exercise daily questions, navigation and privacy settings in a local-only browser.

    python3 ops/test-home-guidance.py --browser /usr/bin/chromium [--site <Pages output>]

Each context intercepts all requests. Neither ads nor production APIs are loaded.
"""
import argparse
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://localhost"
SNS = ["https://x.com/asobi_room_", "https://www.instagram.com/asobi_room_/", "https://www.youtube.com/@asobiroom531"]


def visit(browser, root, width, height, touch=False, scripts=True):
    errors = []
    posts = []
    games = dict(re.findall(r"\{ id: '([^']+)', title: '[^']+', href: '([^']+)'", (root / "home-catalog.js").read_text()))
    answers = re.findall(r'<details class="daily-case" data-entry="([^"]+)" data-answer="([01])">', (root / "index.html").read_text())
    assert len(answers) == len(games) == len(dict(answers))
    assert set(games) == set(dict(answers))
    start = datetime(2026, 12, 22, 14, 59, 59, tzinfo=timezone.utc)
    today = int((start.timestamp() + 9 * 3600) / 86400) % len(answers)

    def local_only(route):
        request = route.request
        url = urlsplit(request.url)
        path = unquote(url.path)
        if url.hostname == "pagead2.googlesyndication.com" and path.endswith("/adsbygoogle.js"):
            route.fulfill(body="", content_type="application/javascript", headers={"access-control-allow-origin": "*"})
            return
        if (url.hostname.endswith(".workers.dev") or url.hostname == "localhost") and path.startswith("/api/"):
            headers = {"access-control-allow-origin": "*", "access-control-allow-methods": "POST, GET, OPTIONS",
                       "access-control-allow-headers": "Content-Type, Authorization"}
            if request.method == "POST":
                posts.append(path)
            if request.method == "OPTIONS":
                route.fulfill(status=204, headers=headers)
                return
            mock = {"/api/player": {"name": "テスト", "avatar": "🐣", "role": "player", "frame": "classic"},
                    "/api/activity": {"visits": 1, "games": {}}, "/api/popularity": {"counts": {}, "games": {}},
                    "/api/community": {"leaderboard": [], "feed": []}}
            if path not in mock:
                errors.append("Unexpected API " + path)
            route.fulfill(json=mock.get(path, {}), headers=headers)
            return
        target = (root / path.lstrip("/")).resolve()
        if target.is_dir():
            target = target / "index.html"
        if (request.method != "GET" or not request.url.startswith(ORIGIN + "/")
                or not target.is_relative_to(root) or not target.is_file()):
            errors.append(f"Unexpected {request.method} {request.url}")
            route.abort()
            return
        route.fulfill(path=target)

    ctx = browser.new_context(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch,
                              java_script_enabled=scripts, reduced_motion="reduce", service_workers="block",
                              locale="ja-JP", timezone_id="America/Los_Angeles", color_scheme="dark" if touch else "light")
    ctx.route("**/*", local_only)
    page = ctx.new_page()
    page.set_default_timeout(6000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    locate = page.locator

    def press(item):
        if isinstance(item, str):
            item = locate(item)
        item.tap() if touch else item.click()

    def check():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), width
        assert not errors, errors

    try:
        if scripts:
            page.clock.set_fixed_time(start)
        page.goto(ORIGIN + ("/#dailyPlay" if scripts else "/"))
        assert locate("footer .official-links a").evaluate_all("links => links.map(a => a.href)") == SNS
        if not scripts:
            press("#dailyPlay > summary")
            for game, key in answers:
                case = locate(f'.daily-case[data-entry="{game}"]')
                press(case.locator("summary").first)
                press(case.locator(".daily-key summary"))
                expect(case.locator(".daily-key b")).to_have_text(case.locator("li").nth(int(key)).inner_text())
                expect(case.locator("a").last).to_have_attribute("href", games[game])
                check()
            print(f"PASS {width}×{height} without scripts, {len(answers)} solutions")
            return

        select = locate(".daily-select")
        expect(select).to_be_visible()
        expect(select).to_have_value(str(today))
        expect(locate("#dailyPlay > summary")).to_contain_text("今日の一問")
        expect(locate(".quick-public")).to_contain_text("オン")
        expect(locate(".ap-card").first).to_be_visible()
        page.wait_for_function("() => !!window.asobiPlayer && localStorage.getItem('asobiroom-activity-pending-v1')==='[]'")
        storage = ctx.storage_state()
        calls = list(posts)
        for index, (game, key) in enumerate(answers):
            select.select_option(str(index))
            expect(locate(".daily-response")).to_be_empty()
            image = locate(".daily-art img")
            expect(image).to_have_attribute("src", re.compile(rf"^/thumbs/{game}-tile\.webp\?"))
            image.scroll_into_view_if_needed()
            image.evaluate("img => img.decode()")
            links = locate(".daily-links a")
            expect(links.last).to_have_attribute("href", games[game])
            guide = f"/guides/{game}/"
            expect(links.first).to_have_attribute("href", re.compile("^" + guide + "#"))
            for choose in (1 - int(key), int(key)):
                button = locate(".daily-answers button").nth(choose)
                press(button)
                expect(button).to_have_attribute("aria-pressed", "true")
                expect(locate(".daily-response strong")).to_have_text("正解！" if choose == int(key) else "惜しい！ 正解は")
                expect(locate(".daily-response b")).to_have_text(locate(".daily-answers b").nth(int(key)).inner_text())
                assert locate(".daily-response").evaluate("e => e.textContent.length > 45"), game
                check()
        press(".daily-next")
        expect(select).to_have_value("0")
        press(".daily-prev")
        expect(select).to_have_value(str(len(answers) - 1))
        assert posts == calls, posts
        assert ctx.storage_state() == storage, "A question changed saved data"
        page.clock.set_fixed_time(datetime.fromtimestamp(start.timestamp() + 2, timezone.utc))
        expect(select).to_have_value(str(len(answers) - 1))
        press("#dailyPlay > summary")
        press("#asobiMenuTrigger")
        assert locate("#asobiSiteDrawer .official-links a").evaluate_all("links => links.map(a => a.href)") == SNS
        press('#asobiSiteDrawer a[href="/#dailyPlay"]')
        expect(select).to_have_value(str((today + 1) % len(answers)))
        expect(select).to_be_visible()
        press(".quick-public")
        setting = locate("#arcadeCommunityPublish")
        expect(setting).to_be_focused()
        expect(setting).to_be_checked()
        press(setting)
        expect(setting).not_to_be_checked()
        page.go_back()
        expect(locate(".quick-public")).to_contain_text("オフ")
        page.reload()
        expect(locate(".quick-public")).to_contain_text("オフ")
        press(".quick-public")
        expect(setting).not_to_be_checked()
        press(setting)
        page.go_back()
        expect(locate(".quick-public")).to_contain_text("オン")
        check()
        # A legacy favorite or bookmark must not start the retired quiz.
        assert "choice-ten" not in games
        assert page.evaluate("!Object.hasOwn(asobiPlayer.GAMES, 'choice-ten')")
        expect(locate('a[href*="/choice-ten/"]')).to_have_count(0)
        for path in ("/choice-ten/", "/choice-ten/play.html"):
            page.goto(ORIGIN + path)
            expect(locate('meta[name="robots"]')).to_have_attribute("content", "noindex,follow")
            expect(locate("h1")).to_contain_text("公開を停止")
            expect(locate('script[src*="game.js"], script[src*="questions.js"]')).to_have_count(0)
            expect(locate("main a.button")).to_have_attribute("href", "/genres/quiz/")
            check()
        print(f"PASS {width}×{height}, {len(answers) * 2} responses, JST rollover, menu, participation setting and retired links")
    finally:
        if errors:
            print(errors[:5])
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser")
    parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.browser)
        for screen in [(1280, 800), (390, 844, True), (320, 568, True), (844, 390, True), (320, 568, True, False)]:
            visit(browser, args.site.resolve(), *screen)
        browser.close()
