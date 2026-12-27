// Apply only to the freshly read authenticated asobiroom-dev worker.js.
// The service is private. No production public game registry or API routes.
export function registerTravelers(source,build){
  if(!/^[0-9a-f]{40}$/.test(build)) throw Error('invalid build')
  const anchor="if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/'))"
  const catalog="const portalOnly = ["
  const tile=`return '<a class="tile" data-id="'`
  for(const part of [anchor,catalog,tile])
    if(source.split(part).length!==2)throw Error('portal changed')
  if(source.indexOf('if(!ok)return page(')<0||source.indexOf('if(!ok)return page(')>source.indexOf(anchor)||source.includes("kanji-travelers"))throw Error('check auth and existing game')
  return source.replace(anchor,`
  if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/kanji-travelers/')){
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
    const path=p.slice('/dev/kanji-travelers'.length);
    if(!/^\\/[a-z0-9._/-]*$/i.test(path)||path.includes('//'))return new Response(null,{status:404,headers});
    const res=await env.KANJI_PREVIEW.fetch('https://kanji-assets.invalid'+path,{method:req.method});
    if(!res.ok||res.headers.get('X-Preview-Build')!=='${build}')return new Response(null,{status:res.status===404?404:502,headers});
    return new Response(res.body,{headers:res.headers});
  }`+anchor).replace(catalog,catalog+`
    {id:'kanji-travelers',title:'漢字トラベラーズ',genre:'漢字読み・1〜5人｜16秒で読みを撃ち込もう',href:'/dev/kanji-travelers/',devStatus:'dev'},`).replace(tile,`
    if(id==='kanji-travelers')return '<a class="tile" data-id="kanji-travelers" href="/dev/kanji-travelers/"><img width="96" height="54" alt="" src="/dev/kanji-travelers/tile.webp" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>'+escape(title)+'</b><small>'+escape(label)+'</small></span><span class="tail">試遊 ↗</span></a>';
    `+tile)
}
