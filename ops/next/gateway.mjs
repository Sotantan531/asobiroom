import {worldPath} from './assets.mjs';
import {retired03,retireStoreClip} from './sector-03/retired.mjs';
import {applyLibrary} from './hub/apply.mjs';

// Only the nominated document itself may opt into same-origin framing.
// Keep every other directive, the portal login and the private cache mode.
// The stringified gateway contains the list compiled from the GP catalogue.
export function lobbyHeaders(req,u,raw){
  if(!['GET','HEAD'].includes(req.method)||u.search!=='?gpview=1'||
    u.origin!=='https://asobiroom-dev.aza106302.workers.dev'||
    typeof lobbyPaths==='undefined'||!lobbyPaths.has(u.pathname)||new URL(req.url).href!==u.href)return {};
  const dest=req.headers.get('Sec-Fetch-Dest'),site=req.headers.get('Sec-Fetch-Site');
  if(dest&&dest!=='iframe'||site&&site!=='same-origin')return {};
  const h=new Headers(raw),csp=h.get('Content-Security-Policy')||'';
  const directive="frame-ancestors 'none'";
  if(!/^text\/html(?:;|$)/i.test(h.get('Content-Type')||'')||
    h.get('X-Frame-Options')!=='DENY'||csp.split('frame-ancestors').length!==2||
    !csp.split(';').some(d=>d.trim()===directive))return {};
  return {'X-Frame-Options':'SAMEORIGIN',
    'Content-Security-Policy':csp.replace(directive,"frame-ancestors 'self'")};
}

// Authentication and noindex remain owned by the existing DEV router.
// Only GET/HEAD of explicitly packaged files reaches the private binding.
export async function nextAsset(req,env,u) {
  const path=u.pathname.slice('/dev/refresh'.length);
  if(path.startsWith('/next/discovery/')&&typeof nextDiscovery==='function')return nextDiscovery(req,env,u);
  const headers={'X-Robots-Tag':'noindex, nofollow, noarchive','Cache-Control':'private, no-store'};
  if(!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405,headers});
  // Older shared bundles still contain the retired broadcast overlay.
  if(/^\/next\/sector-03\/(?:(?:patrol|studio-floor|booth|cassette|service|arrival|shift-view|shift-desk)\.js|duty\.css)$/.test(path))
    return new Response(null,{status:404,headers});
  if(!/^\/next\/[\w.-]+(?:\/[\w.-]+)+$/.test(path)||path.includes('..'))
    return new Response(null,{status:404,headers});
  const pass=new Headers();
  for(const k of ['If-None-Match','Range'])if(req.headers.has(k))pass.set(k,req.headers.get(k));
  if(u.search==='?gpview=1'&&path.endsWith('.html'))pass.delete('If-None-Match');
  const target=worldPath(path)?env.NEXT_WORLD:env.NEXT_ASSETS;
  if(!target)return new Response(null,{status:404,headers});
  const res=await target.fetch('https://next-assets.invalid'+path,{method:req.method,headers:pass});
  if(res.headers.get('X-Preview-Build')!==revision)return new Response(null,{status:502,headers});
  const out=new Response(res.body,{status:res.status,headers:res.headers});
  if(res.status===200&&u.search==='?gpview=1'){
    for(const [k,v] of Object.entries(lobbyHeaders(req,u,out.headers)))out.headers.set(k,v);
  }
  return out;
}

