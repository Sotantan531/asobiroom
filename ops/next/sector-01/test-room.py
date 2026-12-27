"""Two independent Chromium contexts connected to a loopback Miniflare room.

Use NODE_PATH pointing at Wrangler's node_modules. Arguments as test-browser.py.
"""
from pathlib import Path
import json,os,re,runpy,subprocess,sys,time
from playwright.sync_api import sync_playwright,expect
os.environ.setdefault('PYTHONDONTWRITEBYTECODE','1')
suite=runpy.run_path(str(Path(__file__).with_name('test-browser.py')))
from offline import ROOT,context,launch
files,assets,shots=[suite[k] for k in ('files','assets','shots')]
native=bool(os.getenv('SECTOR_REAL_GAME'))
if native:
    from offline import bundle
    files,assets=bundle(sys.argv[1],sys.argv[2],'sector-01')
for name in ['start.js','room.js','sheet.js','sheet.css','vault.js']:
    files['next/core/'+name]=(ROOT/'ops/next/core'/name).read_text()
files['next/core/qr.js']=subprocess.check_output(['node','--input-type=module','-e',
    "import {roomQR} from './ops/next/core/qr.mjs';process.stdout.write(roomQR())"],cwd=ROOT,text=True)
file='sector-01/index.html'
assert files[file].count('</head>')==1
files[file]=files[file].replace('</head>','<script data-game="sector-01" src="/dev/refresh/next/core/start.js"></script></head>')
path='/dev/refresh/sector-01/'

def shot(p,title):
    p.screenshot(path=shots/f'sector-01-{title}.png',timeout=90000)
def action(p,role):
    return p.locator('[data-next-modal]').get_by_role('button',name=re.compile(role))
def bounds(p):
    bad=p.evaluate("""()=>{
      const all=[...document.querySelectorAll('.terminal01 button,.terminal01 canvas,.terminal01 span,.status button,.field-relay span,.operating button,.pad,.inventory button')];
      return all.filter(x=>x.getClientRects().length).filter(x=>{
        const r=x.getBoundingClientRect();
        return r.top<-.6||r.left<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6||x.scrollWidth>x.clientWidth+2;
      }).map(x=>[x.className,x.textContent.slice(0,18),x.getBoundingClientRect()]);
    }""")
    assert not bad,bad
def matrix(p):
    sizes=[(1366,768),(1440,900),(1920,1080)]
    for x,y in [(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)]:
        sizes.extend([(x,y),(y,x)])
    for w,h in sizes:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_function("([w,h])=>innerWidth===w&&innerHeight===h",arg=[w,h])
        if w in [320,568,1366]:shot(p,f'{w}-monitor')
        try:bounds(p)
        except Exception:
            print('bounds error',w,h,flush=True)
            raise
    p.set_viewport_size(dict(width=390,height=844))
    print('partner panel 15 sizes',flush=True)

