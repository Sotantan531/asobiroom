// All inputs are from the authenticated preview. Do not copy a preview's
// source bundle into Git. Abort on a missing or ambiguous insertion point.
import {readFileSync} from 'node:fs';
import {patchDevResults} from './dev-results.mjs';
const events=JSON.parse(readFileSync(new URL('./dev-events.json',import.meta.url),'utf8'));
export const launcher='<script defer src="/dev/platform/features/journey-launch.js"></script>';
export function patchGames(original){
  const input={...original};
  for(const [file,anchor,replacement] of events){
    if(input[file]?.split(anchor).length!==2)throw Error('Review game revision: '+file);
    input[file]=input[file].replace(anchor,()=>replacement);
  }
  const output=patchDevResults(input);
  let count=0;
  for(const path in output){
    if(!path.endsWith('.html')||output[path]===input[path])continue;
    const rx=/src="[^"]*asobi-player\.js[^"]*"/g;
    if(output[path].match(rx)?.length!==1)throw Error('Review player: '+path);
    output[path]=output[path].replace(rx,'src="/dev/platform/features/dev-player.js"');
    count++;
  }
  if(count!==18)throw Error('Review game registry');
  return output;
}
// The separate kyudo service owns its online rules, materials and builds.
// Add only the hooks at the gateway, without replacing any of these resources.
export function kyudoOverlay(path,source,event){
  if(path==='/kyudo.html')return source.replace(/<script src="\/kyudo-range\/site\/asobi-share\.js[^"]*"><\/script>/,
    '<script src="/dev/platform/features/dev-player.js"></script><script src="/dev/platform/features/asobi-share.js"></script>');
  if(path!=='/kyudo-range/game.js')return source;
  const [,anchor,replacement]=event;
  const play="window.asobiActivity?.play?.('kyudo');";
  const start=source.indexOf("window.asobiShare?.mount($('resultStage'), 'kyudo',");
  const end=source.indexOf('  renderLedger(0);',start);
  if(start<0||end<0||source.split(anchor).length!==2||source.split(play).length!==2)return source;
  const share=`window.asobiShare?.mount($('resultStage'), 'kyudo', local
    ? local.rounds[0].fields.map((field,i)=> 'チーム'+(i+1)+'　'+field.hits+'中 / '+field.shots+'射')
    : [hits+' / '+shots+'中',cfg.coach?'監督モード':pointRound()?points+'点':outdoors()?'遠的 60m':points+' pt']);
`;
  return (source.slice(0,start)+share+source.slice(end))
    .replace(play,"if(window.asobiActivity?.play)window.asobiActivity.play('kyudo');else window.asobiPlayer?.record?.('kyudo','start');")
    .replace(anchor,()=>replacement.replace('if (!cfg.coach','if (!local && !cfg.coach'));
}
export const kyudoEvent=events.find(([name])=>name==='kyudo-range/game.js');
export function extraRoutes(revision){
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected a full Git revision');
  return `
    if(p.startsWith('/dev/platform/social/')){
      const name=p.slice('/dev/platform/social/'.length);
      if(!['player','friends','leaderboard'].includes(name))return new Response(null,{status:404,headers});
      if(req.method!=='POST'||u.search||u.protocol!=='https:'||req.headers.get('Origin')!==u.origin||
        req.headers.get('Content-Type')!=='application/json'||!req.body)return new Response(null,{status:403,headers});
      if(Number(req.headers.get('Content-Length'))>(name==='player'?131072:1024))return new Response(null,{status:413,headers});
      return env.SOCIAL_SERVICE.fetch('https://social.invalid/'+name,{
        method:'POST',headers:{Origin:u.origin,'Content-Type':'application/json'},body:req.body
      });
    }
    if(p.startsWith('/dev/platform/features/')){
      if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});
      const file=p.slice('/dev/platform/features'.length);
      if(!/^\\/[a-z0-9._/-]+$/i.test(file)||file.includes('//'))return new Response(null,{status:404,headers});
      const result=await env.FEATURES.fetch('https://features.invalid'+file,{method:req.method});
      if(!result.ok||result.headers.get('X-Preview-Build')!=='${revision}')return new Response(null,{status:result.status===404?404:502,headers});
      return new Response(result.body,{headers:result.headers});
    }
  `;
}
