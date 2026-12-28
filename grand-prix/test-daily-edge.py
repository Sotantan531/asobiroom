"""Rollover, local-only fallback, partial imports and legacy save guards."""
import argparse,json,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

suite=runpy.run_path(str(Path(__file__).with_name('test-daily-browser.py')))
KEY=suite['KEY']
PENDING=suite['PENDING']
ATTEMPT=suite['ATTEMPT']
DAY='2026-12-30'
parser=argparse.ArgumentParser()
parser.add_argument('preview',type=Path)
parser.add_argument('quiz',type=Path)
parser.add_argument('--images',type=Path)
parser.add_argument('--bundle-pair',type=Path,nargs=2,default=[None,None])
args=parser.parse_args()
args.current_pair=False
args.matrix=False
if args.images:args.images.mkdir(parents=True,exist_ok=True)
files=suite['source'](args.preview,args.quiz,*args.bundle_pair)
if args.bundle_pair[1]:normal=suite['source'](args.preview,args.quiz)
else:normal=files
legacy={'version':1,'badgeStyle':'retained','records':[
    {'day':DAY,'id':'new-year-jump','at':1798599600000,'scores':[0,166]},
    {'day':'2026-12-29','id':'gunman','at':1798513200000,'scores':[2300]}]}

with suite['local_day'](DAY) as origin,sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-webgl'])
    expect.set_options(timeout=35000)
    url=origin+suite['PREFIX']+'#daily'
    def create(data=None,pending=None,base=files):
        t=suite['Trip'](browser,origin,DAY,'bowling',True,base,args)
        t.capture_name='edge'
        t.page.add_init_script("""if(window===top&&!window.name){
          window.name='once';
          localStorage.setItem('profile.keep','セーブ');
          const [key,data,pendingKey,unsent]="""+json.dumps([KEY,data,PENDING,pending])+""";
          if(data!==null)localStorage.setItem(key,data);
          if(unsent!==null)sessionStorage.setItem(pendingKey,unsent);
        }""")
        return t
    def get(t):
        return t.page.evaluate('key=>localStorage.getItem(key)',KEY)
    def ready(t):
        t.page.goto(url)
        expect(t.page.locator('#startDaily')).to_be_enabled()
    def close(t):
        assert t.page.evaluate("localStorage.getItem('profile.keep')")=='セーブ'
        assert not t.errors,t.errors
        t.ctx.close()
    broken='{cannot parse'
    t=create(data=broken)
    ready(t)
    expect(t.page.locator('#practice')).to_be_checked()
    expect(t.page.locator('#practice')).to_be_disabled()
    assert t.page.locator('#dailyEnter').count()==0 and get(t)==broken
    t.snap('damaged')
    t.push('#startDaily')
    t.push('#interrupt')
    expect(t.page.locator('#startDaily')).to_be_enabled()
    assert not t.posts and get(t)==broken
    close(t)
    print('PASS corrupt local history preserved, no board or entry')
    t=create(pending=broken)
    ready(t)
    expect(t.page.locator('#dailyNotice')).to_contain_text('保護')
    expect(t.page.locator('#dailyEnter')).to_be_hidden()
    assert t.page.evaluate('key=>sessionStorage.getItem(key)',PENDING)==broken
    t.page.evaluate("Date.now=()=>Date.parse('2026-12-31T00:00:00+09:00')")
    t.push('#startDaily')
    expect(t.page.locator('.day-outcome')).to_contain_text('日付が変わり')
    expect(t.page.locator('.daily-intro')).to_contain_text('年越しジャンプ')
    assert not t.posts
    close(t)
    print('PASS pending guard, stale start at midnight switched without a request')
    t=create(data=json.dumps(legacy))
    ready(t)
    expect(t.page.locator('#dailyHall')).to_contain_text('年越しジャンプ')
    assert not t.page.locator('.daily-best').count()
    t.push('#dailyEnter')
    expect(t.page.locator('#startDaily')).to_contain_text('公開')
    t.push('#startDaily')
    f=t.page.frames[-1]
    for i in range(3):
        suite['play_sport'](t.page,f,'bowling',i,True)
        if i==0:
            expect(t.page.locator('#dailyRecovery')).to_be_visible()
            t.push('#dailyRecovery button[value=local]')
        expect(f.locator('#award')).to_be_visible()
        f.locator('#proceed').tap()
    expect(t.page.locator('#dailyContent')).to_contain_text('参加バッジ獲得')
    saved=json.loads(get(t))
    assert saved['badgeStyle']==legacy['badgeStyle'] and saved['records'][1:]==legacy['records']
    assert saved['records'][0]['id']=='bowling' and saved['records'][0]['scores']==[3600]
    assert [m['action'] for m in t.posts]==['begin','stroke']
    assert t.page.evaluate('keys=>keys.every(k=>!sessionStorage.getItem(k))',[PENDING,ATTEMPT])
    t.push('#dailyRefresh')
    expect(t.page.locator('#dailyResults')).to_contain_text('0台')
    t.push('#dailyHall summary')
    t.snap('legacy')
    close(t)
    print('PASS switched to local after accepted first roll, no ranking, stale v1 and metadata intact')
    t=create(base=normal)
    # Simulate a failed lazy module only in the unbundled fixture.
    t.ctx.route('**/daily-screen.mjs',lambda r:r.fulfill(status=503,body='test offline'),times=1)
    t.page.goto(origin+suite['PREFIX'])
    t.push('#dailyLink')
    expect(t.page.locator('#dailyContent button')).to_contain_text('読み込みを再試行')
    t.push('#dailyContent button')
    expect(t.page.locator('#startDaily')).to_be_enabled()
    assert not t.posts and not t.page.locator('#dailyLink').is_visible()
    t.errors[:]=[e for e in t.errors if '503' not in e]
    close(t)
    print('PASS retry after failed lazy import via new document')
    browser.close()

