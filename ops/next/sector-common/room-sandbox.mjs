/* Local browser tests only. The HTML is supplied via stdin and never saved.
   No Worker credentials, shared storage, telemetry or external dependencies. */
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {config,script} from '../arena/local.mjs';

const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=options=>options}=require('miniflare');
const path=process.argv[2];
if(!['/sector-11/','/dev/refresh/sector-01/'].includes(path))throw Error('Unknown route');
const html=readFileSync(0,'utf8');
const marker='  async fetch(req, env) {';
if(script.split(marker).length!==2)throw Error('Check DEV worker');
const combined=script.replace(marker,()=>marker+`
   if(new URL(req.url).pathname===${JSON.stringify(path)}&&req.method==='GET')
     return new Response(${JSON.stringify(html)},{headers:{'content-type':'text/html;charset=utf-8'}});
  `);
const options=convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,
  modules:true,script:combined,compatibilityDate:config.compatibility_date,
  bindings:{ARENA_LOCAL:'1'},durableObjects:{NEXT_SESSIONS:{className:'NextArena',useSQLite:true}},
  outboundService:()=>{throw Error('External request is forbidden');}});
if('workers' in options)options.telemetry={enabled:false};
const app=new Miniflare(options);
console.log((await app.ready).origin);
const end=()=>app.dispose().then(()=>process.exit(0));
process.once('SIGINT',end);
process.once('SIGTERM',end);
