// Apply only to the current authenticated asobiroom-dev worker.js. Retain
// all other modules and bindings. A mismatch requires review of that revision.
export function patchPortal(source, sha) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error('Expected full revision');
  const once = (needle, insertion) => {
    const i = source.indexOf(needle);
    if (i < 0 || source.lastIndexOf(needle) !== i) throw Error('DEV layout changed: ' + needle);
    source = source.slice(0, i) + insertion + source.slice(i);
  };
  const gate = "if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/kanji-travelers/'))";
  const check = source.indexOf("if(!ok)return page('<h1>asobiroom DEV");
  if (
    check < 0 ||
    source.indexOf(gate) <= check ||
    source.includes('brain-lift') ||
    source.includes('BRAIN_LIFT')
  )
    throw Error('Review auth or prior deployment');
  once(
    gate,
    `if(u.hostname===RENEWAL_HOST && (p==='/dev/brain-lift'||p.startsWith('/dev/brain-lift/'))){
    if(p==='/dev/brain-lift')return Response.redirect(u.origin+p+'/',302);
    const path=p.slice('/dev/brain-lift'.length);
    if(!/^\\/[a-zA-Z0-9._/-]*$/.test(path)||path.includes('//')||path.includes('..'))return new Response(null,{status:404,headers});
    const post=req.method==='POST';
    if(!['GET','HEAD'].includes(req.method)&&!(post&&['/ranks','/ranks/start'].includes(path)))return new Response(null,{status:405,headers});
    if(post&&(req.headers.get('Origin')!==u.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'))return new Response(null,{status:403,headers});
    const safe=new Headers();
    for(const name of ['Content-Type','If-None-Match','Sec-Fetch-Site']){
      if(req.headers.has(name))safe.set(name,req.headers.get(name));
    }
    const res=await env.BRAIN_LIFT.fetch('https://brain-lift.invalid'+path+u.search,{method:req.method,headers:safe,body:post?req.body:null});
    if(res.headers.get('X-Preview-Build')!=='${sha}')return new Response(null,{status:502,headers});
    return res;
  }`,
  );
  once('const portalOnly = [\n', ''); // assert the catalog has a single definition
  source = source.replace(
    'const portalOnly = [\n',
    `const portalOnly = [
    {id:'brain-lift',title:'BRAIN LIFT（ブレインリフト）',genre:'超高速3Dクイズ・1〜5人｜60秒で屋上へ。ミスで1階まで急降下！',href:'/dev/brain-lift/',devStatus:'dev'},
`,
  );
  once(
    "if(id==='kanji-travelers')return",
    `if(id==='brain-lift')return '<a class="tile" data-id="brain-lift" href="/dev/brain-lift/"><img width="96" height="54" alt="" src="/dev/brain-lift/covers/tile.webp?v=${sha.slice(0, 12)}" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>'+escape(title)+'</b><small>'+escape(label)+'</small></span><span class="tail">試遊 ↗</span></a>';
    `,
  );
  return source;
}

// Update only the two pins on a freshly retrieved authenticated portal.
// Allow the previous release while the two independent Workers roll over.
export function retargetPortal(source, previous, next, finalize = false) {
  if (previous === next || ![previous, next].every(s => /^[a-f0-9]{40}$/.test(s)))
    throw Error('Expected two different full revisions');
  const pin = (sha) => "res.headers.get('X-Preview-Build')!=='" + sha + "'";
  const check = (expr) => 'if(' + expr + ')return new Response(null,{status:502,headers});';
  const bridge = check(pin(previous) + '&&' + pin(next));
  const tile = (sha) => '/dev/brain-lift/covers/tile.webp?v=' + sha.slice(0, 12) + '"';
  const gate = source.indexOf("if(!ok)return page('<h1>asobiroom DEV");
  const service = source.indexOf("await env.BRAIN_LIFT.fetch('https://brain-lift.invalid'");
  const before = finalize ? bridge : check(pin(previous));
  if (gate < 0 || service < gate || source.indexOf(before) < service ||
      source.split(before).length !== 2 || source.split(tile(finalize ? next : previous)).length !== 2)
    throw Error('Review current DEV route or build pin');
  return finalize
    ? source.replace(before, check(pin(next)))
    : source.replace(before, bridge).replace(tile(previous), tile(next));
}
