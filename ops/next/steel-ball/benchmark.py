"""Identical Chromium inputs. See QA for limitations of software renderer."""
import json
from statistics import median
from check import (sys, candidate, engine, GAME, client, wait, enter, press, launch)


def baseline(final):
    files,routes=final
    files=dict(files)
    original=json.load(open(sys.argv[1]))
    for k,v in original.items():
        if k.startswith('labs/steel-ball/'):files[k]=v
    path='labs/steel-ball/game.js'
    files[path]=files[path].replace('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js','/dev/refresh/next/vendor/three-0.160.1.js')
    files[path]=files[path].replace('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js','/dev/refresh/next/vendor/cannon-es-0.20.0.js')
    return files,routes


def metrics(session):
    raw={row['name']:row['value'] for row in session.send('Performance.getMetrics')['metrics']}
    return {'heapMB':round(raw['JSHeapUsedSize']/1024**2,2),
            'nodes':raw['Nodes'],'listeners':raw['JSEventListeners']}


def resident(p):
    return p.evaluate("""()=>{
      const entries=performance.getEntriesByType('resource');
      return {calls:entries.length,bytes:entries.reduce((n,e)=>n+e.decodedBodySize,0)};
    }""")


def frames(p,button):
    delta=p.evaluate("""async id=>{
      const a=[];
      await new Promise(done=>requestAnimationFrame(done));
      document.getElementById(id).click();
      return new Promise(done=>{
        function next(t){
          a.push(t);
          if(t-a[0]<2030)requestAnimationFrame(next);
          else done(a.slice(1).map((x,i)=>x-a[i]));
        }
        requestAnimationFrame(next);
      });
    }""",button)
    return {'frames':len(delta),'fps':round(1000*len(delta)/sum(delta),2),
            'slowest':round(1000/max(delta),2),'ms':round(median(delta),2),'p95':round(sorted(delta)[int(len(delta)*.95)],2)}


def measure(browser,pkg,flat,workshop,cycles):
    init="""window.addEventListener('DOMContentLoaded',()=>{
      const button=document.getElementById('start');
      if(!button)return;
      const remember=()=>{window.readyAt??=performance.now()};
      if(!button.disabled)remember();
      else new MutationObserver(()=>{if(!button.disabled)remember()}).observe(button,{attributes:true});
    })"""
    with client(browser,GAME,pkg,(390,844),flat=flat,reduced=False,init=init) as p:
        p.on("pageerror",lambda error:print(error.stack))
        probe=p.context.new_cdp_session(p)
        probe.send('Performance.enable')
        wait(p,'#start:enabled')
        p.wait_for_timeout(200)
        data={'title':p.evaluate('window.readyAt'),'entry':resident(p)}
        data['environment']=p.evaluate("""()=>{
          const c=document.querySelector('#desk');
          const gl=c.getContext('webgl2')||c.getContext('webgl');
          const debug=gl?.getExtension('WEBGL_debug_renderer_info');
          return {width:innerWidth,height:innerHeight,ratio:devicePixelRatio,agent:navigator.userAgent,
            renderer:gl?(debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'WebGL'):'2D'};
        }""")
        assert data['environment']['width']==390 and data['environment']['height']==844
        assert (data['environment']['renderer']=='2D')==flat
        if workshop:
            start=p.evaluate('performance.now()')
            enter(p)
            p.wait_for_timeout(30)
            data['toFirstShot']=round(p.evaluate('performance.now()')-start)
            data['opened']=resident(p)
            data.update(frames(p,'smRun'))
            wait(p,'#smResult')
            press(p,'smLeave');press(p,'smLeave')
            probe.send('HeapProfiler.collectGarbage')
            data['firstClose']=metrics(probe)
            if cycles:
                for j in range(10):
                    enter(p)
                    launch(p)
                    press(p,'smLeave');press(p,'smLeave')
                    wait(p,'#smOpen:enabled')
                    if j==3:
                        probe.send('HeapProfiler.collectGarbage')
                        data['fifthClose']=metrics(probe)
                p.wait_for_timeout(400)
        else:
            data.update(frames(p,'watch'))
        probe.send('HeapProfiler.collectGarbage')
        data.update(metrics(probe))

        return data


def main():
    after=candidate()
    before=baseline(after)
    flat=sys.argv[4]!='gl'
    with engine() as browser:
        for i in range(2):
            for label,pkg in [('classic-before',before),('classic-after',after),('workshop',after)]:
                print(i,label,'canvas' if flat else 'webgl',json.dumps(measure(browser,pkg,flat,label=='workshop',flat and not i)))


if __name__=='__main__':
    main()
