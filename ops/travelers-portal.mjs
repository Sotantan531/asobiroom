// Apply only to the freshly read authenticated asobiroom-dev worker.js.
// The service is private. No production public game registry or API routes.
export function registerTravelers(source, build) {
  if (!/^[0-9a-f]{40}$/.test(build)) throw Error('invalid build')
  const anchor = "if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/'))"
  const catalog = 'const portalOnly = ['
  const tile = `return '<a class="tile" data-id="'`
  for (const part of [anchor, catalog, tile])
    if (source.split(part).length !== 2) throw Error('portal changed')
  if (
    source.indexOf('if(!ok)return page(') < 0 ||
    source.indexOf('if(!ok)return page(') > source.indexOf(anchor) ||
    source.includes('kanji-travelers')
  )
    throw Error('check auth and existing game')
  return source
    .replace(
      anchor,
      `
  if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/kanji-travelers/')){
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
    const path=p.slice('/dev/kanji-travelers'.length);
    if(!/^\\/[a-z0-9._/-]*$/i.test(path)||path.includes('//'))return new Response(null,{status:404,headers});
    const res=await env.KANJI_PREVIEW.fetch('https://kanji-assets.invalid'+path,{method:req.method});
    if(!res.ok||res.headers.get('X-Preview-Build')!=='${build}')return new Response(null,{status:res.status===404?404:502,headers});
    return new Response(res.body,{headers:res.headers});
  }` + anchor,
    )
    .replace(
      catalog,
      catalog +
        `
    {id:'kanji-travelers',title:'漢字トラベラーズ',genre:'漢字読み・1〜5人｜16秒で読みを撃ち込もう',href:'/dev/kanji-travelers/',devStatus:'dev'},`,
    )
    .replace(
      tile,
      `
    if(id==='kanji-travelers')return '<a class="tile" data-id="kanji-travelers" href="/dev/kanji-travelers/"><img width="96" height="54" alt="" src="/dev/kanji-travelers/tile.webp" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>'+escape(title)+'</b><small>'+escape(label)+'</small></span><span class="tail">試遊 ↗</span></a>';
    ` + tile,
    )
}

// Roll out from either the original single pin or the last active pair.
// Keep a single private rollback target. Refuse to alter any other route.
export function rotateTravelers(source, previous, build) {
  if (![previous, build].every((x) => /^[0-9a-f]{40}$/.test(x)) || previous === build)
    throw Error('invalid builds')
  const prefix = "if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/kanji-travelers/')){"
  const start = source.indexOf(prefix),
    end = source.indexOf('return new Response(res.body,{headers:res.headers});', start)
  if (
    start < 0 ||
    source.lastIndexOf(prefix) !== start ||
    end < 0 ||
    end - start > 900 ||
    source.slice(0, start).indexOf('if(!ok)return page(') < 0 ||
    source.split("id:'kanji-travelers'").length !== 2
  )
    throw Error('check route, authentication and registration')
  const route = source.slice(start, end)
  if (!route.includes("env.KANJI_PREVIEW.fetch('https://kanji-assets.invalid'+path,"))
    throw Error('check service')
  const found = route.match(
    /res\.headers\.get\('X-Preview-Build'\)!=='([0-9a-f]{40})'|!\['[0-9a-f]{40}','([0-9a-f]{40})'\]\.includes\(res\.headers\.get\('X-Preview-Build'\)\)/,
  )
  if (!found || (found[1] || found[2]) !== previous) throw Error('stale pin')
  return (
    source.slice(0, start) +
    route.replace(
      found[0],
      "!['" + previous + "','" + build + "'].includes(res.headers.get('X-Preview-Build'))",
    ) +
    source.slice(end)
  )
}
