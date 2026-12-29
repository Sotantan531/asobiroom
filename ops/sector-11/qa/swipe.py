"""Local Chromium only. Time real touch turns from DOM event to a completed
3D frame, including GPU queueing but not display scanout or touch hardware.
These measurements do not estimate iPhone frame rate or input latency.
"""
import argparse
import json
import math
from pathlib import Path
import statistics
import time

from session import chrome, test_page

INSTRUMENT = """
(()=>{
  const bench=window.swipes={completed:[],moves:0,phases:[],frames:[],queue:0,max:0};
  const now=()=>performance.now();
  let pending=null,last='',view=0,previous=null;
  const phase=()=>document.body?.dataset.phase;
  new MutationObserver(()=>{
    const p=phase();
    if(p&&p!==last)bench.phases.push([p,now()]);
    last=p;
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-phase']});
  window.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch'||phase()!=='play')return;
    const n=now();
    pending={seq:++bench.moves,x:e.clientX,first:pending?.first??n,at:n};
  },true);
  const gl=WebGL2RenderingContext.prototype;
  const {drawArrays,bindFramebuffer,getUniformLocation,uniformMatrix4fv}=gl;
  const targets=new WeakMap(),views=new WeakSet();
  gl.bindFramebuffer=function(kind,f){
    if(kind!==this.READ_FRAMEBUFFER)targets.set(this,f);
    return bindFramebuffer.call(this,kind,f);
  };
  gl.getUniformLocation=function(p,n){
    const loc=getUniformLocation.call(this,p,n);
    if(loc&&n==='viewMatrix')views.add(loc);
    return loc;
  };
  gl.uniformMatrix4fv=function(loc,transpose,m,...rest){
    if(views.has(loc)&&Math.abs(m[15]-1)<.0001&&Math.abs(m[14])>1){
      view=Math.atan2(m[2],m[10]);
    }
    return uniformMatrix4fv.call(this,loc,transpose,m,...rest);
  };
  gl.drawArrays=function(mode,start,n){
    const ret=drawArrays.call(this,mode,start,n);
    if(n!==3||targets.get(this)||this.canvas.id!=='world'||phase()!=='play')return ret;
    const event=pending,at=now();
    pending=null;
    bench.frames.push([at,this.drawingBufferWidth,this.drawingBufferHeight,view]);
    if(!event)return ret;
    event.submitted=at;
    event.yaw=view;
    event.frame=bench.frames.length;
    const fence=this.fenceSync(this.SYNC_GPU_COMMANDS_COMPLETE,0);
    this.flush();
    bench.max=Math.max(bench.max,++bench.queue);
    const poll=()=>{
      const status=this.clientWaitSync(fence,0,0);
      if(status===this.TIMEOUT_EXPIRED){setTimeout(poll,4);return;}
      if(status===this.WAIT_FAILED)throw Error('Touch timing fence failed');
      this.deleteSync(fence);
      event.done=now();
      bench.completed.push(event);
      bench.queue--;
    };
    setTimeout(poll,0);
    return ret;
  };
})();
"""


def run(args):
    with chrome() as browser:
        w,h=844,390
        page,errors,url=test_page(browser,args.port,w,h,True,3)
        page.add_init_script("""
          localStorage.setItem('asobiroom.sector11.settings.v1','{"quality":"auto","level":"normal"}');
          localStorage.setItem('asobiroom.sector11.archive.v1','{"seen":true}');
        """)
        page.add_init_script(INSTRUMENT)
        cdp=page.context.new_cdp_session(page)
        def wait(phase):
            page.wait_for_selector('body[data-phase="'+phase+'"]',state='attached')
        def point(kind,x=0):
            cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=
                [] if kind=='End' else [dict(x=x*w,y=h*.437,id=1)]))
        try:
            assert page.goto(url,wait_until='domcontentloaded').ok
            wait('menu')
            page.tap('#start')
            wait('intro')
            page.tap('#skip')
            wait('play')
            for i in range(3):
                page.wait_for_function('()=>swipes.frames.length>=12||document.body.dataset.phase!=="play"')
                if page.get_attribute('body','data-phase')!='paused':break
                print('interrupted on entry',flush=True)
                page.tap('#resume')
                wait('play')
            assert page.get_attribute('body','data-phase')=='play'
            print('touch',browser.version,page.evaluate('swipes.phases'),flush=True)
            start=time.monotonic()
            point('Start',.58)
            n=0
            while time.monotonic()-start<args.seconds:
                n+=1
                # Keep the altar in sight through a continuous pan.
                point('Move',.58+.116*math.sin(n*.213))
                page.wait_for_timeout(18)
            point('End')
            page.wait_for_function('()=>swipes.queue===0')
            sample=page.evaluate('swipes')
            sample['errors']=errors
            sample['chrome']=browser.version
            sample['eventsSent']=n
            complete=sample['completed']
            sample['summary']={'samples':len(complete),'moves':sample['moves'],
                'peak':sample['max'],'pauses':sum(p=='paused' for p,t in sample['phases'])}
            assert len(complete)>5, sample['summary']
            for key,end,begin in [('submit','submitted','at'),('firstToDone','done','first'),
                    ('lastToDone','done','at'),('gpu','done','submitted')]:
                values=sorted(t[end]-t[begin] for t in complete)
                sample['summary'][key]=[round(statistics.median(values),2),round(values[int(.95*len(values))],2)]
            seconds=(complete[-1]['done']-complete[0]['done'])/1000
            sample['summary']['fps']=round((complete[-1]['frame']-complete[0]['frame'])/seconds,3)
            print(json.dumps(sample['summary']),flush=True)
            args.output.write_text(json.dumps(sample,indent=2))
            assert len(set(round(t['yaw'],3) for t in complete))>=4, 'camera did not turn'
            assert page.get_attribute('body','data-phase')=='play'
            assert not errors,errors
        finally:
            cdp.detach()
            page.context.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--port',type=int,required=True)
    parser.add_argument('--seconds',type=float,default=12)
    run(parser.parse_args())
