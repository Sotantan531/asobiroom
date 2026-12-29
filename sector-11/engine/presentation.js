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
  let active=true;
  function reset(){
    if(!gl.isContextLost())for(const q of submitted)gl.deleteSync(q);
    submitted.length=0;
    active=true;
  }
  function ready(){
    if(gl.isContextLost())return false;
    if(!active||submitted.length<2)return true;
    const status=gl.clientWaitSync(submitted[0],0,0);
    if(status===gl.TIMEOUT_EXPIRED)return false;
    if(status===gl.WAIT_FAILED){
      // Keep a playable browser-driven RAF fallback for a driver that
      // exposes WebGL2 but cannot supply usable completion objects.
      reset();
      active=false;
      return !gl.isContextLost();
    }
    gl.deleteSync(submitted.shift());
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
