// Injected by measure.py into a local test page only. Count precisely the
// renderer's final fullscreen triangles, not arbitrary RAF callbacks, shadow
// passes or keyboard events. Check GPU completion asynchronously so the
// diagnostic cannot trigger the gameplay timer's long-stall handler.
(()=>{
  const data=window.frameStudy={ready:null,play:null,first:null,last:null,results:[],phases:[],tasks:[],buffers:[]};
  const now=()=>performance.now();
  let sent=false,started=0,lastPhase='',lastBuffer='',frames=0;
  data.aborted=[];
  data.reset=()=>{
    data.aborted.push([data.first,frames,data.results.length,now()]);
    generation++;
    sent=false;
    frames=0;
    delete data.submission;
    delete data.finalSubmission;
    data.first=null;
    data.results=[];
  };
  const phase=()=>document.body?.dataset?.phase;
  const glp=WebGL2RenderingContext.prototype;
  const {drawArrays,bindFramebuffer}=glp,targets=new WeakMap();
  let generation=0;
  function fence(gl,done){
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    function poll(){
      const status=gl.clientWaitSync(sync,0,0);
      if(status===gl.TIMEOUT_EXPIRED){setTimeout(poll,9);return;}
      gl.deleteSync(sync);
      if(status===gl.WAIT_FAILED)throw Error("GPU fence failed");
      done(now());
    }
    setTimeout(poll,0);
  }
  const mark=()=>{
    const p=phase();
    if(!p||lastPhase===p)return;
    lastPhase=p;
    const t=now();
    data.phases.push([p,t]);
    if(p==='menu'&&data.ready==null)data.ready=t;
    if(p==='play'&&data.play==null)data.play=t;
  };
  new MutationObserver(mark).observe(document,{subtree:true,attributes:true,attributeFilter:['data-phase']});
  new PerformanceObserver(list=>{
    for(const q of list.getEntries())data.tasks.push([q.startTime,q.duration]);
  }).observe({entryTypes:['longtask']});
  const frameset=window.requestAnimationFrame;
  window.requestAnimationFrame=fn=>frameset(t=>{
    started=now();
    fn(t);
  });
  glp.bindFramebuffer=function(kind,f){
    if(kind!==this.READ_FRAMEBUFFER)targets.set(this,f);
    return bindFramebuffer.call(this,kind,f);
  };
  glp.drawArrays=function(mode,start,count){
    const x=drawArrays.call(this,mode,start,count);
    if(count!==3||targets.get(this)||this.canvas.id!=='world'||sent)return x;
    const p=phase();
    const size=[this.drawingBufferWidth,this.drawingBufferHeight].join('x');
    if(lastBuffer!==size){
      data.buffers.push([now(),p,size]);
      lastBuffer=size;
    }
    if(p==='boot'&&!data.bootSubmission){
      data.bootSubmission=now();
      fence(this,t=>data.firstGpu=t);
    }
    if(p!=='play'||!data.record)return x;
    if(frames++<data.warm)return x;
    const run=generation;
    if(data.submission==null){
      data.submission=now();
      fence(this,t=>{if(generation===run)data.first=t;});
    }
    else {
      const at=now();
      data.results.push([at,at-started,size]);
      if(data.first!==null&&data.results.length>=data.samples&&at-data.submission>=data.minMs){
        data.finalSubmission=at;
        fence(this,t=>{if(generation===run)data.last=t;});
        sent=true;
      }
    }
    return x;
  };
})();
