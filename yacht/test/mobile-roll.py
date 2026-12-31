"""Run after node build.mjs --release or with YACHT_TEST_DEV=1 after npm run build.
Only local files are reachable. All fault injection lives here.
YACHT_PUBLIC_ROOT can point to the extracted Pages artifact.
"""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright
from polling import until

dev = os.getenv('YACHT_TEST_DEV') == '1'
root = (Path(__file__).resolve().parents[1] / 'dist/public' if dev else
        Path(os.getenv('YACHT_PUBLIC_ROOT', Path(__file__).resolve().parents[2])))
hooks = """
const key = 'asobiroom.yacht.v1.'
localStorage.setItem(key+'learned','true')
localStorage.setItem(key+'settings',JSON.stringify({quality:'low',speed:1000}))
window.saved = () => JSON.parse(localStorage.getItem(key+'saved'))
window.qa = {calls:[], hands:[], dropped:[], timestamps:0, noWorker:false}
for (const name of ['pointerup','touchend','pointercancel','touchcancel','lostpointercapture']) {
  addEventListener(name, e => {
    if (qa.dropped.includes(name)) e.stopImmediatePropagation()
  }, true)
}
document.addEventListener('touchend',()=>{qa.afterEnd=roll.classList.contains('charge')},true)
const capture=Element.prototype.setPointerCapture
Element.prototype.setPointerCapture=function(id) {
  if (qa.noCapture) throw new DOMException('Pointer unavailable','NotFoundError')
  return capture.call(this,id)
}
const worker=Worker
window.Worker=class extends worker {
  constructor(...args) {
    if (qa.noWorker) throw new DOMException('Unavailable','NotSupportedError')
    super(...args)
    this.addEventListener('message', e => {
      if (!e.data.result?.faces) return
      qa.hands.push(e.data.result.faces)
      if (qa.stale) {
        // Simulate an old cached throwing module that ignored the version.
        delete e.data.result.version
        e.data.result.faces = e.data.result.faces.map(x => 7 - x)
      }
      if (qa.dropReply) {
        qa.dropReply=false
        e.stopImmediatePropagation()
        qa.late = () => this.dispatchEvent(new MessageEvent('message',{data:e.data}))
      }
    })
  }
  postMessage(data,...args) {
    if ('seed' in data) qa.calls.push({...data, at:performance.now()})
    super.postMessage(data,...args)
  }
}
AudioContext.prototype.getOutputTimestamp=function() {
  qa.timestamps++
  throw new DOMException('Audio route changed','InvalidStateError')
}
AudioContext.prototype.createStereoPanner=undefined
Object.defineProperty(navigator,'vibrate',{value:()=>{throw new Error('No vibration')}})
"""
if dev:
    hooks = hooks.replace('asobiroom.yacht.v1.', 'asobiroom.dev.yacht.v1.')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def start(browser, no_worker=False):
    p = browser.new_page(
        viewport={'width': 390, 'height': 844},
        has_touch=True,
        is_mobile=True,
        service_workers='block',
        device_scale_factor=float(os.getenv('TEST_DPR', '1')),
    )
    p.set_default_timeout(60000)
    p.context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script(hooks + ('qa.noWorker=true' if no_worker else ''))
    p.goto(base if dev else base + 'yacht/')
    p.wait_for_selector('#loading', state='hidden')
    p.tap('#solo')
    p.wait_for_selector('#roll:enabled')
    return p


def finished(p, n):
    until(
        p,
        """n => saved().game.rolls===n && !saved().pending &&
      !roll.classList.contains('charge') && !!document.querySelector('.values:enabled')""",
        arg=n,
    )
    return p.evaluate('saved().game')


