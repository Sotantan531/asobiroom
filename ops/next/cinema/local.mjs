// Local workerd + the real Static Assets binding, never a production URL.
import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {sha} from '../assets.mjs';
import {reel} from './serve.mjs';
import {views} from './collect.mjs';

const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
const noRemote=()=>{throw Error('Unexpected request outside local QA');};
export async function serve(dir,entries,subset){
  const {tags,files}=views(entries,subset);
  const script=readFileSync(join(dir,'cinema.mjs'),'utf8');
  const data=JSON.parse(readFileSync(join(dir,'report.json'),'utf8'));
  const asset=resolve(dir,'reels');
  if(sha(script)!==data.script||data.content!==sha(JSON.stringify(tags))||
      readdirSync(asset).length!==Object.keys(files).length)throw Error('Changed local reel assets');
  const app={
    name:'cinema',modules:true,script,compatibilityDate:'2026-12-24',outboundService:noRemote,
    assets:{directory:asset,binding:'REELS',run_worker_first:true,
      routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true},
      assetConfig:{html_handling:'none',not_found_handling:'none'}}
  };
  const input=process.env.NEXT_CINEMA_PATCH;
  const gateway=input?JSON.parse(readFileSync(input,'utf8')).gateway:null;
  if(input&&(!gateway?.includes('const reelIndex='+JSON.stringify(tags)+';')||
     !gateway.includes('return reel(req,env,u,reelIndex)')))throw Error('Review DEV reel route');
  const proxy={
    name:'shelf',modules:true,compatibilityDate:'2026-12-24',outboundService:noRemote,
    serviceBindings:{NEXT_CINEMA:'cinema'},
    script:(gateway||'const index='+JSON.stringify(tags)+';\n'+reel.toString())+
      `\nexport default {fetch(req,env){
        const u=new URL(req.url);
        if(!['127.0.0.1','localhost'].includes(u.hostname))return new Response(null,{status:403});
        const file=new URL('https://asobiroom-dev.aza106302.workers.dev');
        file.pathname=u.pathname; file.search=u.search;
        if(!u.pathname.startsWith('/dev/refresh/next/reels/'))return new Response(null,{status:404});
        return ${gateway?'nextAsset(new Request(file,req),env,file)':'reel(new Request(file,req),env,file,index)'};
      }};`
  };
  const options=convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[proxy,app]});
  if('workers' in options)options.telemetry={enabled:false};
  return new Miniflare(options);
}

if(import.meta.main){
  const [,,dir,review]=process.argv;
  const data=JSON.parse(readFileSync(review||new URL('./manifest.json',import.meta.url),'utf8'));
  const mf=await serve(dir,data,process.argv[4]==='selection'?Object.keys(data):undefined);
  console.log((await mf.ready).origin);
  const done=()=>mf.dispose().then(()=>process.exit(0));
  process.once('SIGTERM',done);
  process.once('SIGINT',done);
}
