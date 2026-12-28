// This service has no public URL. Only a service binding at the authenticated
// DEV gateway can request a reviewed content-addressed item. No cookies,
// client identity, room data, database, writes or external origins.
export async function cinema(req,env,files){
  const url=new URL(req.url);
  const base={
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'
  };
  const error=(status,headers={})=>new Response(null,{status,headers:{...base,...headers,'Cache-Control':'private, no-store'}});
  if(url.origin!=='https://cinema.invalid'||url.search||!Object.hasOwn(files,url.pathname)||
     req.headers.has('Cookie')||req.headers.has('Authorization'))return error(404);
  if(!['GET','HEAD'].includes(req.method))return error(405,{Allow:'GET, HEAD'});
  const [bytes,hash]=files[url.pathname];
  const etag='"'+hash+'"';
  const headers={...base,'Accept-Ranges':'bytes','Cache-Control':'private, no-cache, must-revalidate',
    ETag:etag,'Content-Type':url.pathname.endsWith('.webm')?'video/webm':'video/mp4'};
  if(req.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers});
  const ifRange=req.headers.get('If-Range');
  const requested=req.headers.get('Range');
  const range=req.method==='GET'&&requested&&(!ifRange||ifRange===etag)?requested:null;
  let start=0,end=bytes-1;
  if(range){
    const parts=/^bytes=(\d{0,15})-(\d{0,15})$/.exec(range);
    const invalid=()=>error(416,{'Content-Range':'bytes */'+bytes});
    if(!parts||!parts[1]&&!parts[2])return invalid();
    start=parts[1]?Number(parts[1]):Math.max(0,bytes-Number(parts[2]));
    if(parts[1]&&parts[2])end=Math.min(end,Number(parts[2]));
    if(start>end)return invalid();
    headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes;
  }
  headers['Content-Length']=String(end-start+1);
  if(req.method==='HEAD')return new Response(null,{headers});
  try{
    // Only .webm and .mp4 files from the locally verified manifest can
    // reach ASSETS. Keep requests short and portable across Safari's probes.
    // Let a range-capable backing store satisfy partial reads, including
    // Safari's two-byte capability check. Never forward browser headers.
    const requestedBytes=range&&end-start+1<bytes;
    const response=await env.REELS.fetch('https://reels.invalid'+url.pathname,requestedBytes?
      {headers:{Range:'bytes='+start+'-'+end}}:{});
    if(response.status===206&&requestedBytes){
      if(response.headers.get('Content-Range')!==headers['Content-Range'])return error(502);
      const slice=await response.arrayBuffer();
      if(slice.byteLength!==end-start+1)return error(502);
      return new Response(slice,{status:206,headers});
    }
    if(response.status!==200)return error(502);
    const buf=await response.arrayBuffer();
    if(buf.byteLength!==bytes)return error(502);
    const digest=await crypto.subtle.digest('SHA-256',buf);
    const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if(hex!==hash)return error(502);
    return new Response(range?new Uint8Array(buf,start,end-start+1):buf,{status:range?206:200,headers});
  }catch{return error(503);}
}
