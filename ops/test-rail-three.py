"""Three-way controls, finish and practice on the actual local game.
Run with a loopback game URL, a screenshot directory and optionally --dom.
"""

import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('folder', type=Path)
parser.add_argument('--dom', action='store_true')
args = parser.parse_args()
url = args.url.rstrip('/') + '/'
origin = urlsplit(url)
assert origin.hostname in ('localhost', '127.0.0.1')
args.folder.mkdir(parents=True, exist_ok=True)
saved = 'asobiroom.dev.treasure-rail.v1'
errors = []
lanes = [-1, 2, 1]
ids = ['#left', '#middle', '#right']

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 960, 'height': 540}, has_touch=True, locale='ja-JP')
    pg.set_default_timeout(90000)

    def guard(route):
        if urlsplit(route.request.url).netloc != origin.netloc or route.request.method != 'GET':
            errors.append(route.request.url)
            return route.abort()
        if args.dom and route.request.url == url + 'view.js':
            return route.fulfill(
                content_type='text/javascript',
                body="""
                export async function createView(){
                  return {draw(){},quality(){},stats(){return {}},still(){},dispose(){}}
                }
            """,
            )
        route.continue_()

    pg.route('**/*', guard)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    pg.add_init_script("""if (!localStorage.getItem('asobiroom.dev.treasure-rail.v1'))
      localStorage.setItem('asobiroom.dev.treasure-rail.v1',JSON.stringify({
        v:1,best:8120,clears:4,recent:['teeth'],ranking:[{name:'先輩',score:8120}],quality:1
      }))""")
    cdp = pg.context.new_cdp_session(pg)
    get = pg.locator
    tap = lambda selector: get(selector).tap()
    key = pg.keyboard.press

    def records():
        return pg.evaluate('s=>JSON.parse(localStorage.getItem(s))', saved)

    def shared_book(count):
        pg.wait_for_function('n=>window.AsobiNext?.book().n===n', arg=count)
        return pg.evaluate('AsobiNext.book()')

    def step(ms=0, phase=None):
        s = pg.evaluate('ms=>rail.step(ms)', ms)
        if phase:
            assert s['phase'] == phase, (phase, s, errors)
        if s['phase'] in ['ANSWERING', 'ANSWER_LOCKED', 'SUSPENSE']:
            assert abs(s['speed'] - 22.5) < 1e-6, s
        return s

    def snap(name):
        if not args.dom:
            pg.evaluate('Promise.all([...document.images].filter(i=>i.src&&!i.hidden).map(i=>i.decode()))')
            pg.screenshot(path=args.folder / (name + '.png'))

    def load():
        pg.goto(url + '?test=1')
        pg.wait_for_function('!!window.rail', timeout=180000)
        if get('#wake').is_visible():
            tap('#wake')
        return step(1800, 'HOME')

    def home():
        tap('#result [data-home]')
        return step(1800, 'HOME')

    def practice(stage, ice=False):
        tap('#practice' if get('#home').is_visible() else '#review')
        assert '３択' in get('#training h2').text_content()
        tap(f'[data-stage="{stage}"]' + ('[data-ice]' if ice else ':not([data-ice])'))
        s = step(0, 'RUNNING')
        assert s['practice'] and s['stage'] == stage and s['ice'] == ice and s['triple']
        return ask(stage, 'practice-' + str(stage) + ('-ice' if ice else ''))

    def swipe_up():
        for kind, y in [('touchStart', 330), ('touchMove', 260), ('touchMove', 170), ('touchEnd', None)]:
            cdp.send(
                'Input.dispatchTouchEvent',
                {'type': kind, 'touchPoints': [] if not y else [{'x': 103, 'y': y, 'id': 7}]},
            )

    def ask(stage, name):
        before = step(800, 'QUESTION_INTRO')
        assert before['triple'] and len(before['q']['options']) == 3
        if stage == 4:
            step(4200, 'QUESTION_INTRO')
            assert get('#controls').is_hidden() and get('#timer').is_hidden()
            assert pg.evaluate('!document.getElementById("parcels").hidden')
            snap(name + '-gifts')
            step(400, 'QUESTION_INTRO')
            snap(name + '-opening')
            step(999, 'QUESTION_INTRO')
        else:
            step(3179, 'QUESTION_INTRO')
        key('2')
        s = step(1, 'ANSWERING')
        q = s['q']
        assert s['stage'] == stage and s['side'] == 0 and s['until'] == 10000
        assert q['options'][lanes.index(s['right'])] == q['correct']
        for selector, label in zip(ids, q['options'], strict=True):
            assert get(selector).is_enabled() and get(selector).get_attribute('aria-label') == label
        step(350, 'ANSWERING')
        check_count('5')
        snap(name + '-cards')
        return s

    def check_count(text):
        width, height = pg.viewport_size.values()
        r = get('#timer').bounding_box()
        a = get('#right').bounding_box()
        assert get('#timer').text_content() == text
        assert r['x'] > 0.7 * width and r['y'] > 0.66 * height
        assert r['y'] >= a['y'] + a['height'] and r['y'] + r['height'] <= height + 1

    def choose(side, method):
        s = step(0, 'ANSWERING')
        target = ids[lanes.index(side)]
        if method == 'tap':
            tap(target)
        elif method == 'click':
            get(target).click()
        elif method == 'swipe':
            swipe_up()
        elif method == 'screen':
            pg.touchscreen.tap(pg.viewport_size['width'] / 2, pg.viewport_size['height'] * 0.85)
        elif method == 'digit':
            key(str(lanes.index(side) + 1))
        elif method == 'arrow':
            key(['ArrowLeft', 'ArrowUp', 'ArrowRight'][lanes.index(side)])
        else:
            key(method)
        locked = step(0, 'ANSWER_LOCKED')
        assert locked['side'] == side and locked['routes'][s['stage']] == side
        assert get(target).get_attribute('aria-pressed') == 'true'
        for k in ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'Digit3']:
            key(k)
        assert step(350, 'ANSWER_LOCKED')['side'] == side
        assert get('#timer').is_hidden() and get('#countExit').is_hidden()
        step(3650, 'SUSPENSE')
        return s['q']['options'][lanes.index(side)]

    assert not load()['triple']
    assert pg.title().startswith('2択ラッシュ')
    assert '8,120' in get('#best').text_content()
    get('[name=mode]:checked').focus()
    key('ArrowRight')
    assert step()['triple']
    assert '8,120' not in get('#best').text_content()
    tap('[name=mode][value=two]')
    assert not step()['triple']
    get('[name=mode][value=three]').click()
    assert step()['triple'] and records()['triple']
    snap('title-three')
    assert load()['triple']
    assert pg.title().startswith('3択ラッシュ')
    tap('#ranksBtn')
    assert '３択' in get('#ranks h2').text_content() and not get('#ranklist li').count()
    tap('#ranks [data-close]')
    print('mode, input, initial v1 scores and reload passed', flush=True)

    # A full clear drives the real route and clock. The seed selects an
    # itinerary only. Inputs follow whichever labels the game issued.
    pg.evaluate('()=>{let n=13;Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}')
    tap('#start')
    ice = step(9250, 'RUNNING')['ice']
    for i, method in enumerate(['tap', 'click', 'digit', 'arrow', 'digit']):
        name = ('ice' if ice else 'jungle') + '-' + str(i + 1)
        s = ask(i, name)
        assert s['ice'] == ice
        side = s['right']
        if i == 0:
            key('Escape')
            t = step(9000, 'ANSWERING')
            assert t['paused'] and t['until'] == 9650
            key('ArrowUp')
            key('Escape')
            assert step()['side'] == 0
            for digit in ['4', '3', '2', '1']:
                step(1500, 'ANSWERING')
                check_count(digit)
        assert choose(side, method) == s['q']['correct']
        assert step(1500, 'SUSPENSE')['routes'][i] == side
        snap(name + '-fork')
        step(1250, 'SUSPENSE')
        snap(name + '-way')
        if i == 4:
            st = step(3250, 'CROSSING')
            assert not st['cliff']
            step(4600, 'ARRIVAL')
            step(3000, 'VAULT')
            assert get('#stamp').is_hidden() and get('#explanation').is_hidden()
            step(4250 + 2050, 'FINISH')
            assert get('#reveal strong').text_content() == 'CLEARED' and get('#stamp').is_hidden()
            snap('cleared')
            step(450, 'RESULT')
        else:
            if i == 3:
                step(3250, 'PLUNGE')
                step(3120, 'RESCUE')
                step(2360, 'CORRECT')
            else:
                step(3250, 'CORRECT')
            assert get('#stamp').is_visible()
            step(1660 + 430, 'TRANSITION')
            assert get('#explanation b').text_content() == s['q']['correct']
            snap(name + '-note')
            step(3110, 'RUNNING')
        print(name, side, s['question'], flush=True)

    snap('result')
    assert '5 / 5' in get('#summary').text_content()
    assert get('#log article').count() == 5
    assert records()['recent'] == ['teeth'] and records()['best'] == 8120
    original = records()['three']
    assert original['clears'] == 1 and len(original['recent']) == 5 and original['best'] > 5000
    preview = origin.path == '/dev/treasure-rail/'
    if preview:
        best = shared_book(1)['best']['triple']
        assert best['label'] == '3択ラッシュ' and best['score'] == original['best'] and best['won']
    tap('#result [data-ranks]')
    assert get('#ranklist li').count() == 1 and '先輩' not in get('#ranklist').inner_text()
    tap('#ranks [data-close]')
    tap('#retry')
    q = ask(0, 'retry')
    assert not q['practice'] and q['q']['id'] not in original['recent']
    wrong = next(side for side in [2, -1, 1] if side != q['right'])
    label = choose(wrong, 'tap')
    step(24000, 'RESULT')
    assert label in get('#log .miss strong').text_content()
    assert '未選択' not in get('#log').inner_text()
    assert records()['three']['best'] == original['best']
    assert home()['triple']

    # Exercise the other set of gifts and a late centre answer.
    practice(4, not ice)
    st = step(9649, 'ANSWERING')
    assert st['until'] == 1 and get('#timer').is_hidden()
    choose(2, 'w')
    step(30000, 'RESULT')
    assert get('#summary').is_hidden() and '未選択' not in get('#log').inner_text()
    practice(3, False)
    step(9650, 'ANSWER_LOCKED')
    assert get('#reveal strong').text_content() == '時間切れ'
    key('2')
    assert step(0)['side'] == 0
    step(26000, 'RESULT')
    assert '未選択' in get('#log .miss strong').text_content()

    for w, h, method in [(390, 844, 'swipe'), (844, 390, 'screen'), (667, 375, 'Numpad2')]:
        pg.set_viewport_size({'width': w, 'height': h})
        s = practice(2, True)
        snap(str(w) + '-three')
        chosen = choose(2, method)
        assert chosen == s['q']['options'][1]
        step(26000, 'RESULT')
        assert chosen in get('#log strong').text_content()
    # Deliberately pick the second incorrect label, regardless of its lane.
    q = practice(1)['q']
    side = lanes[q['options'].index(q['other'])]
    choose(side, 'digit')
    step(26000, 'RESULT')
    assert q['other'] in get('#log .miss strong').text_content()
    assert records()['three']['best'] == original['best'] and records()['three']['clears'] == 1
    if preview:
        after = shared_book(2)
        assert after['wins'] == 1 and after['best']['triple'] == best
        assert [r['mode'] for r in after['history']] == ['triple', 'triple']
    assert home()['triple']
    tap('[name=mode][value=two]')
    assert not step()['triple']
    assert pg.title().startswith('2択ラッシュ')
    tap('#ranksBtn')
    assert '先輩' in get('#ranklist').inner_text() and '２択' in get('#ranks h2').text_content()
    tap('#ranks [data-close]')
    tap('#start')
    s = step(9250 + 3980 + 350, 'ANSWERING')
    assert get('#middle').is_hidden() and get('#middle').is_disabled()
    assert len(s['q']['options']) == 2 and s['q']['id'] not in records()['three']['recent']
    key('ArrowUp')
    key('3')
    assert step()['side'] == 0
    key('2')
    assert step()['side'] == 1
    if preview:
        step(24000)
        # End a second question by timeout if the right lane won the first.
        if step()['phase'] != 'RESULT':
            step(36000, 'RESULT')
        final = shared_book(3)
        assert final['best']['triple'] == best and final['history'][0]['mode'] == 'classic'
        print('DEV history and distinct best scores verified', flush=True)
    assert not errors, errors
    print(
        'PASS · Three choices, late answer, timeout, replay, practice, rankings and two-way return',
        flush=True,
    )
    b.close()
