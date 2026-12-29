"""Check all illustrated clues, phone inputs and choices in the actual DOM, offline.

Run with Python Playwright and Chromium. The intercepted origin serves the game files
without booting the 3D renderer or starting a run, so no records or analytics are sent.
"""
from pathlib import Path
from shutil import which
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
URL = "https://brain-lift.invalid/brain-lift/index.html"


def assets(route):
    url = urlsplit(route.request.url)
    path = (ROOT / url.path.lstrip("/")).resolve()
    if url.hostname != "brain-lift.invalid" or not path.is_relative_to(ROOT):
        return route.abort()
    if path.name in {"game.js", "asobi-runtime.js"}:
        return route.fulfill(body="", content_type="text/javascript")
    route.fulfill(path=path)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    page.route("**/*", assets)
    page.goto(URL)
    page.evaluate("""async () => {
      const {questions, matches} = await import('./questions.js');
      const {Entry, kanaEdit} = await import('./entry.js');
      const {setup, present, preload, images} = await import('./hud.js');
      await preload(questions);
      const entry = new Entry(()=>{},()=>{});
      const keys = Array.from(document.querySelectorAll('#pad button'), b => b.textContent);
      const taps = new Map();
      for (const key of keys) {
        for (const mod of ['', '小字', '゛', '゜']) {
          const value = mod ? kanaEdit(key, mod) : key;
          if (value.length === 1) taps.set(value, [key, mod].filter(Boolean));
        }
      }
      for (const q of questions) {
        if (q.image && !images.get(q.id).naturalWidth) throw Error('No image: '+q.id);
        const input = [...q.reading].flatMap(ch => taps.get(ch)).reduce(kanaEdit,'');
        if (!matches(q, input)) throw Error('Kana input failed: '+q.id);
      }
      window.verifyLayout = type => {
        const run = {opts:{mode:'solo',input:type},final:1};
        setup(run);
        const errors = [];
        for (const q of questions) {
          run.card = {q,choices:[q.answer,...q.wrong]};
          present(run,entry);
          const els = document.querySelectorAll(type === 'choice' ?
            '#clue, #choices button, .prompt, .displayGlass' : '#clue, .prompt, .displayGlass');
          for (const el of els) {
            if (el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1 ||
                !el.clientHeight || !el.clientWidth) {
              errors.push([q.id,el.id || el.className || el.nodeName, el.clientWidth, el.clientHeight, el.scrollWidth, el.scrollHeight]);
            }
          }
        }
        return errors;
      };
      await document.fonts.ready;
    }""")
    results = []
    for width, height in [(1280, 720), (390, 844), (844, 390), (320, 568)]:
        page.set_viewport_size({"width": width, "height": height})
        for control in ["choice", "kana"]:
            issues = page.evaluate("input=>verifyLayout(input)", control)
            print(width, height, control, len(issues), issues[:5], flush=True)
            results.extend(issues)
    browser.close()
    assert not results, f"{len(results)} overflowing elements"
