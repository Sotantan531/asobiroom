"""Offline handheld layout, fallback renderer and old-mode regression checks."""
from browser import *
def play(suite,browser,out,gl):
    with suite.tab(browser,'labs/'+slug,SIZES[1],motion=gl) as p:
        issues=[]
        def check(label):
            for wh in SIZES if gl else SIZES[1:2]:
                w,h=wh
                p.set_viewport_size({'width':w,'height':h})
                frame(p)
                if gl and w in (320,568,1440) or not gl:
                    snapshot(p,Path(out)/(('matrix-' if gl else 'canvas-')+str(w)+'-'+label+'.png'))
                try:
                    no_overflow(p)
                    if label!='title':
                        assert p.evaluate("""()=>{
                          const el=document.getElementById('portWorld'),d=el.getBoundingClientRect();
                          return d.width>=180&&d.height>=105&&document.getElementById('portNext').getBoundingClientRect().bottom<=innerHeight+1
                        }""")
                except Exception as e:
                    issues.append((label,wh,str(e)[:138]))
                    print('ISSUE',issues[-1],flush=True)
            p.set_viewport_size({'width':390,'height':844})
            frame(p)
        def stamp():
            expect(p.locator('#portWorld')).to_have_attribute('data-ready','1',timeout=36000)
            expect(p.locator('#portWorld')).to_have_attribute('data-engine','webgl' if gl else 'canvas')
        expect(p.locator('#coastOpen')).to_be_visible()
        check('title')
        p.tap('#coastOpen')
        stamp()
        check('intro')
        p.tap('#portMute')
        expect(p.locator('#portMute')).to_have_text('消音中')
        p.tap('#portMute')
        p.tap('#portPlus')
        p.locator('#portWorld').press('ArrowLeft')
        p.tap('#portReset')
        p.tap('#portNext')
        for n in range(3):
            p.wait_for_timeout(340)
            p.tap('#action')
            p.tap('#skip')
        p.wait_for_timeout(370)
        p.tap('#action')
        stamp()
        p.tap('[data-pick=star]')
        check('selection')
        p.tap('#portNext')
        stamp()
        check('receipt')
        p.tap('#portNext')
        assert phase(p)=='ready'
        assert len(content(p)['run']['coast']['log'])==1
        p.reload()
        expect(p.locator('#coastResume')).to_contain_text('5歳')
        before=stored(p,key)
        # Simulate a version the client cannot read. Do not override it.
        p.evaluate("k=>localStorage.setItem(k,JSON.stringify({version:999}))",key)
        p.reload();p.tap('#coastOpen')
        expect(p.locator('.portNotice')).to_contain_text('元の記録')
        p.tap('#portNext');p.tap('#action')
        assert json.loads(stored(p,key))=={'version':999}
        assert not issues,issues
        print('PASS',15 if gl else 1,'sizes / motion',gl,'/ settings / keyboard / touch / rotation / chapter / incompatible save',flush=True)

def ordinary(suite,browser,out):
    with suite.tab(browser,'labs/'+slug,SIZES[2]) as p:
        p.tap('#title button[data-panel=settings]')
        p.tap('#content label:has-text("演出を省略")')
        p.tap('#back')
        p.tap('#begin')
        p.tap('#action')
        p.reload()
        expect(p.locator('#resume')).to_be_visible()
        no_overflow(p)
        p.tap('#resume')
        for _ in range(65):
            mode=phase(p)
            if mode=='end':break
            if mode=='choice':p.tap('#options [data-option="0"]')
            elif mode in ('ready','settled'):
                if mode=='settled':p.wait_for_timeout(281)
                p.tap('#action')
            else:raise AssertionError(mode)
        assert phase(p)=='end'
        expect(p.locator('#retry')).to_be_visible()
        expect(p.locator('#portRemember')).to_have_count(0)
        assert json.loads(stored(p,book))['count']==1
        assert json.loads(stored(p,run))['complete']
        assert not stored(p,key)
        assert json.loads(stored(p,nextKey))['n']==1
        p.tap('#retry')
        assert phase(p)=='ready'
        assert not stored(p,key)
        assert len(json.loads(stored(p,run))['history'])==0
        print('PASS 320x568 original slot / resume / 20 real draws / archive / retry',flush=True)

if __name__=='__main__':
    src,features,out=sys.argv[1:]
    suite=fixture(src,features,slug)
    for test in os.getenv('TESTS','layout,fallback,ordinary').split(','):
        with suite.browser(gl=test!='fallback') as b:
            if test=='ordinary':ordinary(suite,b,out)
            else:play(suite,b,out,test!='fallback')
