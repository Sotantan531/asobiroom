"""Measure CPU-side WebGL texture backing and check two offline context restores."""
import json
import sys
from local import HERE, website, chrome, new_page


def allocated(cdp):
    cdp.send('HeapProfiler.collectGarbage')
    r=cdp.send('Runtime.getHeapUsage')
    return r.get('backingStorageSize',0)


def run(browser, url, size, fallback, handheld):
    page,errors=new_page(browser,w=size,h=360,show=True)
    cdp=page.context.new_cdp_session(page)
    requests=[]
    if fallback:
        page.add_init_script("window.createImageBitmap=undefined")
    page.on('request',lambda r:requests.append(r.url) if '/surfaces/' in r.url else None)
    page.on('console',lambda m:errors.append(m.text) if m.type=='warning' and
            ('INVALID_' in m.text or 'Resource cleanup failed' in m.text) else None)
    page.goto(url+('?handheld' if handheld else ''))
    page.wait_for_function('window.ready')
    page.context.set_offline(True)
    compressed=page.evaluate("""performance.getEntriesByType('resource')
      .filter(r=>r.name.includes('/surfaces/')).reduce((sum,r)=>sum+r.decodedBodySize,0)""")
    initial=page.evaluate('stocktake()')
    before=allocated(cdp)
    digest=page.evaluate('paint()')
    released=page.evaluate('stocktake()')
    after=allocated(cdp)
    print(json.dumps(dict(compact=size<640,handheld=handheld,fallback=fallback,downloaded=compressed,
        decoded=initial['sizes'],retained=released['total'],before=before,after=after,
        backingReduction=before-after,digest=digest)),flush=True)
    assert all(initial['sizes'].values()) and released['total']==0
    assert page.evaluate('paint()')==digest
    for count in range(2):
        rebuilt=page.evaluate('rebuild()')
        assert rebuilt==initial,(rebuilt,initial)
        assert page.evaluate('paint()')==digest
        assert page.evaluate('stocktake()')['total']==0
    count=12 if handheld else 20
    assert len(requests)==len(set(requests))==count,(len(requests),set(requests))
    assert all(('/surfaces/handheld/' in path)==handheld for path in requests)
    if handheld:
        assert initial['sizes']==dict(layers=384*384*8*4,glass=768*768*4,
            bake=160*148*64*4,contact=1024*1024*4,leadlight=512*1792*4)
        assert 0<compressed<2_600_000
    else:
        assert initial['sizes']['bake']==240*222*96*4
    assert page.evaluate('done()')==0
    assert not errors,errors
    page.close()
    print(f'PASS {count} WebPs, two offline restores, all layers and rendered pixels match',flush=True)


if __name__=='__main__':
    with website({'game.js':HERE/'texels.js'}) as url, chrome() as browser:
        for name in sys.argv[1:] or ['compact','full','fallback','handheld','handheld-fallback']:
            run(browser,url,800 if name=='full' else 512,name.endswith('fallback'),name.startswith('handheld'))
