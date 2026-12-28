"""Two private Chromium contexts, lobby and social SQLite DOs on loopback.
The players use the invitation link, with an explicit per-profile opt-in. No
fake result: play a disc, reconnect, agree to a draw and read both histories.
"""
import sys,re
from urllib.parse import urlsplit
from playwright.sync_api import expect
from awards.browser import local,wait_sync,sheet,check,shelf,social,nav,tap
from social.browser import ui,push,friend
from lobby.browser import Group,GP,host,archive,OBSERVER,game,play_reversi,draw,PIN,selected

class FriendsGroup(Group):
    def __init__(self,origin,t):
        self.club=t
        self.api=t.origin
        t.origin=origin
        self.seats=[]
        self.actions=[]
        super().__init__(origin,t.browser,archive(sys.argv[7],sys.argv[1],sys.argv[2]),t.output)
        assert re.fullmatch(r'http://127\.0\.0\.1:[0-9]+',origin)
        assert re.fullmatch(r'http://127\.0\.0\.1:[0-9]+',self.api)
    def serve(self,r):
        req=r.request
        path=urlsplit(req.url).path
        if not req.url.startswith(self.origin+'/'):return super().serve(r)
        if path in [social+part for part in ('player','friends','leaderboard')]:
            assert req.method=='POST' and req.headers['origin']==self.origin
            # Only the test port differs. Never send cookies to a second app.
            response=req.frame.page.context.request.post(self.api+path,
                headers={'Content-Type':'application/json','Origin':self.api},data=req.post_data_buffer,max_redirects=0)
            action=req.post_data_json.get('action')
            self.actions.append((action,response.status))
            if action=='seats':
                assert response.status==200
                self.seats.append(len(response.json()['people']))
            return r.fulfill(status=response.status,content_type='application/json',body=response.body())
        if path in self.club.custom or path.startswith('/dev/platform/features/') or path.startswith('/dev/refresh/next/hub/'):
            return self.club.route(r)
        if path.startswith('/dev/refresh/') and path not in self.files and not path.endswith('/'):
            return self.club.route(r)
        return super().serve(r)
    def guest(self):
        context=self.browser.new_context(locale='ja-JP',viewport={'width':390,'height':844},
            service_workers='block',is_mobile=True,has_touch=True,reduced_motion='reduce')
        context.route('**/*',self.serve)
        allowed=self.origin.replace('http:','ws:')+GP+'rooms/'
        context.route_web_socket(re.compile('^(?!'+re.escape(allowed)+'[0-9]{6}$).*'),lambda ws:ws.close())
        context.add_init_script(OBSERVER)
        return context
    def watch(self,p):
        p.set_default_timeout(24000)
        p.on('pageerror',lambda err:self.errors.append(str(err)))
        p.on('console',lambda msg:self.errors.append(msg.text[:200]) if msg.type=='error' else None)
        p.on('dialog',lambda d:d.accept())
    def player(self,ctx):
        p=ctx.new_page()
        self.watch(p)
        p.goto(self.origin+shelf+'#journey')
        self.club.ready(p)
        wait_sync(p)
        return p

ROOT='#arcadeFriends'
def save(p,matches):
    nav(p,5)
    tap(p,'.lr-options:visible summary')
    box=ui(p,'.lr-options:visible input')
    expect(box).to_have_count(2)
    box.last.set_checked(matches)
    push(p,'.lr-options:visible','共有設定を保存')
    expect(ui(p,'.lr-options:visible p[role=status]')).to_contain_text('設定を保存しました')

def consent(p):
    save(p,True)
    return friend(p)

def refresh(p):
    push(p,ROOT,'一覧を更新')

def timeline(p):
    refresh(p)
    panel=ui(p,'.lr-history')
    tap(p,panel.locator('summary'))
    expect(panel.locator('li')).to_have_count(1)
    expect(panel.locator('li')).to_contain_text('引き分け')
    expect(panel.locator('p').first).to_have_text('0勝　0敗　1分　協力 0回')
    return panel

def wait_archive(p):
    p.wait_for_function("""()=>Object.keys(localStorage).filter(k=>
      k.startsWith('asobiroom.dev.lounge.matches.v1.')&&!k.endsWith('.invite'))
      .some(k=>JSON.parse(localStorage.getItem(k)).results?.length===1)""",timeout=16000)
    return p.evaluate("""()=>{
      const k=Object.keys(localStorage).find(k=>k.startsWith('asobiroom.dev.lounge.matches.v1.')&&!k.endsWith('.invite'));
      return JSON.parse(localStorage.getItem(k)).results;
    }""")

