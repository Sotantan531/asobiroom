// Keep one lifetime for the WebGL objects and in-flight jobs. An image may
// finish decoding after a different request failed or after pagehide.
export function resources(parent) {
  const controller = new AbortController();
  const {signal} = controller;
  const release = [];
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
    release.push(()=>drop(object,cleanup));
    return object;
  }
  function dispose() {
    if (signal.aborted) return;
    parent?.removeEventListener('abort',dispose);
    controller.abort();
    while (release.length) release.pop()();
  }
  if (parent?.aborted) dispose();
  else parent?.addEventListener('abort',dispose,{once:true});
  return {signal,check,own,dispose};
}

// Never tie decoding to requestAnimationFrame. It can be suspended while
// opening a different tab. Yield to the browser between expensive batches.
export async function yieldTask() {
  if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
  else await new Promise(resolve=>setTimeout(resolve,0));
}
