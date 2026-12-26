// Use only on the current authenticated asobiroom-dev worker.js with trio.mjs alongside.
function registerTrio(source,rev) {
  const anchor="if(u.hostname===RENEWAL_HOST){const gameResponse=refreshGames(req,u,devTracker);";
  if(!source.includes("if(!ok)return page(")||source.split(anchor).length!==2||
     source.indexOf(anchor)<source.indexOf("if(!ok)return page(")||source.includes('trio.mjs'))throw Error('DEV route changed');
  const route=`if(u.hostname===RENEWAL_HOST){
    const slug=p.replace(/\\/$/,'').slice(5);
    if(p.startsWith('/dev/')&&Object.hasOwn(arcadeTrio,slug)){
      if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
      return new Response(req.method==='HEAD'?null:arcadeTrio[slug],{headers:{...headers,
        'Content-Type':'text/html; charset=utf-8','X-Game-Revision':'${rev}',
        'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"
      }});
    }
  }`;
  let result="import arcadeTrio from './trio.mjs';\n"+source.replace(anchor,()=>route+anchor);
  for(const [kind,tail] of [['game-row','game-play'],['tile','tail']]){
    const a=JSON.stringify('<a class="'+kind+'" href="/dev/sector-03/">').slice(1,-1);
    if(result.split(a).length!==2)throw Error('DEV catalog changed');
    const rows=[['hanabi','花火の仕掛け人','45秒で夜空を彩るタイミングゲーム'],['koori','流氷ペンギン便','魚を集めて届ける氷上パズル・全12面'],['sushi','すし屋の名人','注文を覚えて握る記憶ゲーム・全12組']].map(([id,title,desc])=>
      '<a class="'+kind+'" href="/dev/'+id+'/"><span><b>'+title+'</b><small>'+desc+'</small></span><span class="'+tail+'">試遊 ↗</span></a>').join('');
    result=result.replace(a,()=>JSON.stringify(rows).slice(1,-1)+a);
  }
  return result;
}
export {registerTrio};