def run(t):
    expect.set_options(timeout=19500)
    a=t.create('reversi')
    p=t.player(a.context)
    q=t.player(t.guest())
    print('PASS both sessions synchronized')
    owner=consent(p)
    assert owner!=consent(q)
    assert not t.seats
    tap(q,ui(q,ROOT+' summary').filter(has_text='受信と公開設定'))
    receipt=ui(q,ROOT+' label').filter(has_text='フレンドの対戦招待とスタンプを受け取る').locator('input')
    assert not receipt.is_checked()
    receipt.check()
    push(q,ROOT,'設定を保存')
    expect(ui(q,ROOT+' > div:not([inert])')).to_be_visible()
    expect(receipt).to_be_checked()
    print('PASS both opt in, room and recipient settings')
    ui(q,ROOT+' input[aria-label="フレンドコード20文字"]').fill(owner)
    push(q,ROOT,'申請する')
    expect(ui(q,ROOT+' .friend-card')).to_have_count(1)
    refresh(p)
    push(p,ROOT,'承認')
    expect(ui(p,'.lr-history')).to_have_count(1)
    print('PASS friend request and acceptance')
    tap(p,ui(p,ROOT+' summary').filter(has_text='対戦に招待'))
    ui(p,ROOT+' input[aria-label*="GP"]').fill(t.code)
    push(p,ROOT,'招待を送る')
    a.wait_for_function("localStorage.getItem('asobiroom.dev.lounge.matches.v1.invite')!==null")
    refresh(q)
    link=ui(q,ROOT+' a').filter(has_text='グランプリを開く')
    expect(link).to_have_attribute('href',GP+'#'+t.code)
    with q.expect_popup() as popup:tap(q,link)
    b=popup.value
    t.watch(b)
    b.qaTouch=True;b.qaOut=t.out
    b.on('websocket',lambda ws:t.streams.append(urlsplit(ws.url).path))
    t.pages.append(b)
    b.fill('#pin',PIN)
    b.locator('#joinRoom').tap()
    expect(b.locator('#netReady')).to_be_visible()
    assert b.evaluate('window.opener===null')
    print('PASS join by private invitation')
    t.start(a,[a,b])
    for page in [a,b]:game(page)
    play_reversi(a)
    # Simulate the expiry of the local 10-minute invite marker after
    # joining. The server still verifies both players' consenting seats.
    b.wait_for_function("sessionStorage.getItem('asobiroom.dev.lounge.matches.v1.invite.seat')!==null")
    b.evaluate("localStorage.removeItem('asobiroom.dev.lounge.matches.v1.invite')")
    b.reload()
    game(b)
    b.wait_for_function('probe.table?.index===1')
    print('PASS opted-in invitation and two private seats, disc and reload',t.seats)
    draw(a,b)
    first,second=wait_archive(a),wait_archive(b)
    assert len(first)==len(second)==1
    assert first[0]['id']==second[0]['id'] and first[0]['game']==second[0]['game']=='reversi'
    assert list(first[0])==['id','game','time','mine','other','outcome']
    assert first[0]['mine']==second[0]['other']
    before=len(t.seats)
    b.reload()
    expect(b.locator('#gsMenu')).to_have_text('結果')
    for page in (p,q):
        timeline(page).scroll_into_view_if_needed()
        check(t.club,page,'history-'+str(page.viewport_size['width']))
        assert len(wait_archive(page))==1
    assert len(t.seats)==before+1,t.seats
    print('PASS matching real result and duplicate event on reconnect',t.seats)
    save(q,False)
    refresh(p)
    expect(ui(p,'.lr-history')).to_have_count(0)
    assert len(wait_archive(p))==1
    assert all(status==200 for _,status in t.actions)
    print('PASS opt-out hides history, original save retained')
    t.end(a)

if __name__=='__main__':
    with local() as club,host(sys.argv[6],sys.argv[1]) as origin:
        pair=FriendsGroup(origin,club)
        try:run(pair)
        except Exception:
            print('actions',pair.actions[-16:],'errors',pair.errors[:4])
            raise
        else:pair.close()
