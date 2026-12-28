"""Authenticated DEV shape on loopback. Ephemeral workerd, no remote assets."""
from pathlib import Path
from urllib.parse import urlsplit
from contextlib import contextmanager
from playwright.sync_api import sync_playwright, expect
import sys, subprocess, argparse, time

ROOT = Path(__file__).resolve().parents[1]
BASE = '/dev/platform/'
SESSION = 'asobiroom.gp.room.session.v1'
KEY = 'asobiroom.grand-prix.v1'
SIZES = [(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768),(320,568),
         (375,667),(390,844),(393,852),(430,932),(568,320),(667,375),(844,390),(852,393),(932,430)]
parser = argparse.ArgumentParser()
parser.add_argument('--images',type=Path)
parser.add_argument('--browser',default='/usr/bin/chromium')
parser.add_argument('--legacy',action='store_true')
parser.add_argument('--early',action='store_true')
parser.add_argument('--gallery',action='store_true')
args = parser.parse_args()

@contextmanager
def workerd():
    p=subprocess.Popen(['node','grand-prix/test-local.mjs'],cwd=ROOT,stdout=subprocess.PIPE,
                       encoding='utf-8')
    try:
        line=p.stdout.readline().strip()
        assert line.startswith('http://127.0.0.1:'),line
        yield line
    finally:
        p.terminate()
        try:p.wait(timeout=12)
        except subprocess.TimeoutExpired:p.kill()

def verified(page):
    return page.evaluate('''()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('width');
      for (const node of document.querySelectorAll("button, summary, .net-seat, .cast-caption, #bar, #running, .score, #netRole")){
        const {x,width}=node.getBoundingClientRect();
        if(!width)continue;
        if(x<-.5 || x+width>innerWidth+.5 || node.scrollWidth>node.clientWidth+2)
          bad.push([node.id||node.textContent.slice(0,16),x,width,node.scrollWidth,node.clientWidth]);
      }
      return bad;
    }''')

def capture(page,name,full=True):
    if args.images:
        page.screenshot(path=args.images/f'net-{name}.png',full_page=full)
    defects=verified(page)
    assert not defects,(name,defects)

def matrix(page,label):
    prior=page.viewport_size
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(95)
        errors=verified(page)
        if errors or w in [1366,768,390,320,568]:capture(page,f'{label}-{w}')
        assert not errors,(label,w,errors)
    page.set_viewport_size(prior)

