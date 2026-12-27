// Transform the current authenticated Worker in memory. No authentication,
// DB binding or unreleased game's files are copied to this repository.
export function patchPlatform(mods, assets, revision) {
  function replaceOnce(s, from, to) {
    if (s.split(from).length!==2) throw Error('Review DEV change at '+from.slice(0,45));
    return s.replace(from,()=>to);
  }
  if(!/^[0-9a-f]{40}$/.test(revision)) throw Error('Missing build id');
  const src=mods['home-library.mjs'];
  const first=src.indexOf('"'), last=src.lastIndexOf('"');
  const tracker='"+devTracker+"';
  const marker='__ASOBI_TRACKER__';
  let html=JSON.parse(replaceOnce(src.slice(first,last+1),tracker,marker));
  const begin=html.indexOf('/* asobiroom game catalog.');
  const end=html.indexOf('})({});',begin);
  if(begin<0||end<=begin||!html.includes('window.createAsobiHome'))throw Error('Unknown catalog');
  html=html.slice(0,begin)+assets.catalog+'\n'+html.slice(end);
  const insert=(a,b)=>{html=replaceOnce(html,a,b)};
  insert('src="/icon-192.png"', 'src="/dev/platform/icon-192.png"');
  insert('</head>', '<style>'+assets.style+'</style></head>');
  insert('/* The public site and',assets.profile+'\n'+assets.trends+'\n'+assets.discovery+'\n'+assets.preview+'\n/* The public site and');
  insert('    const news =', '    const discovery=window.createAsobiDiscovery({host,deck,search,refresh,filterSearch,reset});\n    const news =');
  insert('    sorts: { ...sharedCatalog.', '    catalog:sharedCatalog,\n    sorts: { ...sharedCatalog.');
  insert('      cards.set(g.id, el);', `      window.asobiPreview?.(el.querySelector('.ap-image'),g,'/dev/platform/assets/home/previews/'+g.id+'.webm?v=${revision.slice(0,10)}');
      cards.set(g.id, el);`);
  insert("const home = tab === 'home' && !q;", "const home = tab === 'home' && !q && !discovery.keys.size;");
  insert('return !q || host.matches(g, q);', 'return host.catalog.accepts(g,discovery.keys,state) && (!q || host.matches(g,q));');
  insert('      reconcile(grid, current,', '      discovery.update(current,state);\n      reconcile(grid, current,');
  insert('    function reset() {', "    function reset() {\n      discovery.clear();sort='recommended';");
  insert('if (d.play) host.played?.(d.play);', 'if (d.play) {discovery.remember(); host.played?.(d.play);}');
  insert('    const me = arc.summary().profile;', '    const stats=arc.summary(), me=stats.profile;');
  insert('      !ui.update(tab, {', `      !ui.update(tab, {
        plays:Object.fromEntries(Object.entries(stats.games).map(([id,d])=>[id==='sector-01'?'sector-09':id,d.start])),
        clears:Object.keys(stats.games).filter(id=>stats.games[id].clear>0),`);
  insert("const periods = ['today', 'week', 'month', 'all'];","const periods = ['today','week','month','all','hours','previous'];");
  insert("const periodsForLibrary =","let trendData; const periodsForLibrary =");
  insert("totalCounts=periods.all.games;","totalCounts=periods.all.games;trendData={periods,at};");
  insert("        (counts\n          ? '<div class=\"ranklist\">' +", "        (counts ? window.asobiTrends.render(games,trendData?.periods,trendData?.at,esc,'data-open') : '') + (counts\n          ? '<div class=\"ranklist\">' +");
  insert("      cards.set(g.id, el);", "      const clip=el.querySelector('.ap-preview');if(clip){clip.classList.remove('ap-preview-low');clip.title='公開版のプレイ動画';}\n      cards.set(g.id, el);");
  insert('    window.paintProfile(me);','    window.paintProfile(me);window.platformProfile?.(arc,games);');
  insert('      <div class="ap-tools">', `      <div class="ap-prix" style="display:flex;flex-wrap:wrap"><a href="/dev/platform/grand-prix/">ASOBI GRAND PRIX</a><a href="/dev/platform/grand-prix/#daily">デイリー大会</a><small>動画は公開版のプレイ映像です</small></div>
      <div class="ap-tools">`);
  insert('      historyChip.hidden = !hasRecent;', "      $('.ap-prix').hidden=!home||genre!=='すべて';historyChip.hidden = !hasRecent;");
  const library=src.slice(0,first)+replaceOnce(JSON.stringify(html),marker,tracker)+src.slice(last+1);
  let main=mods['worker.js'];
  if(!main.includes('if(!ok)') || !main.includes('const portalOnly = [')) throw Error('Recheck auth');
  const route="if(u.hostname===RENEWAL_HOST){const gameResponse=refreshGames(req,u,devTracker);";
  const login=main.indexOf('if(!ok)return page');
  if(login<main.indexOf('export default {async fetch(req,env)') || login<0 || main.indexOf(route)<login || main.includes('PLATFORM_PREVIEW'))throw Error('Review authenticated dispatch');
  // Insert at the authenticated dispatch, before the general refresh alias.
  main=replaceOnce(main, route,`if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/')){
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
    const path=p.slice('/dev/platform'.length);
    if(path.startsWith('//'))return new Response(null,{status:404,headers});
    const res=await env.PLATFORM_PREVIEW.fetch('https://platform-assets.invalid'+path,{method:req.method});
    if(!res.ok||res.headers.get('X-Preview-Build')!=='${revision}')return new Response(null,{status:res.status===404?404:502,headers});
    return new Response(res.body,{headers:res.headers});
  }`+route);
  // Piggyback on the existing DEV aggregate. Cache only the public numbers
  // inside this isolate, after the login guard, never a user response.
  const routeStart=main.indexOf("if(p==='/dev/home-library/popularity')");
  const routeEnd=main.indexOf("if(p==='/dev/control')",routeStart);
  if(routeStart<main.indexOf('if(!ok)return page') || routeEnd<routeStart)throw Error('Review popularity route');
  let pop=main.slice(routeStart,routeEnd);
  pop=replaceOnce(pop,'const sql=',`if(platformStats && platformStats.at>=today && now>=platformStats.at && now-platformStats.at<60000)return Response.json(platformStats,{headers});const sql=`);
  pop=replaceOnce(pop,' j.key metric,',' j.key metric,SUM(CASE WHEN e.created>=? AND e.created<? THEN CAST(j.value AS INTEGER) ELSE 0 END) hours,SUM(CASE WHEN e.created>=? AND e.created<? THEN CAST(j.value AS INTEGER) ELSE 0 END) previous,');
  pop=replaceOnce(pop,'.bind(today,now-7*day,now-30*day,','.bind(now-day,now,now-14*day,now-7*day,today,now-7*day,now-30*day,');
  pop=replaceOnce(pop,"['today','week','month','all']","['today','week','month','all','hours','previous']");
  pop=replaceOnce(pop,'return Response.json({periods},{headers})','platformStats={periods,at:now};return Response.json(platformStats,{headers})');
  main=main.slice(0,routeStart)+pop+main.slice(routeEnd)+'\nlet platformStats;\n';
  main=replaceOnce(main,"const portalOnly = [",`const portalOnly = [
    {id:'grand-prix',title:'ASOBI GRAND PRIX',href:'/dev/platform/grand-prix/',genre:'パーティー・1台で2〜4人'},`);

  main=replaceOnce(main,"</small></h2>'+sections.join('');",`</small></h2><p><a class="btn" href="/dev/home-library/">検索・絞り込み・動画プレビュー</a> <a class="btn" href="/dev/platform/grand-prix/#daily">デイリー大会</a></p>'+sections.join('')+'<script>('+platformQA.toString()+')()</script>';`);
  main=replaceOnce(main,'<a class="tile" href="\'+escape(href)', '<a class="tile" data-id="\'+escape(id)+\'" href="\'+escape(href)');
  // Do not depend on Function.toString surviving Worker bundling.
  main=replaceOnce(main,"'+platformQA.toString()+'","'+"+JSON.stringify(assets.qa)+"+'");
  return {...mods,'home-library.mjs':library,'worker.js':main};
}