def trial(browser,origin):
    phone=bool(os.getenv('SECTOR_MOBILE_EXPLORER'))
    size=(390,844) if phone else (1024,768)
    host,a,ea=context(browser,files,assets,*size,phone,loopback=origin)
    guest,b,eb=context(browser,files,assets,390,844,True,loopback=origin)
    packets=[]
    def note(data):
        obj=json.loads(data)
        if obj.get('type')=='move':
            packets.append((time.monotonic(),obj['move']['n'],len(data.encode())))
    for p in [a,b]:
        p.on('websocket',lambda ws:ws.on('framesent',note))
    def tap(p,selector):
        return (p.tap if phone or p==b else p.click)(selector,timeout=30000)
    def intro(p,url,invite=False):
        if p.url==url:p.reload(wait_until='domcontentloaded')
        else:p.goto(url,wait_until='domcontentloaded')
        p.wait_for_function("window.AsobiNext?.game==='sector-01'&&!document.querySelector('#to-plant').disabled")
        tap(p,'#to-plant')
        p.locator('[data-start]').wait_for()
        if invite:
            assert p.locator('[name=pair]').input_value()=='link'
            expect(p.locator('[data-start]')).to_have_text('招待を開く')
        else:
            p.select_option('[name=pair]','link')
            p.select_option('[name=operation]','time')
        tap(p,'[data-start]')
    def run(leader):
        action(b,'^準備完了$').tap()
        action(a,'^準備完了$').click()
        expect(action(leader,'開始$')).to_be_enabled(timeout=15000)
        action(leader,'開始$').click()
        if native:
            a.locator('.field-terminal .field-relay').wait_for(timeout=30000)
            a.wait_for_function("!document.querySelector('.overlay')")
        else:a.wait_for_function("!!window.__shift?.g.linked&&!__shift.g.outcome&&!document.querySelector('.overlay')")
        expect(b.locator('[data-release]')).to_be_enabled(timeout=20000)
        assert a.evaluate('AsobiNext.roomActive()') and b.evaluate('AsobiNext.roomActive()')
    def activate(target):
        a.evaluate("name=>{__tele(name);__readRadio()}",target)
        tap(a,'[data-cmd=use]')
        a.evaluate('__step(1);__readRadio()')
    def stamp(fuse,correct=True):
        expect(b.locator('[data-stamp="0"]')).to_be_enabled(timeout=15000)
        d=a.evaluate("({tag:__shift.g.pending?.tag,code:__shift.g.pending?.code})")
        assert d['tag']==fuse,d
        assert b.locator('.terminal-tools canvas').get_attribute('aria-label')=='大きな山が'+str(d['code']+1)+'つ'
        tap(b,'[data-stamp="%s"]'%((d['code']+(0 if correct else 1))%4))
        a.wait_for_function("!__shift.g.pending")
        assert a.evaluate("tag=>!!__shift.g.objects.find(o=>o.tag===tag).done",fuse)==correct
        expect(b.locator('[data-stamp="0"]')).to_be_disabled()
    def result(won):
        for p in [a,b]:
            p.locator('[data-next-modal]').get_by_text('協力結果',exact=True).wait_for(timeout=15000)
            assert p.locator('[data-next-modal]').get_by_text('未達',exact=True).count()==(0 if won else 2)
            assert not p.evaluate('AsobiNext.roomActive()')
    try:
        intro(a,origin+path)
        a.locator('[data-next-modal] input[type=password]').fill('1901')
        a.get_by_text('新しい部屋を作る',exact=False).click()
        a.get_by_text('招待リンクとQRコード',exact=True).click()
        url=a.locator('[data-next-modal] input[readonly]').input_value()
        assert re.search(r'#nr=\d{6}\.monitor$',url)
        intro(b,url,True)
        b.locator('[data-next-modal] input[type=password]').fill('1901')
        action(b,'^番号で参加$').tap()
        run(a)
        print('joined with PIN, real WS',flush=True)
        bounds(a);bounds(b)
        shot(a,'390-field' if phone else 'pc-field');shot(b,'390-monitor')
        if native:
            tap(b,'[data-release]')
            expect(b.locator('[data-release]')).to_contain_text('扉の復帰',timeout=10000)
            b.locator('.chart01 canvas').focus()
            b.keyboard.press('ArrowLeft')
            b.keyboard.press('Enter')
            expect(a.locator('[data-way] b')).to_have_text('案内 E9',timeout=12000)
            a.wait_for_function("document.querySelector('.status time').textContent!=='00:00'")
            shot(a,'real-field')
            tap(a,'[data-cmd=map]')
            expect(b.locator('[data-readout]')).to_contain_text('地図',timeout=11000)
            tap(a,'[data-resume]')
            expect(b.locator('[data-readout]')).not_to_contain_text('地図',timeout=11000)
            if phone:
                a.set_viewport_size(dict(width=844,height=390))
                a.wait_for_function("document.querySelector('.hall').width>document.querySelector('.hall').height")
                a.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
                shot(a,'real-rotate')
            print('live game loop, two seats, door, marker, pause and resume',flush=True)
            deltas=[t for t,n,size in packets if n==1]
            print('sweep count',len(deltas),'over',round(deltas[-1]-deltas[0],2),'s, all commands and sensors',
                  sum(size for t,n,size in packets),'outbound bytes without framing',flush=True)
            assert not ea+eb,(ea,eb)
            return
        tap(b,'[data-release]')
        a.wait_for_function('__shift.g.doors[2].until>4')
        expect(b.locator('[data-pulse="0"]')).to_be_enabled(timeout=5000)
        tap(b,'[data-pulse="0"]')
        a.wait_for_function('__shift.g.availableAt>11')
        b.locator('.chart01 canvas').focus()
        b.keyboard.press('ArrowLeft')
        b.keyboard.press('Enter')
        a.locator('[data-way]').wait_for(timeout=5000)
        expect(a.locator('[data-way] b')).to_have_text('案内 E9')
        if phone:
            for w,h in [(320,568),(568,320),(375,667),(393,852),(430,932),(390,844)]:
                a.set_viewport_size(dict(width=w,height=h))
                bounds(a)
                if w in [320,568,390]:
                    a.evaluate('__step(1,true);__readRadio()')
                    shot(a,f'{w}-marker')
        else:shot(a,'pc-marker')
        tap(a,'[data-cmd=map]')
        expect(b.locator('[data-readout]')).to_contain_text('地図',timeout=5500)
        tap(a,'[data-resume]')
        print('remote door, bell, routing, hold and resume',flush=True)
        activate('A')
        expect(b.locator('[data-stamp="0"]')).to_be_enabled(timeout=12000)
        if os.getenv('SECTOR_MATRIX'):matrix(b)
        shot(b,'390-receiver')
        intro(b,url,True)
        action(b,'この部屋に復帰').tap()
        stamp('A',False)
        assert a.evaluate('__shift.g.wrong')==1
        activate('A');stamp('A')
        print('operator recovery, invalid signal rejected, first fuse accepted',flush=True)
        intro(a,origin+path)
        action(a,'この部屋に復帰').click()
        a.wait_for_function("!!window.__shift?.g.resumed&&!document.querySelector('.overlay')")
        assert a.evaluate("__shift.g.wrong===1&&__shift.g.objects.find(o=>o.tag==='A').done")
        activate('B');stamp('B')
        activate('panel');activate('exit')
        result(True)
        assert a.evaluate("AsobiNext.book().wins===0")
        for p in [a,b]:assert p.evaluate("!!localStorage.getItem('asobiroom.sector.dev.v1.01.lone')")
        print('explorer recovery, joint result, no resumed best',flush=True)
        leader=a if action(a,'同じメンバー').count() else b
        print('room owner after rejoin',1 if leader==a else 2,flush=True)
        action(leader,'同じメンバー').click()
        run(leader)
        activate('B');stamp('B')
        activate('A');stamp('A')
        activate('panel');activate('exit')
        result(True)
        a.wait_for_function("AsobiNext.book().wins===1")
        assert a.evaluate("!!localStorage.getItem('asobiroom.sector.dev.v1.best.pump.time.link')")
        action(leader,'同じメンバー').click()
        run(leader)
        a.evaluate("Object.assign(__shift.g.enemy,__shift.g.player);__step(2)")
        result(False)
        print('new record, next rematch capture, two unsettled marks',flush=True)
        action(leader,'同じメンバー').click()
        run(leader)
        tap(a,'[data-cmd=map]')
        tap(a,'[data-try]');tap(a,'[data-cut]')
        a.locator('.pair .console').wait_for()
        a.wait_for_function("!AsobiNext.roomActive()&&!__shift.g.linked&&__shift.g.resumed")
        assert a.evaluate('__shift.g.time>=0')
        b.wait_for_function("!AsobiNext.roomActive()")
        print('switched to one screen, no external requests',flush=True)
        assert not ea+eb,(ea,eb)
    except Exception:
        for p in [a,b]:
            print('FAIL',ea,eb,p.evaluate("document.body.innerText.slice(-380)"),flush=True)
            shot(p,'error-seat'+('a' if p==a else 'b'))
        raise
    finally:
        guest.close();host.close()

server=subprocess.Popen(['node','ops/next/sector-common/room-sandbox.mjs',path],
        cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
try:
    server.stdin.write(files[file]);server.stdin.close()
    origin=server.stdout.readline().strip()
    assert origin.startswith('http://127.0.0.1:'),origin
    with sync_playwright() as pw:
        browser=launch(pw)
        try:trial(browser,origin)
        finally:browser.close()
finally:
    server.terminate();server.wait(timeout=30)
