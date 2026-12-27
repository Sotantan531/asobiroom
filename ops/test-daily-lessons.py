"""Local-only question → matching guide checks. Requires Playwright Python."""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://localhost'


def exercise(browser, width, height):
    mobile = width < 700
    ctx = browser.new_context(viewport=dict(width=width, height=height), service_workers='block',
                              is_mobile=mobile, has_touch=mobile, locale='ja-JP', reduced_motion='reduce')
    page = ctx.new_page()
    errors, submissions = [], []

    def serve(route):
        request = route.request
        if '/guides/' in page.url and request.method != 'GET':
            submissions.append(request.url)
        if request.method != 'GET' or not request.url.startswith(ORIGIN + '/'):
            return route.abort()
        asset = (ROOT / urlsplit(request.url).path.lstrip('/')).resolve()
        if asset.is_dir():
            asset /= 'index.html'
        if asset.is_relative_to(ROOT) and asset.is_file():
            return route.fulfill(path=asset)
        return route.abort()

    ctx.route('**/*', serve)
    ctx.route_web_socket('**/*', lambda ws: ws.close())
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    find = page.locator
    press = page.tap if mobile else page.click
    for game in ('crystal-pop', 'darts', 'kyudo', 'new-year-jump', 'zero-dive'):
        page.goto(ORIGIN + '/#dailyPlay')
        index = re.findall(r'class="daily-case" data-entry="([^"]+)"', (ROOT / 'index.html').read_text()).index(game)
        find('.daily-select').select_option(str(index))
        expect(find('.daily-practice')).to_have_count(0)
        press('.daily-answers button:first-child')
        press('.daily-answers button:last-child')
        expect(find('.daily-practice')).to_have_count(1)
        press('.daily-practice')
        page.wait_for_url(f"**/guides/{game}/?lesson=*#practice")
        previous = ctx.storage_state()
        if game == 'darts':
            press('[value="S20"]')
            expect(find('[data-out=double]')).to_have_attribute('data-result', 'bust')
            press('.out-reset')
            press('[value="S19"]')
            press('[value="D1"]')
            expect(find('[data-out=double]')).to_have_attribute('data-result', 'win')
        elif game == 'kyudo':
            expect(find('#kyudoLog')).to_contain_text('○ 15.0cm')
            press('.kyudo-choices button:first-child')
            expect(find('#kyudoLog')).to_contain_text('× 15.0cm')
        elif game == 'new-year-jump':
            expect(find('.jump-readout b')).to_contain_text('59.820')
        elif game == 'zero-dive':
            for _ in range(3):
                press('.dive-more')
            press('.dive-check')
            expect(find('.dive-result')).to_contain_text('正解！')
        else:
            expect(find('.gem-task h3')).to_contain_text('T字')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert previous == ctx.storage_state()
        assert not errors and not submissions, (errors, submissions)
        print('PASS', width, game)
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'))
        exercise(browser, 320, 568)
        exercise(browser, 1440, 900)
        browser.close()
