"""Exercise the packaged client across the loopback-only service binding."""
import argparse
import json
import time
from pathlib import Path
from local import chrome


def test_page(browser, port, width, height, touch=False, dpr=1):
    assert 1024 < port < 65536
    base = f'https://127.0.0.1:{port}'
    ctx = browser.new_context(ignore_https_errors=True, viewport=dict(width=width, height=height),
                              has_touch=touch, device_scale_factor=dpr)
    ctx.add_cookies([dict(name='only-local',value='test',url=base+'/')])
    page = ctx.new_page()
    errors = []
    page.set_default_timeout(180000)
    page.on('pageerror', lambda e: errors.append(str(e)))

    def console(msg):
        if msg.type in ('error', 'warning'):
            print(msg.type, msg.text[:300],msg.location,flush=True)
        if msg.type == 'error':
            errors.append(msg.text[:1200])

    def response(res):
        if not res.url.startswith(base+'/') or res.status >= 400:
            errors.append(f'{res.status} {res.url}')
        if '/api/' in res.url:
            print(res.request.method, res.status, res.url, flush=True)

    page.on('console',console)
    page.on('response',response)
    return page, errors, base+'/dev/sector-11/'


def report(page):
    return page.evaluate("""()=>{
      const nav=performance.getEntriesByType("navigation")[0],resources=performance.getEntriesByType("resource");
      const c=document.querySelector('canvas'), gl=c.getContext('webgl2'), ext=gl?.getExtension('WEBGL_debug_renderer_info');
      const files=[nav,...resources].map(v=>({path:new URL(v.name).pathname,encoded:v.encodedBodySize,
        transfer:v.transferSize,decoded:v.decodedBodySize,end:Math.round(v.responseEnd)}));
      return {
        build:document.querySelector('meta[name="asobiroom-build"]')?.content,
        backend:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
        viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,buffer:[c.width,c.height],
        startup:performance.now(),assetsEnd:Math.max(...files.map(f=>f.end)),
        transfer:files.reduce((a,b)=>a+b.transfer,0),decoded:files.reduce((a,b)=>a+b.decoded,0),
        measuredHeap:performance.memory?.usedJSHeapSize,files,
      };
    }""")


def run(args):
    args.out.mkdir(parents=True,exist_ok=True)
    w,h=[int(x) for x in args.size.split('x')]
    with chrome() as browser:
        page,errors,url=test_page(browser,args.port,w,h,args.touch,args.dpr)
        start=time.monotonic()
        def log(*a):
            print(round(time.monotonic()-start,2),*a,flush=True)
        def capture(name):
            page.screenshot(path=args.out/(name+'.png'))
            log(name,phase())
        def phase():
            return page.get_attribute('body','data-phase')
        def wait(name):
            page.wait_for_function('p=>[p,"failed"].includes(document.body.dataset.phase)',arg=name)
            log('phase',phase())
            assert phase()==name,errors
        def click(key):
            page.locator('#'+key).click(force=True)
        def pause():
            if phase()=='play':
                if args.touch:click('pause')
                else:page.keyboard.press('Escape')
            wait('paused')
        def boot():
            r=page.goto(url,wait_until='domcontentloaded')
            assert r.ok and 'noindex' in r.headers.get('x-robots-tag','')
            wait('menu')
            info=report(page)
            info.update(chrome=browser.version,quality=args.quality)
            (args.out/'start.json').write_text(json.dumps(info,indent=2))
            log({k:v for k,v in info.items() if k!='files'})
            assert len([v for v in info['files'] if v['path'].endswith('.glb')])==17
            assert all(v['path'].startswith('/dev/sector-11/') for v in info['files'])
            capture('menu')
        if args.quality!='auto':
            val=json.dumps({'quality':args.quality})
            page.add_init_script("localStorage.setItem('asobiroom.sector11.settings.v1','"+val+"')")
        if args.skip:
            page.add_init_script("""localStorage.setItem('asobiroom.sector11.archive.v1','{"seen":true}')""")
        try:
            boot()
            if args.menu:return
            click('start')
            wait('intro')
            if args.skip:click('skip')
            else:
                page.wait_for_function("()=>Number(document.getElementById('chapter').style.opacity)>.68")
                capture('intro')
            wait('play')
            capture('walk')
            if not args.touch:
                page.keyboard.down('w')
                page.wait_for_timeout(1800)
                page.keyboard.press('Shift')
                page.wait_for_timeout(850)
                page.keyboard.up('w')
            pause()
            capture('pause')
            click('resume')
            wait('play')
            page.keyboard.down('ArrowRight')
            page.wait_for_timeout(1320)
            page.keyboard.up('ArrowRight')
            capture('turn')
            for _ in range(140):
                p=phase()
                if p=='end':break
                if p=='failed':raise AssertionError(errors)
                if p=='paused':click('resume')
                page.wait_for_timeout(470)
            wait('end')
            capture('end')
            click('retry')
            wait('play')
            capture('retry')
            pause()
            click('abandon')
            click('back')
            wait('menu')
            click('start')
            wait('intro')
            click('skip')
            wait('play')
            pause()
            click('abandon')
            click('back')
            wait('menu')
            client=page.evaluate("""async()=>({
              stats:JSON.parse(localStorage.getItem('asobiroom.sector11.archive.v1')),
              actions:JSON.parse(localStorage.getItem('fixture.log')),
              board:await (await fetch('./api/rank?level=normal&period=all')).json(),
              privacy:document.querySelector('#includeDevName').checked,
            })""")
            log(client)
            assert len(client['actions'])==3
            assert client['stats']['stats']['normal']['attempts']==3
            assert not client['privacy']
            click('leave')
            page.wait_for_url('**/dev/#builds')
            assert 'LOCAL HOME' in page.locator('body').inner_text()
            (args.out/'journey.json').write_text(json.dumps(client,ensure_ascii=False,indent=2))
        finally:
            if errors:log(errors)
            (args.out/'errors.json').write_text(json.dumps(errors,ensure_ascii=False,indent=2))
            if errors:capture('error')
            page.context.close()
        assert not errors,errors


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('out',type=Path)
    p.add_argument('--port',type=int,default=8794)
    p.add_argument('--touch',action='store_true')
    p.add_argument('--skip',action='store_true')
    p.add_argument('--menu',action='store_true')
    p.add_argument('--size',default='844x390')
    p.add_argument('--dpr',type=float,default=1)
    p.add_argument('--quality',default='auto')
    run(p.parse_args())
