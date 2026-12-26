"""Exercise every game state, active mask and camera without rasterization."""
import argparse
import json
from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser()
cli.add_argument("ids", type=int, nargs="+")
cli.add_argument("--seeds", type=int, nargs="+", default=[1, 2, 3, 4])
cli.add_argument("--aspects", type=float, nargs="+", default=[16 / 9, 9 / 16])
args = cli.parse_args()
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--disable-dev-shm-usage"])
    page = browser.new_page()
    page.route_web_socket("**/*", lambda ws: None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:5133/tools/volcano/check.html")
    page.wait_for_function("window.audit !== undefined")
    for game in args.ids:
        for seed in args.seeds:
            for aspect in args.aspects:
                active = [[0, 1, 2, 3], [0, 2], [1, 2, 3], [3, 1, 2, 0]][seed % 4]
                info = page.evaluate("args=>window.audit(...args)", [game, seed, aspect, active])
                print(json.dumps(info), flush=True)
                if info["out"]:
                    errors.append(str(info))
    browser.close()
if errors:
    raise SystemExit("\n".join(errors))
