// Run from the repository root with esbuild and Miniflare in NODE_PATH.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const config=JSON.parse(readFileSync(new URL('./wrangler.jsonc',import.meta.url)));
const code=(await build({entryPoints:['ops/baseball/worker.mjs'],target:'es2022',platform:'browser',external:['cloudflare:workers'],format:'esm',bundle:true,write:false})).outputFiles[0].text;
if(process.argv[2]==='bundle'){
  writeFileSync(process.argv[3],code);
}else{
  const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
  const doc=JSON.stringify(readFileSync('homerun-impact.html','utf8'));
  const script=code.replace('async fetch(req, env) {',s=>s+`
    if(new URL(req.url).pathname==='/homerun-impact.html')return new Response(${doc},{headers:{'content-type':'text/html;charset=utf-8'}});
    if(req.headers.get('origin')===new URL(req.url).origin){
      const headers=new Headers(req.headers);headers.set("origin","https://asobiroom.net");
      req=new Request(req,{headers});
    }`);
  if(script===code)throw Error('Unmatched local adapter');
  const opts=convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,modules:true,script,compatibilityDate:config.compatibility_date,
    durableObjects:{NEXT_SESSIONS:{className:'BaseballRoom',useSQLite:true}},
    outboundService:()=>{throw Error('Unexpected outbound request')}});
  if('workers' in opts)opts.telemetry={enabled:false};
  const mf=new Miniflare(opts);
  const url=await mf.ready;
  console.log(url.origin);
  process.on('SIGTERM',async()=>{await mf.dispose();process.exit(0)});
}