def flow(browser,origin):
    pages=[]
    errors=[]
    sockets=[]
    def route(req):
        url=req.request.url
        path=(ROOT/urlsplit(url).path.removeprefix(BASE)).resolve()
        if url.startswith(origin+BASE) and path.is_relative_to(ROOT) and req.request.method=='GET':
            if urlsplit(url).path==BASE+'grand-prix/':return req.continue_()
            if path.is_dir():path=path/'index.html'
            if path.is_file():return req.fulfill(path=path)
        errors.append(url)
        req.abort()
    def member(size=(1366,768),number=None,mobile=False,dark=False):
        name='P'+str(len(pages)+1)
        ctx=browser.new_context(viewport=dict(zip(('width','height'),size)),
             has_touch=mobile,is_mobile=mobile,locale='ja-JP',service_workers='block',
             color_scheme='dark' if dark else 'light')
        ctx.route('**/*',route)
        p=ctx.new_page()
        pages.append(p)
        p.set_default_timeout(35000)
        p.on('console',lambda m:errors.append((name,m.text)) if m.type=='error' else None)
        p.on('pageerror',lambda err:errors.append((name,str(err))))
        p.on('websocket',lambda ws:sockets.append(ws.url))
        p.on('dialog',lambda d:d.accept())
        p.add_init_script('''if(window===top){
          window.prizeLog=[];
          document.addEventListener('asobi-grand-prix',e=>window.prizeLog.push(e.detail));
          const Native=window.WebSocket;
          window.WebSocket=class Loopback extends Native{
            constructor(url,...args){
              if(new URL(url).hostname!=="127.0.0.1")throw Error('refusing remote');
              super(url,...args);
            }
            send(text){
              const m=JSON.parse(text);
              if(window.cut===m.type){
                window.cut=null;
                window.cutOccurred=true;
                this.close(1000);
                return;
              }
              super.send(text);
            }
          };
        }''')
        p.goto(origin+BASE+'grand-prix/'+('#'+number if number else ''))
        if not number:
            expect(p.locator('#room-entry')).to_be_visible()
            assert not sockets
            if not args.gallery:matrix(p,'menu')
            p.click('#room-entry')
        expect(p.locator('#pin')).to_be_visible()
        return p

    def enter(p,watch=False):
        if watch:p.check('#watchRoom')
        p.fill('#pin','82565')
        p.click('#joinRoom')
        expect(p.locator('.member[data-self=true]')).to_be_visible()
    def start(p):
        p.click('#netStart')
        f=p.frames[-1]
        expect(f.locator('body')).to_have_attribute('data-phase','aim')
        return f
    def cast(p,id,index=0):
        p.locator('.broadcast').scroll_into_view_if_needed()
        pane=p.locator('.cast-camera')
        expect(pane).to_have_attribute('data-event',id)
        expect(pane).to_have_attribute('data-attempt',str(index))
        expect(pane.locator('canvas')).to_be_visible()
    def pass_turn(p):
        p.click('#netPass')
        expect(p.locator('#netPass')).to_have_count(0)
    def full(p):
        p.click('#watchFull')
        dialog=p.locator('dialog.gp-replay')
        expect(dialog).to_have_attribute('data-phase','done')
        assert '点' in dialog.locator('footer').inner_text()
        dialog.locator('header button').click()
        expect(dialog).to_have_count(0)
    def gallery(a):
        a.fill('#pin','8267')
        a.select_option('#course .count','5')
        a.check('#course .lottery')
        ids=['gunman','crystal-pop','darts','otoshidama-gacha','new-year-jump']
        for i,event in enumerate(ids):
            a.locator('#course .options select').nth(i).select_option(event)
        a.click('#openRoom')
        expect(a.locator('#netReady')).to_be_visible()
        number=a.url.split('#').pop()
        b=member((390,844),number,True)
        observer=member((768,1024),number,True)
        for user in [b,observer]:
            user.fill('#pin','8267')
            if user is observer:user.check('#watchRoom')
            user.click('#joinRoom')
            expect(user.locator('.net-title')).to_be_visible()
        a.click('#netReady')
        b.tap('#netReady')
        a.click('#netOpen')
        for i,id in enumerate(ids):
            if i:a.click('#netNext')
            active,other=(b,a) if i%2 else (a,b)
            active.click('#netStart')
            f=active.frames[-1]
            if id=='gunman':
                expect(f.locator('#arena')).to_have_attribute('data-phase','go')
                active.wait_for_timeout(219)
                active.keyboard.press('Space')
            if id=='crystal-pop':
                expect(f.locator('#board')).to_be_visible()
                for j in range(5):
                    for spin in range(260):
                        if f.evaluate('typeof game!=="undefined" && game && !game.busy'):break
                        active.wait_for_timeout(90)
                    assert spin<259
                    moves=f.evaluate('game.possible()')
                    box=f.locator('#board').bounding_box()
                    for pos in moves:
                        active.touchscreen.tap(box['x']+box['width']*(pos%7+.5)/7,
                                               box['y']+box['height']*(pos//7+.5)/7)
                    active.wait_for_timeout(240)
                    cast(observer,id,j)
                    if j==3:capture(observer,'exchange')
            if id=='darts':
                expect(f.locator('#mode')).to_have_text('COUNT-UP')
                for j in range(3):
                    expect(f.locator('#ammo')).to_have_text('残り'+str(3-j)+'投')
                    active.keyboard.press('Space',delay=370)
                    cast(observer,id,j)
            if id=='new-year-jump':
                expect(f.locator('#jump')).to_be_visible()
                active.wait_for_timeout(7100)
                active.keyboard.press('Space')
            expect(other.locator('#netStart')).to_be_visible()
            if i:expect(observer.locator('#watchSeat')).to_be_visible()
            cast(observer,id,4 if i==1 else 2 if i==2 else 0)
            expect(observer.locator('.cast-caption')).not_to_contain_text('記録なし')
            expect(observer.locator('.cast-camera')).to_have_attribute('data-phase','end')
            capture(observer,'scene-'+str(i))
            if id=='darts':
                full(observer)
                observer.click('#netAuto')
                expect(observer.locator('.cast-message')).to_contain_text('オフ')
                observer.click('#watchPlay')
                cast(observer,id,2)
                observer.click('#netAuto')
            pass_turn(other)
            print('PASS input broadcast',id,flush=True)
        expect(observer.locator('.podium')).to_contain_text('P1 優勝')
        assert observer.evaluate('window.prizeLog[0].recorded')==5
        assert not errors,errors
        a.get_by_text('解散',exact=True).click()
        expect(observer.locator('#roomNumber')).to_be_visible()

    try:
        a=member()
        if args.gallery:return gallery(a)
        matrix(a,'lobby')
        a.fill('#pin','82565')
        a.select_option('#capacity','team')
        a.select_option('#course .count','3')
        slots=a.locator('#course .options select')
        for i,event in enumerate(['bowling','gunman','billiards']):slots.nth(i).select_option(event)
        a.click('#openRoom')
        expect(a.locator('#netReady')).to_be_visible()
        number=a.url.split('#').pop()
        assert len(number)==6 and number.isdigit(),number
        assert '#'+number in a.url and '?' not in a.url
        a.get_by_text('招待URL・QRコード').click()
        expect(a.locator('#room canvas')).to_be_visible()
        b=member((390,844),number,True)
        enter(b)
        c=member((768,1024),number,True,True)
        enter(c)
        d=member((320,568),number,True)
        enter(d)
        e=member((1024,768),number)
        enter(e,True)
        expect(e.locator('#netReady')).to_have_count(0)
        expect(a.locator('.member')).to_have_count(5)
        capture(a,'team')
        capture(d,'team-320')
        e.get_by_text('定型スタンプ').click()
        e.get_by_text('よろしく！').click()
        expect(a.locator('#room [role=status]')).to_contain_text('よろしく！')
        for p in [a,b,c,d]:p.click('#netReady')
        a.click('#netOpen')
        expect(a.locator('#netStart')).to_be_visible()
        expect(e.locator('#netStart')).to_have_count(0)
        print('PASS no passive connections, 4 players and spectator, private QR, stamp and ready',flush=True)
        f=start(a)
        cast(e,'bowling')
        a.evaluate('window.cut="stroke"')
        for i in range(3):
            direction='Right' if '10' in f.locator('#pinCall').text_content() else 'Left'
            f.locator('#gameCanvas').focus()
            for _ in range(7-i*2):a.keyboard.press('Shift+Arrow'+direction)
            a.keyboard.press('Space')
            if i==0:
                a.wait_for_function('window.cutOccurred')
                expect(b.locator('.member[data-self=true]')).to_contain_text('ホスト')
            cast(e,'bowling',i)
            expect(f.locator('#award')).to_be_visible()
            if i==0:
                capture(e,'watch-bowling')
                a.click('#suspendGP')
                expect(a.locator('#netStart')).to_have_text('続きから')
                a.reload()
                f=start(a)
                expect(f.locator('#sportCounter')).to_contain_text('2 / 3')
                continue
            if i==2:
                expect(f.locator('#sportPoints')).to_contain_text('3,600')
                a.evaluate('window.cut="finish"')
            f.click('#proceed')
        a.wait_for_function('window.cutOccurred')
        a.reload()
        expect(b.locator('#netStart')).to_be_visible()
        expect(e.locator('.net-main')).to_contain_text('3,600')
        full(e)
        print('PASS lost stroke, host failover, suspend, release restore, lost score and replay 3600',flush=True)
        for p in [b,c,d]:pass_turn(p)
        expect(b.locator('#netNext')).to_be_visible()
        e.click('[data-swap=P4]')
        expect(d.locator('.consent')).to_be_visible()
        d.get_by_text('交代する',exact=True).click()
        expect(e.locator('.member[data-self=true]')).to_have_attribute('data-seat','P4')
        expect(d.locator('.member[data-self=true]')).to_have_attribute('data-seat','観戦1')
        c.select_option('.next-event select','billiards')
        c.tap('#netVote')
        expect(b.locator('.next-event select')).to_contain_text('1票')
        b.select_option('.next-event select','billiards')
        matrix(b,'interval')
        b.tap('#netNext')
        expect(b.locator('#netStart')).to_be_visible()
        print('PASS mutual exchange, ballot and scheduled event replaced',flush=True)
        if args.early:
            assert not errors,errors
            return
        f=start(b)
        matrix(b,'bar')
        for i in range(3):
            f.tap('#stroke')
            cast(e,'billiards',i)
            expect(f.locator('#award')).to_be_visible()
            if i==0:
                capture(b,'cue-mobile',False)
                e.click('.cast-zoom')
                expect(e.locator('.cast-dialog')).to_be_visible()
                expect(e.locator('.cast-dialog canvas')).to_have_attribute('width','1520')
                e.wait_for_timeout(120)
                capture(e,'cast-large',False)
                e.keyboard.press('Escape')
                expect(e.locator('.cast-dialog')).to_have_count(0)
            f.tap('#proceed')
        expect(c.locator('#netStart')).to_be_visible()
        full(e)
        for p in [c,e,a]:pass_turn(p)
        expect(b.locator('#netNext')).to_be_visible()
        b.select_option('.next-event select','kyudo')
        b.tap('#netNext')
        f=start(c)
        for i in range(4):
            f.tap('#drawGuide')
            expect(f.locator('#shoot')).to_be_enabled()
            c.wait_for_timeout(3100)
            if i==0:capture(c,'arrow-tablet',False)
            f.tap('#shoot')
            cast(e,'kyudo',i)
            expect(f.locator('#award')).to_be_visible()
            f.tap('#proceed')
        expect(e.locator('#netStart')).to_be_visible()
        full(e)
        e.click('#netWithdraw')
        pass_turn(a);pass_turn(b)
        expect(e.locator('.podium')).to_contain_text('チーム A 優勝')
        expect(d.locator('.net-main')).to_contain_text('棄権')
        c.get_by_text('ポイントの推移').click()
        capture(c,'awards-tablet')
        capture(b,'awards-mobile')
        capture(a,'awards')
        for page in pages:
            log=page.evaluate('window.prizeLog')
            assert len(log)==1,log
            event=log[0]
            assert set(event)=={'id','players','local','team','course','retired','completed','spectator','recorded'},event
            assert event['local'] is False and event['completed'] and event['team']
            assert event['players']==4 and event['retired']==1 and event['recorded']==3
            assert event['spectator']==(page==d)
            assert event['course']==['bowling','billiards','kyudo']
            assert len(event['id'])==36
        assert len({p.evaluate('window.prizeLog[0].id') for p in pages})==1
        # The creator reloaded after sending the final bowling command.
        # The proof survives; unshared image pixels never persist.
        expect(a.locator('.live-picture')).to_have_count(0)
        for i,p in enumerate([b,c],1):
            p.locator('.gp-picture summary').click()
            expect(p.locator('.live-picture')).to_have_attribute('aria-pressed','true')
            expect(p.locator('.gp-picture .save')).to_be_visible()
            if args.images:
                with p.expect_download() as dl:
                    p.locator('.gp-picture .save').click()
                dl.value.save_as(args.images/f'net-poster-{i}.png')
            p.locator('.live-picture').click()
            expect(p.locator('.live-picture')).to_have_attribute('aria-pressed','false')
            expect(p.locator('.gp-picture .save')).to_be_visible()
        b.get_by_text('同じメンバーで再戦').tap()
        b.locator('.new-season .tick input').first.uncheck()
        b.get_by_text('再戦の準備へ').tap()
        expect(a.locator('#netReady')).to_be_visible()
        expect(a.locator('.net-title')).to_contain_text('個人戦')
        e.click('#netRole')
        expect(e.locator('#netReady')).to_have_count(0)
        d.click('#netRole')
        expect(d.locator('#netReady')).to_be_visible()
        e.get_by_text('退出',exact=True).click()
        expect(e.locator('#roomNumber')).to_be_visible()
        b.get_by_text('解散',exact=True).tap()
        for p in [a,b,c,d]:
            expect(p.locator('#roomNumber')).to_be_visible()
            assert not p.evaluate('key=>sessionStorage.getItem(key)',SESSION)
        for p in pages:
            assert not p.evaluate('key=>localStorage.getItem(key)',KEY)
        assert not errors,errors
        print('PASS pool and kyudo, observation, withdraw, team finals, individual rematch, seat roles and exit',flush=True)
    except:
        print('FAIL',errors,flush=True)
        for n,p in enumerate(pages):
            try:
                print(n,p.locator('#room').inner_text(timeout=900)[:360],flush=True)
                if args.images:p.screenshot(path=args.images/f'net-diagnose-{n}.png',timeout=2500)
            except Exception:pass
        raise
    finally:
        for p in pages:p.context.close()

with workerd() as origin:
    if args.legacy:
        cmd=[sys.executable,'-uB','ops/gp-browser.py','--darts','--port',str(urlsplit(origin).port)]
        if args.images:cmd.extend(['--screens',str(args.images)])
        subprocess.run(cmd,cwd=ROOT,check=True)
    else:
        with sync_playwright() as pw:
            expect.set_options(timeout=35000)
            browser=pw.chromium.launch(executable_path=args.browser,args=['--disable-webgl'])
            flow(browser,origin)
            browser.close()
