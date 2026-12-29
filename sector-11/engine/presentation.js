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
