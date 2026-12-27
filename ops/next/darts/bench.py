"""Rendering cadence during a held keyboard throw in Chromium.
Desktop Linux container, no claims about device performance.
"""
from statistics import median
from check import client,engine,candidate,package,ready,view

def bench(b,a,size,club):
    with client(b,'darts',a,size,reduced=False) as p:
        ready(p)
        if club:
            p.click('#clubButton')
            p.wait_for_selector('#lounge[data-engine]')
            p.click('#flightPlay')
            p.wait_for_function('!paused()')
        p.locator('#stage').focus()
        p.keyboard.down('Space')
        p.wait_for_timeout(120)
        dt=p.evaluate("""()=>new Promise(resolve=>{
          const d=[],initial=performance.now();
          let last;
          function tick(t){
             if(last)d.push(t-last);
             last=t;
             if((t-initial<1650||d.length<8)&&t-initial<8000)requestAnimationFrame(tick);
             else resolve(d);
          }
          requestAnimationFrame(tick);
        })""")
        p.keyboard.up('Space')
        p.wait_for_timeout(600)
        assert len(dt)>1
        data=view(p)
        data.update({'fps':round(len(dt)*1000/sum(dt),1),'dt':round(median(dt),1),
            'p95':round(sorted(dt)[int(len(dt)*.95)],1)})
        return data

with engine() as b:
    base=package('darts',True)
    current=candidate()
    for size in [(1440,900),(390,844)]:
        for label,data,club in [('before',base,False),('legacy+next',current,False),('club',current,True)]:
            print(size[0],label,bench(b,data,size,club),flush=True)
