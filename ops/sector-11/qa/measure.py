"""Performance study of the actual packaged browser game, private fixture only."""
import argparse
import json
import math
from pathlib import Path
import statistics
from threading import Event, Thread
import time

import psutil

from session import chrome, test_page, report


def memory(stop, log):
    # Only count Chromium, including its own GPU and utility subprocesses.
    # PSS counts shared pages fractionally, unlike summed RSS.
    root=psutil.Process()
    while not stop.is_set():
        rss=pss=0
        n=0
        for child in root.children(recursive=True):
            try:
                if 'chrom' not in child.name().lower():
                    continue
                mem=child.memory_full_info()
                rss+=mem.rss
                pss+=getattr(mem,'pss',0)
                n+=1
            except psutil.Error:
                continue
        log.append([time.monotonic(),pss,rss,n])
        stop.wait(.24)


def run(args):
    args.out.mkdir(parents=True,exist_ok=True)
    w,h=map(int,args.size.split('x'))
    with chrome() as browser:
        page,errors,url=test_page(browser,args.port,w,h,args.touch,args.dpr)
        cdp=page.context.new_cdp_session(page)
        log=[]
        finished=Event()
        sampler=Thread(target=memory,args=(finished,log),daemon=True)
        sampler.start()
        opts={'quality':args.quality,'level':'normal'}
        page.add_init_script("localStorage.setItem('asobiroom.sector11.settings.v1',JSON.stringify("+json.dumps(opts)+"));"
            "localStorage.setItem('asobiroom.sector11.archive.v1',JSON.stringify({seen:true}));")
        page.add_init_script(path=Path(__file__).with_name('monitor.js'))
        heaps={}
        start=time.monotonic()
        def heap(key):
            heaps[key]=cdp.send('Runtime.getHeapUsage')
        def wait(expr):
            page.wait_for_function('()=>('+expr+')||document.body.dataset.phase==="failed"',polling=110)
            assert page.get_attribute('body','data-phase')!='failed',errors
        def click(id):
            page.locator('#'+id).click(force=True)
        try:
            r=page.goto(url,wait_until='domcontentloaded')
            assert r.ok
            wait('window.frameStudy.ready>0')
            info=report(page)
            info.pop('startup',None)
            heap('menu')
            print('ready',page.evaluate('frameStudy.ready'),info['backend'],info['buffer'],flush=True)
            click('start')
            wait('document.body.dataset.phase==="intro"')
            click('skip')
            wait('document.body.dataset.phase==="play"')
            # Warm the native audio engine and navigation. The player holds
            # W along the central aisle. No time scaling or simulation hooks.
            page.keyboard.down('w')
            page.evaluate('(opts)=>Object.assign(window.frameStudy,opts)&&0',
                         dict(samples=args.samples,minMs=args.min_ms,warm=args.warm,record=True))
            for attempt in range(3):
                page.wait_for_timeout(args.hold_ms)
                page.keyboard.up('w')
                wait('window.frameStudy.last>0||(!window.frameStudy.finalSubmission&&["caught","paused","end"].includes(document.body.dataset.phase))')
                data=page.evaluate('window.frameStudy')
                if data['last'] or page.get_attribute('body','data-phase')!='paused' or attempt==2:
                    break
                # A long frame can trigger the regular automatic pause. Keep
                # all interruptions, start a fresh interval after resuming.
                page.keyboard.up('w')
                page.evaluate('()=>frameStudy.reset()')
                click('resume')
                wait('document.body.dataset.phase==="play"')
                page.keyboard.down('w')
            heap('play')
            if page.get_attribute('body','data-phase')=='play':
                if args.touch:
                    click('pause')
                else:
                    page.keyboard.press('Escape')
                wait('document.body.dataset.phase==="paused"')
            cdp.send('HeapProfiler.collectGarbage')
            heap('paused_gc')
            info.update(chrome=browser.version,quality=args.quality,heaps=heaps,study=data)
        finally:
            finished.set()
            sampler.join()
            page.context.close()
        info['processes']=[[round((t-start)*1000),p,r,n] for t,p,r,n in log]
        stats={'playFrames':len(data['results']),'firstGpu':data.get('firstGpu'),'menu':data['ready'],
               'maxSampledPss':max((p for _,p,_,_ in log),default=None),
               'maxSampledRss':max((r for _,_,r,_ in log),default=None),
               'encoded':sum(f['encoded'] for f in info['files']),
               'maxTask':max((v for _,v in data['tasks']),default=0)}
        if data['last']:
            at=[data['submission']]+[t for t,_,_ in data['results']]
            dt=sorted(b-a for a,b in zip(at,at[1:]))
            stats.update(seconds=(data['last']-data['first'])/1000,
                         fps=len(dt)*1000/(data['last']-data['first']),
                         submittedFps=len(dt)*1000/(at[-1]-at[0]),
                         medianMs=statistics.median(dt),p95Ms=dt[math.ceil(.95*len(dt))-1],
                         medianCallbackMs=statistics.median(t for _,t,_ in data['results']))
        info.update(stats=stats,errors=errors)
        (args.out/'sample.json').write_text(json.dumps(info,indent=2))
        print(json.dumps(stats),data['phases'],data['buffers'])
        assert not errors,errors
        assert data['last'] and stats['playFrames']>=args.samples


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('out',type=Path)
    p.add_argument('--port',type=int,default=8794)
    p.add_argument('--size',default='1366x768')
    p.add_argument('--quality',choices=['auto','low','medium','high','ultra'],default='auto')
    p.add_argument('--dpr',type=float,default=1)
    p.add_argument('--touch',action='store_true')
    p.add_argument('--hold-ms',type=int,default=3800)
    p.add_argument('--samples',type=int,default=4)
    p.add_argument('--min-ms',type=int,default=6000)
    p.add_argument('--warm',type=int,default=1)
    run(p.parse_args())
