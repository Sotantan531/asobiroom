// Keep one lifetime for the WebGL objects and in-flight jobs. An image may
// finish decoding after a different request failed or after pagehide.
export function resources(parent) {
  const controller = new AbortController();
  const {signal} = controller;
  const release = [],uploads = new Set();
  const drop = (object, destroy) => {
    try { destroy(object); }
    catch (err) { console.warn('Resource cleanup failed',err); }
  };
  const destroy = object => object.dispose();
  function check() {
    if (signal.aborted) throw signal.reason ?? new DOMException('Cancelled','AbortError');
  }
  function own(object, cleanup=destroy) {
    if (signal.aborted) {
      drop(object,cleanup);
      check();
    }
    if(object.isTexture||object.isMaterial)uploads.add(object);
    release.push(()=>drop(object,cleanup));
    return object;
  }
  // Three creates fresh per-context listener tables on restore. Release
  // the old listeners while their original (now lost) GL is still current,
  // without closing the CPU sources or invalidating game state.
  function watchLoss(canvas,scene,...passes){
    canvas.addEventListener('webglcontextlost',()=>{
      const gpu=new Set([...uploads,...passes]);
      scene.traverse(item=>{
        if(item.geometry)gpu.add(item.geometry);
        if(item.isInstancedMesh)gpu.add(item);
        if(item.material)gpu.add(item.material);
      });
      for(const item of gpu)drop(item,destroy);
    },{signal});
  }
  function dispose() {
    if (signal.aborted) return;
    parent?.removeEventListener('abort',dispose);
    controller.abort();
    uploads.clear();
    while (release.length) release.pop()();
  }
  if (parent?.aborted) dispose();
  else parent?.addEventListener('abort',dispose,{once:true});
  return {signal,check,own,dispose,watchLoss};
}

// Never tie decoding to requestAnimationFrame. It can be suspended while
// opening a different tab. Yield to the browser between expensive batches.
export async function yieldTask() {
  if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
  else await new Promise(resolve=>setTimeout(resolve,0));
}
