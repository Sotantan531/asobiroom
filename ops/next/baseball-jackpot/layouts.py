"""Fifteen responsive sizes, touch, keyboard, timer, manual pitch and faults."""
from browser import *
from playwright.sync_api import TimeoutError as PlaywrightTimeout

def matrix(suite,b,out):
    with suite.tab(b,'labs/'+slug,SIZES[1]) as p:
        ready(p);bad=[]
        def sizes(label):
            for wh in SIZES:
                w,h=wh
                p.set_viewport_size({'width':w,'height':h});frame(p)
                try:
                    no_overflow(p)
                    if label not in ('title','resume'):
                        assert p.evaluate("""()=>{
                          const r=document.getElementById('waveView').getBoundingClientRect();
                          const foot=document.getElementById('waveFoot').getBoundingClientRect();
                          const scroll=document.getElementById('waveScroll').getBoundingClientRect();
                          return r.width>200&&r.height>135&&foot.bottom<=innerHeight+.8&&scroll.height>99;
                        }""")
                except Exception as ex:
                    bad.append((label,wh,str(ex)[:127]))
                    print('ISSUE',bad[-1],flush=True)
                if w in (320,568,768):
                    snapshot(p,Path(out)/('matrix-'+str(w)+'-'+label+'.png'))
            p.set_viewport_size({'width':390,'height':844});frame(p)
            print('reflow',label,flush=True)
        sizes('title')
        p.tap('#start');p.reload();ready(p)
        expect(p.locator('#resume')).to_be_visible()
        sizes('resume')
        p.tap('#pennant');field(p)
        sizes('intro')
        p.tap('#waveStart')
        sizes('camp')
        for n in range(2):
            p.tap('#waveTrain')
            if not n:sizes('drill')
            p.tap('#waveDrill1');p.tap('#waveNext')
        p.tap('#wavePlay')
        sizes('play')
        p.tap('#waveCall1')
        sizes('receipt')
        p.tap('#waveReview')
        sizes('review')
        assert not bad,bad
        print('PASS 15 sizes / intro / resume / camp / drills / attack / receipt / replay',flush=True)

def manual(suite,b,out,gl=True):
    with suite.tab(b,'labs/'+slug,SIZES[1],motion=True) as p:
        ready(p);guest(p,304264)
        p.tap('#pennant');field(p,'webgl' if gl else 'canvas')
        p.tap('#waveStart')
        for n in range(2):
            p.tap('#waveTrain');p.tap('#waveDrill2');p.tap('#waveNext')
        p.tap('#wavePlay')
        if gl:
            p.keyboard.press('2')
            if state(p)=='live':
                try:
                    p.tap('#waveSkip',timeout=1550)
                    print('early skip tap',flush=True)
                except PlaywrightTimeout:
                    # On a busy software GPU the 1.9 s animation can end
                    # before Playwright issues the tap. Assert the endpoint.
                    print('natural finish while waiting to skip',flush=True)
            expect(p.locator('#waveShell')).to_have_attribute('data-screen','receipt')
            p.tap('#waveNext')
        p.tap('#waveManual')
        p.keyboard.press('1')
        expect(p.locator('#waveSwing')).to_be_visible()
        p.tap('#waveGear')
        p.wait_for_function('AsobiRoom.clock.paused')
        p.wait_for_timeout(1300)
        assert state(p)=='timing'
        p.tap('#waveResume')
        p.wait_for_function('!AsobiRoom.clock.paused')
        p.keyboard.press('Space')
        expect(p.locator('#waveShell')).to_have_attribute('data-screen','receipt')
        a=load(p)['active']['actions'][-1]
        assert a[0]=='pitch' and a[1]==0 and type(a[2])==int
        snapshot(p,Path(out)/('manual-'+str(gl)+'.png'))
        before=load(p)
        p.reload();ready(p);p.tap('#pennant');field(p,'webgl' if gl else 'canvas');p.tap('#waveStart')
        assert load(p)==before
        p.tap('#waveClose')
        p.evaluate("k=>localStorage.setItem(k,JSON.stringify({v:999}))",key)
        p.reload();ready(p);p.tap('#pennant')
        expect(p.locator('#waveNotice')).to_contain_text('保護')
        p.tap('#waveStart')
        assert load(p)=={'v':999}
        print('PASS',gl,'manual timing / pause / keyboard / save / unknown',a,flush=True)
if __name__=='__main__':
    src,features,out=sys.argv[1:]
    suite=fixture(src,features,slug)
    for test in os.getenv('TESTS','sizes,manual,canvas').split(','):
        with suite.browser(gl=test!='canvas') as b:
            if test=='sizes':matrix(suite,b,out)
            else:manual(suite,b,out,test!='canvas')
