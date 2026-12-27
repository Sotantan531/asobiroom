"""Offline browser checks. No request is allowed to leave Playwright routing."""
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, w, h):
    calls, errors = [], []
    name = '試遊アカウント'
    rows = [
        dict(name=name if i == 4 else '試験' + str(i), xp=score, avatar='🐣|classic')
        for i, score in enumerate([250, 250, 175, 155, 155, 100, 75, 45])
    ]

    def intercept(route):
        u = urlparse(route.request.url)
        if u.path.startswith('/api/'):
            if u.path == '/api/community':
                calls.append(u.query)
            if u.path == '/api/sports-ranks':
                return route.fulfill(json=[dict(name=r['name'], score=r['xp']) for r in rows])
            return route.fulfill(json=dict(leaderboard=rows, feed=[], periods={}, name=name, frame='classic', avatar='🐣'))
        if u.hostname != 'localhost':
            return route.abort()
        path = (ROOT / u.path.lstrip('/')).resolve()
        if path.is_dir():
            path = path / 'index.html'
        if path.is_relative_to(ROOT) and path.is_file():
            return route.fulfill(path=str(path))
        return route.fulfill(status=404, body='')

    p = browser.new_page(viewport={'width': w, 'height': h}, has_touch=w < 1000,
                         service_workers='block', color_scheme='dark' if w == 1440 else 'light')
    p.set_default_timeout(12000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.route('**/*', intercept)
    # Shift the JST date between observations without changing runtime clocks.
    p.add_init_script("window.dayShift=0; Date.now=()=>Date.parse('2026-12-26T22:00:00+09:00')+window.dayShift*86400000")
    p.goto('http://localhost/#arcadeProfile')
    p.wait_for_function("asobiPlayer.confirmedName()!==null")
    assert not calls, calls
    p.evaluate("location.hash='#arcadeFeed'")
    p.wait_for_function("document.querySelector('#arcadeFeed .arcade-empty')")
    assert len(calls)==1 and 'view=feed' in calls[0], calls
    p.evaluate("location.hash='#arcadeRankings'")
    p.locator('#arcadeMyRank button').wait_for()
    assert len(calls)==2 and 'view=feed' not in calls[-1], calls
    assert p.locator('.arcade-rank-pos').all_text_contents()==['1位','1位','3位','4位','4位','6位','7位','8位']
    assert 'あと 21 XP' in p.locator('#arcadeMyRank').text_content()
    p.locator('#arcadeMyRank button').click()
    assert p.locator('.arcade-rank').count()==5
    assert p.evaluate('document.documentElement.scrollWidth')<=w
    p.evaluate('window.dayShift=1')
    rows[3]['xp']=160
    p.locator('#arcadeReload').click()
    p.wait_for_function("document.querySelector('#arcadeMyRank').textContent.includes('前日比 ↓1位')")
    p.evaluate('window.dayShift=2')
    p.locator('#arcadeReload').click()
    p.wait_for_function("document.querySelector('#arcadeMyRank').textContent.includes('前日比 —')")
    rows[3]['xp']=155
    p.locator('[data-period=month]').click()
    p.wait_for_function("document.querySelector('#arcadeMyRank').textContent.includes('月間')")
    p.locator('[data-lib-rank=score]').click()
    p.locator('.lib-rank-row').first.wait_for()
    assert p.locator('.lib-rank-row b').all_text_contents()==['1','1','3','4','4','6','7','8']
    p.evaluate("location.hash='#arcadeProfile'")
    p.evaluate("""()=>{
      const p=asobiPlayer;
      p.setCommunityPublish(false);
      for (const [game,result] of Object.entries({kyudo:{perfect:4,hits:4,rate:100,streak:4},
        'new-year-jump':{precision:830},gunman:{speed:280},bowling:{score:215,streak:3},
        reversi:{level:14},shogi:{level:5},'crystal-pop':{combo:2},'choice-ten':{correct:4},
        'dobon-quiz':{correct:6},'zero-dive':{correct:9}})) {
        p.record(game,'start',true);
        p.result(game,result);
        p.record(game,'clear',true);
      }
    }""")
    p.locator('#journeyClaim').click()
    p.locator('summary:has-text("コレクション")').first.click()
    for key in ['blaze-preview','blaze-equip','blaze-favorite','marksman-equip']:
        p.locator('[data-key="'+key+'"]').click()
    p.locator('#journeyFavorites').check()
    assert p.locator('.journey-item').count()==1
    p.reload()
    assert p.evaluate('asobiPlayer.get().journey.outfit.icon')=='blaze'
    assert not p.evaluate('asobiPlayer.publishCommunity()')
    assert '週間 4位' in p.locator('#journeyRank').text_content()
    p.locator('summary:has-text("プレイスタイル")').click()
    assert p.locator('#journeyStyle').text_content()=='精密操作型'
    p.locator('#journeyGame').select_option('bowling')
    assert p.locator('#arcadeAchievements li').count()==5
    p.locator('#journeyStatus').select_option('locked')
    assert p.locator('#arcadeAchievements li').count()==2
    assert not errors, errors
    assert p.evaluate('document.documentElement.scrollWidth')<=w
    p.close()
    print('PASS', w, h)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
        for viewport in [(390,844), (1440,900), (320,568)]:
            check(browser,*viewport)
        browser.close()
