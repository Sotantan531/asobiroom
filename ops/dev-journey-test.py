"""Test the same private home document and packed feature assets against a local isolated social DO."""
import json,base64,gzip,sys,re,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(sys.argv[1])
mode=sys.argv[3] if len(sys.argv)>3 else 'view'
port=int(os.getenv('DEV_SOCIAL_PORT', '8797' if mode=='friends' else '8798'))
if not 1 <= port <= 65535:raise ValueError('Invalid loopback port')
site='127.0.0.1:'+str(port)
url='http://'+site+'/dev/home-library/'
pack=json.loads((root/sys.argv[2]).read_text().splitlines()[1][13:-1])
def serve(r):
    u=urlsplit(r.request.url)
    if u.netloc!=site:return r.abort()
    p=u.path
    if p.startswith('/dev/platform/social/'):return r.continue_()
    if p=='/dev/home-library/':return r.fulfill(path=root/os.getenv('DEV_HOME','home4.html'))
    if p=='/dev/home-library/popularity':return r.fulfill(status=503,body='')
    if p.startswith('/dev/platform/features/'):
        key=p.removeprefix('/dev/platform/features')
        mime,data=pack[key]
        return r.fulfill(content_type=mime,body=gzip.decompress(base64.b64decode(data)))
    r.abort()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    if mode=='friends':
        from playwright.sync_api import expect
        errors=[]
        def join(width,fragment):
            p=b.new_page(viewport={'width':width,'height':844},has_touch=width<600)
            p.route('**/*',serve)
            p.set_default_timeout(6000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(url+fragment)
            p.locator('#devJourney nav button').nth(4).click()
            p.locator('.sync button').click()
            panel=p.locator('#arcadeFriends')
            panel.get_by_text('利用を始める',exact=True).click()
            panel.get_by_text('受信と公開設定',exact=True).click()
            panel.locator('input[type=checkbox]').nth(1).check()
            panel.get_by_text('設定を保存',exact=True).click()
            expect(panel.get_by_text('受信と公開設定',exact=True).locator('..')).not_to_have_attribute('open','')
            return p,panel
        first,a=join(390,'#journey')
        a.get_by_text('自分のコード・招待URL').click()
        code=a.locator('code').first.inner_text()
        a.get_by_text('QRコード',exact=True).click()
        expect(a.locator('canvas')).to_be_visible()
        fragment='#f'+base64.urlsafe_b64encode(bytes.fromhex(code)).decode().rstrip('=')
        assert len('https://asobiroom-dev.aza106302.workers.dev/dev/home-library/'+fragment)<=78
        second,c=join(1440,fragment)
        expect(c.get_by_placeholder('フレンドコード20文字')).to_have_value(code)
        c.get_by_text('申請する',exact=True).click()
        expect(c.get_by_text('申請取消',exact=True)).to_be_attached()
        a.get_by_text('一覧を更新',exact=True).click()
        a.get_by_text('承認',exact=True).click()
        a.get_by_text('対戦に招待・スタンプ',exact=True).click()
        a.get_by_placeholder('GP 6桁・弓道 8文字').fill('012345')
        a.get_by_text('招待を送る',exact=True).click()
        expect(a.get_by_text('対戦に招待・スタンプ').locator('..')).not_to_have_attribute('open','')
        c.get_by_text('一覧を更新',exact=True).click()
        expect(c.get_by_text('グランプリを開く')).to_have_attribute('href','/dev/platform/grand-prix/#012345')
        second.screenshot(path=root/'gp-invite.png')
        for p in [first,second]:
            assert p.locator('#devJourney .scroll').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert not errors,errors
        print('PASS friend profile, QR, invitation code, approval, private GP invite')
        b.close()
        sys.exit()
    for w,h in [(390,844),(1440,900),(320,568),(375,667),(393,852),(430,932),(568,320),(667,375),(844,390),(852,393),(932,430),(1920,1080),(1366,768),(768,1024),(1024,768)]:
        errors=[]
        page=b.new_page(viewport=dict(width=w,height=h),has_touch=min(w,h)<768,service_workers='block')
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda msg:print('error',msg.text[:260]) if msg.type=='error' and 'Failed to load' not in msg.text else None)
        page.on('response',lambda res:print('social',res.status,urlsplit(res.url).path) if '/social/' in res.url else None)
        page.route('**/*',serve)
        page.set_default_timeout(4500)
        page.goto(url)
        page.locator('[data-lib-tab=profile]').first.evaluate('e=>e.click()')
        page.locator('#journeyEntry button').first.click()
        page.locator('#devJourney[open]').wait_for()
        page.wait_for_timeout(200)
        assert page.evaluate("asobiPlayer.achievements().length")>=80
        assert page.locator("#arcadeAchievements li").count()>0
        def clickTab(i):
            tab=page.locator('#devJourney nav button').nth(i)
            if w in (390,1440,320):tab.click()
            else:tab.evaluate('e=>e.click()')
            wid=page.locator('#devJourney .scroll').evaluate('el=>el.scrollWidth-el.clientWidth')
            assert wid<=1,(w,i,wid,page.locator('#devJourney .scroll').evaluate("""e=>Array.from(e.querySelectorAll('*')).filter(k=>k.getBoundingClientRect().right>e.getBoundingClientRect().right+2 && k.getBoundingClientRect().width>0).map(k=>k.outerHTML.slice(0,130)).slice(0,3)"""))
        for i in range(6):clickTab(i)
        clickTab(0)
        if w in (390,1440,320):
            page.screenshot(path=root/f'journey-{w}.png')
            page.locator('.sync button').click()
            page.locator('.sync button',has_text='再同期').wait_for(timeout=10000)
            clickTab(4)
            page.locator('#arcadeFriends').wait_for()
            page.screenshot(path=root/f'friends-{w}.png')
            clickTab(5)
            page.locator('.social-board .sb-consent button').first.wait_for()
            page.screenshot(path=root/f'board-integrated-{w}.png')
            clickTab(2)
            page.screenshot(path=root/f'achieve-{w}.png')
            clickTab(0)
            page.locator('.arcade-backup summary').click()
            page.locator('#arcadeBackupCreate').click()
            page.locator('#arcadeBackupKey').wait_for()
            assert len(page.locator('#arcadeBackupKey').input_value())>10
        page.keyboard.press('Escape')
        assert not page.locator('#devJourney').is_visible()
        assert not errors,errors
        page.close()
        print('PASS',w,h,flush=True)
