"""Isolated real profile endpoints, controlled game inputs, two private browsers."""
import sys, re
from playwright.sync_api import expect
from awards.browser import local, nav, me, tap, wait_sync, sheet, check, matrix

def ui(p,css):
    return p.locator(sheet+css)
def push(p,root,text):
    tap(p,ui(p,root).get_by_role('button',name=text,exact=True))
def settled(p):
    expect(ui(p,'.lr-records .sb-state')).to_contain_text('端末申告')
    expect(ui(p,'.lr-records')).not_to_have_attribute('aria-busy','true')
def board(p):
    nav(p,5)
    push(p,'.lr-tabs','作品別ベスト')
    settled(p)
def submit(p,scope):
    tap(p,'.lr-visibility summary')
    ui(p,'.lr-visibility select').select_option(scope)
    push(p,'.lr-visibility','この作品の記録を登録')
    expect(ui(p,'.lr-records .sb-state')).to_contain_text('登録しました')
    settled(p)
def profile(t,score,w,h):
    p=t.show(w,h)
    p.set_default_timeout(17500)
    # Use the game's genuine result handler in this disposable profile only.
    p.evaluate("""score=>{
      const p=asobiPlayer;
      p.record('bowling','start');
      p.result('bowling',{score,strike:2});
      p.record('bowling','clear');
      p.result('darts',{turn:180});
      p.chooseReward('master');
      p.chooseReward('blaze');
      p.result('kyudo',{hits:3,four:3});
    }""",score)
    assert me(p)['outfit']['title']=='master'
    assert me(p)['best']['bowling.score']==score
    wait_sync(p)
    return p

def options(p,scope,compare=True):
    tap(p,'.lr-options:visible summary')
    ui(p,'.lr-options:visible select').select_option(scope)
    ui(p,'.lr-options:visible input').first.set_checked(compare)
    push(p,'.lr-options:visible','共有設定を保存')

def friend(p):
    nav(p,4)
    push(p,'#arcadeFriends','利用を始める')
    ui(p,'#arcadeFriends code').first.wait_for(state='attached')
    details=ui(p,'#arcadeFriends details').filter(has=p.locator('code')).first
    if not details.evaluate('e=>e.open'):tap(p,details.locator('summary').first)
    push(p,'#arcadeFriends','QRコード')
    expect(ui(p,'#arcadeFriends canvas')).to_be_visible()
    return ui(p,'#arcadeFriends code').first.inner_text()
def run(t):
    expect.set_options(timeout=15000)
    a=profile(t,215,390,844)
    assert not any(k.endswith('/lounge-social.mjs') for k in t.visits)
    board(a)
    expect(ui(a,'.lr-records .sb-empty')).to_be_visible()
    expect(ui(a,'.lr-pick select').first.locator('option')).to_have_count(48)
    submit(a,'dev')
    expect(ui(a,'.lr-records .sb-summary>strong')).to_have_text('1位　215点')
    check(t,a,'bowling-390')
    options(a,'friends')
    expect(ui(a,'.lr-options:visible p[role=status]')).to_contain_text('設定を保存しました')
    code=friend(a)
    assert re.fullmatch('[A-F0-9]{20}',code)
    print('PASS first entry and QR')
    b=profile(t,232,1366,768)
    board(b)
    expect(ui(b,'.lr-records .lr-title')).to_have_count(0)
    submit(b,'friends')
    expect(ui(b,'.lr-records .sb-row')).to_have_count(1)
    options(b,'dev')
    expect(ui(b,'.lr-options:visible p[role=status]')).to_contain_text('設定を保存しました')
    other=friend(b)
    assert code!=other
    ui(b,'#arcadeFriends input[aria-label="フレンドコード20文字"]').fill(code)
    push(b,'#arcadeFriends','申請する')
    expect(ui(b,'#arcadeFriends .friend-card')).to_have_count(1)
    push(a,'#arcadeFriends','一覧を更新')
    push(a,'#arcadeFriends','承認')
    tap(a,'.lr-compare summary')
    expect(ui(a,'.lr-versus tbody tr')).to_have_count(3)
    expect(ui(a,'.lr-versus .lr-ahead')).to_have_text('232点')
    expect(ui(a,'#arcadeFriends .lr-title')).to_have_text('180マスター')
    expect(ui(a,'#arcadeFriends .lr-avatar svg')).to_have_count(1)
    ui(a,'.lr-versus').scroll_into_view_if_needed()
    check(t,a,'duo-390')
    print('PASS double consent, game records and original equipment')
    board(a)
    expect(ui(a,'.lr-records .sb-row')).to_have_count(1)
    tap(a,'.lr-records .lr-check')
    expect(ui(a,'.lr-records .sb-row')).to_have_count(2)
    expect(ui(a,'.lr-records .sb-needed')).to_have_text('次の記録を抜く目標　233点')
    for period in ['week','month','season','past','last','all']:
        ui(a,'.lr-pick select').last.select_option(period)
        settled(a)
        expect(ui(a,'.lr-records .sb-row')).to_have_count(0 if period in ['past','last'] else 2)
    ui(a,'.lr-pick select').first.select_option('chess')
    settled(a)
    expect(ui(a,'.lr-pick select').last).to_be_disabled()
    ui(a,'.lr-pick select').first.select_option('bowling')
    settled(a)
    for w,h in matrix:
        a.set_viewport_size({'width':w,'height':h})
        ui(a,'.lr-records .sb-summary').scroll_into_view_if_needed()
        check(t,a,'ranking-'+str(w)+'x'+str(h))
    a.set_viewport_size({'width':390,'height':844})
    nav(a,4)
    board(b)
    tap(b,'.lr-records .lr-check')
    expect(ui(b,'.lr-records .sb-row')).to_have_count(2)
    check(t,b,'ranking-pc')
    nav(b,4)
    push(b,'#arcadeFriends','一覧を更新')
    expect(ui(b,'.lr-compare')).to_have_count(1)
    options(b,'off',False)
    expect(ui(b,'.lr-compare')).to_have_count(0)
    push(a,'#arcadeFriends','一覧を更新')
    expect(ui(a,'.lr-compare')).to_have_count(0)
    expect(ui(a,'#arcadeFriends .lr-title')).to_have_count(0)
    a.on('dialog',lambda d:d.accept())
    push(a,'#arcadeFriends','ブロック')
    expect(ui(a,'#arcadeFriends')).to_contain_text('ブロック解除')
    board(b)
    expect(ui(b,'.lr-records .sb-row')).to_have_count(0)
    tap(b,'.lr-records .lr-check')
    expect(ui(b,'.lr-records .sb-row')).to_have_count(1)
    tap(b,'.lr-visibility summary')
    push(b,'.lr-visibility','この作品の公開を停止')
    expect(ui(b,'.lr-records .sb-empty')).to_be_visible()
    previous=me(b)
    b.reload(wait_until='domcontentloaded')
    t.ready(b)
    assert me(b)==previous
    wait_sync(b)
    board(b)
    expect(ui(b,'.lr-records .sb-empty')).to_be_visible()
    assert not any('/api/' in k for k in t.visits)
    print('PASS 15 responsive sizes, 6 periods, privacy, block, withdrawal and restore')
    a.context.close()
    b.context.close()

if __name__=='__main__':
    with local() as t:run(t)
