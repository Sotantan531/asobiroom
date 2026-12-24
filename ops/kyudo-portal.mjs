// Apply only to the current worker.js inside the authenticated DEV portal.
// The other modules, entry point, authorization, bindings and unrelated
// preview handlers stay with the live portal. Fail closed if its shape drifts.
export function patchKyudoPortal(source, revision) {
  if (!/^[0-9a-f]{40}$/.test(revision)) throw Error('Expected a full game revision');
  const start = source.indexOf('async function renewalAsset(req,env,u){');
  const end = source.indexOf('export default {async fetch(req,env)', start);
  if (start < 0 || end < 0) throw Error('Review the current DEV entry point');
  let body = source.slice(start, end);
  const once = (match, value) => {
    const i = body.indexOf(match);
    if (i < 0 || body.lastIndexOf(match) !== i) throw Error('Unexpected DEV handler');
    body = body.slice(0, i) + value + body.slice(i + match.length);
  };
  const gate = "u.pathname!=='/api/dev-bowling-room'&&!['GET','HEAD'].includes(req.method)";
  const permit = gate + "&&!(req.method==='POST'&&['/kyudo-online/match','/kyudo-online/leave'].includes(u.pathname))";
  const marker = 'const refreshedPath=gameFromLibrary(u);if(refreshedPath)return refreshedPath;';
  const a = body.indexOf('/* kyudo-preview:start */');
  const b = body.indexOf('/* kyudo-preview:end */');
  if (a >= 0 || b >= 0) {
    if (a < 0 || b <= a) throw Error('Review previous DEV handler');
    body = body.slice(0, a) + body.slice(b + '/* kyudo-preview:end */'.length).trimStart();
    once(permit, gate);
  }
  let index = -1;
  for (const needle of ['if(u.hostname!==RENEWAL_HOST)', gate, 'renewalsession=',
    "sign(env,'renewal:'+exp)", 'if(!ok){', "return new Response('Login required',{status:401,headers:renewalHeaders});}", marker]) {
    const next = body.indexOf(needle);
    if (next <= index) throw Error('Review DEV session checks');
    index = next;
  }
  once(gate, permit);
  const addition = `/* kyudo-preview:start */
  if(u.pathname.startsWith('/kyudo-online/')){
    const clean=new Headers(req.headers);
    for(const key of ['Cookie','Authorization','Proxy-Authorization','Cf-Access-Jwt-Assertion'])clean.delete(key);
    return env.KYUDO_MATCH.fetch(new Request(req,{headers:clean}));
  }
  if(u.pathname==='/guides/kyudo')return new Response(null,{status:308,headers:{...renewalHeaders,Location:'/guides/kyudo/'+u.search}});
  if(u.pathname==='/kyudo.html'||u.pathname.startsWith('/kyudo-range/')||u.pathname.startsWith('/guides/kyudo/')){
    const revision='${revision}';
    const h={...renewalHeaders,'X-Asobiroom-Preview':revision,'Cache-Control':'private, no-store',
      'Content-Security-Policy':RENEWAL_CSP.replace("connect-src 'self';","connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev;")};
    const fail=status=>new Response(null,{status,headers:h});
    try{
      const res=await env.KYUDO_PREVIEW.fetch('https://kyudo-assets.invalid'+u.pathname,{method:req.method});
      if(!res.ok||res.headers.get('X-Preview-Build')!==revision)return fail(res.status===404?404:502);
      h['Content-Type']=res.headers.get('Content-Type');
      if(req.method==='HEAD')return new Response(null,{headers:h});
      if(h['Content-Type'].startsWith('text/html')){
        const html=(await res.text()).replace(/<\\/body>/i,()=>'<script>'+devTracker+'</script></body>');
        return new Response(html,{headers:h});
      }
      return new Response(res.body,{headers:h});
    }catch{return fail(502)}
  }
  /* kyudo-preview:end */
  `;
  once(marker, addition + marker);
  return source.slice(0,start) + body + source.slice(end);
}
