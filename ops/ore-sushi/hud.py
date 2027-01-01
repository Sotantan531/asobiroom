"""Stress the shipped game HUD in isolation, using long labels and large
totals. The fixed sample strings are only used to measure boxes in this test.
The browser tests exercise the live labels and animation during a run.
"""

from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import sys

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
ui = (
    Path("ore-sushi/index.html")
    .read_text()
    .split('<section id="game"')[1]
    .split("</section>")[0]
)
css = Path("ore-sushi/style.css").read_text()
html = (
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'
    + css
    + '</style><main><section id="game"'
    + ui
    + "</section></main>"
)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = b.new_page(has_touch=True, is_mobile=True)
    p.set_content(html)
    c = p.context.new_cdp_session(p)
    p.evaluate("""()=>{
   const $=sel=>document.querySelector(sel)
   for(const e of document.querySelectorAll('[hidden]'))e.hidden=false
   for(const [name,label] of Object.entries({'#score strong':'369,150','#best b':'410,050','#lap b':'39','#gauge b':'25','#chain':'819 コンボ','#message':'38 周突破！ +500','#bonus':'超ギリギリ！ 819 コンボ +350','#meter':'60.0 fps','#hand-next b':'ジャンプ','#hand-now':'左から2回！ 右へ ▶','#reaction':'えっ、今の寿司、逃げた？'}))$(name).textContent=label
   $('#top').classList.add('large')
   $('#bonus').classList.add('perfect')
 }""")
    checks = {}
    for w, h, t, r, d, left in [
        (320, 568, 0, 0, 0, 0),
        (375, 667, 0, 0, 0, 0),
        (360, 640, 0, 0, 0, 0),
        (393, 852, 59, 0, 34, 0),
        (390, 844, 0, 0, 0, 0),
        (412, 915, 47, 0, 32, 0),
        (568, 320, 0, 0, 0, 0),
        (640, 360, 0, 0, 0, 0),
        (852, 393, 0, 59, 21, 59),
        (844, 390, 0, 0, 0, 0),
        (1024, 768, 0, 0, 0, 0),
        (1280, 720, 0, 0, 0, 0),
        (768, 1024, 0, 0, 0, 0),
        (720, 1280, 0, 0, 0, 0),
    ]:
        p.set_viewport_size(dict(width=w, height=h))
        m = {"top": t, "right": r, "bottom": d, "left": left}
        c.send(
            "Emulation.setSafeAreaInsetsOverride",
            {"insets": m | {k + "Max": v for k, v in m.items()}},
        )
        for variant in range(24):
            side = variant % 12
            p.locator("#game").evaluate(
                "(el, low) => el.classList.toggle('economical', low)", variant >= 12
            )
            box = p.evaluate(
                """side=>{
     document.querySelector('#reaction').classList.toggle('from-right',side%2===1)
     const n=(side>>1)%3
     document.querySelector('#top').classList.toggle('large',n!==1)
     for(const loc of ['#score strong','#best b'])document.querySelector(loc).textContent=['369,150','91,328','1,204,123'][n]
     document.querySelector('#chain').textContent=['819 コンボ','607 コンボ','7863 コンボ'][n]
     document.querySelector('#lap b').textContent=[39,23,386][n]
     document.querySelector('#hand-now').textContent=['左から2回！ 右へ ▶','両側！ ジャンプ準備','今だ！ ジャンプ','右の犬が2回！ ◀ 左へ','左から猫！ 右へ ▶','右に宇宙人！ ◀ 左へ'][side>>1]
     document.querySelector('#alert').classList.toggle('alien',side>=10)
     document.querySelector('#alert').classList.toggle('prepare',(side>>1)===1)
     document.querySelector('#alert').classList.toggle('urgent',(side>>1)===2)
     document.querySelector('#game').classList.toggle('leap',(side>>1)===2)
     document.querySelector('#left').classList.toggle('escape',(side>>1)===3 || side>=10)
     document.querySelector('#right').classList.toggle('escape',side<2 || (side>>1)===4)
     document.querySelector('#reaction').textContent=['えっ、今の寿司、逃げた？','えっ、今の寿司、逃げた？','えっ、今の寿司、逃げた？','ワン、ワン！','ニャッ！','地球ノ寿司、発見。'][side>>1]
     document.querySelector('#hand-next b').textContent=['ジャンプ','◀ 左へ','右へ ▶'][n]
     return Object.fromEntries('score lap pause best gauge chain reaction hand-now hand-next bonus message left right jump'.split(' ').map(n=>{
       const b=document.getElementById(n).getBoundingClientRect()
       return [n,[b.left,b.top,b.right,b.bottom].map(Math.round)]
     }))
   }""",
                side,
            )
            hits = []
            for i, (a, (x1, y1, x2, y2)) in enumerate(box.items()):
                if x1 < left or y1 < t or x2 > w - r or y2 > h - d:
                    hits.append((a, "outside"))
                for nm, (x, y, X, Y) in list(box.items())[i + 1 :]:
                    dx = min(X, x2) - max(x, x1)
                    dy = min(Y, y2) - max(y, y1)
                    if dx > 0 and dy > 0:
                        hits.append([a, nm, dx, dy])
            name = f"{w}-{side}" + ("-low" if variant >= 12 else "")
            checks[name] = [hits, box]
            if hits:
                print(name, hits)
            if w <= 400 or w in (852, 568):
                p.screenshot(path=out / f"{name}.png")
    (out / "boxes.json").write_text(json.dumps(checks))
    print(
        "Done",
        len(checks),
        "scenes",
        sum(bool(v[0]) for v in checks.values()),
        "overlaps",
    )
    b.close()
    assert all(not v[0] for v in checks.values())
