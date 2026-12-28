// A private Worker with no routes, public URL, D1, or secrets. Decompress
// only a requested file; HEAD never decodes content. The DEV gateway passes
// neither cookies nor credentials. Generated payload stays outside the repo.
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
export const sha = input=>createHash('sha256').update(input).digest('hex');
const mime = {
  txt:'text/plain; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',
  css:'text/css; charset=utf-8',json:'application/json; charset=utf-8',
  html:'text/html; charset=utf-8',svg:'image/svg+xml',mp3:'audio/mpeg',
  webp:'image/webp',png:'image/png',webm:'video/webm',glb:'model/gltf-binary',
  woff2:'font/woff2',wasm:'application/wasm',ogg:'audio/ogg',jpg:'image/jpeg'
};
// Keep public URLs, service routing and the build partition in agreement.
export function worldPath(path) {
  return /^\/?next\/(?:hub|world|grand-prix|lounge|journey|medal-pusher|controls|guides|awards|social|daily|lobby)\//.test(path);
}
export function pack(files,revision) {
  if(!/^[a-f0-9]{40}$/.test(revision)) throw Error('Revision');
  const data = {};
  for(const k of Object.keys(files).sort()) {
    const type=mime[k.split('.').at(-1)];
    if(!type||!/^next\/[\w.-]+(?:\/[\w.-]+)+$/.test(k)||k.includes('..')) throw Error('Invalid path '+k);
    const value=Buffer.from(files[k]);
    if(!value.length) throw Error('Empty asset '+k);
    data['/'+k]=[type,sha(value),gzipSync(value,{level:9}).toString('base64')];
  }
  const source='const build='+JSON.stringify(revision)+';\nconst data='+JSON.stringify(data)+
    ';\nexport default {fetch:'+asset.toString()+'};\n';
  const bytes=gzipSync(source).length;
  if(bytes>2850000)throw Error('Split preview on feature boundaries before deployment');
  return {source,bytes,digest:sha(source),files:Object.keys(data).length};
}

async function asset(req) {
  const url=new URL(req.url);
  const headers={
    'Cache-Control':'private, no-store','X-Preview-Build':build,
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'X-Robots-Tag':'noindex, nofollow, noarchive','X-Frame-Options':'DENY',
    'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
  };
  if(url.origin!=='https://next-assets.invalid' || !Object.hasOwn(data,url.pathname))
    return new Response(null,{status:404,headers});
  if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
  const [type,hash,b64]=data[url.pathname];
  headers['Content-Type']=type;
  if(url.pathname.startsWith('/next/vendor/')||url.pathname.startsWith('/next/hub/covers/'))
    headers['Cache-Control']='private, no-cache, must-revalidate';
  headers.ETag='"'+hash+'"';
  if(req.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers});
  if(req.method==='HEAD')return new Response(null,{headers});
  const packed=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  const plain=new Response(packed).body.pipeThrough(new DecompressionStream('gzip'));
  if(!/^(audio|video)\//.test(type))return new Response(plain,{headers});
  const buffer=await new Response(plain).arrayBuffer();
  const size=buffer.byteLength;
  headers['Accept-Ranges']='bytes';
  const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range')||'');
  if(!range||(!range[1]&&!range[2])) return new Response(buffer,{headers});
  const left=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
  const right=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
  if(left>right||left>=size)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
  headers['Content-Range']='bytes '+left+'-'+right+'/'+size;
  return new Response(buffer.slice(left,right+1),{status:206,headers});
}
