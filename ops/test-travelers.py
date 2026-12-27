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
    page.on('console', lambda msg: errors.append(msg.text[:260]) if msg.type == 'error' else None)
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

    def reading(expected):
        # Inspect actual glyph positions. In landscape the centre of the stage
        # is well to the left of the centre of the browser window.
        row = page.locator('#stage #reading')
        assert row.text_content() == expected == page.locator('output').text_content()
        if not expected:
            assert row.locator('span').count() == 0
            return
        assert row.is_visible()
        stage = page.locator('#stage').bounding_box()
        clock = page.locator('#clock').bounding_box()
        cells = page.locator('#reading > span').evaluate_all("""letters => letters.map(el => {
            const r = el.getBoundingClientRect()
            return [r.left, r.right, r.top, r.bottom]
        })""")
        assert len(cells) == len(expected), (expected, cells)
        centre = stage['x'] + stage['width'] / 2
        xs = []
        for left, right, top, bottom in cells:
            assert stage['x'] <= left < right <= stage['x'] + stage['width'], (stage, cells)
            assert clock['y'] + clock['height'] < top < bottom <= stage['y'] + stage['height']
            assert abs(top - cells[0][2]) < 1, (expected, cells)
            xs.append((left + right) / 2)
        assert all(a < b for a, b in zip(xs, xs[1:])), cells
        assert all(abs((a + b) / 2 - centre) < 1 for a, b in zip(xs, reversed(xs))), (centre, xs)
        assert all(abs((a + c) / 2 - b) < 1 for a, b, c in zip(xs, xs[1:], xs[2:])), xs
        return xs

    def intro(index, transition):
        level = index // 3
        label = 'FINAL' if level == 3 else 'LEVEL ' + str(level + 1)
        assert page.locator('#level').text_content() == label
        if transition:
            duration = 1650 if index == 0 else 2450
            before = tick(0, 'travel')
            assert before['stats']['area'] == max(0, level - 1), before
            s = tick(duration // 2, 'travel')
            assert s['stats']['area'] == level and s['left'] is None, s
            assert page.locator('#arrival b').inner_text() == label
            assert page.locator('#arrival').is_visible()
            page.keyboard.press('a')
            assert not state()['input']
            if index == 3:
                click('pause')
                tick(31000, 'pause')
                click('resume')
                state('travel')
            tick(duration // 2, 'intro')
        assert state('intro')['left'] is None
        s = tick(1400, 'intro')
        assert page.locator('#arrival').is_hidden()
        assert page.locator('#banner').text_content() == ''
        assert s['left'] is None
        s = tick(2600 if index == 9 else 1000, 'play')
        assert s['left'] == 16000 and s['stats']['area'] == level
        expected = s['category'] if s['category'] in ['人物名', '地名'] else ''
        assert page.locator('#kind').text_content() == expected
        assert page.locator('#kind').is_visible() == bool(expected)

    def start(course, names):
        page.evaluate('([c,n])=>kt.start(c,n)', [course, names])
        intro(0, True)

    start(0, ['旅人'])
    assert state()['lives'] == 5
    assert ''.join(v.strip() for v in page.locator('#keys button').all_text_contents()) == KANA
    vowels = 'あいうえお'
    previous = []
    for i, letter in enumerate(vowels, 1):
        page.get_by_role('button', name=letter, exact=True).tap()
        tick(40, 'play')
        moving = page.locator('#reading > span').last.bounding_box()
        first = page.locator('#reading > span').first.bounding_box()
        tick(220, 'play')
        xs = reading(vowels[:i])
        settled = page.locator('#reading > span').last.bounding_box()
        assert moving['y'] > settled['y'] + 1, (moving, settled)
        if previous:
            assert xs[0] < first['x'] + first['width'] / 2 < previous[0], (previous, first, xs)
        assert all(x < old for x, old in zip(xs, previous)), (previous, xs)
        previous = xs
    clear()
    reading('')
    long_answer = 'あいうえおかきくけこさしすせそた'
    enter(long_answer)
    tick(260, 'play')
    for w, h in SIZES:
        page.set_viewport_size({'width': w, 'height': h})
        tick(1)
        reading(long_answer)
        outside = page.evaluate("""() => [...document.querySelectorAll('#keys button,#go,#del,#dak,#han,#pause,canvas')].filter(b=>{
            const r=b.getBoundingClientRect()
            return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||!r.width||!r.height
        }).map(b=>b.id||b.outerHTML.slice(0,50))""")
        assert not outside, (w, h, outside)
    page.set_viewport_size({'width': 390, 'height': 844})
    clear()
    page.locator('#keys button').first.tap()
    assert state()['input'] == 'ゃ'
    click('del')
    for kana in KANA:
        enter(kana)
        clear()
    for word in ['がっこう', 'じゅんび', 'はっぴょう']:
        enter(word)
        tick(260, 'play')
        reading(word)
        clear()
    enter('あ')
    click('dak')
    click('han')
    assert state()['input'] == 'あ'
    clear()
    page.keyboard.type('sh')
    tick(260, 'play')
    reading('sh')
    page.keyboard.type('u')
    tick(260, 'play')
    reading('しゅ')
    clear()
    page.keyboard.type('gakkou')
    assert state()['input'] == 'がっこう', state()
    page.keyboard.press('Backspace')
    assert state()['input'] == 'がっこ'
    tick(260, 'play')
    reading('がっこ')
    clear()
    click('pause')
    page.locator('#gentle').check()
    tick(30000, 'pause')
    click('resume')
    state('play')
    enter('はっぴょう')
    reading('はっぴょう')
    clear()
    click('pause')
    page.locator('#gentle').uncheck()
    click('resume')
    # Fire in the same virtual instant as the final key, before arrival.
    enter('あいうえ')
    page.keyboard.press('Enter')
    assert page.locator('.shot').all_text_contents() == list('あいうえ')
    assert page.locator('#reading').is_hidden()
    tick(249, 'play')
    click('pause')
    tick(10000,'pause')
    page.set_viewport_size({'width': 844, 'height': 390})
    click('resume')
    tick(250,'play')
    assert page.evaluate("[...document.querySelectorAll('.shot')].every(n=>n.getAnimations()[0].currentTime===499)")
    stage = page.locator('#stage').bounding_box()
    positions = page.locator('.shot').evaluate_all('els=>els.map(el=>{const r=el.getBoundingClientRect();return r.x+r.width/2})')
    assert positions == sorted(positions)
    assert abs((positions[0]+positions[-1])/2 - stage['x'] - stage['width']/2) < 1
    tick(1, 'play')
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.locator('.shot.reflected').count() == 4
    assert state()['input'] == ''
    reading('')
    enter('が')
    tick(260, 'play')
    reading('が')
    assert page.locator('#banner').text_content() == ''
    assert page.locator('.shot.reflected').count() == 4
    clear()
    print('PASS kana arrival, recentering, rotation, editing, reduced motion and immediate retry', flush=True)
    print('PASS sizes, keyboard, touch, kana, pause, reflection', flush=True)
    for course in range(4):
        if course:
            start(course, ['旅人'])
        for index in range(10):
            s = state('play')
            assert s['index'] == index, s
            if index == 2:
                near = tick(15999, 'play')
                assert near['stats']['distance'] < .55 * s['stats']['distance']
                assert near['left'] == 1
            enter(s['reading'])
            if index == 9:
                # Keep the same row visible as the word approaches the ship.
                tick(260, 'play')
                reading(s['reading'])
                start_y = page.locator('#reading > span').first.bounding_box()['y']
                assert tick(15739, 'play')['left'] == 1
                reading(s['reading'])
                assert page.locator('#reading > span').first.bounding_box()['y'] > start_y
            click('go')
            page.evaluate("document.querySelector('#go').click()")
            assert tick(499)['phase'] not in ('hit', 'win')
            tick(1, 'win')
            if index == 9:
                tick(4600, 'result')
            else:
                transition = index in (2,5,8)
                tick(1600, 'travel' if transition else 'intro')
                intro(index+1, transition)
        assert page.locator('#review > div').count() == 10
        assert '完全クリア' in page.locator('#result h2').text_content()
        if course == 3:
            page.screenshot(path='/tmp/kt-clear.png')
        cdp.send('HeapProfiler.collectGarbage')
        print('PASS course', course, state()['stats'], 'heap', cdp.send('Runtime.getHeapUsage'), flush=True)
    click('retry')
    page.wait_for_function("kt.state().phase==='travel'")
    intro(0, True)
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
        intro(0,False)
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
