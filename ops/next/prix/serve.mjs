// The caller has already required a signed-in DEV session and dispatched
// the daily and room APIs. The remaining requests are private static files.
export async function prixAsset(req,env,path,paths,serve) {
  if(path==='/grand-prix/')path='/grand-prix/index.html';
  if(!['GET','HEAD'].includes(req.method)||!paths.has(path))return null;
  const res=await serve(req,env,{pathname:'/dev/refresh/next/grand-prix'+path});
  const headers=new Headers(res.headers);
  if(path.endsWith('.html')){
    const frame=['/grand-prix/darts-frame.html','/grand-prix/race.html'].includes(path);
    headers.set('X-Frame-Options',frame?'SAMEORIGIN':'DENY');
    headers.set('Content-Security-Policy',[
      "default-src 'self'","script-src 'self'"+(frame?" 'unsafe-inline'":''),
      "style-src 'self' 'unsafe-inline'","worker-src 'self' blob:",
      "img-src 'self' blob: data:","media-src 'self' blob: data:",
      "frame-src 'self'","connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev",
      "frame-ancestors "+(frame?"'self'":"'none'"),"object-src 'none'","base-uri 'self'","form-action 'none'"
    ].join('; '));
    headers.set('Cache-Control','private, no-store');
  }
  return new Response(res.body,{status:res.status,headers});
}
