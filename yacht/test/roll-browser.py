"""Run from yacht/ after npm run build. Only the loopback gateway is reachable."""
from playwright.sync_api import sync_playwright
import subprocess, os, socket, time
from urllib.request import urlopen

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = f"http://127.0.0.1:{port}/dev/yacht/"
proc = subprocess.Popen(["node","test/gateway.mjs","--serve"],env={**os.environ,"PORT":str(port)})
try:
    for _ in range(100):
        if proc.poll() is not None:
            raise RuntimeError("gateway failed")
        try:
            with urlopen(base, timeout=1) as res:
                if res.status == 200:
                    break
        except OSError:
            time.sleep(.1)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=["--enable-unsafe-swiftshader"])
        errors, posts = [], []
        def intercept(route):
            req = route.request
            if not req.url.startswith(base):
                errors.append(req.url)
                return route.abort()
            if req.method == "POST":
                assert req.url == base + "standings"
                posts.append(req.post_data_json)
            return route.continue_()
        def open_page(w,h):
            p = browser.new_page(viewport={"width":w,"height":h},device_scale_factor=float(os.getenv("TEST_DPR","1")),has_touch=True,service_workers="block")
            p.context.route("**/*",intercept)
            # Lose exactly one signed reply after restoring the save. The
            # local fallback must still produce a verifiable 12-turn proof.
            p.add_init_script("""
              window.Worker=class extends Worker {
                constructor(...args) {
                  super(...args)
                  this.addEventListener('message', e => {
                    const s=JSON.parse(localStorage.getItem('asobiroom.dev.yacht.v1.saved'))
                    if (!window.lostReply && e.data.result?.faces && s?.hands.length===2 && s.proof) {
                      window.lostReply=true
                      e.stopImmediatePropagation()
                    }
                  })
                }
              }
            """)
            p.on("pageerror",lambda e:errors.append(str(e)))
            p.set_default_timeout(60000)
            p.goto(base)
            p.wait_for_selector("#loading",state="hidden")
            return p
        p = open_page(390,844)
        p.tap("#settings")
        p.locator("#share").check()
        p.tap("#done")
        p.tap("#solo")
        p.tap("#dismiss")
        for t in range(12):
            p.tap("#roll")
            p.wait_for_selector("#scores .values:enabled")
            if t == 0:
                p.keyboard.press("2")
                p.tap("#roll")
                p.wait_for_function("!!JSON.parse(localStorage.getItem('asobiroom.dev.yacht.v1.saved')).pending")
                p.reload()
                p.tap("#resume")
                p.wait_for_selector("#scores .values:enabled")
            p.locator(".values:enabled").first.tap()
            p.tap("#confirm")
            print("DEV turn",t+1,flush=True)
        p.wait_for_selector("#resultRanks")
        print("DEV status",p.inner_text("#rankStatus"),"POSTs",len(posts),"errors",errors,flush=True)
        p.wait_for_selector('#rankStatus:text-matches("登録完了")')
        assert p.evaluate('window.lostReply') is True
        assert len(posts)==2 and posts[0]["action"]=="start"
        assert posts[0]["physics"] == posts[1]["proof"]["v"] == 3
        assert posts[0]["id"]==posts[1]["id"] and posts[0]["playerId"]==posts[1]["playerId"]
        turns=posts[1]["proof"]["turns"]
        assert [len(row) for row in turns]==[2]+[1]*11 and turns[0][1][0]==2
        p.tap("#resultRanks")
        p.wait_for_selector("#rankRows li")
        assert str(posts[1]["score"])+"点" in p.inner_text("#rankRows li")
        p.close()
        q=open_page(1366,768)
        q.click("#solo")
        q.click("#dismiss")
        q.click("#roll")
        q.wait_for_selector("#scores .values:enabled")
        assert len(posts)==2
        assert not errors,errors
        print("DEV mobile, reload, resume, standings and desktop opt-out PASS")
        browser.close()
finally:
    proc.terminate()
    proc.wait()
