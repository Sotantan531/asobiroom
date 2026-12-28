"""Real lazy loader and local social DO. Never call the shared service."""
from playwright.sync_api import expect
from awards.browser import local, tap, sheet, shelf, social, check
from social.browser import push, settled
def show(t,w,h):
    t.visits.clear()
    p=t.launch(shelf,w=w,h=h)
    expect(p.locator('#apGames .ap-card')).to_have_count(48)
    def select():
        btn=p.locator('[data-player-rank]')
        expect(btn).to_be_visible()
        if w>720:
            btn.focus()
            p.keyboard.press('Enter')
        else:tap(p,btn)
        expect(p.locator('#devJourney')).to_be_visible(timeout=18000)
        expect(p.locator(sheet+'nav [aria-pressed=true]')).to_have_text('ランキング')
    tap(p,p.locator('a[data-lib-tab=ranking]'))
    assert not any('journey-launch.js' in x for x in t.visits)
    expect(p.locator('#main .ap-report')).to_contain_text('人気データを取得できません')
    t.snap(p,'fallback-'+str(w))
    select()
    t.safe()
    assert p.evaluate('window.devSocialOptIn!==true')
    expect(p.locator(sheet+'.sync button')).to_have_text('DEV同期を開始')
    check(t,p,'before-sync-'+str(w))
    tap(p,'header button')
    select()
    t.safe()
    tap(p,'.sync button')
    expect(p.locator(sheet+'.sync span')).to_contain_text('DEVに同期しました',timeout=12000)
    push(p,'.lr-tabs','作品別ベスト')
    settled(p)
    check(t,p,'records-'+str(w))
    assert any(x.startswith(social) for x in t.visits)
    assert sum('journey-launch.js' in x for x in t.visits)==1
    tap(p,'header button')
    expect(p.locator('#devJourney')).not_to_be_visible()
    expect(p.locator('#apRankMetric')).to_have_value('starts')
    p.context.close()
    print('PASS lazy DEV board, no unintended sync, resume and explicit opt-in',w,h)

with local() as t:
    for w,h in [(320,568),(1366,768),(390,844)]:show(t,w,h)