export async function featureOverlay(req,file,res) {
  const id=/^\/guides\/([a-z0-9-]+)\/(?:index\.html)?$/.exec(file)?.[1];
  // Text and targets are static, independent of query strings or accounts.
  const drills={
    'otoshidama-gacha':['配達の順を考える','一度届けた品はほかの家に回せません。最初に残りの注文を開き、格と種類を両方満たせる品が一つしかない家の分を先に確保してみましょう。',['delivery','六軒に配る稽古']],
    'new-year-jump':['頂点を重ねる','空中にいるのは0.600秒。0時の0.300秒前に踏み切ると、頂点で新年を迎えられます。目盛りが見える稽古で感覚をつかみ、次は時計を1秒前に消してみましょう。',['apex','0.300秒前に跳ぶ']],
    gunman:['合図を最後まで見る','カラスが横切っても、WAIT! が出ても指は動かしません。FIRE! と鐘の音を確かめてから、指定の印と同じ窓を撃ってみましょう。記録に残らない練習です。',
      ['feint','フェイントを見分ける'],['switch','動く的を追う']],
    'zero-dive':['単位を変えて桁を読む','1週間は何分か、光が1秒で進む距離は何kmかを考えます。同じ距離をmで答えるとき、0の数がどう変わるか試しましょう。復習では、この端末で間違えた問題を出します。',
      ['units','単位の3問に挑戦'],['revisit','間違えた問題を復習']],
    'choice-ten':['読み、意味、面積を比べる','このガイドに登場する3問を同じ順番で解きます。言葉の見た目につられたら、今比べているのが読み方か意味かを確かめてみましょう。',
      ['quiz','この3問に挑戦']],
    'dobon-quiz':['最後の2択を試す','9個正解したところから始まります。残った2枚のうち、お題に合う方を選びましょう。どの問題も時間制限はありません。',
      ['last-mammals','哺乳類の2択'],['last-primes','素数の2択'],['last-songs','同名の曲の2択']],
    reversi:['角を渡さずに打つ','白番で、空きは7マス。ひっくり返せる枚数を比べる前に、相手が次に置ける角を確かめます。B7に置くとA8の角を、G7に置くとH8の角を許してしまいます。',
      ['corner','この終盤を解く']],
    shogi:['角で支える金','7一の玉を、持ち駒の金1枚で詰ませます。6三にいる角がどのマスに利いているかを確かめ、打った金を玉に取られない場所を探しましょう。',
      ['mate','この1手詰を解く']],
    kyudo:['矢道の風を読む','同じ横風で四射。矢所がまとまったら、風上に少しだけ狙いを戻します。次に同じ風速で遠的へ移り、飛翔時間と左右のずれを比べましょう。',
      ['wind','近的で横風を試す'],['far','遠的で比べる']],
    bowling:['右端の1本と、離れた2本','10番だけのときは左に立ち、右手前の板を目印にしてみましょう。7・10番が残ったときは、片方の外側に薄く当て、奥の反射板で跳ね返す角度を探します。反射板はこの練習専用です。',
      ['10','10番ピンを狙う'],['split','7・10番を残して試す']],
    darts:['残りを偶数に整える','ダブルアウトで60点ならシングル20からダブル20へ。21点ならシングル1で20点を残してダブル10へ。外したときは、次の1投で偶数を残せる区画を探しましょう。',
      ['60','残り60点から'],['21','残り21点から'],['double','ダブル20の練習']],
    'crystal-pop':['落ちてくる宝石で3連鎖','上から3段目と4段目の中央を入れ替えると、3回連続で消える配置です。最初の列が消えたあと、どの色が落ちてくるでしょう。手本のボタンで同じ一手を試せます。',
      ['chain','この盤面で練習する']]
  };
  if(req.method!=='GET'||!Object.hasOwn(drills,id))return new Response(res.body,{headers:res.headers});
  const h=new Headers(res.headers);
  for(const k of ['Content-Length','Content-Encoding','ETag'])h.delete(k);
  h.set('X-Asobiroom-Next',revision);
  const [title,description,...choices]=drills[id];
  const path=id==='gunman'?'/dev/refresh/gunman.html':id==='kyudo'?'/dev/kyudo/':'/dev/refresh/'+id+'/'+(id==='choice-ten'?'play.html':'');
  const links='<section id="quick-practice"><h2>'+title+'</h2><p>'+description+'</p>'+
    '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-block:14px">'+
    choices.map(([hash,caption])=>'<a class="button" href="'+path+'#study-'+hash+'">'+caption+'</a>').join('')+'</div></section>';
  let html=await res.text();
  if(id==='gunman')html=html
    .replace('自己ベスト更新時にプロフィール名と記録が自動送信されるので、公開してよい名前で始めてください。Bot戦・モック戦は対象外です。','DEV版では結果画面で参加を選んだときに限り、月間リーグに記録を送ります。名前は送りません。CPU戦は対象外です。')
    .replace('「モック」は操作を試せるBot戦です。','DEVでは「CPUと予行演習」で試せます。')
    .replaceAll('4桁','6桁');
  const first=html.match(/<h2\b[^>]*>/);
  const at=first?html.lastIndexOf('<section',first.index):-1;
  const target=at>html.indexOf('<main')?at:html.lastIndexOf('</main>');
  return new Response(target<0?html:html.slice(0,target)+links+html.slice(target),{headers:h});
}

