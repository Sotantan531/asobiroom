"""Local, synthetic desk tests. This is neither a handset nor production data."""
from browser import *
def compare(source,features):
    def baseline_ready(p):
        p.wait_for_function("!!document.querySelector('#start').onclick")
    def launch(p):
        p.tap('#start');p.tap('#options button:first-child');p.tap('#spin')
    return benchmark(source,features,slug,baseline_ready,launch)

def gpu(suite):
    src='next/'+slug+'/arena.js'
    marker='renderer.shadowMap.type=T.PCFShadowMap;'
    assert suite.files[src].count(marker)==1
    suite.files[src]=suite.files[src].replace(marker,marker+'window.metrics=()=> [renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.render.calls,renderer.info.render.triangles];')
    with suite.browser() as b:
        with suite.tab(b,'labs/'+slug,SIZES[1],motion=True) as p:
            cdp=p.context.new_cdp_session(p)
            ready(p)
            current=resource(p)
            for i in range(5):
                p.tap('#pennant');field(p)
                if not i:print('on demand',resource(p)['decoded']-current['decoded'],flush=True)
                live=p.evaluate('metrics()')
                p.tap('#waveClose');frame(p)
                dead=p.evaluate('metrics()')
                print('cycle',i+1,'live',live,'hidden',dead[:2],'heap',heap(cdp),flush=True)
                assert live[0]>0 and dead[:2]==[0,0]
            p.tap('#pennant');field(p)
            p.evaluate("document.querySelector('#waveField').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            field(p,'canvas')
            p.tap('#waveStart')
            assert state(p)=='camp'
            print('PASS 5 disposals / lost context to canvas',flush=True)
        suite.files[src]='throw Error("Offline")'
        with suite.tab(b,'labs/'+slug,SIZES[1]) as p:
            ready(p);p.tap('#pennant');field(p,'canvas')
            p.tap('#waveStart');p.tap('#waveTrain');p.tap('#waveDrill2')
            assert state(p)=='growth'
            print('PASS module unavailable / canvas / drill',flush=True)

if __name__=='__main__':
    src,features,*_=sys.argv[1:]
    suite=compare(src,features)
    gpu(suite)
