// Apply only to a freshly downloaded, authenticated asobiroom-dev worker.js.
// No other modules or existing bindings need editing. The new service is private.
export function patchPortal(source, sha) {
  const entry = "if(u.hostname===RENEWAL_HOST && (p==='/dev/brain-lift'"
  const catalog = 'const portalOnly = ['
  const image = "if(id==='brain-lift')return"
  if (
    !/^[a-f0-9]{40}$/.test(sha) ||
    source.includes('/dev/ore-sushi') ||
    !source.includes('if(!ok)return page(') ||
    source.indexOf('if(!ok)return page(') > source.indexOf(entry) ||
    !source.includes('import {devTracker}') ||
    [entry, catalog, image].some((anchor) => source.split(anchor).length !== 2)
  )
    throw Error('Review DEV changes before patching')
  const gateway = `if(u.hostname===RENEWAL_HOST&&(p==='/dev/ore-sushi'||p.startsWith('/dev/ore-sushi/'))){
    if(p==='/dev/ore-sushi')return Response.redirect(u.origin+p+'/',302);
    const path=p.slice('/dev/ore-sushi'.length),post=req.method==='POST';
    if(!/^[/a-zA-Z0-9._-]+$/.test(path)||path.includes('//')||path.includes('..'))return new Response(null,{status:404,headers});
    if(!['GET','HEAD'].includes(req.method)&&!(post&&['/ranks','/ranks/start'].includes(path)))return new Response(null,{status:405,headers});
    if(post&&(req.headers.get('Origin')!==u.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'))return new Response(null,{status:403,headers});
    const safe=new Headers();
    for(const name of ['Content-Type','If-None-Match'])if(req.headers.has(name))safe.set(name,req.headers.get(name));
    const res=await env.ORE_SUSHI.fetch('https://ore-sushi.invalid'+path+u.search,{method:req.method,headers:safe,body:post?req.body:null});
    if(res.headers.get('X-Preview-Build')!=='${sha}')return new Response(null,{status:502,headers});
    if(req.method==='GET'&&res.ok&&res.headers.get('Content-Type')?.includes('text/html')){
      const tracker=devTracker.replace('const ids=[',"const ids=['ore-sushi',").replace('evalAll(true)','evalAll(false)');
      const html=(await res.text()).replace('</body>',()=>'<script>'+tracker+'</script></body>');
      const responseHeaders=new Headers(res.headers);
      responseHeaders.delete('Content-Length');responseHeaders.delete('Content-Encoding');
      return new Response(html,{headers:responseHeaders});
    }
    return res;
  }`
  const game =
    "{id:'ore-sushi',title:'俺は回転寿司。',genre:'3Dアクション・1人｜片側は横へ、両側はジャンプ！宇宙人も皿を狙う。',href:'/dev/ore-sushi/',devStatus:'dev'},"
  const tile = `if(id==='ore-sushi')return '<a class="tile" data-id="ore-sushi" href="/dev/ore-sushi/"><img width="96" height="54" alt="" src="/dev/ore-sushi/covers/tile.webp?v=${sha.slice(0, 12)}" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>'+escape(title)+'</b><small>'+escape(label)+'</small></span><span class="tail">試遊 ↗</span></a>';`
  return source
    .replace(entry, () => gateway + entry)
    .replace(catalog, () => catalog + '\n    ' + game)
    .replace(image, () => tile + '\n    ' + image)
}

// Update the two revision references and this title's old one-line hint. The
// catalog switches first, the service next. Keep the previous verified build
// as the single rollback target so no intermediate request receives a 502.
export function rollPortal(source, from, to) {
  const gateway = "if(u.hostname===RENEWAL_HOST&&(p==='/dev/ore-sushi'"
  const login = source.indexOf('if(!ok)return page(')
  const stamp = "res.headers.get('X-Preview-Build')"
  const cover = '/dev/ore-sushi/covers/tile.webp?v='
  const previous = cover + from.slice(0, 12)
  const single = 'if(' + stamp + "!=='" + from + "')"
  const prior =
    source.match(
      /if\(!\['[a-f0-9]{40}','[a-f0-9]{40}'\]\.includes\(res\.headers\.get\('X-Preview-Build'\)\)\)/g,
    ) || []
  const gate = source.includes(single) ? single : prior.find((s) => s.startsWith("if(!['" + from + "',"))
  if (
    !gate ||
    from === to ||
    ![from, to].every((s) => /^[a-f0-9]{40}$/.test(s)) ||
    [previous, gate, gateway].some((anchor) => source.split(anchor).length !== 2) ||
    login < 0 ||
    login > source.indexOf(gateway) ||
    source.indexOf(gate) < source.indexOf(gateway) ||
    source.indexOf(gate) > source.indexOf('const tracker=devTracker.replace', source.indexOf(gateway))
  ) {
    throw Error('Verify DEV revision and router before updating')
  }
  return source
    .replace(
      "{id:'ore-sushi',title:'俺は回転寿司。',genre:'3Dアクション・1人｜皿ごとジャンプ！客の手から逃げ続けろ。'",
      "{id:'ore-sushi',title:'俺は回転寿司。',genre:'3Dアクション・1人｜片側は横へ、両側はジャンプ！宇宙人も皿を狙う。'",
    )
    .replace(previous, cover + to.slice(0, 12))
    .replace(gate, "if(!['" + to + "','" + from + "'].includes(" + stamp + '))')
}
