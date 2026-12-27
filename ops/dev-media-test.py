"""Verify preview playback with local fixture responses only. No external IO."""
from pathlib import Path
from urllib.parse import urlsplit
import json,sys,re,gzip,base64,os
from playwright.sync_api import sync_playwright,expect

root=Path(sys.argv[1])
quiz=os.getenv('DEV_QUIZ')=='1'
html=(root/('home7.html' if quiz else 'home6.html')).read_text()
ids=json.loads((root/('news7.json' if quiz else 'news6.json')).read_text())['ids']
catalog=json.loads(re.search(r'startLibrary\(module.exports, (\[.*?\]), \{',html)[1])
public=[g['id'] for g in catalog if not g['dev']]
entries=[g['id'] for g in catalog if g['dev']]
assert len(public)==18 and set(ids)<=set(entries)
pack=json.loads((root/'features6.mjs').read_text().splitlines()[1][13:-1])
def route(request):
    u=urlsplit(request.request.url)
    if u.hostname!='localhost':return request.abort()
    p=u.path
    if p=='/dev/refresh/dev-quiz.js':
        fetched.append(p)
        if w==320 and fetched.count(p)==1:return request.abort()
        return request.fulfill(path=root/'dev-quiz.js',content_type='text/javascript')
    if p=='/dev/home-library/':return request.fulfill(body=html,content_type='text/html; charset=utf-8')
    if p=='/dev/home-library/popularity':return request.fulfill(json={'periods':{k:{'games':{}} for k in ('today','week','month','all','hours','previous')}})
    if p=='/dev/platform/icon-192.png':return request.fulfill(path='icon-192.png')
    if p.startswith('/dev/platform/features/'):
        fetched.append(p)
        mime,data=pack[p.removeprefix('/dev/platform/features')]
        return request.fulfill(body=gzip.decompress(base64.b64decode(data)),content_type=mime)
    if p.startswith('/dev/platform/dev-clips/') or p.startswith('/dev/platform/assets/home/previews/'):
        fetched.append(p)
        file=(root/('all-clips' if quiz else 'dev-clips') if '/dev-clips/' in p else Path('assets/home/previews'))/Path(p).name
        return request.fulfill(path=file,content_type='video/webm')
    request.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for w,h in [(390,844),(1440,900),(320,568)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=w<600,service_workers='block')
        page.set_default_timeout(10000)
        errors,fetched=[],[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',route)
        page.goto('http://localhost/dev/home-library/')
        page.wait_for_timeout(750)
        assert not fetched,fetched
        assert page.locator('.ap-preview').count()==len(ids)+18
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.screenshot(path=root/f'media-home-{w}.png')
        card=lambda i:page.locator('[data-game-id="'+i+'"]')
        if quiz:
            button=page.locator('[data-dev-quiz]')
            assert button.bounding_box()['y']==page.locator('.ap-prix a').nth(0).bounding_box()['y']
            button.click()
            if w==320:
                expect(button).to_have_text('再読み込み')
                button.tap()
                expect(button).to_have_text('今日の一問')
            deck=page.locator('#devQuiz[open]')
            options=deck.locator('.daily-select')
            expect(options.locator('option')).to_have_count(18)
            practiced=[]
            games={g['href']:g['id'] for g in catalog if not g['dev']}
            seen=set()
            for i in range(18):
                options.select_option(str(i))
                deck.locator('.daily-answers button').first.click()
                expect(deck.locator('.daily-response')).not_to_be_empty()
                links=deck.locator('.daily-links a').evaluate_all('links=>links.map(a=>a.pathname+a.search+a.hash)')
                assert all(link.startswith('/dev/') for link in links)
                game=games[links[-1]]
                seen.add(game)
                guide=urlsplit(links[-2])
                assert guide.path=='/dev/platform/features/guides/'+game+'/'
                mime,data=pack['/guides/'+game+'/index.html']
                article=gzip.decompress(base64.b64decode(data)).decode()
                assert 'id="'+guide.fragment+'"' in article,(game,guide.fragment)
                if len(links)==3:
                    assert 'id="practice"' in article
                    practiced.append(links[0])
                    assert '?lesson=' in links[0] and links[0].endswith('#practice')
                assert deck.evaluate('d=>d.scrollWidth<=d.clientWidth+1'),(w,i)
                if i==6:page.screenshot(path=root/f'quiz-{w}.png')
            assert len(practiced)==5 and seen==set(public)
            deck.get_by_text('閉じる',exact=True).click()
            button.click()
            deck.get_by_text('閉じる',exact=True).click()
            assert fetched.count('/dev/refresh/dev-quiz.js')==(2 if w==320 else 1)
            print('PASS',w,'18 questions + 5 lessons')
            if os.getenv('QUIZ_ONLY'):
                assert not errors,errors
                page.close()
                continue
        if w==320:
            assert page.locator('.ap-prix a').nth(0).bounding_box()['y']==page.locator('.ap-prix a').nth(1).bounding_box()['y']
        for game in (ids if w>320 else ids[:1])+['bowling']:
            button=card(game).locator('.ap-preview')
            if w<600:button.tap()
            else:card(game).locator('.ap-image').hover()
            video=card(game).locator('video.ap-clip')
            expect(video).to_be_visible()
            page.wait_for_function("document.querySelector('.ap-clip')?.currentTime>0.15")
            assert video.evaluate('el=>el.muted && el.duration>=3 && el.duration<=6')
            assert page.locator('video.ap-clip').count()==1
            if game in ids:assert video.evaluate("el=>getComputedStyle(el).objectFit==='contain'")
            if game==ids[0]:page.screenshot(path=root/f'media-clip-{w}.png')
            if w<600:button.tap()
            else:page.mouse.move(1,1)
            expect(video).to_have_count(0)
        for game in public:
            caption=card(game).locator('.ap-caption')
            caption.evaluate('el=>el.click()')
            link=page.locator('dialog[open] .ap-links a').first
            expect(link).to_have_attribute('href','/dev/platform/features/guides/'+game+'/')
            page.locator('dialog[open] [data-lib-close]').evaluate('e=>e.click()')
        page.locator('[data-lib-tab=profile]').first.evaluate('e=>e.click()')
        page.locator('#journeyEntry button').first.click()
        expect(page.locator('#devJourney')).to_be_visible()
        page.keyboard.press('Escape')
        assert not errors,errors
        print('PASS',w,'clips',(len(ids) if w>320 else 1)+1,'guide links',len(public),'deferred profile')
        page.close()
    browser.close()
