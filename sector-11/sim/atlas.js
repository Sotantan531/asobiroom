import { staticWorld } from './space.js';
import { installNavigation } from './navigation.js';

// The compressed index and the code that consumes it are in one module.
// Raw source builds, and browsers without stream decompression, bake the
// same spatial hierarchy and navigation graph in prewarm().
export async function preloadGraph(map,signal,source) {
  if (!source || typeof DecompressionStream==='undefined') return false;
  try {
    const binary=atob(source),packed=new Uint8Array(binary.length);
    for(let j=0;j<binary.length;j++)packed[j]=binary.charCodeAt(j);
    const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data=new Uint8Array(await new Response(stream).arrayBuffer());
    if (signal.aborted) return false;
    const count=data[0]|(data[1]<<8), order=new Uint16Array(count);
    if (!count || (count+1)*2>=data.length) return false;
    for(let j=0;j<count;j++) order[j]=data[2+j*2]|(data[3+j*2]<<8);
    const space=staticWorld(map,order);
    installNavigation(map,space,data.subarray(2+2*count));
    return true;
  } catch {
    // Any incomplete index falls back to deriving the geometry locally.
    return false;
  }
}
