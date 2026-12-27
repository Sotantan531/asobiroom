"""Chromium integration checks. Serve repository on 127.0.0.1:3022.
The DEV clock is advanced manually, including across dropped frames.
No internet requests or production records. JS heap samples exclude GPU memory.
"""
import os
from playwright.sync_api import sync_playwright

ORIGIN = "http://127.0.0.1:3022/"
SIZES = [(375, 667), (390, 844), (430, 932), (844, 390),
         (768, 1024), (1440, 900), (1920, 1080)]
KANA = ("ゃぁわらやまはなたさかあゅぃりみひにちしきいょぅをるゆむふぬつすくう"
        "っぇれめへねてせけえぉんろよもほのとそこお")


def exercise(page):
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda res: errors.append((res.url, res.status)) if res.status >= 400 else None)
    page.route("**/*", lambda req: req.continue_() if req.request.url.startswith(ORIGIN) else req.abort())
    page.goto(ORIGIN + "kanji-travelers/?test=1")
    page.wait_for_function("!!window.kt")
    cdp = page.context.new_cdp_session(page)

    def state(phase=None):
        s = page.evaluate("kt.state()")
        assert not phase or s['phase'] == phase, (phase, s, errors)
        return s

    def tick(ms, phase=None):
        page.evaluate("ms=>kt.step(ms)", ms)
        return state(phase)

    def click(id_):
        page.locator('#' + id_).click(timeout=6000)

    def enter(answer):
        # Use the real kana buttons and handlers. Dispatch the whole word within
        # a single browser task to avoid SwiftShader frame delays.
        page.evaluate("""answer=>{
          const keys=Object.fromEntries([...document.querySelectorAll('#keys button')].map(b=>[b.textContent.trim(),b]))
          for(const c of answer.normalize('NFD')){
            const b=c==='\u3099'?document.querySelector('#dak'):c==='\u309a'?document.querySelector('#han'):keys[c]
            b.click()
          }
        }""", answer)
        assert state()['input'] == answer, (answer, state())

    def clear():
        page.evaluate("""n=>{for(let i=0;i<n;i++)document.querySelector('#del').click()}""", len(state()['input']))
        assert state()['input'] == ''

    def start(course, names):
        page.evaluate('([c,n])=>kt.start(c,n)', [course, names])
        tick(2001, 'play')

    start(0, ['旅人'])
    assert state()['lives'] == 5
    assert ''.join(v.strip() for v in page.locator('#keys button').all_text_contents()) == KANA
    for w, h in SIZES:
        page.set_viewport_size({'width': w, 'height': h})
        tick(1)
        outside = page.evaluate("""() => [...document.querySelectorAll('#keys button,#go,#del,#dak,#han,#pause,canvas')].filter(b=>{
            const r=b.getBoundingClientRect()
            return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||!r.width||!r.height
        }).map(b=>b.id||b.outerHTML.slice(0,50))""")
        assert not outside, (w, h, outside)
    page.set_viewport_size({'width': 390, 'height': 844})
    page.locator('#keys button').first.tap()
    assert state()['input'] == 'ゃ'
    click('del')
    for kana in KANA:
        enter(kana)
        clear()
    for word in ['がっこう', 'じゅんび', 'はっぴょう']:
        enter(word)
        clear()
    enter('あ')
    click('dak')
    click('han')
    assert state()['input'] == 'あ'
    clear()
    page.keyboard.type('gakkou')
    assert state()['input'] == 'がっこう', state()
    page.keyboard.press('Backspace')
    assert state()['input'] == 'がっこ'
    clear()
    click('pause')
    tick(30000, 'pause')
    click('resume')
    state('play')
    enter('ああああ')
    page.keyboard.press('Enter')
    assert page.locator('.shot').count() == 4
    tick(249, 'play')
    click('pause')
    tick(10000,'pause')
    click('resume')
    tick(250,'play')
    assert page.evaluate("[...document.querySelectorAll('.shot')].every(n=>n.getAnimations()[0].currentTime===499)")
    tick(1, 'play')
    assert page.locator('.shot.reflected').count() == 4
    assert state()['input'] == ''
    print('PASS sizes, keyboard, touch, kana, pause, reflection', flush=True)
    for course in range(4):
        if course:
            start(course, ['旅人'])
        for index in range(10):
            s = state('play')
            assert s['index'] == index, s
            if index == 2:
                tick(15999, 'play')
            enter(s['reading'])
            click('go')
            page.evaluate("document.querySelector('#go').click()")
            assert tick(499)['phase'] not in ('hit', 'win')
            tick(1, 'win')
            if index == 9:
                tick(4600, 'result')
            else:
                tick(1600, 'intro')
                tick(4100 if index == 8 else 2100, 'play')
        assert page.locator('#review > div').count() == 10
        assert '完全クリア' in page.locator('#result h2').text_content()
        if course == 3:
            page.screenshot(path='/tmp/kt-clear.png')
        cdp.send('HeapProfiler.collectGarbage')
        print('PASS course', course, state()['stats'], 'heap', cdp.send('Runtime.getHeapUsage'), flush=True)
    click('retry')
    page.wait_for_function("kt.state().phase==='intro'")
    tick(2001, 'play')
    assert state()['index'] == 0 and state()['lives'] == 5
    start(3, ['旅人A', '旅人B'])
    s = state()
    assert s['lives'] == 2
    tick(15900, 'play')
    enter('ああああ')
    click('go')
    assert tick(101)['phase'] != 'hit'
    tick(399, 'hit')
    assert tick(1300, 'ready')['lives'] == 1
    click('ready')
    page.wait_for_function("['play','intro'].includes(kt.state().phase)")
    if state()['phase'] == 'intro':
        tick(2001, 'play')
    assert state()['word'] == s['word']
    tick(16000, 'hit')
    tick(1300, 'result')
    assert 'GAME OVER' in page.locator('#result h2').text_content()
    assert page.locator('#team p').count() == 2
    page.screenshot(path='/tmp/kt-out.png')
    assert not errors, errors
    print('PASS retry, handoff, elimination, browser errors')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                     args=['--enable-unsafe-swiftshader'])
        exercise(browser.new_page(has_touch=True, viewport={'width': 390, 'height': 844}))
        browser.close()
