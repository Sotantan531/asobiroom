"""Loopback-only Chromium/SwiftShader checks on the private refresh bundle.

python ops/dev-display-test.py ../scratch/games4.json ../scratch/features4.mjs
Optional DEV_GAMES, DEV_WIDTHS, DISPLAY_IMAGES. DEV_FAST=1 tests just the eco mode. Never persist the input bundle.
"""
import json
import mimetypes
import os
from pathlib import Path
import runpy
import subprocess
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
ORIGIN='http://localhost'
REFRESH='/dev/refresh/'
FEATURES='/dev/platform/features/'
GAMES='billiards,bowling,gravity-crash,hanger-toss,homerun-impact,kyudo,new-year-jump'
NODE="""
import {patchDisplay} from './ops/dev-display.mjs';
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {strict as assert} from 'node:assert';
const original=Object.freeze(JSON.parse(readFileSync(process.argv[1],'utf8')));
const patched=patchDisplay(original);
assert.throws(()=>patchDisplay(patched));
assert.throws(()=>patchDisplay({...original,'hanger-toss/studio.js':''}));
assert.equal(original['darts/index.html'],patched['darts/index.html']);
for (const [path,text] of Object.entries(patched)) {
  if (path.endsWith('.js') && original[path]!==text) new SourceTextModule(text);
}
process.stdout.write(JSON.stringify(patched));
"""

def exercise(browser,game,width,bundle,assets):
    phone=width<600
    ctx=browser.new_context(viewport={'width':width,'height':844 if phone else 768},
        is_mobile=phone,has_touch=phone,device_scale_factor=2,locale='ja-JP',
        service_workers='block')
    errors=[]
    def route(r):
        req=r.request
        url=urlsplit(req.url)
        if url.hostname=='cdn.jsdelivr.net' and url.path.endswith(('/three.module.js','/cannon-es.js')):
            return r.abort()
        if not req.url.startswith(ORIGIN+'/') or req.method!='GET':
            errors.append('blocked '+url.path)
            return r.abort()
        if url.path.startswith(REFRESH):
            key=url.path[len(REFRESH):]
            if key.endswith('/'): key+='index.html'
            if key in bundle:
                mime=mimetypes.guess_type(key)[0] or 'text/plain'
                return r.fulfill(body=bundle[key],content_type=mime+'; charset=utf-8')
            if Path(key).suffix not in ['.js','.mjs','.html','.css']:
                local=(ROOT/key).resolve()
                if local.is_relative_to(ROOT) and local.is_file():return r.fulfill(path=local)
        if url.path.startswith(FEATURES):
            key=url.path[len(FEATURES):]
            if key in assets:
                mime,data=assets[key]
                return r.fulfill(body=data,content_type=mime)
        errors.append(url.path)
        return r.abort()
    ctx.route('**/*',route)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(30000)
    gamepage=game+'.html' if game in ('kyudo','homerun-impact') else game+'/'
    try:
        page.goto(ORIGIN+REFRESH+gamepage)
        click=page.tap if phone else page.click
        more='asobi-controls [data-panel=more]'
        close='asobi-controls header button[data-action=close]'
        picker=page.locator('asobi-controls .display-choice select')
        if game=='darts':
            click(more)
            assert not picker.count()
            assert page.evaluate('!window.AsobiDisplay')
            return
        page.wait_for_function("window.AsobiDisplay && __displayProbes.length")
        click(more)
        expect(picker).to_have_value('auto')
        def data():
            return page.evaluate('window.__displayProbes.at(-1)')
        def check_buffer():
            page.wait_for_function('''() => {
                const {width,height,ratio}=__displayProbes.at(-1);
                return [...document.querySelectorAll('canvas')].some(c=>
                    Math.abs(c.width-width*ratio)<=1 && Math.abs(c.height-height*ratio)<=1
                    && c.getBoundingClientRect().width>0);
            }''')
        native=data()
        assert native['ratio']==native['original']
        check_buffer()
        eco=None
        cases=[('eco',30),('standard',60),('high',60),('ultra',120),('auto',144),('eco',30)]
        for option,cap in (cases[:1] if os.getenv('DEV_FAST') else cases):
            before=page.evaluate('__displayProbes.length')
            picker.select_option(option)
            frames=page.evaluate('''() => {
                let shown=0;
                for(let i=0;i<144;i++) if(AsobiDisplay.draw(1e6+i*1000/144)) shown++;
                return shown;
            }''')
            assert frames==cap,(option,frames)
            click(close)
            page.wait_for_function('n=>window.__displayProbes.length>n',arg=before)
            after=data()
            if option=='auto':assert after['ratio']==after['original']
            if option=='eco':
                assert after['ratio']<=1
                eco=after
            click(more)
            expect(picker).to_have_value(option)
        if os.environ.get('DISPLAY_IMAGES'):
            page.screenshot(path=Path(os.environ['DISPLAY_IMAGES'])/f'display-{game}-{width}.png')
        click(close)
        page.reload()
        page.wait_for_function('window.__displayProbes?.length')
        click(more)
        expect(picker).to_have_value('eco')
        assert data()['ratio']<=1
        check_buffer()
        print('PASS',game,width,native,eco,flush=True)
    finally:
        if errors:print('errors',game,errors,flush=True)
        ctx.close()
    assert not errors,errors


if __name__=='__main__':
    data=json.loads(subprocess.check_output(['node','--experimental-vm-modules','--input-type=module','-e',NODE,
                    Path(sys.argv[1]).resolve()],cwd=ROOT))
    key='dev-display-client.js'
    # In-memory probe of renderer arguments. No game state or simulation clocks are modified.
    data[key]='window.__displayProbes=[];\n'+data[key].replace('ratio,draw,panel,',
        '''ratio(...args) {
          const value=ratio(...args);
          window.__displayProbes.push({ratio:value,original:args[0],width:args[1],height:args[2]});
          return value;
        },draw,panel,''')
    assets=runpy.run_path(str(ROOT/'ops/dev-results-test.py'))['features'](sys.argv[2])
    failures=[]
    with sync_playwright() as pw:
        expect.set_options(timeout=13000)
        b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
        for game in os.getenv('DEV_GAMES',GAMES+',darts').split(','):
            for w in os.getenv('DEV_WIDTHS','390,1366').split(','):
                try: exercise(b,game,int(w),data,assets)
                except Exception as e:
                    failures.append((game,w))
                    print('FAIL',game,w,str(e)[:500],flush=True)
        b.close()
    if failures: raise SystemExit(str(failures))