def gestures(p):
    client = p.context.new_cdp_session(p)

    if dev:
        # Deliver a queued cancellation immediately after the fallback timer
        # fires, before the browser has had a chance to present a new frame.
        assert p.evaluate("""() => {
          const clock=AsobiRoom.clock, schedule=clock.setTimeout
          const finger={pointerId:12,pointerType:'touch',isPrimary:true,button:0,bubbles:true}
          let fallback
          clock.setTimeout=(fn,ms,...args)=>{
            if(ms===2000){fallback=fn;return 0}
            return schedule(fn,ms,...args)
          }
          try {
            roll.dispatchEvent(new PointerEvent('pointerdown',finger))
            fallback()
            window.dispatchEvent(new PointerEvent('pointercancel',finger))
            return !roll.disabled && !qa.calls.length
          } finally {clock.setTimeout=schedule}
        }""")

    def touch(op, *pts):
        client.send(
            'Input.dispatchTouchEvent',
            {'type': 'touch' + op, 'touchPoints': [dict(x=x, y=y, id=i) for i, (x, y) in enumerate(pts)]},
        )

    r = p.locator('#roll').bounding_box()
    x, y = round(r['x'] + r['width'] / 2), round(r['y'] + r['height'] / 2)
    for cancel in ['Cancel', 'Pause', 'Blur']:
        p.evaluate("qa.dropped=['pointercancel']")
        touch('Start', (x, y))
        until(p, "roll.innerText==='離すと投球'")
        if cancel == 'Cancel':
            touch('Cancel')
        else:
            p.evaluate('AsobiRoom.pause()' if cancel == 'Pause' else "dispatchEvent(new Event('blur'))")
            touch('End')
            if cancel == 'Pause':
                p.evaluate('AsobiRoom.resume()')
        assert p.evaluate("!roll.disabled && !roll.classList.contains('charge') && !qa.calls.length"), cancel
    print('Touch cancellation, pause and blur consume no throw', flush=True)

    # The captured pointer goes away, and the touch ends far off the button.
    p.evaluate("qa.noCapture=true; qa.dropped=['pointerup']")
    touch('Start', (x, y))
    touch('Start', (x, y), (x + 14, y + 10))
    touch('Move', (x - 140, y - 120))
    until(p, "roll.classList.contains('charge')")
    touch('End')
    hand = finished(p, 1)
    state = p.evaluate('[qa.afterEnd,qa.calls.length,qa.timestamps]')
    assert state == [False, 1, 1], state
    assert hand['dice'] == p.evaluate('qa.hands[0]')
    assert p.evaluate('qa.calls[0].version===3')
    print('Touchend alone releases the cup, missing audio timestamp is harmless', flush=True)

    p.keyboard.press('2')
    p.evaluate("qa.dropped=['pointerup','touchend','lostpointercapture']; qa.t0=performance.now()")
    touch('Start', (x, y))
    until(p, "roll.classList.contains('charge')")
    touch('End')
    again = finished(p, 2)
    assert p.evaluate('qa.calls.length===2 && qa.calls[1].at-qa.t0>=1950 && qa.calls[1].count===4')
    assert again['held'] == [False, True, False, False, False] and again['dice'][1] == hand['dice'][1]
    print('Missing both release events auto-throws once, kept die unchanged', flush=True)

    # Withhold a real worker reply. Ignore a duplicate after timeout and
    # compare all four dice computed from the original input, not just count.
    p.evaluate('qa.dropped=[]; qa.dropReply=true; qa.noCapture=false')
    p.tap('#roll')
    until(p, '!!qa.late')
    p.evaluate('for(let i=0;i<6;i++)roll.click()')
    p.set_viewport_size({'width': 844, 'height': 390})
    final = finished(p, 3)
    faces = p.evaluate('qa.hands[2]')
    faces.insert(1, hand['dice'][1])
    assert faces == final['dice'] and p.is_disabled('#roll')
    p.evaluate('qa.late()')
    assert p.evaluate('qa.calls.length') == 3 and p.evaluate('saved().game') == final
    print('Dropped worker reply, rotation, repeated taps, same faces, stale reply PASS', flush=True)

    p.set_viewport_size({'width': 390, 'height': 844})
    p.tap('#cat6 .values')
    p.tap('#confirm')
    until(p, 'saved().game.round===2 && !roll.disabled')
    p.evaluate("""() => {
      const c=AsobiRoom.clock, raf=c.requestAnimationFrame
      c.requestAnimationFrame=fn=>{qa.missed=true;c.requestAnimationFrame=raf;return raf(()=>{})}
    }""")
    p.tap('#roll')
    next_hand = finished(p, 1)
    assert p.evaluate('qa.missed') and next_hand['round'] == 2
    assert next_hand['players'][0]['card'][6] == sum(faces)
    print('Lost animation frame, scoring and next turn PASS', flush=True)


def stale_module(p):
    p.evaluate('qa.stale=true')
    p.tap('#roll')
    hand = finished(p, 1)
    assert p.evaluate("qa.calls.length===1 && qa.hands.length===1 && qa.calls[0].version===3")
    assert p.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('thrower.js') && r.name.includes('retry='))")
    assert hand['dice'] == p.evaluate('qa.hands[0]')
    print('Stale worker ignored, exact input recovered by a fresh module PASS', flush=True)


def retry(p):
    p.route('**/rapier.wasm', lambda r: r.abort())
    # The third die in the deterministic opening arrangement can also throw.
    p.wait_for_timeout(850)
    box = p.locator('#board').bounding_box()
    p.tap('#board', position={'x': box['width'] * 0.55, 'y': box['height'] * 0.46})
    p.wait_for_selector('#retryTurn')
    pending = p.evaluate('saved().pending')
    assert p.evaluate('saved().game.rolls===0 && AsobiRoom.clock.paused')
    p.unroute('**/rapier.wasm')
    p.tap('#retryTurn')
    hand = finished(p, 1)
    expected = p.evaluate(
        """async input=>{
        const module=await import('./compiled/thrower.js?check')
        return (await module.compute({...input,count:5})).faces
        }""".replace('./compiled/', './' if dev else './compiled/'),
        pending,
    )
    assert hand['dice'] == expected and not p.evaluate('AsobiRoom.clock.paused')
    print('Unavailable Worker and WASM, explicit retry with same input PASS', flush=True)
    for selector in ['#menuBtn', '#quit', '#cpu', '#go', '#overwrite', '#roll']:
        p.tap(selector)
    finished(p, 1)
    p.tap('#cat6 .values')
    p.tap('#confirm')
    until(p, 'saved().game.round===2 && saved().game.turn===0 && !roll.disabled')
    assert p.evaluate('saved().game.players[1].card.filter(v=>v!==null).length') == 1
    print('Both physics and CPU advance without module workers PASS', flush=True)


errors = []
with (
    ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root)) as httpd,
    sync_playwright() as pw,
):
    base = f'http://127.0.0.1:{httpd.server_port}/'
    Thread(target=httpd.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(
        executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
        args=['--enable-unsafe-swiftshader'],
        ignore_default_args=['--mute-audio'],
    )
    print('Chromium', browser.version, flush=True)
    try:
        for scenario in [gestures, stale_module, retry]:
            p = start(browser, no_worker=scenario is retry)
            try:
                scenario(p)
            finally:
                p.close()
        assert not errors, errors
    finally:
        browser.close()
        httpd.shutdown()
