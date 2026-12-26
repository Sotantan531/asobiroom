"""Check camera framing without rendering. Vite must be serving the lab."""
from playwright.sync_api import sync_playwright
import argparse,json
argv=argparse.ArgumentParser()
argv.add_argument("ids",type=int,nargs="*")
argv.add_argument("--seeds",type=int,nargs="+",default=[1,2,3,4])
argv.add_argument("--aspects",type=float,nargs="+",default=[16/9,9/16])
argv.add_argument("--blockers",action="store_true")
argv.add_argument("--detail",action="store_true")
p=argv.parse_args()
with sync_playwright() as ctl:
    browser=ctl.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--disable-dev-shm-usage"])
    page=browser.new_page()
    page.route_web_socket("**/*",lambda ws:None)
    page.on("pageerror",lambda e:print("pageerror",e))
    page.on("console",lambda m:print(m.type,m.text) if m.type not in ("debug",) else None)
    page.goto("http://127.0.0.1:5133/tools/feature/projection.html"+("?detail" if p.detail else ""))
    page.wait_for_function("window.inspect!==undefined")
    for game in p.ids or [9,18,36]:
        for aspect in p.aspects:
            for seed in p.seeds:
                print(json.dumps(page.evaluate("args=>window.inspect(...args)",[game,seed,aspect,seed%4,p.blockers])),flush=True)
    browser.close()
