"""Create and decode an actual local highlight, with real clocks and Web Audio.
Usage: python ops/ore-sushi/video.py /tmp/ore-video [mute|expert|fallback|dog|alien]
The regular route starts with a cat. In dog mode the test deliberately
reverses after the first paw and gets caught on the second tap. Alien mode
clears both hands with a jump and gets grabbed in midair on a single reach.
The expert exercise advances inputs through 12 laps at the fixed timestep.
It does not submit the controlled run or change its score.
The fallback case disables VideoEncoder and stubs Web Share. It never posts.
"""

import json
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from fixtures import route_draws

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
mode = sys.argv[2] if len(sys.argv) > 2 else "normal"
assert mode in ("mute", "normal", "expert", "fallback", "dog", "alien")
mute = mode == "mute"
expert = mode == "expert"
fallback = mode == "fallback"
dog = mode == "dog"
alien = mode == "alien"
controlled = expert or dog or alien
score_text = "36,926 点" if expert else "105 点" if dog else "765 点" if alien else "29 点"
frames = 321 if expert or alien else 256 if dog else 198
url = "http://127.0.0.1:4319/dev/ore-sushi/"
args = [
    "--use-gl=angle",
    "--use-angle=gl-egl",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
    "--enable-gpu",
]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=args)
    page = b.new_page(
        viewport={"width": 390, "height": 844},
        has_touch=True,
        accept_downloads=True,
        device_scale_factor=1,
        is_mobile=True,
    )
    page.set_default_timeout(480000 if controlled else 240000)
    page.add_init_script(route_draws([1 if dog else 4 if alien else 13]))
    settings = {
        "quality": "high" if controlled else "low",
        "fish": 4 if expert else 0,
        "mute": mute,
    }
    page.add_init_script(
        "localStorage.setItem('asobiroom-community-publish-v1','off');localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify("
        + json.dumps(settings)
        + "));window.open=url=>window.intent=url"
    )
    if fallback:
        page.add_init_script("""Object.defineProperty(window, 'VideoEncoder', {value:undefined})
          window.shareCalls=[]
          navigator.canShare=()=>true
          navigator.share=async data=>{shareCalls.push(data.files[0].name)}
        """)
    elif mute:
        # A blocked file-share API should not break the download.
        page.add_init_script("""navigator.canShare=()=>{throw Error('blocked')}
            navigator.share=()=>{throw Error('unexpected call')}""")
    errors = []

    def handle(r):
        if not r.request.url.startswith(url) or "/ranks" in r.request.url:
            errors.append(r.request.url)
            r.abort()
        elif controlled and r.request.url.endswith("/main.js"):
            res = r.fetch()
            # Only set controls and step the same tick function. The game itself
            # decides the outcome and the replay uses its normal circular buffer.
            r.fulfill(
                response=res,
                body=res.text()
                + """
window.expert = mode=>{
  const dog=mode==='dog',alien=mode==='alien'
  document.querySelector('#start').click()
  settings.mute=true
  while(!run.caught&&run.ticks<40000) {
    const next=run.events.find(e=>!e.plate&&!e.done)
    const eta=(next.contact-run.distance)/run.v
    if(alien) {
      const {current:e}=handCues(run)
      if(e){
        const eta=run.eta(e)
        if(e.pair)jump=eta<.3&&!run.y
        else {
          const away=e.side>0?1:2
          pressed=e.move==='alien'&&eta<=.42?3-away:away
          jump=e.move==='alien'&&eta<.32&&!run.y
        }
      }
    }else if(dog){
      const {current:e}=handCues(run)
      pressed=0
      if(e){
        const away=e.side>0?1:2
        if(e.move!=='dog')pressed=away
        else if(e.missed)pressed=3-away
        else if(e.side*run.x>e.threshold-.024)pressed=away
      }
    } else if(run.laps<12) {
      pressed=next.pair?0:next.side>0?1:2
      jump=next.pair&&eta<.22&&eta>.17&&!run.y
    }
    tick()
  }
  settings.mute=false
  if(!run.caught)throw Error('Lost attack sequence')
  if(dog && (run.caught.move!=='dog'||!run.caught.missed))throw Error('Missed second tap')
  if(alien && (run.caught.move!=='alien'||run.y<.17||run.doubles!==1||run.hits))throw Error('Missed air grab')
  frame(last+9)
  document.querySelector('#skip').click()
  return [run.laps,run.avoids,run.score,run.ticks]
}
""",
            )
        else:
            r.continue_()

    page.route("**/*", handle)
    page.on(
        "console",
        lambda m: print(m.type, m.text[:230], flush=True) if m.type != "info" else None,
    )
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_selector("#start")
    print(
        "clip formats",
        page.evaluate(
            """['video/mp4','video/webm','video/mp4;codecs=avc1.42E01F,mp4a.40.2'].map(t=>[t,MediaRecorder.isTypeSupported(t)])"""
        ),
    )
    if controlled:
        page.tap("[data-open=guide]")
        page.tap("#guide [data-close]")
        page.wait_for_function(
            "performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.mp3')).length===3"
        )
        summary = page.evaluate("mode=>expert(mode)", mode)
        print("controlled", summary)
        assert summary == ([0, 1, 105, 636] if dog else [0, 8, 765, 1737] if alien else [12, 255, 36926, 28898])
    else:
        page.tap("#start")
        # Long frames during software rendering can pause play. Only resume
        # through the visible controls. A missing cinematic must still fail.
        for attempt in range(3):
            state = page.wait_for_selector(
                "#paused[open], #cinema:not([hidden]), #result[open]", timeout=45000
            ).get_attribute("id")
            if state != "paused":
                assert state == "cinema", state
                break
            print("paused before capture", page.inner_text("#score"), flush=True)
            page.screenshot(path=out / f"pause-{attempt}.png")
            assert attempt < 2, "repeated interruptions before the first capture"
            page.tap("#resume")
            page.wait_for_selector("#paused", state="hidden")
        page.tap("#skip")
    page.wait_for_function(
        "t=>document.querySelector('#total').textContent===t", arg=score_text
    )
    if not expert:
        who = "柴犬" if dog else "宇宙人" if alien else "茶トラ猫"
        assert who in page.inner_text("#last")
        page.tap("#share")
        assert who in page.evaluate("decodeURIComponent(window.intent)")
        with page.expect_download() as image:
            page.tap("#save")
        image.value.save_as(out / ("alien.png" if alien else "animal.png"))
    if expert:
        page.tap("#share")
        intent = page.evaluate("decodeURIComponent(window.intent)")
        assert all(
            s in intent for s in ("いくら", "12周", "36,926", "回転寿司界の生きる伝説")
        )
        # Rotate into landscape while the results are open. The poster
        # should retain the full oval plate and be a 4:5 PNG in either case.
        for w, h, name in [(844, 390, "poster-wide"), (390, 844, "poster")]:
            page.set_viewport_size({"width": w, "height": h})
            with page.expect_download() as poster:
                page.tap("#save")
            path = out / (name + ".png")
            poster.value.save_as(path)
            png = path.read_bytes()
            assert (
                int.from_bytes(png[16:20]) == 1080
                and int.from_bytes(png[20:24]) == 1350
            )
            assert page.locator("#stage").evaluate("el=>[el.width,el.height]") == [w, h]
    assert page.locator("#clip").is_visible()
    page.screenshot(path=out / "result.png")
    # Close one recording mid-way, then try again. Verify cancellation does not
    # reset the score or write a run to a leaderboard.
    page.tap("#clip")
    page.wait_for_selector("#movie[open]")
    page.wait_for_function("document.querySelector('#movie-progress').value>0.05")
    page.tap("#cancel-clip")
    page.wait_for_selector("#movie", state="hidden")
    assert page.locator("#total").inner_text() == score_text
    page.tap("#clip")
    page.wait_for_selector("#movie[open]")
    print("recording", page.locator("#movie-note").inner_text())
    page.wait_for_function(
        "document.querySelector('#movie-progress').value>0.12 || document.querySelector('#movie-progress').hidden"
    )
    page.screenshot(path=out / "recording.png")
    page.wait_for_function("document.querySelector('#movie-progress').hidden")
    print(page.locator("#movie-note").inner_text())
    assert page.locator("#download").is_visible()
    page.wait_for_function("document.querySelector('#preview').readyState>=1")
    info = page.evaluate(
        "v=>[v.videoWidth,v.videoHeight,v.duration]", page.query_selector("#preview")
    )
    assert info[:2] == [720, 1280], info
    print("media", info)
    with page.expect_download() as file:
        page.click("#download")
    clip = out / file.value.suggested_filename
    file.value.save_as(clip)
    print(clip.name, clip.stat().st_size)
    if fallback:
        assert page.evaluate("shareCalls") == []
        page.tap("#send-clip")
        assert page.evaluate("shareCalls") == [clip.name]
    if mute:
        assert not page.locator("#send-clip").is_visible()
    page.evaluate("document.querySelector('#preview').play()")
    page.wait_for_function("document.querySelector('#preview').currentTime>.25")
    page.screenshot(path=out / "portrait.png")
    cdp = page.context.new_cdp_session(page)
    for w, h, safe in [
        (844, 390, (0, 47, 21, 47)),
        (320, 568, (0, 0, 0, 0)),
        (568, 320, (0, 0, 0, 0)),
        (393, 852, (59, 0, 34, 0)),
        (1280, 720, (0, 0, 0, 0)),
    ]:
        page.set_viewport_size({"width": w, "height": h})
        cut = dict(zip(("top", "right", "bottom", "left"), safe))
        cdp.send(
            "Emulation.setSafeAreaInsetsOverride",
            {"insets": cut | {k + "Max": v for k, v in cut.items()}},
        )
        page.wait_for_timeout(150)
        bounds = page.locator("#movie").evaluate(
            "e=>[e.clientHeight,e.scrollHeight,e.clientWidth,e.scrollWidth]"
        )
        print("bounds", w, h, bounds)
        assert bounds[1] <= bounds[0] + 1 and bounds[3] <= bounds[2] + 1
        for item in ("#preview", "#download", "#send-clip", "#cancel-clip"):
            loc = page.locator(item)
            if not loc.is_visible():
                continue
            x, y, right, bottom, clip_text = loc.evaluate(
                """e=>{const r=e.getBoundingClientRect()
                 return [r.x,r.y,r.right,r.bottom,e.scrollWidth>e.clientWidth+1]}"""
            )
            assert not clip_text, item
            assert cut["left"] <= x < right <= w - cut["right"]
            assert cut["top"] <= y < bottom <= h - cut["bottom"]
        page.screenshot(path=out / ("viewport-" + str(w) + ".png"))
    page.click("#cancel-clip")
    page.wait_for_function("!document.querySelector('#preview').getAttribute('src')")
    page.click("#retry")
    page.wait_for_selector("#game")
    page.keyboard.press("Escape")
    page.wait_for_selector("#paused[open]")
    page.click("#paused [data-home]")
    page.wait_for_selector("#start")
    assert not errors, errors
    b.close()
    streams = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-count_frames",
                "-of",
                "json",
                str(clip),
            ]
        )
    )["streams"]
    video = next(s for s in streams if s["codec_type"] == "video")
    print([(s["codec_name"], s.get("nb_read_frames")) for s in streams])
    if fallback:
        assert int(video["nb_read_frames"]) >= 4
        assert any(s["codec_type"] == "audio" for s in streams)
        print("MediaRecorder, simulated file share and retry PASS")
        sys.exit(0)
    assert video["codec_name"] == "h264" and video["avg_frame_rate"] == "24/1"
    assert (
        int(video["nb_read_frames"]) == frames
        and abs(float(video["duration"]) - frames / 24) < 0.001
    )
    assert (not mute) == any(s["codec_type"] == "audio" for s in streams)
    if not mute:
        audio = next(s for s in streams if s["codec_type"] == "audio")
        assert abs(float(video["duration"]) - float(audio["duration"])) < 0.05
    print("PASS")
