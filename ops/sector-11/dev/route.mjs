// Sidecar module for asobiroom-dev. The shared portal calls this function
// strictly AFTER its existing /dev/ session check, alongside yachtPreview.
const host='asobiroom-dev.aza106302.workers.dev';
const prefix='/dev/sector-11/';
const opaque='__Secure-AsobiCathedral';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const allowed=/^\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]*$/;
const csp=[
  "default-src 'none'","script-src 'self'","connect-src 'self'",
  "style-src 'self' 'unsafe-inline'","font-src 'self'",
  "img-src 'self' data: blob:","media-src 'self'","worker-src 'self'",
  "base-uri 'none'","object-src 'none'","frame-ancestors 'self'","form-action 'none'"
].join('; ');

// The common DEV toast would cover the pause control and survive the
// blackout. Offer this page its own announcements. A client that does not
// handle the event keeps the ordinary toast. No other game loads this copy.
function gameTracker(src){
  const start='function toast(a){';
  return src.replace(start,start+
    "if(a.key.startsWith('sector-11:')&&!window.dispatchEvent(new CustomEvent('asobi:cathedral-xp',"+
    "{detail:{key:a.key,xp:a.xp},cancelable:true})))return;");
}
function id(request){
  for(const pair of (request.headers.get('cookie')||'').split(';')){
    const [key,value]=pair.trim().split('=');
    if(key===opaque&&uuid.test(value))return value;
  }
  return null;
}
function secured(){
  return new Headers({
    'Cache-Control':'private, no-store',
    'Content-Security-Policy':csp,
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex, nofollow, noarchive',
    'Cross-Origin-Resource-Policy':'same-origin',
  });
}
export async function cathedralPreview(req,env,u,devTracker){
  const headers=secured(),method=req.method,read=method==='GET'||method==='HEAD';
  const empty=status=>new Response(null,{headers,status});
  if(u.origin!=='https://'+host)return empty(404);
  if(u.pathname===prefix.slice(0,-1)&&read){
    headers.set('location',prefix+u.search);
    return empty(308);
  }
  if(!u.pathname.startsWith(prefix))return empty(404);
  const path=u.pathname.slice(prefix.length-1);
  if(!allowed.test(path)||path.includes('..')||path.startsWith('/.'))return empty(404);
  const post=path==='/api/run'||path==='/api/hide';
  if(post?method!=='POST':!read)return empty(405);
  if(path==='/dev-progress.js'){
    headers.set('Content-Type','text/javascript; charset=utf-8');
    return new Response(method==='HEAD'?null:gameTracker(devTracker),{headers});
  }
  // The child never receives the portal's cookie, secret or session keys.
  // Only a random browser identifier scoped to this one game is forwarded.
  const clean=new Headers(),player=id(req);
  if(post){
    if(!player||req.headers.get('Origin')!==u.origin)return empty(403);
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return empty(415);
    if(Number(req.headers.get('content-length'))>3000)return empty(413);
    clean.set('X-S11-Actor',player);
    clean.set('Content-Type','application/json');
  }
  const asset=read&&path!=='/'&&!path.startsWith('/api/');
  if(asset)for(const key of ['range','if-range','if-none-match','if-modified-since']){
    const value=req.headers.get(key);
    if(value)clean.set(key,key==='if-none-match'&&path.endsWith('.glb')?
      value.replace(/^W\//,''):value);
  }
  const dest=new URL('https://cathedral.invalid'+path);
  if(path==='/api/rank')for(const key of ['period','level']){
    const value=u.searchParams.get(key);
    if(value!==null)dest.searchParams.set(key,value);
  }
  let upstream;
  try{
    upstream=await env.CATHEDRAL_PREVIEW.fetch(dest.href,{
      method,headers:clean,body:post?req.body:undefined,redirect:'manual'
    });
  }catch{return empty(502);}
  const status=upstream.status;
  if(status===416){
    const range=upstream.headers.get('Content-Range');
    if(range)headers.set('Content-Range',range);
    return empty(416);
  }
  if(status!==304&&(status<200||status>=300))return empty([400,403,404,405,409,412,413,422,429].includes(status)?status:502);
  if(asset)headers.set('Cache-Control','private, no-cache, must-revalidate');
  for(const key of ['Content-Type','Content-Range','ETag','Accept-Ranges','Last-Modified','X-Preview-Build']){
    const value=upstream.headers.get(key);
    if(value)headers.set(key,value);
  }
  if(path==='/'&&method==='GET'&&status===200&&!player){
    headers.append('Set-Cookie',opaque+'='+crypto.randomUUID()+
      '; Path='+prefix+'; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict');
  }
  // Forward a stored GLB gzip stream byte-for-byte to clients supporting
  // gzip. The assets binding serves it as an ordinary opaque binary.
  let body=method==='HEAD'||status===304?null:upstream.body;
  const packed=asset&&path.endsWith('.glb');
  let manual=false;
  if(packed){
    headers.set('Content-Type','model/gltf-binary');
    headers.delete('Accept-Ranges');
    const coding=req.cf?.clientAcceptEncoding??req.headers.get('accept-encoding')??'';
    headers.set('Vary','Accept-Encoding');
    const tag=headers.get('ETag');
    if(tag?.startsWith('"'))headers.set('ETag','W/'+tag);
    const gzip=/(?:^|,)\s*gzip\s*(?:;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)\s*)?(?=,|$)/i.exec(coding);
    if(gzip&&Number(gzip[1]??1)>0){
      headers.set('Content-Encoding','gzip');
      manual=true;
    }else if(body)body=body.pipeThrough(new DecompressionStream('gzip'));
  }
  return new Response(body,{headers,status,encodeBody:manual?'manual':'automatic'});
}
