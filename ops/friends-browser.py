"""Two real Chromium contexts, local Worker modules and transient SQLite via stdin."""
from pathlib import Path
import json
import os
from subprocess import Popen, PIPE
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def verify(browser, worker):
    failures = []
    calls = []

    def intercept(route):
        r = route.request
        u = urlparse(r.url)
        if u.hostname != 'localhost':
            return route.abort()
        if u.path == '/asobi-config.js':
            return route.fulfill(content_type='application/javascript', body='window.asobiApi=p=>p;')
        if u.path in ('/api/friends', '/api/player'):
            assert r.headers.get('origin') == 'http://localhost'
            data = r.post_data_json
            calls.append((u.path, data['action']))
            worker.stdin.write(json.dumps(dict(path=u.path, data=data))+'\n')
            worker.stdin.flush()
            result = json.loads(worker.stdout.readline())
            return route.fulfill(status=result['status'], json=result['json'])
        if u.path.startswith('/api/'):
            return route.fulfill(json=dict(leaderboard=[], feed=[], periods={}))
        path = (ROOT / u.path.lstrip('/')).resolve()
        if path.is_dir():
            path /= 'index.html'
        if path.is_relative_to(ROOT) and path.is_file():
            return route.fulfill(path=str(path))
        return route.fulfill(status=404, body='')

    def launch(width, fragment='arcadeProfile', enabled=True):
        page = browser.new_page(viewport={'width': width, 'height': 700}, has_touch=width < 1000,
                               service_workers='block', color_scheme='light' if width < 1000 else 'dark')
        page.set_default_timeout(5000)
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.route('**/*', intercept)
        if enabled:
            page.add_init_script('window.ASOBIROOM_FRIENDS_DEV=true')
        page.goto('http://localhost/#'+fragment)
        page.wait_for_function('!!asobiPlayer.confirmedName()')
        return page

    def click(page, name):
        page.locator('#arcadeFriends').get_by_text(name, exact=True).click()
        expect(page.locator('#arcadeFriends [role=status]')).not_to_have_text('確認中…')

    plain = launch(390, enabled=False)
    expect(plain.locator('#arcadeFriends')).to_have_count(0)
    assert not any(path == '/api/friends' for path, _ in calls)
    plain.close()
    a = launch(320)
    click(a, 'フレンド')
    click(a, '利用を始める')
    click(a, '自分のコード・招待URL')
    code = a.locator('#arcadeFriends code').first.text_content()
    click(a, 'QRコード')
    expect(a.locator('#arcadeFriends canvas')).to_be_visible()
    assert a.evaluate('document.documentElement.scrollWidth <= innerWidth')
    click(a, '受信と公開設定')
    a.locator('#arcadeFriends input[type=checkbox]').nth(1).check()
    click(a, '設定を保存')
    b = launch(1440, 'friend='+code)
    assert b.url.endswith('#arcadeProfile')
    click(b, '利用を始める')
    expect(b.get_by_placeholder('フレンドコード20文字')).to_have_value(code)
    assert not any(action == 'request' for _, action in calls)
    click(b, '申請する')
    click(a, '一覧を更新')
    click(a, '承認')
    click(b, '一覧を更新')
    click(b, '対戦に招待・スタンプ')
    b.get_by_placeholder('ルーム番号8文字').fill('ABCD0123')
    b.wait_for_timeout(10050)  # Sender cooldown after the initial friend request
    click(b, '招待を送る')
    click(a, '一覧を更新')
    expect(a.locator('#arcadeFriends .friend-card code')).to_have_text('ABCD0123')
    assert a.evaluate('document.documentElement.scrollWidth <= innerWidth')
    click(b, '対戦に招待・スタンプ')
    b.get_by_label('スタンプ', exact=True).select_option('3')
    b.wait_for_timeout(5100)
    click(b, 'スタンプを送る')
    click(a, '一覧を更新')
    expect(a.locator('#arcadeFriends .friend-stamp')).to_have_text('ありがとう！')
    expect(a.locator('#arcadeFriends .friend-stamp svg')).to_be_visible()
    if os.environ.get('FRIENDS_SCREEN_DIR'):
        for page, name in [(a, 'friends-320'), (b, 'friends-1440')]:
            panel = page.locator('#arcadeFriends')
            panel.evaluate('e=>e.scrollIntoView({block:"start",behavior:"instant"})')
            page.screenshot(path=Path(os.environ['FRIENDS_SCREEN_DIR']) / (name + '.png'))
    a.on('dialog', lambda d: d.accept())
    click(a, 'ブロック')
    click(b, '一覧を更新')
    expect(b.locator('#arcadeFriends .friend-card')).to_have_count(0)
    click(a, 'ブロック中 · 1')
    click(a, 'ブロック解除')
    expect(a.locator('#arcadeFriends .friend-card')).to_have_count(0)
    assert not failures, failures
    print('PASS Chromium 320 and 1440, feature off, code, QR, privacy, request, accept, invite, block, unblock')


if __name__ == '__main__':
    with Popen(['node', 'ops/friends-fixture.mjs'], cwd=ROOT, stdin=PIPE, stdout=PIPE, text=True) as worker:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
            try:
                verify(browser, worker)
            finally:
                browser.close()