# Keep profile, local leaderboard and pending result from a real P27 tab.
# The response to the first submit is dropped only after acceptance.
if args.bundle_pair[1]:
    metrics=runpy.run_path(str(Path(__file__).with_name('test-daily-metrics.py')))
    p27,_=metrics['versions'](args.preview,*args.bundle_pair)
    with sync_playwright() as pw:
        expect.set_options(timeout=35000)
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-webgl'])
        for day,event in [('2026-12-28','otoshidama-gacha'),('2026-12-29','gunman')]:
            with suite['local_day'](day) as origin:
                t=suite['Trip'](browser,origin,day,event,True,p27,args)
                t.capture_name='upgrade-'+event
                p=t.page
                p.goto(origin+suite['PREFIX']+'#daily')
                expect(p.locator('#startDaily')).to_be_enabled()
                assert not p.locator('#dailyQuizOpen').count()
                p.evaluate("localStorage.setItem('profile.keep','セーブ')")
                t.push('#dailyEnter')
                expect(p.locator('#startDaily')).to_contain_text('公開')
                t.push('#startDaily')
                suite['play_simple'](p,p.frames[-1],event,True)
                expect(p.locator('#dailyNotice')).to_contain_text('再送')
                assert t.lost=={'submit'} and len(t.shots('submit'))==1
                pending=p.evaluate('k=>JSON.parse(sessionStorage.getItem(k))',PENDING)
                assert set(pending)=={'day','score','moves','ticket'}
                keys=[KEY,suite['INSTALL']]
                before=p.evaluate('keys=>keys.map(k=>localStorage.getItem(k))',keys)
                assert before[0] and before[1]
                t.files=files
                p.reload()
                expect(p.locator('#dailyQuizOpen')).to_be_visible()
                expect(p.locator('#dailyRetry')).to_be_visible()
                assert len(t.posts)==2
                t.push('#dailyRetry')
                expect(p.locator('#dailyNotice')).to_contain_text('記録を確認しました')
                expect(p.locator('#dailyResults')).to_contain_text('1台')
                expect(p.locator('#dailyResults')).to_contain_text('あなた')
                expect(p.locator('#dailyContent')).to_contain_text('参加バッジ獲得')
                assert len(t.posts)==3 and t.posts[1]==t.posts[2]
                assert not p.evaluate('k=>sessionStorage.getItem(k)',PENDING)
                assert p.evaluate('keys=>keys.map(k=>localStorage.getItem(k))',keys)==before
                t.snap('current')
                close(t)
                print('PASS P27 browser result and retry on new release',day,event)
        browser.close()
