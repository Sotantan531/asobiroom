"""Local Playwright test. Only serves checked-in assets, including the races."""
import argparse
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://localhost/dev/platform/"
KEY = 'asobiroom.grand-prix.v1'
DAILY_KEY = 'asobiroom.grand-prix.daily.v1'


def visit(browser, args, mobile):
    issues = []
    files = set(json.loads(args.files.read_text())) if args.files else None
    width, height = (390, 844) if mobile else (1440, 900)
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=mobile, has_touch=mobile, service_workers='block',
                                  color_scheme='light' if mobile else 'dark', locale='ja-JP',
                                  reduced_motion='reduce')
    def serve(route):
        url = route.request.url
        path = (ROOT / unquote(urlsplit(url).path).removeprefix('/dev/platform/')).resolve()
        if path.is_dir():
            path /= "index.html"
        if (url.startswith(BASE) and route.request.method == "GET" and path.is_relative_to(ROOT)
                and path.is_file() and (files is None or str(path.relative_to(ROOT)) in files)):
            return route.fulfill(path=path)
        issues.append(url)
        route.abort()

    context.route('**/*', serve)
    page = context.new_page()
    page.set_default_timeout(20000)
    page.on("pageerror", lambda e: issues.append(str(e)))
    page.on("console", lambda msg: issues.append(msg.text) if msg.type == 'error' else None)
    page.on("dialog", lambda dialog: dialog.accept())
    # Deterministic daily gunman round. Game clocks still run on performance.now().
    page.add_init_script("Date.now = () => 20776 * 86400000")
    page.goto(BASE + 'grand-prix/')

    def press(selector):
        control = page.locator(selector)
        control.tap() if mobile else control.click()

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if args.images:
            page.screenshot(path=args.images / f"gp-{name}-{width}.png", full_page=True)

    def shoot():
        game = page.frame_locator("iframe")
        expect(game.locator("#arena")).to_have_attribute("data-phase", "go", timeout=12000)
        page.wait_for_timeout(180)
        if mobile:
            game.locator('#world').tap(position={'x': 35, 'y': 135})
        else:
            page.keyboard.press("Space")

    capture('setup')
    for w, h in ([(320, 568), (375, 667), (844, 390), (393, 852), (430, 932), (390, 844)] if mobile
                 else [(1920, 1080), (1366, 768), (768, 1024), (1024, 768), (1440, 900)]):
        page.set_viewport_size({'width':w, 'height':h})
        capture('setup-' + str(w))
    page.select_option('#length', '2')
    page.select_option('#selection', 'manual')
    page.locator('#names input').first.fill('テスト非公開')
    press('#create')
    press('#start')
    press('#interrupt')
    press('#start')
    shoot()
    expect(page.locator('#content')).to_contain_text('プレイヤー2 さんの番')
    page.reload()
    press('#restore')
    expect(page.locator('#content')).to_contain_text('プレイヤー2 さんの番')
    press('#start')
    page.keyboard.press("Space")
    expect(page.locator('#content')).to_contain_text('次の種目へ')
    press('#content .primary')
    for idx in range(2):
        press('#start')
        game = page.frame_locator("iframe")
        expect(game.locator('#jump')).to_be_visible(timeout=15000)
        if idx == 0:
            page.keyboard.press('Space')
            expect(page.locator('#content')).to_contain_text('テスト非公開 さんの番')
        else:
            page.wait_for_timeout(5600)
            game.locator('#jump').click()
    expect(page.locator('.podium')).to_contain_text('テスト非公開',timeout=15000)
    capture('final')
    results = json.loads(page.evaluate("key => localStorage.getItem(key)",KEY))
    assert len(results['turns']) == 4 and results['turns'][0]['score']
    assert results['turns'][1]['score'] is None
    assert 'テスト非公開' not in page.locator('#shareText').text_content()
    press('.gp-picture summary')
    for fmt in ['square', 'portrait', 'landscape']:
        page.select_option('.gp-picture select', fmt)
        link = page.locator('.gp-picture .save')
        expect(link).to_have_attribute('download', 'asobiroom-grand-prix-' + fmt + '.png')
        with page.expect_download() as downloaded:
            link.click()
        if args.images:
            downloaded.value.save_as(args.images / f'gp-result-{fmt}-{width}.png')
    press('.gp-picture input')
    expect(page.locator('.gp-picture img')).to_be_visible()
    press('#back')
    press('#dailyLink')
    capture('daily')
    press('#practice')
    press('#startDaily')
    page.keyboard.press('Space')
    expect(page.locator('#dailyContent [role=status]')).to_contain_text('練習')
    assert page.evaluate('key => localStorage.getItem(key)', DAILY_KEY) is None
    expect(page.locator('#practice')).to_be_checked()
    press('#practice')
    press('#startDaily')
    shoot()
    expect(page.locator('#dailyContent')).to_contain_text('参加バッジ獲得')
    assert page.evaluate('Object.keys(localStorage).sort()') == sorted([KEY,DAILY_KEY])
    page.reload()
    press('#dailyLink')
    expect(page.locator('#dailyContent')).to_contain_text('本日の記録 TOP 5')
    capture('badge')
    if mobile:
        # Fix two more dates, exercising both deterministic games twice on
        # real inputs. Reading a legal move only drives the touch test.
        for index in [2,3]:
            page.evaluate("day => {Date.now = () => day * 86400000}",20776 + index)
            press('#exitDaily')
            press('#dailyLink')
            for attempt in [1,2]:
                if index == 3:
                    page.select_option('#dailyContent select', '2')
                press('#startDaily')
                frame = page.frames[-1]
                if index == 2:
                    for _ in range(5):
                        for spin in range(180):
                            if frame.evaluate('!game.busy'):
                                break
                            page.wait_for_timeout(100)
                        assert spin < 179
                        moves = frame.evaluate('game.possible()')
                        box = frame.locator('#board').bounding_box()
                        for m in moves:
                            page.touchscreen.tap(box['x'] + box['width'] * (m % 7 + .5) / 7,
                                                 box['y'] + box['height'] * (m // 7 + .5) / 7)
                        page.wait_for_timeout(250)
                page.wait_for_function("n=>JSON.parse(localStorage.getItem('asobiroom.grand-prix.daily.v1')).records[0].scores.length===n", arg=attempt)
                expect(page.locator('#dailyContent [role=status]')).to_contain_text('大会結果', timeout=15000)
                today = json.loads(page.evaluate('key => localStorage.getItem(key)', DAILY_KEY))['records'][0]
                assert len(today['scores']) == attempt
                assert today['scores'][0] == today['scores'][-1]
                if attempt == 2:
                    capture('crystal' if index == 2 else 'gacha')
            assert page.evaluate('Object.keys(localStorage).sort()') == sorted([KEY,DAILY_KEY])
    press('#exitDaily')
    press('#restore')
    press('#rematch')
    expect(page.locator('#content')).to_contain_text('テスト非公開 さんの番')
    press('#back')
    press('#archives > summary')
    press('#archives details > summary')
    expect(page.locator('#archives')).to_contain_text('最終順位')
    assert 'テスト非公開' not in page.locator('#archives').text_content()
    assert 'テスト非公開' not in page.evaluate("localStorage.getItem('asobiroom.grand-prix.archive.v1')")
    capture('archive')
    assert not issues, issues
    context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--browser', default='/usr/bin/chromium')
    parser.add_argument('--images', type=Path)
    parser.add_argument('--files', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        expect.set_options(timeout=20000)
        browser = pw.chromium.launch(executable_path=args.browser, args=['--disable-webgl'])
        for mobile in [False, True]:
            visit(browser,args,mobile)
            print('PASS', 'touch' if mobile else 'desktop')
        browser.close()
