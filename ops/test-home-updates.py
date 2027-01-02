"""Run python3 ops/test-home-updates.py 8783 against a loopback static server.

Only the local site may be fetched. Ads, popularity and account APIs are stubs.
"""
import argparse
from datetime import datetime
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def check(browser, origin, width, height, mobile):
    errors = []
    sushi_reads = 0
    counts = {"games": {"shogi": 130, "kyudo": 7}}
    mocks = {
        "/api/ore-sushi": {"rows": [
            {"name": "寿司検証", "score": 12345, "fish": 0},
            {"name": "同点", "score": 12345, "fish": 2},
            {"name": "三位", "score": 10000, "fish": 1},
        ]},
        "/api/player": {"name": "テスト", "avatar": "🐣", "role": "player", "frame": "classic"},
        "/api/sports-ranks": [{"name": "ヨット検証", "score": 217}],
        "/api/community": {"leaderboard": [], "feed": []},
        "/api/activity": {"visits": 1, "games": {}},
        "/api/popularity": {"periods": dict.fromkeys(("today", "week", "month", "all"), counts)},
    }

    def intercept(route):
        nonlocal sushi_reads
        r = route.request
        url = urlsplit(r.url)
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
                "Access-Control-Allow-Methods": "GET, POST, OPTIONS"}
        if url.path == "/api/sports-ranks" and url.query != "board=yacht-solo-v1":
            errors.append(f"Wrong score board {r.url}")
        if url.path == "/api/ore-sushi":
            if url.query != "period=all&fish=-1" or r.method != "GET":
                errors.append(f"Wrong sushi request {r.method} {r.url}")
            sushi_reads += 1
            if sushi_reads == 2:  # An invalid response must not stay cached.
                return route.fulfill(json={"rows": None}, headers=cors)
        if url.path in mocks:
            if r.method == "OPTIONS":
                return route.fulfill(status=204, headers=cors)
            return route.fulfill(json=mocks[url.path], headers=cors)
        if url.hostname == "pagead2.googlesyndication.com" and url.path.endswith("/adsbygoogle.js"):
            return route.fulfill(body="", content_type="application/javascript", headers=cors)
        if r.url.startswith(origin + "/") and r.method == "GET" and not url.path.startswith("/api/"):
            return route.continue_()
        errors.append(f"Unexpected request {r.method} {r.url}")
        route.abort()

    context = browser.new_context(viewport={"width": width, "height": height}, is_mobile=mobile,
                                  has_touch=mobile, service_workers="block", reduced_motion="reduce",
                                  color_scheme="dark" if mobile else "light", locale="ja-JP",
                                  timezone_id="America/Los_Angeles")
    context.route("**/*", intercept)
    context.route_web_socket("**/*", lambda ws: ws.close())
    p = context.new_page()
    p.set_default_timeout(5500)
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    p.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    # JST is one day ahead of the browser's local calendar at this instant.
    p.clock.set_fixed_time(datetime.fromisoformat("2027-01-02T01:00:00+09:00"))
    find = p.locator
    press = p.tap if mobile else p.click
    news = find(".ap-news")
    feature = find(".ap-feature")
    cards = find("#apGames .ap-card")

    def ids():
        return cards.evaluate_all("items => items.map(el => el.dataset.gameId)")

    def fit():
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), width
        assert not errors, errors

    try:
        p.goto(origin + "/")
        expect(news).to_be_visible()
        expect(news).to_contain_text("俺は回転寿司。")
        for path in ("/ore-sushi/", "/updates.html"):
            link = news.locator(f'a[href="{path}"]')
            expect(link).to_be_visible()
            link.click(trial=True)
        expect(find("#libSort")).to_have_value("recommended")
        recommended = ids()
        dates = {"ore-sushi": "2027-01-02", "yacht": "2026-12-28", "sector-03": "2026-12-28"}
        recent = set(dates)
        assert recommended[0] == "ore-sushi" and recent <= set(recommended[:6]), recommended
        assert sorted(recommended) == p.evaluate("asobiCatalog.games.map(g => g.id).sort()")
        assert len(set(recommended)) == len(recommended)
        for game in recent:
            badge = find(f'#apGames [data-game-id="{game}"] .ap-updated')
            expect(badge).to_be_visible()
            expect(badge).to_have_attribute("datetime", dates[game])
            expect(badge).to_contain_text("NEW")
        expect(feature).to_have_attribute("data-id", "ore-sushi")
        slides = []
        for i in range(feature.locator("[data-index]").count()):
            press(f'.ap-dots [data-index="{i}"]')
            game = feature.get_attribute("data-id")
            slides.append(game)
            expect(feature.locator(".ap-play")).to_have_attribute("href", find(
                f'#apGames .ap-card[data-game-id="{game}"] .ap-cover').get_attribute("href"))
            feature.locator("img").evaluate("image => image.decode()")
            feature.locator(".ap-play").click(trial=True)
            assert feature.evaluate("""el => {
                const box = q => el.querySelector(q).getBoundingClientRect();
                const heart = box('.ap-favorite'), slider = box('.ap-slider');
                return heart.right <= slider.left || heart.bottom <= slider.top;
            }"""), (width, game, "favorite and slider overlap")
            fit()
            if os.getenv("HOME_SHOTS") and game in recent:
                folder = Path(os.environ["HOME_SHOTS"])
                folder.mkdir(parents=True, exist_ok=True)
                p.screenshot(path=folder / f"home-{width}-{game}.png")
        assert len(slides) == len(set(slides)) and len(recent.intersection(slides)) >= 2, slides
        press('.ap-dots [data-index="0"]')
        press('.ap-banner [data-lib-fav="ore-sushi"]')
        expect(find('#apGames [data-lib-fav="ore-sushi"]')).to_have_attribute("aria-pressed", "true")
        press('[data-lib-tab="favorites"]')
        expect(cards).to_have_count(1)
        assert ids() == ["ore-sushi"]
        expect(news).to_be_hidden()
        press('[data-lib-tab="home"]')
        expect(news).to_be_visible()
        p.select_option("#libSort", "popular")
        expect(cards.first).to_have_attribute("data-game-id", "shogi")
        p.select_option("#libSort", "newest")
        expect(cards.first).to_have_attribute("data-game-id", "ore-sushi")
        expect(cards.nth(1)).to_have_attribute("data-game-id", "yacht")
        p.select_option("#libSort", "recommended")
        assert ids() == recommended
        if not find("#libSearch").is_visible():
            press(".ap-mobile-search")
        p.fill("#libSearch", "すし 1人")
        expect(cards).to_have_count(1)
        assert ids() == ["ore-sushi"]
        card = cards.first
        expect(card.locator(".ap-preview")).to_be_visible()
        if os.getenv("HOME_SHOTS"):
            card.screenshot(path=Path(os.environ["HOME_SHOTS"]) / f"tile-{width}-ore-sushi.png")
        press('[data-lib-open="ore-sushi"]')
        detail = find("#libGameDialog")
        expect(detail.locator("h2")).to_have_text("俺は回転寿司。")
        expect(detail.locator(".ap-meta")).to_contain_text("アクション")
        expect(detail.locator('a[href="/guides/ore-sushi/"]')).to_be_visible()
        expect(detail.locator('a[href="/ore-sushi/"]')).to_be_visible()
        expect(detail).to_contain_text("4周ごと")
        image = detail.locator(".ap-detail-art img")
        image.evaluate("image => image.decode()")
        shape = "portrait" if width > height and height <= 500 else "landscape"
        assert f"ore-sushi-{shape}.svg" in image.evaluate("image => image.currentSrc")
        fit()
        if os.getenv("HOME_SHOTS"):
            p.screenshot(path=Path(os.environ["HOME_SHOTS"]) / f"detail-{width}-ore-sushi.png")
        assert sushi_reads == 0
        press('#libGameDialog [data-board="ore-sushi"]')
        expect(find('#libBoard')).to_have_value("ore-sushi")
        expect(find('.lib-rank-row').first).to_contain_text("寿司検証")
        expect(find('.lib-rank-row').first).to_contain_text("12,345")
        expect(find('.lib-rank-row b')).to_have_text(["1", "1", "3"])
        press('[data-lib-rank="score"]')
        expect(find('.lib-rank-row b')).to_have_text(["1", "1", "3"])
        assert sushi_reads == 1
        p.clock.set_fixed_time(datetime.fromisoformat("2027-01-02T01:00:16+09:00"))
        press('[data-lib-rank="score"]')
        expect(p.get_by_text("ランキングを取得できませんでした。")).to_be_visible()
        press('[data-lib-rank="score"]')
        expect(find('.lib-rank-row b')).to_have_text(["1", "1", "3"])
        assert sushi_reads == 3
        press('[data-lib-tab="home"]')
        if not find("#libSearch").is_visible():
            press(".ap-mobile-search")
        p.fill("#libSearch", "ヨット オンライン")
        expect(cards).to_have_count(1)
        assert ids() == ["yacht"]
        press('[data-lib-open="yacht"]')
        detail = find("#libGameDialog")
        expect(detail.locator("h2")).to_have_text("ヨット")
        expect(detail.locator('a[href="/guides/yacht/"]')).to_be_visible()
        expect(detail.locator('a[href="/yacht/"]')).to_be_visible()
        detail.locator(".ap-detail-art img").evaluate("image => image.decode()")
        press('#libGameDialog [data-board="yacht"]')
        expect(find('#libBoard')).to_have_value("yacht")
        expect(find('.lib-rank-row').first).to_contain_text("ヨット検証")
        expect(find('.lib-rank-row').first).to_contain_text("217")
        press('[data-lib-tab="home"]')
        if not find("#libSearch").is_visible():
            press(".ap-mobile-search")
        p.fill("#libSearch", "ホラー マネキン")
        expect(cards).to_have_count(1)
        assert ids() == ["sector-03"]
        press('[data-lib-open="sector-03"]')
        detail = find("#libGameDialog")
        expect(detail.locator("h2")).to_have_text("隔離区画 03｜無音倉庫")
        expect(detail.locator(".ap-meta")).to_contain_text("ホラー")
        expect(detail.locator(".ap-meta")).to_contain_text("約5分")
        expect(detail.locator('a[href="/guides/sector-03/"]')).to_be_visible()
        detail.locator(".ap-detail-art img").evaluate("image => image.decode()")
        press("#libGameDialog .ap-dismiss")
        p.fill("#libSearch", "遠的 オンライン")
        expect(cards).to_have_count(1)
        assert ids() == ["kyudo"]
        expect(news).to_be_hidden()
        expect(feature).to_be_hidden()
        press(".ap-clear")
        expect(news).to_be_visible()
        assert ids() == recommended
        fit()
        press('.ap-news a[href="/updates.html"]')
        expect(p).to_have_url(origin + "/updates.html")
        release = find('article:has(time[datetime="2027-01-02"]):has(a[href="/ore-sushi/"])')
        expect(release.locator("h2")).to_contain_text("俺は回転寿司。")
        expect(release.locator('a[href="/guides/ore-sushi/#signals"]')).to_be_visible()
        release = find('article:has(time[datetime="2026-12-28"]):has(a[href="/yacht/"])')
        expect(release.locator("h2")).to_contain_text("ヨット")
        expect(release.locator('a[href="/guides/yacht/"]')).to_be_visible()
        release = find('article:has(time[datetime="2026-12-28"]):has(a[href="/sector-03/"])')
        expect(release.locator("h2")).to_contain_text("無音倉庫")
        expect(release.locator('a[href="/sector-03/"]')).to_be_visible()
        expect(release.locator('a[href="/guides/sector-03/"]')).to_be_visible()
        update = find('article:has(time[datetime="2026-12-27"])')
        expect(update.locator("h2")).to_contain_text("遠的60m")
        expect(update.locator('a[href="/kyudo.html"]')).to_be_visible()
        expect(update.locator('a[href="/guides/kyudo/#enteki"]')).to_be_visible()
        fit()
        press('#january a[href="/guides/ore-sushi/#signals"]')
        expect(find("#signals")).to_be_visible()
        expect(find("#boss")).to_contain_text("20周目")
        expect(find('a.button[href="/ore-sushi/"]').first).to_be_visible()
        fit()
        print("PASS", width, height, "recommendations", slides, "search, sort, favorites and history")
    finally:
        context.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("port", type=int, nargs="?", default=8783)
    port = args.parse_args().port
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
        for size in [(1280, 800, False), (390, 844, True), (320, 568, True), (844, 390, True)]:
            check(chromium, f"http://127.0.0.1:{port}", *size)
        chromium.close()
