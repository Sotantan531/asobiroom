"""Play the loopback build from the accessible descriptions of the WebGL
rim waves and pre-reach sparks on an unmodified page. Ignore button hints.
Use native Chromium multitouch or keyboard events. No clock, state, modules
or network responses are replaced. This checks playability, not human skill.
"""

import json
from pathlib import Path
import sys
import time

from playwright.sync_api import sync_playwright

dest = Path(sys.argv[1])
dest.mkdir(parents=True, exist_ok=True)
mobile = len(sys.argv) < 3 or sys.argv[2] == "touch"
goal = int(sys.argv[3]) if len(sys.argv) > 3 else 2
reaction = int(sys.argv[4]) if len(sys.argv) > 4 else 175
url = "http://127.0.0.1:4319/dev/ore-sushi/"
args = [
    "--use-gl=angle",
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--enable-gpu",
]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium", args=args)
    page = b.new_page(
        viewport={"width": 390, "height": 844}
        if mobile
        else {"width": 1152, "height": 648},
        is_mobile=mobile,
        has_touch=mobile,
        device_scale_factor=2 if mobile else 1,
    )
    page.set_default_timeout(85000)
    errors = []

    def route(r):
        if not r.request.url.startswith(url) or "/ranks" in r.request.url:
            errors.append(r.request.url)
            return r.abort()
        r.continue_()

    page.route("**/*", route)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""localStorage.setItem('asobiroom-community-publish-v1','off')
        localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'auto',measure:true}))""")
    page.goto(url)
    page.wait_for_selector("#start")
    page.evaluate("""()=>{
      const el=id=>document.getElementById(id)
      window.notices=[]
      window.moves=[]
      let last=''
      const log=()=>{
        if(el('game').hidden && el('cinema').hidden && !el('result').open)return
        const phase=el('paused').open?'pause':el('result').open?'result':!el('cinema').hidden?'caught':'game'
        const [,cue='',next='']=el('stage').getAttribute('aria-label').split('。')
        const side=cue.startsWith('左')?'right':cue.startsWith('右')?'left':
          cue.startsWith('両側')&&cue.includes('接近')?'jump':''
        const lap=+el('lap').querySelector('b').textContent
        const hints=!el('alert').hidden||!!document.querySelector('#game.leap, #controls .escape')
        const key=[phase,cue,lap,next].join('-')
        if(key===last)return
        last=key
        notices.push({phase,lap,cue,side,score:el('score').querySelector('strong').textContent,
          ms:performance.now(),fps:el('meter').textContent,bonus:el('bonus').textContent,
          hints,next})
        if(window.waiting)window.waiting()
      }
      new MutationObserver(log).observe(document.body,{attributes:true,attributeFilter:['open','hidden','aria-label'],childList:true,subtree:true})
      for(const type of ['pointerdown','pointermove','pointerup','keydown','keyup']){
        addEventListener(type,e=>{
          if (e.isTrusted) moves.push({input:e.code||e.target.closest('button')?.id,type,ms:performance.now()})
        },true)
      }
    }""")
    cdp = page.context.new_cdp_session(page)
    if mobile:
        page.tap("#start")
    else:
        page.click("#start")
    points = {}
    for name in ("left", "right", "jump"):
        bounds = page.locator("#" + name).bounding_box()
        points[name] = dict(
            id=2 if name == "jump" else 1,
            x=bounds["x"] + bounds["width"] / 2,
            y=bounds["y"] + bounds["height"] / 2,
        )
    active = ""

    def change(action):
        global active
        if action == active:
            return
        keyboard = {"left": "a", "right": "d", "jump": "Space"}
        if mobile and action in ("left", "right") and active in ("left", "right"):
            cdp.send(
                "Input.dispatchTouchEvent",
                dict(type="touchMove", touchPoints=[points[action]]),
            )
            active = action
            return
        if active:
            if mobile:
                cdp.send(
                    "Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[])
                )
            else:
                page.keyboard.up(keyboard[active])
        if action:
            if mobile:
                cdp.send(
                    "Input.dispatchTouchEvent",
                    dict(type="touchStart", touchPoints=[points[action]]),
                )
            else:
                page.keyboard.down(keyboard[action])
        active = action

    count = 0
    start = time.monotonic()
    last = 0
    preview = ""
    while time.monotonic() - start < goal * 105 + 30:
        cue = page.evaluate(
            """i=>new Promise(resolve=>{
          const complete=()=>{window.waiting=null;resolve({...notices.at(-1),count:notices.length,now:performance.now()})}
          if(notices.length>i)complete()
          else {
            window.waiting=complete
            setTimeout(()=>{if(window.waiting===complete)complete()},5000)
          }
        })""",
            count,
        )
        count = cue["count"]
        if last != cue["lap"] or cue["side"] == "jump" or cue["phase"] != "game":
            print(
                count,
                cue["phase"],
                cue["lap"],
                cue["score"],
                cue["cue"],
                cue["fps"],
                flush=True,
            )
        last = cue["lap"]
        if cue["phase"] in ("result", "caught"):
            change("")
            break
        if cue["phase"] == "pause":
            change("")
            page.click("#resume")
            continue
        target = cue["side"] if last <= goal else ""
        # Read the next side in advance, then wait for the rim to change.
        prepared = (target == "left" and "奥の右" in preview) or (
            target == "right" and "奥の左" in preview
        )
        preview = cue["next"]
        if target and target != active and not prepared:
            wait = reaction - (cue["now"] - cue["ms"])
            if wait > 0:
                page.wait_for_timeout(wait)
        change(target)
    page.wait_for_selector("#result[open]")
    # The score counts up over several rendered frames. On a busy device
    # the animation may still be running after a fixed wall-clock delay.
    page.wait_for_function("""() => {
      const last = notices.find(e => e.phase === 'caught')
      return last && document.querySelector('#total').textContent === last.score + ' 点'
    }""")
    stats = page.inner_text("#stats")
    logs = page.evaluate("({notices,moves})")
    logs.update(
        stats=stats,
        score=page.inner_text("#total"),
        errors=errors,
        mobile=mobile,
        targetDelayMs=reaction,
        requestedLaps=goal,
    )
    (dest / "run.json").write_text(json.dumps(logs, ensure_ascii=False, indent=2))
    page.screenshot(path=str(dest / "finish.png"))
    print(stats.replace("\n", " "), len(logs["moves"]), "input events", flush=True)
    assert not errors, errors
    assert last > goal and "非公開" in stats
    assert any(x["hints"] for x in logs["notices"] if x["lap"] == 1)
    assert not any(x["hints"] for x in logs["notices"] if x["lap"] > 1)
    if goal >= 2:
        assert any(x["lap"] == 2 and x["side"] == "jump" for x in logs["notices"])
    assert any(x["input"] in ("jump", "Space") for x in logs["moves"])
    assert any("ダブル" in x["bonus"] for x in logs["notices"])
    page.click("#retry")
    page.wait_for_selector("#game")
    page.keyboard.press("Escape")
    page.wait_for_selector("#paused[open]")
    print("PASS", flush=True)
    b.close()
