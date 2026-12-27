from harness import *
plan=itinerary(1)
with suite.browser() as b:
    for size in SIZES[:2]:
        with suite.tab(b,path,size) as p:
            w=size[0]
            p.on('console',lambda msg: print(msg.type,msg.text[:167],flush=True) if msg.type in ['warning','error'] else None)
            p.on('pageerror',lambda err:print('ERROR',err,flush=True))
            def shot(k):
                snapshot(p,out/('tour-'+str(w)+'-'+k+'.png'))
                print(k, p.locator('#spireCanvas').get_attribute('data-engine') if p.locator('#spireCanvas').count() else 'title',flush=True)
                no_overflow(p)
            p.wait_for_timeout(560)
            shot('title')
            p.click('#spire');check(p,'welcome')
            p.wait_for_selector('#spireCanvas[data-ready]')
            shot('welcome')
            p.click('#spireStart');shot('hero')
            p.click('#spireJob1');shot('mage')
            p.click('#spireJob2');shot('rogue')
            p.click('#spireJob0');p.fill('#spireSeed','1');p.click('#spireEnter');check(p,'route')
            shot('route')
            p.click('#spireMap');shot('map')
            p.click('#spireBack')
            seen=set()
            for step in plan['steps'][:22]:
                label=step[0]
                if label not in seen:
                    shot(label);seen.add(label)
                action(p,step)
            print('PASS tour',size,flush=True)
