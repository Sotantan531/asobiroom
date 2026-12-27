"""Offline comparison of classic game before/after, and WebGL lifecycle."""
from harness import *
from measure import benchmark,resource,heap,ticks
def ready(p):
    p.wait_for_function("!!document.querySelector('#start').onclick")
def launch(p):
    p.tap('#start');p.tap('#options button:first-child');p.tap('#spin')
def stage(p,name='webgl'):
    expect(p.locator('#spireCanvas')).to_have_attribute('data-engine',name,timeout=32000)
    expect(p.locator('#spireCanvas')).to_have_attribute('data-ready','1',timeout=32000)
def gpu(suite):
    file='next/'+slug+'/scene.js'
    marker='renderer.shadowMap.type=T.PCFShadowMap;'
    assert suite.files[file].count(marker)==1
    suite.files[file]=suite.files[file].replace(marker,marker+'window.metrics=()=> [renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.render.calls,renderer.info.render.triangles];')
    with suite.browser() as b:
        with suite.tab(b,path,SIZES[1],motion=True) as p:
            cdp=p.context.new_cdp_session(p)
            ready(p);start=resource(p)
            for i in range(5):
                p.tap('#spire');stage(p);frame(p)
                if not i:print('on demand',resource(p)['decoded']-start['decoded'],'active rAF',ticks(p),flush=True)
                live=p.evaluate('metrics()')
                p.tap('#spireClose');frame(p)
                dead=p.evaluate('metrics()')
                print('cycle',i+1,'live',live,'released',dead[:2],'heap',heap(cdp),flush=True)
                assert live[0]>0 and dead[:2]==[0,0]
            p.tap('#spire');stage(p)
            p.evaluate("document.querySelector('#spireCanvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            stage(p,'canvas')
            p.tap('#spireStart');check(p,'order')
            print('PASS 5 disposals and context loss to Canvas',flush=True)
        suite.files[file]='throw Error("Offline")'
        with suite.tab(b,path,SIZES[1]) as p:
            ready(p);p.tap('#spire');stage(p,'canvas')
            p.tap('#spireStart');p.tap('#spireEnter');check(p,'route')
            p.tap('#spirePick0');p.tap('#spireSpin');check(p,'supply')
            print('PASS module unavailable / canvas / spin',flush=True)
if __name__=='__main__':
    inputs=sys.argv[4:] or ['compare','gpu']
    if 'compare' in inputs:benchmark(src,features,slug,ready,launch)
    if 'gpu' in inputs:gpu(suite)
