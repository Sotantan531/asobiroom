// The portal checks login first and forwards only the range validators.
// A previous pack can still serve an unchanged clip after a phased rollout.
export async function reel(req,env,u,index){
  const deny=status=>new Response(null,{status,headers:{
    'X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'private, no-store',
    'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'
  }});
  if(!['GET','HEAD'].includes(req.method))return deny(405);
  const prefix='/dev/refresh/next/reels';
  if(u.origin!=='https://asobiroom-dev.aza106302.workers.dev'||u.search||u.href!==req.url||
    !u.pathname.startsWith(prefix+'/'))return deny(404);
  const path=u.pathname.slice(prefix.length);
  const match=/^\/([a-z0-9-]+)\.([a-f0-9]{24})\.(webm|mp4)$/.exec(path);
  if(!match||!Object.hasOwn(index,match[1])||index[match[1]][match[3]==='webm'?0:1]!==match[2])return deny(404);
  if(!env.NEXT_CINEMA)return deny(503);
  const headers=new Headers();
  for(const key of ['Range','If-Range','If-None-Match'])if(req.headers.has(key))headers.set(key,req.headers.get(key));
  try{
    const res=await env.NEXT_CINEMA.fetch('https://cinema.invalid'+path,{method:req.method,headers,redirect:'manual'});
    if(res.status===416&&/^bytes \*\/\d+$/.test(res.headers.get('Content-Range')||'')){
      const out=deny(416);
      out.headers.set('Content-Range',res.headers.get('Content-Range'));
      return out;
    }
    if(![200,206,304].includes(res.status)||!res.headers.get('ETag')?.startsWith('"'+match[2])||
      res.headers.get('Content-Type')!=='video/'+match[3]||res.headers.has('Set-Cookie'))return deny(502);
    return new Response(res.body,{status:res.status,headers:res.headers});
  }catch{return deny(503);}
}
