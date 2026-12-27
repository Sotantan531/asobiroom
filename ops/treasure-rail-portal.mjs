// Add a single preview to a freshly downloaded copy of the authenticated DEV worker.
// No binding changes, public registry entries or public hostnames.
export function registerRail(source, build) {
  const route = "if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/kanji-travelers/')){"
  const catalog = 'const portalOnly = ['
  const tile = `return '<a class="tile" data-id="'`
  if (!/^[0-9a-f]{40}$/.test(build)) throw Error('invalid build')
  for (const part of [route, catalog, tile]) {
    if (source.split(part).length !== 2) throw Error('check portal revision')
  }
  const gate = source.indexOf('if(!ok)return page(')
  if (
    gate < 0 ||
    gate > source.indexOf(route) ||
    source.includes('treasure-rail') ||
    source.includes('railPreview')
  )
    throw Error('check authentication and registration')
  const intro = "import railPreview from './treasure-rail.mjs';\n"
  return (
    intro +
    source
      .replace(
        route,
        `
  if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/treasure-rail/')){
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
    const path=p.slice('/dev/treasure-rail'.length);
    if(!/^\\/[a-z0-9._/-]*$/i.test(path)||path.includes('//')||path.includes('..'))return new Response(null,{status:404,headers});
    const res=await railPreview.fetch(new Request('https://rail-assets.invalid'+path,{method:req.method}));
    if(!res.ok||res.headers.get('X-Preview-Build')!=='${build}')return new Response(null,{status:res.status===404?404:502,headers});
    return res;
  }` + route,
      )
      .replace(
        catalog,
        catalog +
          `
    {id:'treasure-rail',title:'トロッコラッシュ！',genre:'二択クイズ・1人｜5つの分岐を走り抜けよう',href:'/dev/treasure-rail/',devStatus:'dev'},`,
      )
      .replace(
        tile,
        `
    if(id==='treasure-rail')return '<a class="tile" data-id="treasure-rail" href="/dev/treasure-rail/"><img width="96" height="54" alt="" src="/dev/treasure-rail/tile.webp" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>'+escape(title)+'</b><small>'+escape(label)+'</small></span><span class="tail">試遊 ↗</span></a>';
    ` + tile,
      )
  )
}
