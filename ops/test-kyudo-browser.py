"""Offline tournament integration test. Run from root with Playwright Python and
Chromium. Use a local web server, e.g. python -m http.server 8771 --bind 127.0.0.1.
The driver's access to the module is injected into this test browser only.
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

host = "http://127.0.0.1:" + str(int(sys.argv[1] if len(sys.argv)>1 else 8771)) + "/"
src = Path("kyudo-range/game.js").read_text()
driver = Path("ops/test-kyudo-driver.js").read_text()
errors = []
def intercept(route):
    url = route.request.url
    if not url.startswith(host):
        route.abort()
    elif url.split("?")[0] == host + "kyudo-range/game.js":
        route.fulfill(body=src + "\n" + driver,content_type="text/javascript")
    else:
        route.continue_()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--disable-webgl", "--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width":960, "height":600}, reduced_motion="reduce")
    page.route("**/*", intercept)
    page.on("pageerror", lambda e: (errors.append(str(e)),print('error', e)))
    page.on("console", lambda m: print(m.text[:500]) if m.type=="error" and not m.text.startswith("Failed to load") else None)
    page.add_init_script("""localStorage.setItem('asobiroom-kyudo-audio-v1','0');
    localStorage.setItem('asobiroom-kyudo-equipment-v1',JSON.stringify({weight:20,bow:'carbon',field:'back',position:6}));
    let seed=4321; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);""")
    page.goto(host+"kyudo.html",wait_until="domcontentloaded")
    page.wait_for_function("typeof window.playMeet==='function'",timeout=60000)
    assert page.locator("#start").inner_text().startswith('行射')
    # The seasonal preview is separate from first-four guidance and the 100-shot option.
    assert not page.locator('#seasonOpen, #seasonBook, #seasonResult, #motion-lab').count()
    assert '四季の射会' not in page.content()
    assert page.locator('#ruleArrows option[value="100"]').count()==1
    for action in ('firstFourOpen','localOpen','onlineOpen','coachStart'):
        assert page.locator('#'+action).is_enabled(), action
    cases = [
        ['individual','normal','solo',6,'male'],
        ['team','normal','all',3,'separate'],
        ['team','normal','solo',4,'female'],
        ['team','normal','coach',5,'male'],
        ['individual','tournament','solo',3,'female','manual'],
        ['individual','tournament','solo',5,'separate'],
        ['individual','league','solo',4,'separate'],
        ['team','tournament','all',3,'female'],
        ['team','tournament','solo',5,'male','miss'],
        ['team','league','all',4,'separate'],
        ['team','league','coach',6,'male'],
        ['team','league','solo',3,'female','miss'],
        ['individual','tournament','all',4,'separate','manual'],
        ['individual','tournament','all',3,'separate'],
        ['individual','normal','solo',3,'female','fault'],
        ['team','normal','all',3,'male','fault'],
    ]
    for index,case in enumerate(cases):
        if len(sys.argv)>2 and str(index) not in sys.argv[2:]: continue
        result=page.evaluate("params=>playMeet(...params)",case)
        print(index,*case,result,flush=True)
        assert "error" not in result and not errors
    browser.close()