// No passthrough of authentication cookies, device headers or referrers.
export function nextArena(req,env,u) {
  const h={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive'};
  const deny=status=>new Response(null,{status,headers:h});
  if(u.protocol!=='https:'||u.search||req.headers.get('Origin')!==u.origin)return deny(403);
  const target='https://next-arena.invalid'+u.pathname;
  if(req.method==='GET' && /^\/dev\/platform\/next\/rooms\/(new|pair|\d{6})$/.test(u.pathname)&&
      req.headers.get('Upgrade')?.toLowerCase()==='websocket')
    return env.NEXT_ARENA.fetch(target,{headers:{Origin:u.origin,Upgrade:'websocket'}});
  if(req.method==='POST' && u.pathname==='/dev/platform/next/league'&&
      req.headers.get('Content-Type')==='application/json'&&req.body){
    if(Number(req.headers.get('Content-Length'))>800)return deny(413);
    return env.NEXT_ARENA.fetch(target,{method:'POST',headers:{Origin:u.origin,'Content-Type':'application/json'},body:req.body});
  }
  return deny(404);
}

// Only a ticket or a single WS upgrade can reach the private table service.
// The signed-in browser's Cookie, Authorization and Referer stay at the gate.
export function nextTable(req,env,u){
  const deny=status=>new Response(null,{status,headers:{
    'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive'
  }});
  if(u.origin!=='https://asobiroom-dev.aza106302.workers.dev'||u.search||
    req.headers.get('Origin')!==u.origin)return deny(403);
  const dst='https://table.invalid'+u.pathname;
  if(req.method==='POST'&&u.pathname==='/dev/platform/table/ticket'&&req.body&&
    req.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()==='application/json'){
    if(Number(req.headers.get('Content-Length'))>800)return deny(413);
    return env.NEXT_TABLE.fetch(dst,{method:'POST',body:req.body,
      headers:{'Content-Type':'application/json',Origin:u.origin}});
  }
  if(req.method==='GET'&&/^\/dev\/platform\/table\/\d{6}$/.test(u.pathname)&&
    req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
    const offered=req.headers.get('Sec-WebSocket-Protocol')||'';
    if(!/^asobi\.table\.v1,\s*tt\.[\da-f]{32}$/.test(offered))return deny(403);
    return env.NEXT_TABLE.fetch(dst,{headers:{Origin:u.origin,Upgrade:'websocket','Sec-WebSocket-Protocol':offered}});
  }
  return deny(404);
}

// Evaluated with already loaded module texts inside the authenticated release
// tool. Guards cover both versions of each edited game. A changed path stops
// the whole candidate, leaving the live deployment intact.
export async function integrate(mods,patch,digest) {
  const {changes,changes03,meta,revision,gateway}=patch;
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Revision');
  const parse=s=>JSON.parse(s.slice(15).trim().replace(/;$/,''));
  const one=(src,a,b)=>{
    if(src.split(a).length!==2)throw Error('Review DEV anchor '+a.slice(0,40));
    return src.replace(a,()=>b);
  };
  const updated={...mods};
  // The redirects affect only the existing authenticated game list. An
  // upstream change to an independently hosted title is never overwritten.
  const links={
    'five-bomber':'https://asobiroom-five-bomber.aza106302.workers.dev/',
    gymkhana:'https://asobiroom-gymkhana-preview.aza106302.workers.dev/'
  };
  for(const [id,old] of Object.entries(links)){
    if(!Object.hasOwn(meta,id))continue;
    const source=updated['home-library.mjs'];
    const next='/dev/refresh/next/'+id+'/index.html';
    if(source.includes(next)&&!source.includes(old))continue;
    updated['home-library.mjs']=one(source,old,next);
  }
  for(const [module,edits] of [['refresh-assets.mjs',changes],['sector03-assets.mjs',changes03]]){
    if(!Object.keys(edits).length)continue;
    const data=parse(mods[module]);
    const files=module.startsWith('sector03')?data.files:data;
    for(const [k,[before,after]] of Object.entries(edits)){
      if(after===null){
        if(module!=='sector03-assets.mjs'||!retired03(k)||!Object.hasOwn(files,k)||await digest(files[k])!==before)
          throw Error('Unexpected removal: '+k);
        delete files[k];
        continue;
      }
      if(!/^[\w./-]+$/.test(k)||k.includes('..')||!/\.(?:css|html|js|mjs|json|webp|mp3)$/.test(k))
        throw Error('Path: '+k);
      const create=module==='sector03-assets.mjs'&&before===null&&
        /^(?:escape\.css|(?:escape(?:-input|-guide|-scene)?|warehouse|figures|pursuit)\.js)$/.test(k);
      if(create?Object.hasOwn(files,k):!Object.hasOwn(files,k)||await digest(files[k])!==before)
        throw Error('Changed DEV file: '+k);
      files[k]=after;
    }
    if(module.startsWith('sector03'))data.revision=revision;
    updated[module]='export default '+JSON.stringify(data)+';\n';
  }
  let m=mods['worker.js'];
  if(Object.hasOwn(meta,'sector-03'))m=retireStoreClip(m);
  if(!mods['next-gateway.mjs']) {
    const hook="if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/')){";
    if(m.indexOf(hook)<m.indexOf('if(!ok)return page')||!m.includes("const revision='7294acf3c17e9a0ed12aea802d80fe39587a583a';"))
      throw Error('Review auth guard and archery preview');
    m="import {nextAsset,seasonOverlay,featureOverlay} from './next-gateway.mjs';\n"+m;
    m=one(m,hook,"if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/refresh/next/'))return nextAsset(req,env,u);\n  "+hook);
    const base='kyudoOverlay(u.pathname,await res.text(),event)';
    if(m.split(base).length!==3)throw Error('Kyudo responses');
    m=m.replaceAll(base,'seasonOverlay(u.pathname,'+base+')');
    m=one(m,"      return new Response(result.body,{headers:result.headers});\n    }\n  \n    if(p==='/dev/platform/grand-prix/daily')",
      "      return featureOverlay(req,file,result);\n    }\n  \n    if(p==='/dev/platform/grand-prix/daily')");
  }
  if(m.indexOf('return nextAsset(req,env,u)')<=m.indexOf('if(!ok)return page')||m.indexOf('if(!ok)return page')<0)
    throw Error('DEV guard');
  if(!m.includes('return nextArena(req,env,u)')){
    m=one(m,'{nextAsset,seasonOverlay,featureOverlay}', '{nextAsset,nextArena,seasonOverlay,featureOverlay}');
    const platform="if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/')){";
    m=one(m,platform,platform+"\n    if(p.startsWith('/dev/platform/next/'))return nextArena(req,env,u);");
    updated['refresh-gateway.mjs']=one(mods['refresh-gateway.mjs'],"connect-src 'self';","connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev;");
  }
  if(m.indexOf('return nextArena(req,env,u)')<=m.indexOf('if(!ok)return page'))throw Error('Arena guard');
  if(patch.tables&&!m.includes('return nextTable(req,env,u)')){
    m=one(m,'{nextAsset,nextArena,seasonOverlay,featureOverlay}','{nextAsset,nextArena,nextTable,seasonOverlay,featureOverlay}');
    const after="if(p.startsWith('/dev/platform/next/'))return nextArena(req,env,u);";
    m=one(m,after,after+"\n    if(p.startsWith('/dev/platform/table/'))return nextTable(req,env,u);");
  }
  if(patch.tables&&m.indexOf('return nextTable(req,env,u)')<=m.indexOf('if(!ok)return page'))throw Error('Table guard');
  const refresh='refresh-gateway.mjs';
  const frameImport="import {lobbyHeaders} from './next-gateway.mjs';\n";
  if(patch.lobby){
    const hook="  const meta={...headers,'Content-Type':types[ext]};";
    const use="  if(ext==='html')Object.assign(meta,lobbyHeaders(req,u,meta));";
    const src=updated[refresh];
    if(!src||!gateway.includes('export function lobbyHeaders(')||
       !src.includes("frame-ancestors 'none'")||!src.includes("'X-Frame-Options':'DENY'")||
       !src.includes('export function refreshGames(req,u,tracker){')||
       src.indexOf(hook)<src.indexOf('export function refreshGames(')||
       src.indexOf(hook)>src.indexOf("if(req.method==='HEAD')return new Response(null,{headers:meta});"))
      throw Error('Review DEV game frame policy');
    if(src.includes('lobbyHeaders')){
      if(!src.startsWith(frameImport)||!src.includes(hook+'\n'+use)||src.split('lobbyHeaders').length!==3)
        throw Error('Changed DEV game frame guard');
    }else updated[refresh]=frameImport+one(src,hook,hook+'\n'+use);
  }else if(updated[refresh]?.includes('lobbyHeaders'))throw Error('Missing lobby policy');
  if(patch.lounge?.length){
    const names=patch.lounge;
    if(!names.includes('/dev-player.js')||names.some(k=>!/^\/[a-z0-9-]+\.(?:mjs|js|css)$/.test(k))||
      !m.includes('d7e2a2c63832b551318bb7d4ea0b6d639ef797d3'))throw Error('Review existing DEV features');
    const hook="      const result=await env.FEATURES.fetch('https://features.invalid'+file,{method:req.method});";
    const start='      // Start lounge client.\n',end='      // End lounge client.\n';
    const piece=start+'      if('+JSON.stringify(names)+'.includes(file))return nextAsset(req,env,{pathname:"/dev/refresh/next/awards"+file});\n'+end;
    const auth=m.indexOf("if(p.startsWith('/dev/platform/features/')){");
    if(auth<m.indexOf('if(!ok)return page')||m.indexOf(hook)<auth)throw Error('Lounge guard');
    if(m.includes(start)){
      const a=m.indexOf(start),b=m.indexOf(end)+end.length;
      if(a<auth||a>b||b!==m.indexOf(hook))throw Error('Changed DEV lounge route');
      m=one(m,m.slice(a,b),piece);
    }else m=one(m,hook,piece+hook);
  }else if(m.includes('// Start lounge client.'))throw Error('Missing DEV lounge overlay');
  if(patch.prix){
    const before="const res=await env.PLATFORM_PREVIEW.fetch('https://platform-assets.invalid'+path,{method:req.method});";
    const hook="const expanded=await nextPrix(req,env,path);";
    if(!m.includes(hook)){
      m=one(m,"{nextAsset,nextArena,nextTable,seasonOverlay,featureOverlay}",
        "{nextAsset,nextArena,nextTable,nextPrix,seasonOverlay,featureOverlay}");
      m=one(m,before,hook+"\n    if(expanded)return expanded;\n    "+before);
    }
    const rooms=m.indexOf("return env.GP_ROOM_SERVICE.fetch(");
    if(rooms<=m.indexOf("if(!ok)return page")||m.indexOf(hook)<rooms||m.indexOf(hook)>m.indexOf(before)||
      !gateway.includes('export function nextPrix(')||!m.includes("30cf61dbfa5cb5a5efd8cda9b5b746ce972be2bb"))
      throw Error('Review GP client origin');
  }else if(m.includes('await nextPrix('))throw Error('Cannot remove GP client');
  if(Object.hasOwn(meta,'asobi-island')){
    const changed=patch.island;
    if(!Array.isArray(changed)||!changed.includes('index.html')||changed.length>220||
       changed.some(k=>!/^(?:index\.html|assets\/[\w.-]+\.(?:js|css|mjs|json))$/.test(k)||k.includes('..')))
      throw Error('Review island overlay');
    const hook='  return env.ISLAND_PREVIEW.fetch(';
    const begin='  // Authenticated island extensions.\n';
    const end='  // End island extensions.\n';
    const prefix=m.indexOf(begin);
    if(prefix>=0){
      const tail=m.indexOf(end,prefix);
      if(tail<0)throw Error('Unexpected island extension');
      m=one(m,m.slice(prefix,tail+end.length),hook);
    }
    const auth=m.indexOf('if(!ok)return page');
    const protect=m.indexOf("function islandPreview(req, env, u, tracker)");
    const caller="return islandPreview(req,env,u,devTracker);";
    if(auth<0||protect<0||m.indexOf(caller)<auth||m.split(caller).length!==2||m.indexOf(hook)<protect||!m.includes("const asset = part === '/index.html' ? '/' : part;"))
      throw Error('Review island guard');
    const files=JSON.stringify(changed);
    const call=[
      '  const candidate = asset === "/" ? "index.html" : asset.slice(1);',
      '  const updated = !ws && '+files+'.includes(candidate);',
      '  const serve = request => updated ? nextAsset(request, env,',
      '    {pathname: "/dev/refresh/next/asobi-island/" + candidate}) : env.ISLAND_PREVIEW.fetch(request);',
      '  return serve('
    ].join('\n');
    m=one(m,hook,begin+call+'\n'+end);
  }
  // Two portal-only titles use separate, read-only preview sources. Patch
  // named text assets after the existing host, login, path and method checks.
  for(const [id,old,sha] of [
    ['treasure-rail',"    const res=await railPreview.fetch(new Request('https://rail-assets.invalid'+path,{method:req.method}));",'5e6b91e12929bd77aa3e2621cfeec3b29f20baf1'],
    ['kanji-travelers',"    const res=await env.KANJI_PREVIEW.fetch('https://kanji-assets.invalid'+path,{method:req.method});",'ab8263033012c64add820238f8272aeb0966962e']
  ]){
    if(!Object.hasOwn(meta,id))continue;
    const paths=patch.portal?.[id];
    if(!Array.isArray(paths)||!paths.includes('index.html')||paths.length>110||
      paths.some(k=>typeof k!=='string'||!/^[\w-]+\.(?:html|css|js|mjs)$/.test(k)))
      throw Error('Review preview changes '+id);
    const base="if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/"+id+"/')){";
    const guard=m.indexOf('if(!ok)return page'),route=m.indexOf(base);
    const head='    // Begin preview '+id+'\n',tail='    // End preview '+id+'\n';
    const a=m.indexOf(head);
    if(a>=0){
      const b=m.indexOf(tail,a);
      if(a<=route||b<0||b+tail.length!==m.indexOf(old))throw Error('Unexpected portal code '+id);
      m=one(m,m.slice(a,b+tail.length),'');
    }
    const offset=m.indexOf(old);
    if(guard<0||route<guard||offset<=route||!m.slice(offset,offset+400).includes(sha)||
       !m.slice(route,offset).includes("if(!['GET','HEAD'].includes(req.method))")||
       !m.slice(route,offset).includes("const path=p.slice('/dev/"+id+"'.length);"))
      throw Error('Review auth and upstream preview '+id);
    const pick=[
      '    const file=path==="/"?"index.html":path.slice(1);',
      '    if('+JSON.stringify(paths)+'.includes(file)){',
      '      const safe=new Request("https://client.invalid/",{method:req.method});',
      '      return nextAsset(safe,env,{pathname:"/dev/refresh/next/'+id+'/"+file});',
      '    }'
    ].join('\n');
    m=one(m,old,head+pick+'\n'+tail+old);
  }
  if(patch.shelf)
    updated['home-library.mjs']=await applyLibrary(updated['home-library.mjs'],patch.shelf,digest);
  updated['next-gateway.mjs']=gateway;
  const start=m.indexOf('"// Embedded only in the authenticated portal.');
  const end=m.indexOf('"+\')()</script>\';',start);
  if(start<0||end<start||!m.slice(start,end).includes('function platformQA()'))throw Error('Review QA');
  const qa=JSON.parse(m.slice(start,end+1));
  const builds=/const builds = (\{.*?\});\n/.exec(qa)?.[1];
  if(!builds)throw Error('Review QA manifest');
  const info=JSON.parse(builds);
  for(const [id,entry] of Object.entries(meta)){
    if(!/^[a-z][a-z\d-]+$/.test(id))throw Error('Game id');
    info[id]={...info[id],...entry,revision};
  }
  const revised=one(qa,builds,JSON.stringify(info).replaceAll('<','\\u003c'));
  if(revised.includes('</script>'))throw Error('QA markup');
  updated['worker.js']=m.slice(0,start)+JSON.stringify(revised)+m.slice(end+1);
  return updated;
}
