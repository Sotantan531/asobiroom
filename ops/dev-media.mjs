// Scope previews of unreleased games to the existing authenticated library.
// Only allow measured, silent WebM files built from the matching DEV rules.
export function mediaPatch(html,ids,revision) {
  if(!/^[a-f0-9]{40}$/.test(revision)||!ids.every(id=>/^[a-z0-9-]+$/.test(id))||new Set(ids).size!==ids.length)throw Error('Review media list');
  const replace=(from,to)=>{
    if(html.split(from).length!==2)throw Error('Review DEV media anchor '+from.slice(0,30));
    html=html.replace(from,()=>to);
  };
  for(const id of ids)if(!html.includes('"id":"'+id+'"'))throw Error('Unknown game '+id);
  const init=`<script>
    (() => {
      const invited=()=>/^#(?:journey$|friend=[A-F0-9]{20}$|f[A-Za-z0-9_-]{14}$)/.test(location.hash);
      function load(){
        if(document.getElementById('journey-loader'))return;
        const el=document.createElement('script');
        el.id='journey-loader';
        el.src='/dev/platform/features/journey-launch.js';
        el.onerror=()=>el.remove();
        document.head.append(el);
      }
      document.addEventListener('DOMContentLoaded',()=>{if(invited())load();},{once:true});
      addEventListener('hashchange',()=>{if(invited())load();});
      addEventListener('dev:profile-open',load);
    })();
  </script>`;
  replace('<script defer src="/dev/platform/features/journey-launch.js"></script>',init);
  replace('window.platformProfile?.(arc,games);',"window.platformProfile?.(arc,games);if(tab==='profile')dispatchEvent(new Event('dev:profile-open'));");
  replace("guide: !g.dev ? 'https://asobiroom.net/games.html#' + (guideIds[g.id] || g.id) : '',",
    "guide: !g.dev ? '/dev/platform/features/guides/' + g.id + '/' : '',");
  replace('href="/guides/kyudo/#enteki"', 'href="/dev/platform/features/guides/kyudo/#enteki"');
  replace("extra.help ? '詳しい遊び方' : '遊び方'","['darts','reversi'].includes(g.id) ? '攻略・実戦練習' : '攻略・プレイ動画'");
  const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  replace('>ASOBI GRAND PRIX</a><a href="/dev/platform/grand-prix/#daily">デイリー大会</a>',
    '>'+icon('M5 21V4M5 5C11 1 13 9 20 4V14C13 19 11 10 5 14')+'ASOBI GRAND PRIX</a><a href="/dev/platform/grand-prix/#daily">'+icon('M7 4H17V9A5 5 0 0 1 7 9ZM7 6H3C3 11 5 12 8 12M17 6H21C21 11 19 12 16 12M12 14V20M7 20H17')+'デイリー大会</a>');
  replace('.ap-prix a:hover{text-decoration-thickness:2px}',`
    .ap-deck .ap-prix{gap:7px;margin:0 0 12px}
    .ap-deck .ap-prix a{padding:0 12px;background:var(--ap-top);border:1px solid var(--ap-edge);border-radius:11px;justify-content:center;gap:7px;color:var(--ap-ink);min-height:44px;text-decoration:none;font-weight:700}
    .ap-deck .ap-prix svg{color:var(--ap-brand);flex:none}
    .ap-deck .ap-prix a:hover{border-color:var(--ap-brand);color:var(--ap-brand)}
    @media(max-width:600px){.ap-deck .ap-prix a{flex:1 1 auto;font-size:clamp(11px,3.2vw,13px);gap:4px;padding:0 5px}.ap-deck .ap-prix small{display:none}}
  `);
  if(ids.length){
    replace("video.className = 'ap-clip';","video.className = 'ap-clip';if(src.startsWith('/dev/platform/dev-clips/')){video.style.objectFit='contain';video.style.background='#102032';}");
    replace('const clips = new Set([','const clips = new Set(['+ids.map(id=>JSON.stringify(id)+',').join(''));
    replace("'/dev/platform/assets/home/previews/'+g.id+'.webm?v=87689c4a1e'",
      "g.dev?'/dev/platform/dev-clips/'+g.id+'.webm?v="+revision.slice(0,10)+"':'/dev/platform/assets/home/previews/'+g.id+'.webm?v=87689c4a1e'");
    replace("clip.title='公開版のプレイ動画';","clip.title=g.dev?'開発中のプレイ動画':'公開版のプレイ動画';");
    replace('動画は公開版のプレイ映像です','開発中の作品にはDEVの映像を使用しています');
  }
  return html;
}

export function mediaRoute(revision){
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid media revision');
  return `
    if(p.startsWith('/dev/platform/dev-clips/')){
      if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
      const file=p.slice('/dev/platform/dev-clips'.length);
      if(!/^\\/[a-z0-9-]+\\.webm$/.test(file))return new Response(null,{status:404,headers});
      const res=await env.DEV_CLIPS.fetch('https://clips.invalid'+file,{method:req.method});
      if(!res.ok||res.headers.get('X-Preview-Build')!=='${revision}')return new Response(null,{status:res.status===404?404:502,headers});
      return new Response(res.body,{headers:res.headers});
    }
  `;
}

// Incremental update: keep all known videos and the original public revision.
// Never infer the existence of a video from a directory or catalogue entry.
export function updateLibraryClips(html,ids,previous,revision){
  if(![previous,revision].every(x=>/^[a-f0-9]{40}$/.test(x)))throw Error('Review clip version');
  const catalogue=JSON.parse(/startLibrary\(module.exports, (\[.*?\]), \{/.exec(html)[1]);
  const bucket='const clips = new Set([';
  const prior=html.split(bucket)[1]?.split('])')[0];
  const url=tag=>"'/dev/platform/dev-clips/'+g.id+'.webm?v="+tag.slice(0,10)+"'";
  if(!prior||!ids.length||new Set(ids).size!==ids.length||html.split(bucket).length!==2||
     html.split(url(previous)).length!==2)throw Error('Review previous clip code');
  const additional=[];
  for(const {id,dev} of catalogue){
    if(!dev)continue;
    const known=prior.includes(JSON.stringify(id));
    if(known&&!ids.includes(id))throw Error('Missing prior clip');
    if(!known&&ids.includes(id)){
      if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid game');
      additional.push(JSON.stringify(id)+',');
    }
  }
  return html.replace(bucket,bucket+additional.join('')).replace(url(previous),url(revision));
}
