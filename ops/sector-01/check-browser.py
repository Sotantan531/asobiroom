"""Check real Chromium pixels and touch input against local files, without a server.

python3 ops/sector-01/check-browser.py --browser /usr/bin/chromium
"""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "http://localhost"
GAME = ORIGIN + "/sector-01/"

# Render the same instant twice. Lanterns, traps, water and player motion must
# not be mistaken for a change caused by a statue stopping. Test the overlay
# separately, with no ambient lamps, pickups or other effects in that layer.
PIXELS = """async () => {
  const query = new URL(document.querySelector('script[src*="game.js"]').src).search;
  const load = name => import('./' + name + '.js' + query);
  const [{scenery, lens}, {webgl}, {feedback}, {spawn}] =
    await Promise.all(['scene', 'webgl', 'feedback', 'layout'].map(load));
  const canvas = document.createElement('canvas'), overlay = document.createElement('canvas');
  const renderer = webgl(canvas, scenery()), fx = feedback(overlay);
  if (!renderer) throw Error('WebGL unavailable');
  const gl = canvas.getContext('webgl');
  const w = 224, h = 336;
  fx.resize(w, h);
  const actor = {x:spawn.x, z:spawn.z + 1.24, heading:0, face:0, pose:1, expression:2};
  const frame = {pos:[spawn.x, .74, spawn.z], yaw:0, pitch:0, fog:11, items:[], actors:[actor]};
  const camera = lens(frame, w / h);
  const game = {camera:frame, hunters:frame.actors, p:spawn, switches:[], level:'normal',
                detector:{status:'off'}, clock:1};
  function pixels(frozen) {
    actor.frozen = frozen;
    actor.frozenAt = frozen ? 1 : -Infinity;
    renderer.reset();
    renderer.render(frame, camera, w, h, 1000);
    const image = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('WebGL readback failed');
    return image;
  }
  function overlayVisible() {
    fx.draw(camera, game, false, []);
    return overlay.getContext('2d').getImageData(0, 0, overlay.width, overlay.height).data.some(v => v);
  }
  try {
    fx.add('freeze', actor, game, camera);
    for (const seconds of [0, .07, .16, .285, .412, .62]) {
      game.clock = frame.time = 1 + seconds;
      const a = pixels(true), b = pixels(false);
      if (a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]) > 1) || overlayVisible())
        throw Error('Freeze flash at ' + seconds + 's');
    }
    // Positive controls keep a blank canvas or a disabled overlay from passing.
    const withStatue = pixels(true);
    frame.actors = [];
    const empty = pixels(false);
    if (!withStatue.some((v, i) => Math.abs(v - empty[i]) > 8)) throw Error('Statue missing');
    fx.add('scan', null, game, camera);
    game.clock += .1;
    if (!overlayVisible()) throw Error('Detector ring missing');
  } finally {
    renderer.dispose();
  }
}"""


def verify(browser):
    errors = []

    def respond(route):
        request = route.request
        url = urlsplit(request.url)
        path = (ROOT / url.path.lstrip("/")).resolve()
        if path.is_dir():
            path = (path / "index.html").resolve()
        if url.path.startswith("/api/"):
            # The shared header can ask for a local profile. Never contact a live API.
            route.fulfill(json={"ok": True, "games": {}, "feed": [], "leaderboard": []})
        elif (request.url.startswith(ORIGIN + "/") and request.method == "GET"
              and path.is_relative_to(ROOT) and path.is_file()):
            route.fulfill(path=path)
        else:
            errors.append(url.path)
            route.abort()

    ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True,
                              is_mobile=True, locale="ja-JP", service_workers="block")
    ctx.route("**/*", respond)
    ctx.route_web_socket("**/*", lambda socket: socket.close())
    page = ctx.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(45000)
    try:
        page.goto(GAME + "?model=1")
        page.wait_for_selector("#modelViewer")
        page.evaluate(PIXELS)
        print("PASS WebGL statue and overlay at six freeze times, detector remains visible")
        cdp = ctx.new_cdp_session(page)
        for width, height in [(390, 844), (844, 390), (320, 568)]:
            page.set_viewport_size({"width": width, "height": height})
            page.tap("#modelReset")
            x, y = width // 2, int(height * .49)
            assert page.evaluate("([x,y]) => document.elementFromPoint(x,y).id === 'world'", [x, y])
            # Regression: a fast canvas flick could swallow the next button tap.
            for event, dx in [("touchStart", 0), ("touchMove", 63), ("touchEnd", None)]:
                points = [] if dx is None else [{"x": x + dx, "y": y, "id": 1}]
                cdp.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
            page.tap("#modelDetail")
            expect(page.locator("#modelZoom")).to_have_value("100")
            expect(page.locator("#modelOrbit")).not_to_have_value("0")
            expect(page.locator("#modelDetail")).to_have_text("全身を表示")
            page.tap("#modelDetail")
            expect(page.locator("#modelZoom")).to_have_value("0")
        page.tap("#modelViewer a")
        page.wait_for_url(GAME, wait_until="domcontentloaded")
        page.wait_for_selector("body[data-state=menu] #start:enabled")
        assert not errors, errors
        print("PASS model flick, tap, portrait, landscape, compact layout and return to title")
    finally:
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", help="Local Chromium binary (defaults to Playwright Chromium)")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser, args=["--use-angle=swiftshader"])
        try:
            verify(browser)
        finally:
            browser.close()
