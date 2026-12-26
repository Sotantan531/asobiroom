"""Check the shipped kyudo audio graph in a local browser.

Start a static server on port 8771 or supply the port as a positional argument.
All fixtures are local. OfflineAudioContext renders in memory with no speakers.
"""
import argparse
import shutil
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("port", type=int, nargs="?", default=8771)
host = f"http://127.0.0.1:{parser.parse_args().port}/"
errors = []


def intercept(route):
    if route.request.url == host + "sound-check":
        route.fulfill(content_type="text/html", body="""
            <!doctype html><html><body>
            <input type="range" id="mixEffects">
            <input type="range" id="mixMusic">
            <input type="range" id="mixAir">
            <script src="/asobi-runtime.js" data-game="kyudo"></script>
            </body></html>""")
    elif route.request.url.startswith(host):
        route.continue_()
    else:
        route.abort()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=shutil.which("chromium"),
        args=["--autoplay-policy=no-user-gesture-required", "--disable-dev-shm-usage"],
    )
    page = browser.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", intercept)
    page.goto(host + "sound-check")
    timings = page.evaluate("""async () => {
      const {soundscape} = await import('/kyudo-range/sound.js?v=kyudo20261227');
      const {DEFAULTS} = await import('/kyudo-range/flight.js?v=kyudo20261227');
      const realFetch = window.fetch;
      let context, decoded;
      window.AudioContext = function () {
        context = new OfflineAudioContext(2, 48000, 48000);
        context.resume = context.close = () => Promise.resolve();
        const decode = context.decodeAudioData.bind(context);
        context.decodeAudioData = async input => {
          const result = await decode(input);
          decoded++;
          return result;
        };
        return context;
      };
      function slider(el,value) {
        el.value = value;
        el.dispatchEvent(new Event('input'));
      }
      const rows = {};
      for (const [name, mode, pan, fx] of [
        ['near','school', .48,100], ['far','enteki',-.48,100],
        ['rim','school', .48,100], ['release','school',-.48,100],
        ['mute','school',.48,0], ['fallback','school',-.48,100],
        ['fast','school',.48,100], ['single','school',.48,100]
      ]) {
        const cfg = {...DEFAULTS, mode, pan, rim:name==='rim',
          replayRate: ['fast','single'].includes(name) ? 16 : 1};
        const room = soundscape(cfg);
        decoded = 0;
        window.fetch = name==='fallback' ? async () => ({ok:false}) : realFetch;
        slider(mixEffects, fx);
        slider(mixMusic, 0);
        slider(mixAir, 0);
        room.init();
        if (name !== 'fallback') {
          for (let i=0; i<200 && decoded<6; i++) await new Promise(r => setTimeout(r,10));
          if (decoded!==6) throw Error('Expected six decoded samples, got '+decoded);
        }
        if (name==='release') room.release(cfg);
        else for (let i=0; i<(name==='fast'?10:1); i++) room.hit(cfg,true);
        const buf = await context.startRendering();
        const energy = i => buf.getChannelData(i).reduce((n,v)=>n+v*v,0);
        const first = buf.getChannelData(0).findIndex(n => Math.abs(n)>1e-5);
        const left=energy(0), right=energy(1);
        rows[name]={onset:Math.round(first/48),left,right};
        if (!fx && (left || right)) throw Error('Effects mute leaked');
        if (fx && (right-left)*pan<=0) throw Error('Incorrect field pan in '+name);
        room.close();
      }
      if (rows.far.onset-rows.near.onset<90 || rows.far.onset-rows.near.onset>99)
        throw Error('Expected 32 metres of additional sound travel');
      if (rows.rim.left===rows.near.left) throw Error('Missing rim sound');
      if (rows.fast.left!==rows.single.left) throw Error('Burst suppression failed');
      soundscape({mode:'school'});
      if (mixMusic.value!=='0'||mixAir.value!=='0'||mixEffects.value!=='100')
        throw Error('Mixer levels were not restored');
      return [rows.near.onset,rows.far.onset];
    }""")
    assert not errors, errors
    print("PASS spatial samples, mute, fallback, frame, 16x overlap, saved volume. "
          f"Onsets after impact (ms) at 28 m / 60 m = {timings}")
    browser.close()
