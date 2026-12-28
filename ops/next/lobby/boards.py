"""All 15 boards in a single GP lobby. Use real input, not a synthetic move.
The existing table-room tests supply reversible read-only projection inspectors.
"""
from browser import run,expect,game,selected,tap,snap,validate,draw,SITE,PREFIX
from types import SimpleNamespace
import runpy
import sys

# The standalone suite imports its own browser module by its short name.
old=list(sys.path)
private=sys.modules.pop('browser')
try:
    kit=runpy.run_path(str(SITE.parent/'table-room/browser.py'))
finally:
    sys.modules['browser']=private
    sys.path[:]=old

def observe(t):
    helper=SimpleNamespace(files={})
    sources=['labs/table/view.js','labs/table/studio.js','reversi/game.js',
            'shogi/game.js','next/table-room/session.js']
    for key in sources:helper.files[key]=t.files[PREFIX+key][0].decode()
    for item in kit['IDS']:
        path=kit['route'](item)[len(PREFIX):]+'index.html'
        doc=t.files[PREFIX+path][0].decode()
        helper.files[path]=doc.replace('next/core/start.js','unused-by-html-observer')
    # Use the observer position for the new session.js destination.
    anchor='  const ui=bridge?bridge.ui:lobby('
    session=sources[-1]
    stub='  const ui=lobby('
    assert helper.files[session].count(anchor)==1
    helper.files[session]=helper.files[session].replace(anchor,stub)
    kit['probe'](helper)
    helper.files[session]=helper.files[session].replace(stub,anchor)
    for key in sources:
        body,mime=t.files[PREFIX+key]
        observed=helper.files[key].encode()
        assert len(observed)>len(body),key
        t.files[PREFIX+key]=(observed,mime)
    # Only observations were added. No setup, move selection or network
    # method in the delivered document was changed.

class Frame:
    """Translate local projection coordinates to outer pointer coordinates."""
    def __init__(self,p):
        self.p=p
        self.f=game(p)
        self.qaTouch=p.qaTouch
        self.mouse=self.touchscreen=self
    def click(self,x,y=None):
        if y is None:return self.f.click(x)
        origin=self.p.locator('.gs-viewport iframe').bounding_box()
        point=[x+origin['x'],y+origin['y']]
        (self.p.touchscreen.tap if self.qaTouch else self.p.mouse.click)(*point)
    tap=click
    def __getattr__(self,key):return getattr(self.f,key)

def exercise(t,ids):
    observe(t)
    a=t.create(ids[0],w=1024,h=768)
    b=t.join(390,844)
    crew=[a,b]
    for index,slug in enumerate(ids):
        if index:
            tap(a,'#gsNext')
            selected(a,'table',slug)
            for p in crew:expect(p.locator('iframe')).to_have_count(0)
        t.start(a,crew)
        for p in crew:
            frame=Frame(p)
            kit['wait'](frame,'!m.loading&&m.online')
            assert frame.f.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),slug
        first=next(p for p in crew if kit['room'](Frame(p))['seat']==1)
        kit['enact'](Frame(first),slug,0)
        for p in crew:
            p.wait_for_function('probe.table?.index===1')
            kit['wait'](Frame(p),'m.shown===1')
        if slug in ['reversi','shogi','chess','connect-four','balance-tower','go']:
            second=next(p for p in crew if p!=first)
            kit['enact'](Frame(second),slug,1)
            for p in crew:p.wait_for_function('probe.table?.index===2')
        for p in crew:snap(p,'board-'+slug)
        draw(a,b)
        for p in crew:
            receipt=validate(p,index+1)['receipts'][-1]
            assert receipt['complete'] and receipt['games']==[slug]
        print('PASS',slug,'first',first.viewport_size['width'],'calls',len(t.calls))
    assert len(t.streams)==2
    t.end(a)

if __name__=='__main__':
    with run(sys.argv[1:],gl=True) as t:exercise(t,sys.argv[6:] or kit['IDS'])
