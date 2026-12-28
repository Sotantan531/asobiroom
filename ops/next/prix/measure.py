"""Check the responsive GP cards in the exact delivery bundle. Compare
like-for-like gzip bytes, counting each request, including the document.
All requests, scripts and covers are served from loopback.
"""
from pathlib import Path
import base64,gzip,json,sys,runpy
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[3]
gp=runpy.run_path(str(root/'grand-prix/test-metrics.py'))
page='/dev/platform/grand-prix/'


def data(artifact, prior):
    source=json.loads(Path(prior).read_text().splitlines()[1][12:-1])
    before={'/dev/platform'+k:(gzip.decompress(base64.b64decode(v[1])),v[0]) for k,v in source.items() if not k.startswith('/assets/')}
    after={k:v for k,v in before.items() if not k.startswith(page)}
    with (artifact/'world.mjs').open() as f:
        assert next(f).startswith('const build=')
        row=next(f)
        assert row.startswith('const data=')
        files=json.loads(row[11:-2])
    for k,(mime,sha,body) in files.items():
        if not k.startswith('/next/grand-prix/'):continue
        dest='/dev/platform'+k.removeprefix('/next/grand-prix')
        after[dest]=(gzip.decompress(base64.b64decode(body)),mime)
    assert page+'index.html' in after
    return before, after


def read(browser,port,key,size,dpr,out):
    origin,calls=port
    w,h=size
    ctx=browser.new_context(viewport=dict(width=w,height=h),locale='ja-JP',device_scale_factor=dpr,
        has_touch=w<600,is_mobile=w<600,service_workers='block')
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    calls.clear()
    p.goto(origin+page)
    p.wait_for_selector('#room-entry')
    p.wait_for_function("document.querySelectorAll('#pool img').length>0 && Array.from(document.querySelectorAll('#pool img')).every(i=>i.complete&&i.naturalWidth)")
    p.wait_for_load_state('load')
    sources=p.locator('#pool img').evaluate_all("""images=>images.map(i=>({
      src:new URL(i.currentSrc).pathname,width:i.clientWidth
    }))""")
    if key!='original':
        assert len(sources)==7
    if key=='responsive':
        assert all('/tiles/' in x['src'] for x in sources)
        assert all(int(x['src'].rsplit('-',1)[-1].split('.')[0])>=x['width']*dpr for x in sources),sources
        assert not [path for path,_,_ in calls if 'thumbs/' in path],calls
    row=dict(key=key,width=w,dpr=dpr,requests=len(calls),gzip=sum(r[1] for r in calls),
        raw=sum(r[2] for r in calls),images=len(sources))
    if key=='responsive':
        p.screenshot(path=out/('cards-'+str(w)+'-'+str(dpr)+'.png'),scale='css')
        p.locator('#pool button').first.click()
        selector='.game-guide img'
        expect(p.locator(selector)).to_be_visible()
        p.wait_for_function("document.querySelector('.game-guide img')?.naturalWidth===640")
        assert '/thumbs/' in p.locator(selector).evaluate('e=>e.currentSrc')
    assert not errors,errors
    print(row,flush=True)
    ctx.close()
    return row


if __name__=='__main__':
    out=Path(sys.argv[3])
    out.mkdir(parents=True,exist_ok=True)
    old,new=data(Path(sys.argv[1]),sys.argv[2])
    rows=[]
    with gp['serve'](old) as former,gp['serve'](new) as updated,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=gp['flags'])
        for size,dpr in [((1366,768),1),((390,844),1),((390,844),3),((430,932),3),((720,1024),2)]:
            a=read(browser,former,'original',size,dpr,out)
            b=read(browser,updated,'responsive',size,dpr,out)
            rows.extend([a,b])
            if dpr==1: assert b['gzip']<a['gzip']
        browser.close()
    (out/'loads.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
