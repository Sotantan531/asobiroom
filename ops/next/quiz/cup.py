from browser import page,ctl,matches,choices,pit
from qa import run
from playwright.sync_api import expect

def monthly(t,game):
    p=page(t,game,390,844,'#studio')
    matches(p,'select')
    ctl(p,'options').get_by_text('月間カップ',exact=True).tap()
    matches(p,'play')
    def first_prompt(p):
        return [ctl(p,'ask').inner_text(),ctl(p,'pair').inner_text(),ctl(p,'answers').locator('span').all_text_contents()]
    question=first_prompt(p)
    if game==choices:
        # Run the actual pause bridge, including the in-game cancellation.
        ctl(p,'return').tap()
        frozen=ctl(p,'clock').inner_text()
        p.wait_for_timeout(1280)
        assert p.evaluate('AsobiRoom.clock.paused') and ctl(p,'clock').inner_text()==frozen
        ctl(p,'resume').tap()
        p.wait_for_function('!AsobiRoom.clock.paused')
    for n in range(31):
        p.wait_for_function("""()=>{const r=document.querySelector('[data-quiz]').shadowRoot;
          return r.querySelector('#answers button:enabled')||!r.querySelector('#next').hidden||!r.querySelector('#result').hidden}""",timeout=16500)
        if ctl(p,'next').is_visible():ctl(p,'next').tap()
        if ctl(p,'result').is_visible():break
        ctl(p,'answers').locator('button:enabled').first.tap()
    matches(p,'result')
    p.wait_for_function("AsobiNext.book()?.n===1")
    score=p.evaluate("AsobiNext.book().history[0].score")
    t.snap(p,game+'-monthly')
    dlg=p.locator('[data-next-modal]')
    ctl(p,'result').get_by_text('月間リーグ',exact=True).tap()
    dlg.get_by_text('この得点で参加する',exact=True).tap()
    dlg.get_by_text('あなた',exact=True).wait_for()
    expect(dlg.locator('li').first).to_contain_text(f'{score:,}')
    t.snap(p,game+'-league')
    dlg.get_by_text('この月の参加を取り消す',exact=True).tap()
    dlg.get_by_text('取り消しを確定',exact=True).tap()
    dlg.get_by_text('まだ登録された記録がありません。',exact=True).wait_for()
    dlg.get_by_text('閉じる',exact=True).tap()
    ctl(p,'result').get_by_text('同じ問題で挑戦状',exact=True).tap()
    url=dlg.locator('input[readonly]').input_value()
    assert url.startswith(p.url.split('#')[0]+'#ch=')
    q=page(t,game,1366,768,url[url.index('#'):])
    ctl(q,'options').get_by_text('届いた挑戦状',exact=True).click()
    matches(q,'play')
    assert first_prompt(q)==question
    assert str(score)==ctl(q,'turn').text_content().replace(',','').split(' ')[-1]
    p.context.close()
    q.context.close()
    print('PASS monthly, client replay, withdrawal, independent challenge',game,score,n)

if __name__=='__main__':
    with run(arena=True) as t:
        for game in [choices,pit]:monthly(t,game)
