"""Run against PORT=3391 node test/gateway.mjs --serve, on localhost only.

Use real game clocks, physics, CPU choices and Web Audio. Intervene on the
relevant events instead of racing the renderer with short wall-time sleeps.
"""
import os

from playwright.sync_api import sync_playwright
from polling import until

base = f"http://127.0.0.1:{int(os.environ.get('PORT', '3391'))}/dev/yacht/"
hooks = """
const key = 'asobiroom.dev.yacht.v1.'
localStorage.setItem(key+'learned', 'true')
localStorage.setItem(key+'settings', JSON.stringify({quality:'low', speed:1, haptic:false}))
window.saved = () => JSON.parse(localStorage.getItem(key+'saved'))
window.testState = {skipped:false, cpuHits:0, exited:false, impacts:[], late:0}
const state = window.testState
window.Worker = class extends Worker {
  constructor(...args) {
    super(...args)
    this.addEventListener('message', event => {
      const data = event.data
      if (!('category' in data) || state.intercepted) return
      // Wait for a decision that would change the saved hand or score.
      if (data.category === null && data.held.every((v,i)=>v===saved().game.held[i])) return
      state.intercepted = true
      event.stopImmediatePropagation()
      window.deliver = () => this.dispatchEvent(new MessageEvent('message', {data}))
    })
  }
}
const start = AudioBufferSourceNode.prototype.start
const stop = AudioBufferSourceNode.prototype.stop
AudioBufferSourceNode.prototype.start = function(...args) {
  start.apply(this, args)
  if (this.loop || !saved()?.pending) return
  const {game} = saved()
  // While a throw is pending the only sampled cues here are UI clicks
  // (.068 s) and contacts (.096 s). The cup uses an untrimmed noise buffer.
  const impact = args[1] > 0 && args[2] > .08
  if (game.turn === 1) {
    if (state.skipped && impact) state.cpuHits++
    // Switch while the CPU's cup is already in motion.
    if (!state.skipped && this.buffer.duration < .4) queueMicrotask(() => {
      const speed = document.getElementById('speed')
      for (let i=0; i<3; i++) speed.click()
      state.skipped = speed.textContent.includes('スキップ')
    })
  } else if (game.round === 2 && impact) {
    if (state.exited) return void state.late++
    state.impacts.push(this)
    // Interrupt after the mixer has queued this frame's contacts.
    if (state.impacts.length === 1) queueMicrotask(() => {
      document.getElementById('menuBtn').click()
      document.getElementById('quit').click()
      state.exited = true
    })
  }
}
AudioBufferSourceNode.prototype.stop = function(...args) {
  stop.apply(this, args)
  if (state.impacts.includes(this)) this.fade = (args[0] || 0) - this.context.currentTime
}
"""


def scenario(page):
    page.goto(base)
    page.wait_for_selector('#loading', state='hidden')
    page.click('#cpu')
    page.click('#go')
    page.click('#roll')
    page.locator('#scores .values:enabled:has(.zero)').first.click()
    assert '0点で確定' in page.inner_text('#confirm')
    page.click('#confirm')
    assert not page.locator('#dialog[open]').count()
    until(page, '!!window.deliver')
    assert page.evaluate('testState.skipped && testState.cpuHits===0')
    before = page.evaluate('saved()')
    assert before['game']['players'][0]['card'].count(0) == 1
    assert before['game']['turn'] == 1
    assert page.evaluate('AsobiRoom.pause()')
    # Let the real Worker reply and its promise continuations run while paused.
    page.evaluate('() => { deliver(); return new Promise(resolve=>setTimeout(resolve,0)) }')
    assert page.evaluate('AsobiRoom.clock.paused')
    assert page.evaluate('saved()') == before, 'CPU advanced during pause'
    page.evaluate('AsobiRoom.resume()')
    page.wait_for_selector('#roll:enabled')
    game = page.evaluate('saved().game')
    assert game['round'] == 2 and game['turn'] == game['rolls'] == 0
    assert all(p['card'].count(None) == 11 for p in game['players'])
    assert page.inner_text('#sum0') == '0' and page.inner_text('#round b') == '2'
    assert page.evaluate('testState.cpuHits') == 0
    print('Single zero confirmation, mid-throw skip, paused CPU response and next turn PASS')

    page.click('#roll')
    page.wait_for_selector('#resume')
    page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    assert page.evaluate('testState.exited && testState.late===0')
    fades = page.evaluate('testState.impacts.map(n=>n.fade)')
    assert fades and all(t is not None and t < .1 for t in fades), fades
    assert page.evaluate('!!saved().pending')
    print('Home cancelled active or scheduled impact sources:', len(fades))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.set_default_timeout(60000)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    page.add_init_script(hooks)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        scenario(page)
        assert not errors, errors
    finally:
        browser.close()
