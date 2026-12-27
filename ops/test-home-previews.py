"""Offline Chromium checks. From repo root run python ops/test-home-previews.py."""
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import subprocess
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://127.0.0.1:4743"
VIDEOS = ROOT / "assets/home/previews"
GAMES = set(re.findall(r"\{ id: '(.+?)', title:", (ROOT / "home-catalog.js").read_text()))


def check_streams():
    clips = sorted(VIDEOS.glob("*.webm"))
    assert GAMES == {c.stem for c in clips}
    for clip in clips:
        info = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(clip)
        ]))
        stream, = info["streams"]
        assert stream["codec_name"] == "vp9"
        assert (stream["width"], stream["height"]) == (480, 270)
        assert 3 <= float(info["format"]["duration"]) <= 6
        hashes = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", str(clip), "-vf", "fps=6,scale=80:45", "-f", "framemd5", "-"
        ])
        assert len({row.split(b",")[-1] for row in hashes.splitlines() if not row.startswith(b"#")}) >= 8, clip
    print(f"{len(clips)} silent VP9 clips decoded, {sum(f.stat().st_size for f in clips):,} bytes")


def exercise(browser, mobile=False, saving=False):
    page = browser.new_page(
        viewport={"width": 320, "height": 568} if mobile else {"width": 1440, "height": 900},
        locale="ja-JP", has_touch=mobile, is_mobile=mobile, service_workers="block",
    )
    requests, errors = [], []
    offline = False

    def local(route):
        req = route.request
        if req.method != "GET" or not req.url.startswith(ORIGIN + "/"):
            return route.abort()
        path = urlsplit(req.url).path
        if path.startswith("/api/"):
            return route.abort()
        asset = (ROOT / path.lstrip("/")).resolve()
        if asset.is_dir():
            asset = asset / "index.html"
        if not asset.is_file() or not asset.is_relative_to(ROOT):
            return route.abort()
        if asset.suffix == ".webm":
            requests.append(asset.name)
            if offline:
                return route.abort()
        return route.fulfill(path=asset)

    if saving:
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true}})")
    page.route("**/*", local)
    page.route_web_socket("**/*", lambda ws: ws.close())
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)
    page.goto(ORIGIN + "/#library")
    controls = page.locator(".ap-card .ap-preview:visible")
    controls.first.wait_for()
    count = controls.count()
    assert count == len(GAMES), (count, len(GAMES))
    assert not requests and not page.locator("video.ap-clip").count()

    assert controls.evaluate_all("""items => items.every(button => {
      const star = button.closest('.ap-image').querySelector('.ap-favorite');
      const a = button.getBoundingClientRect(), b = star.getBoundingClientRect();
      return a.right <= b.left + 0.5 || a.top >= b.bottom - 0.5;
    })""")

    def stopped():
        page.wait_for_selector("video.ap-clip", state="detached")

    def playing():
        page.wait_for_function("""() => {
          const clip = document.querySelector('.ap-previewing video.ap-clip');
          return clip && clip.currentTime > 0 && !clip.paused && clip.muted && clip.playsInline;
        }""")
        assert page.locator("video.ap-clip").count() == 1

    first = controls.first
    cover = page.locator(".ap-card .ap-cover:visible").first
    if mobile:
        for i in range(count):
            controls.nth(i).tap()
            playing()
        controls.last.tap()
        stopped()
        first.tap()
        playing()
        page.evaluate("scrollTo(0,document.documentElement.scrollHeight)")
        stopped()
        assert len(set(requests)) == count
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    else:
        cover.hover()
        page.wait_for_timeout(390)
        assert not requests
        if saving:
            page.wait_for_timeout(430)
            assert not requests
            first.click()
            playing()
        else:
            playing()
        page.mouse.move(1, 1)
        stopped()
        page.emulate_media(reduced_motion="reduce")
        before = len(requests)
        cover.hover()
        page.wait_for_timeout(880)
        assert len(requests) == before
        first.focus()
        page.keyboard.press("Enter")
        playing()
        assert not page.locator("video.ap-clip").evaluate("v => v.loop")
        page.keyboard.press("Escape")
        stopped()
        offline = True
        controls.nth(1).click()
        page.locator(".ap-preview-error").wait_for()
        stopped()
        assert page.locator(".ap-card .ap-cover img:visible").nth(1).evaluate("im => im.naturalWidth > 0")
    assert not errors, errors
    print("PASS", "touch" if mobile else "saveData" if saving else "mouse", count)
    page.close()


if __name__ == "__main__":
    check_streams()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
        exercise(browser)
        exercise(browser, saving=True)
        exercise(browser, mobile=True)
        browser.close()
