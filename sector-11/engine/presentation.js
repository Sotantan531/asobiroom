// Never advance in-game time while shaders and the first frame of a
// restored context are still in the GPU queue. Poll, never busy-wait.
export async function presented(renderer,signal) {
  const gl=renderer.getContext();
  if(signal.aborted||gl.isContextLost())return false;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return false;
  gl.flush();
  try{
    while(!signal.aborted&&!gl.isContextLost()){
      const ready=gl.clientWaitSync(fence,0,0);
      if(ready!==gl.TIMEOUT_EXPIRED)return ready!==gl.WAIT_FAILED;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return false;
  }finally{
    if(!gl.isContextLost())gl.deleteSync(fence);
  }
}

// Keep at most two uncompleted camera poses in flight. Test completion
// only on animation frames, with a zero timeout. In particular, never call
// finish(), synchronously read pixels, or wait in a loop on the main thread.
export function presenter(renderer) {
  const gl=renderer.getContext(), submitted=[];
  let active=true,pressure=0,missed=0;
  function reset(){
    if(!gl.isContextLost())for(const q of submitted)gl.deleteSync(q);
    submitted.length=0;
    active=true;
    pressure=missed=0;
  }
  function ready(fresh=false,interactive=false,frameMs=0){
    if(gl.isContextLost())return false;
    if(!active)return true;
    // A fresh run waits for the actual opening pose. On a busy touch
    // device, a queue of two old views can add a full frame to a swipe.
    // Try single buffering after a sustained backlog, then recheck.
    // A browser may itself suppress RAF until an old frame retires.
    // Detect that case even on drivers that never return TIMEOUT_EXPIRED.
    if(interactive&&frameMs>50)pressure=16;
    const limit=fresh||interactive&&pressure>0?1:2;
    while(submitted.length>=limit){
      const status=gl.clientWaitSync(submitted[0],0,0);
      if(status===gl.TIMEOUT_EXPIRED){
        if(interactive&&!fresh&&limit===2&&++missed>=2)pressure=16;
        return false;
      }
      if(status===gl.WAIT_FAILED){
        // Keep a playable browser-driven RAF fallback for a driver that
        // exposes WebGL2 but cannot supply usable completion objects.
        reset();
        active=false;
        return !gl.isContextLost();
      }
      gl.deleteSync(submitted.shift());
    }
    missed=0;
    if(pressure>0)pressure--;
    return true;
  }
  function mark(){
    if(!active||gl.isContextLost())return;
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(fence)submitted.push(fence);
    else {reset();active=false;}
    // The browser flushes at the end of the animation callback.
  }
  return {ready,mark,reset};
}
