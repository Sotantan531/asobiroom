"""Sample actual stage draw submissions with a local renderer, no network."""
from harness import *
from statistics import median
file='next/'+slug+'/scene.js'
marker='    renderer.render(scene,camera);'
assert suite.files[file].count(marker)==1
suite.files[file]=suite.files[file].replace(marker,marker+
    'if(live)(window.traces??=[]).push([performance.now(),canvas.width,canvas.height,tier]);')
with suite.browser() as b:
    with suite.tab(b,path,SIZES[1],motion=True) as p:
        for q in [int(v) for v in sys.argv[4:]] or [0,1]:
            put(p,prefs,json.dumps({'v':1,'quality':q,'pace':0,'cam':0,'calm':0}))
            p.reload();p.tap('#spire')
            expect(p.locator('#spireCanvas')).to_have_attribute('data-ready','1')
            p.wait_for_timeout(4900)
            series=p.evaluate('window.traces||[]')
            def stats(values):
                if len(values)<2:return '-'
                t=[b[0]-a[0] for a,b in zip(values,values[1:])]
                return [len(values),*values[-1][1:],round(median(t),1),
                    round(sorted(t)[int(len(t)*.95)],1),round(1000*len(t)/sum(t),2)]
            print('quality',q,'sample count, width, height, tier, ms50, ms95, stage fps',stats(series),flush=True)
            for tier in sorted(set(x[-1] for x in series)):
                print('tier',tier,stats([x for x in series if x[-1]==tier]),flush=True)
            p.tap('#spireClose')
