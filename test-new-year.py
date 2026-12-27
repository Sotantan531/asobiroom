"""Run from repository root with Python Playwright and Chromium. No network."""
import os
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or which('chromium'))
    for width in [320, 390, 768, 1366]:
        p = browser.new_page(viewport=dict(width=width,height=850), timezone_id='America/New_York')
        errors, unexpected = [], []
        p.on('pageerror', lambda e: errors.append(str(e)))
        def route(r):
            name = r.request.url.split('?')[0].split('/')[-1]
            if name in ['new-year-jump-tile.webp','otoshidama-gacha-tile.webp']:
                r.fulfill(path=Path('thumbs')/name,content_type='image/webp')
            elif r.request.resource_type == 'image':
                r.fulfill(path='thumbs/new-year-jump-tile.webp',content_type='image/webp')
            else:
                unexpected.append(r.request.url)
                r.abort()
        p.route('**/*', route)
        p.set_content('<base href="https://test.invalid/"><header></header><main></main>')
        p.clock.install(time='2026-12-30T14:59:50Z')
        p.clock.pause_at('2026-12-30T14:59:59Z')
        p.add_style_tag(path='home-play.css')
        p.add_script_tag(path='home-play.js')
        p.evaluate("""() => {
          window.home=createAsobiHome({header:document.querySelector('header'),root:document.querySelector('main'),
          brand:document.createElement('a'),actions:[],theme:document.createElement('select'),
          games:['bowling','new-year-jump','otoshidama-gacha'].map(id=>({id,href:'/'+id+'/',title:id})),
          genre:()=> 'スポーツ', matches:()=>true});
          window.render=t=>home.update(t,{recent:{},favorites:[],totalCounts:{},status:'',period:'all'});
          render('home')
        }""")
        block=p.locator('.ap-holiday')
        assert block.count()==0
        regular=p.locator('.ap-feature').get_attribute('data-id')
        p.clock.fast_forward(1000)
        def check(first):
            assert block.count()==1 and block.is_visible()
            links=block.locator('a')
            assert links.count()==2 and links.first.get_attribute('href')=='/'+first+'/'
            assert block.evaluate('(el)=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth')
            p.wait_for_function("Array.from(document.querySelectorAll('.ap-holiday img')).filter(i=>i.naturalWidth===640).length===2",timeout=3000)
            assert all(a.bounding_box()['height']>=44 for a in links.all())
        check('new-year-jump')
        p.evaluate("render('favorites')")
        assert block.is_hidden()
        p.evaluate("render('home')")
        p.clock.fast_forward(86399999)
        check('new-year-jump')
        p.clock.fast_forward(1)
        check('otoshidama-gacha')
        p.clock.fast_forward(259199999)
        check('otoshidama-gacha')
        p.clock.fast_forward(1)
        assert block.count()==0 and regular==p.locator('.ap-feature').get_attribute('data-id')
        assert not errors and not unexpected, (errors,unexpected)
        print(width,'PASS')
        p.close()
    browser.close()
