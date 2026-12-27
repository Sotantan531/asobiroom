"""Use the DEV catalog fixture only, block network and never save QA marks."""
from pathlib import Path
import json,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

root=Path(sys.argv[1])
paths=json.loads((root/'news7.json').read_text())['paths']
def route(r):
    u=urlsplit(r.request.url)
    if u.hostname=='localhost' and u.path=='/dev/':
        return r.fulfill(path=root/'grid7.html',content_type='text/html; charset=utf-8')
    if u.hostname=='localhost' and u.path+'?'+u.query in paths.values():
        loaded.append(u.path)
        file=(root/'all-clips' if '/dev-clips/' in u.path else Path('assets/home/previews'))/Path(u.path).name
        return r.fulfill(path=file,content_type='video/webm')
    errors.append(u.path)
    r.abort()

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium')
    for w,h in [(390,844),(320,568),(1440,900)]:
        page=b.new_page(viewport={'width':w,'height':h},has_touch=w<600,service_workers='block',reduced_motion='reduce')
        page.set_default_timeout(10000)
        errors,loaded=[],[]
        page.route('**/*',route)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('http://localhost/dev/')
        assert not loaded
        expect(page.locator('.qa')).to_have_count(47)
        expect(page.locator('.qa-counts')).to_contain_text('未検証 799')
        expect(page.locator('.qa details>button[aria-expanded]')).to_have_count(len(paths))
        page.locator('.dev-cost>summary').click()
        page.locator('[data-dc-size]').select_option('10000')
        page.locator('[data-dc-mode]').select_option('burst')
        expect(page.locator('[data-dc-meters]')).to_contain_text('220,000')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.screenshot(path=root/f'cost-{w}.png')
        page.locator('.dev-cost>summary').click()
        assert not loaded
        for i in paths:
            if w!=390 and i not in ('grand-prix','kanji-travelers','sector-03','bowling','asobi-island'):continue
            row=page.locator('.qa').filter(has=page.locator('[data-id="'+i+'"]'))
            row.locator('details>summary').first.click()
            button=row.locator('button[aria-expanded]')
            if w<600:button.tap()
            else:button.click()
            expect(page.locator('video')).to_have_count(1)
            page.wait_for_function("document.querySelector('video')?.currentTime>0.05")
            assert page.locator('video').evaluate('v=>!v.loop&&v.muted&&v.duration>=3&&v.duration<=6')
            if i=='grand-prix':page.screenshot(path=root/f'gp-portal-{w}.png')
            row.locator('details>summary').first.click()
            expect(page.locator('video')).to_have_count(0)
        assert not errors,errors
        print('PASS',w,'47 rows, 799 checks unmarked, capacity 10k peak, clips tested',len(loaded))
        page.close()
    b.close()
