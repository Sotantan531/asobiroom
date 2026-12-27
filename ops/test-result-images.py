"""Local-only Chromium checks for generated result cards. No outgoing HTTP or WS."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
import os, re, struct

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://localhost'
GAMES = dict(re.findall(r"{ id: '(.+?)', title: '.+?', href: '(/[^']+)'",(ROOT/'home-catalog.js').read_text()))
OUT = os.getenv('RESULT_SAMPLES')
FORMATS = {'square':(1080,1080), 'wide':(1200,630), 'tall':(1080,1920)}


def exercise(browser, width):
    mobile = width < 800
    ctx = browser.new_context(viewport=dict(width=width, height=568 if mobile else 900),
                              has_touch=mobile, is_mobile=mobile, service_workers='block',
                              locale='ja-JP', reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(20000)
    expect.set_options(timeout=20000)

    def route(r):
        request = r.request
        if request.url==ORIGIN+'/__result-fixture':
            return r.fulfill(content_type='text/html',body='<meta charset="utf-8"><script src="/asobi-share.js"></script><p id="target"></p>')
        if not request.url.startswith(ORIGIN+'/') or request.method!='GET':
            return r.abort()
        p=(ROOT / urlsplit(request.url).path.lstrip('/')).resolve()
        if p.is_dir():
            p /= 'index.html'
        if not p.is_file() or not p.is_relative_to(ROOT):
            return r.abort()
        return r.fulfill(path=p)

    ctx.route('**/*', route)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    # Observe what was painted and what the user-initiated share sheet receives.
    page.add_init_script("""window.printed=[];window.sent=[];
      const paint=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(value,...args) {
        if([1080,1200].includes(this.canvas.width)) printed.push(String(value));
        return paint.call(this,value,...args)
      };
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>sent.push(s)}});
      Object.defineProperty(navigator,'canShare',{value:data=>!!data.files?.length});
      Object.defineProperty(navigator,'share',{value:async data=>sent.push(data.files?.[0]?.name || data.text)});
    """)
    find=page.locator
    click=page.tap if mobile else page.click
    page.clock.install()
    save='dialog a[download]'
    open_card='.asobi-share-result button[aria-haspopup=dialog]'
    for game in ['crystal-pop','choice-ten','otoshidama-gacha','shogi','new-year-jump']:
        page.goto(ORIGIN+GAMES[game]+'?room=hidden123#sensitive')
        if game=='crystal-pop':
            click('[data-mode=hard]')
            page.clock.fast_forward(92000)
        elif game=='choice-ten':
            click('#start')
            page.clock.fast_forward(125000)
        elif game=='shogi':
            click('#start')
            click('#resign')
            click('#confirmResign')
        elif game=='new-year-jump':
            click('#start')
            page.clock.fast_forward(22000)
            page.clock.fast_forward(3000)
        else:
            click('#open')
        find(open_card).wait_for()
        name=page.evaluate("window.asobiPlayer.get().name")
        if OUT: page.screenshot(path=f'{OUT}/{game}-{width}-before.png')
        page.evaluate('printed=[]')
        click(open_card)
        expect(find(save)).to_be_visible()
        assert not page.evaluate('sent.length')
        assert not page.evaluate('(n)=>printed.includes(n)',name)
        assert page.evaluate('() => !printed.join("").includes("hidden123")')
        if OUT: page.screenshot(path=f'{OUT}/{game}-{width}.png')
        for key,shape in FORMATS.items():
            find('dialog select[aria-label=画像サイズ]').select_option(key)
            expect(find(save)).to_have_attribute('download',f'asobiroom-{game}-{key}.png')
            with page.expect_download() as download:
                click(save)
            data=download.value.path().read_bytes()
            assert data[:4]==b'\x89PNG' and struct.unpack('>II',data[16:24])==shape
            if OUT: (Path(OUT)/f'{game}-{key}.png').write_bytes(data)
        if game=='crystal-pop':
            click('dialog input#name')
            expect(find(save)).to_be_visible()
            assert page.evaluate('(n)=>printed.includes(n)',name)
            page.evaluate('printed=[]')
            click('dialog input#name')
            expect(find(save)).to_be_visible()
            assert not page.evaluate('(n)=>printed.includes(n)',name)
        click('dialog button#copy')
        click('dialog button#share')
        path='/choice-ten/' if game=='choice-ten' else GAMES[game]
        assert page.evaluate('sent')==['https://asobiroom.net'+path,f'asobiroom-{game}-tall.png']
        page.keyboard.press('p')
        expect(find(save)).to_be_visible()
        page.keyboard.press('Escape')
        expect(find(save)).to_have_count(0)
        if game=='crystal-pop':
            click('#retry')
            expect(find(open_card)).not_to_be_visible()
        assert not errors,errors
        print('PASS',game,width,'actual result, formats, explicit sharing, close')
    if mobile:
        # Exercise image loading and poster rendering independently of
        # gameplay. This fixture does not imply a completed round.
        page.goto(ORIGIN+'/__result-fixture')
        for game,path in GAMES.items():
            entry=ROOT / path.lstrip('/')
            if entry.is_dir():
                entry /= 'index.html'
            assert '/asobi-share.js?' in entry.read_text()
            page.evaluate("id=>asobiShare.mount(document.querySelector('#target'),id,['検証用'])",game)
            click(open_card)
            expect(find(save)).to_be_visible()
            expect(find(save)).to_have_attribute('download',f'asobiroom-{game}-square.png')
            click('#close')
        assert not errors,errors
        print('PASS all 18 renderers using isolated fixtures')
    ctx.close()


if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
        exercise(b,320)
        exercise(b,1440)
        b.close()
