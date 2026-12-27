"""Viewport, rotation, touch stability and hitboxes across 15 sizes."""
from flow import *

def matrix(p,subset=sizes):
    seen=0
    failures=[]
    def rotate(tag):
        nonlocal seen
        for w,h in subset:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_timeout(110)
            step(p)
            if p.locator('#skyStation').is_visible():
                p.eval_on_selector('#skyStation','e=>e.scrollTop=0')
            assert p.evaluate('[innerWidth,innerHeight]')==[w,h]
            try:
                check(p)
            except AssertionError as err:
                failures.append([tag,w,h,err])
                print('FAIL',tag,w,h,err,flush=True)
                snap(p,'matrix-'+tag+'-'+str(w))
            else:
                if w in (320,568,768,1366):snap(p,'matrix-'+tag+'-'+str(w))
            seen+=1
        print('checked',tag,seen,'total, issues',len(failures),flush=True)
    rotate('home')
    click(p,'#skyOptions');rotate('options');click(p,'#skyClose')
    desk(p);rotate('station')
    click(p,'#skyTrip');rotate('branch')
    depart(p,0);step(p,1510);rotate('ask')
    answer(p,False);arrive(p,False);page(p,'yard')
    rotate('yard')
    solve(p)
    depart(p,1);answer(p,False);arrive(p,False)
    page(p,'result');rotate('result')
    click(p,'#skyWatch');scene(p,'film');rotate('movie')
    click(p,'#skyReturn');page(p,'result')
    click(p,'#skyStationHome')
    click(p,'#skySet');page(p,'friends');rotate('album')
    click(p,'#skyCompanion1');page(p,'preview');rotate('buddy')
    click(p,'#skyBack');click(p,'#skyBack');page(p,'home')
    click(p,'#skyJourneys');page(p,'records');rotate('archive')
    click(p,'#skyBack')
    click(p,'#skyNotes');page(p,'library');rotate('review')
    assert not failures,len(failures)
    print('PASS',len(subset),'sizes /',seen,'screen layouts, touch')
if __name__=='__main__':
    subset=[s for s in sizes if str(s[0]) in sys.argv[3:]] or sizes
    with browser(gl='gl' in sys.argv) as b,tab(b,sizes[1]) as p:matrix(p,subset)
