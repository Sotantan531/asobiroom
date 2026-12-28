// Each request covers one consecutive strip of the curated shelf. Filters
// and the cover carousel share in-flight requests, including on slow links.
export function thumbnails() {
  const pending=new WeakMap(),batches=new Map();
  const saver = navigator.connection?.saveData||['slow-2g','2g'].includes(navigator.connection?.effectiveType);
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const row of entries)if(row.isIntersecting){
      const image=row.target,fn=pending.get(image);
      pending.delete(image);observer.unobserve(image);fn?.();
    }
  },{rootMargin:saver?'32px 0px':'240px 0px'}):null;
  async function request(url){
    if(!batches.has(url)) {
      const task=fetch(url,{cache:'default',credentials:'same-origin',redirect:'error'})
        .then(async response=>{
          if(!response.ok||!response.headers.get('Content-Type')?.startsWith('application/json'))throw Error('Cover');
          return response.json();
        });
      batches.set(url,task);
      task.catch(()=>{if(batches.get(url)===task)batches.delete(url);});
    }
    return batches.get(url);
  }
  return (id,image,src,priority)=>{
    if(!src.startsWith('/dev/refresh/next/hub/covers/')){image.src=src;return;}
    const load=async()=>{
      try {
        const data=await request(src);
        const raw=data?.[id];
        if(typeof raw!=='string'||!raw.startsWith('data:image/webp;base64,')||raw.length>512000)throw Error();
        image.src=raw;
      }catch{
        // Charge no retries while offline. A deliberate return or reconnection
        // loads this cover only if it is still on the shelf.
        if(!navigator.onLine){
          const once=()=>{if(image.isConnected)load();else image.onerror?.();};
          addEventListener('online',once,{once:true});
        } else image.onerror?.();
      }
    };
    const hiddenHero=priority&&matchMedia('(max-height:500px) and (orientation:landscape)').matches;
    if((priority&&!hiddenHero)||!observer)load();
    else {pending.set(image,load);observer.observe(image);}
  };
}
