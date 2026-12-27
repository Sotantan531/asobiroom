"""Repeat complete journeys without a reload and compare retained GPU/JS resources."""
from flow import *

def journeys(p):
    cdp=p.context.new_cdp_session(p)
    previous=None
    for n in range(4):
        desk(p)
        click(p,'#skyDaily')
        for i in range(5):
            depart(p,1)
            answer(p,elapsed=2000,keyboard=True)
            arrive(p,True,i)
        page(p,'result')
        earned(p,n+1)
        click(p,'#skyWatch');scene(p,'film')
        for i in (0,2,3):p.select_option('#skyScene',str(i))
        click(p,'#skyReturn');page(p,'result')
        click(p,'#skyStationHome');page(p,'home')
        click(p,'#skySet')
        click(p,'#skyCompanion0')
        for _ in range(4):click(p,'#skyNextBuddy')
        click(p,'#skyBack');click(p,'#skyBack');click(p,'#skyBack')
        step(p,300,'home')
        assert not p.locator('dialog[open]').count()
        cdp.send('HeapProfiler.collectGarbage')
        heap=cdp.send('Runtime.getHeapUsage')
        dom=cdp.send('Memory.getDOMCounters')
        info=step(p)['stats']
        data={'i':n+1,'js':heap['usedSize'],'external':heap.get('backingStorageSize'),
              **dom,'stats':info,'journalBytes':len(get(p,key).encode()),'gets':len(p.rail_visits)}
        print(json.dumps(data))
        if n==1:previous=data
        if n==3:
            assert data['gets']==previous['gets']
            assert data['js']<previous['js']+4*1024*1024
            assert dom['jsEventListeners']<=previous['jsEventListeners']+10
            if not info['book']:
                for value in ('textures','geometries'):
                    assert info[value]==previous['stats'][value]
    cdp.detach()
    print('PASS 4 full 5-stop journeys + replay + 5 models; retained resources stable after warm-up')
with browser(gl='gl' in sys.argv) as b,tab(b,sizes[1]) as p:
    journeys(p)
