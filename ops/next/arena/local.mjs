// Use the same installed Wrangler, esbuild and local workerd as the GP
// tests. No persistent database, telemetry, credentials or outbound requests.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=options=>options}=require('miniflare');
import {floorsPlugin} from './floors.mjs';
const {build}=require('esbuild');
export const config=JSON.parse(readFileSync(new URL('./wrangler.jsonc',import.meta.url)));
export const script=(await build({plugins:[floorsPlugin],entryPoints:[fileURLToPath(new URL(config.main,import.meta.url))],
  bundle:true,write:false,platform:'browser',target:'es2022',format:'esm',
  external:['cloudflare:workers']})).outputFiles[0].text;
export function createLocal(port=0,input) {
  // Serve the top-level document over the same loopback connection as the
  // socket. A mocked document has no connection address for local network checks.
  const docs={};
  if(input) {
    const all=JSON.parse(readFileSync(input,'utf8'));
    for(const k of Object.keys(all))if(/^next\/homerun-impact\/match-[a-f0-9]{10}\/index\.html$/.test(k)||['bowling/index.html','darts/index.html','crystal-pop/index.html','billiards/index.html','hanger-toss/index.html','homerun-impact.html','gunman.html','gravity-crash/index.html','new-year-jump/index.html','otoshidama-gacha/index.html','labs/sky-stack/index.html','labs/croon/index.html','labs/trick-shot-room/index.html','next/five-bomber/index.html','next/gymkhana/index.html','labs/steel-ball/index.html','labs/medal-pusher/index.html','choice-ten/play.html','dobon-quiz/index.html'].includes(k))
      docs['/dev/refresh/'+(k.startsWith('next/')?k:k.replace('index.html',''))]=all[k];
  }
  const source=input?script.replace('  async fetch(req, env) {',()=>`  async fetch(req, env) {
    const doc=(${JSON.stringify(docs)})[new URL(req.url).pathname];
    if(doc&&req.method==='GET')return new Response(doc,{headers:{'content-type':'text/html;charset=utf-8'}});
  `):script;
  const opts=convertV4MiniflareOptions({host:'127.0.0.1',port,cf:false,
    modules:true,script:source,compatibilityDate:config.compatibility_date,
    bindings:{ARENA_LOCAL:'1'},durableObjects:{NEXT_SESSIONS:{className:'NextArena',useSQLite:true}},
    outboundService:()=>{throw Error('Unexpected outbound request');}});
  if('workers' in opts) opts.telemetry={enabled:false};
  return new Miniflare(opts);
}
if(import.meta.main){
  if(process.argv[2]==='bundle')writeFileSync(process.argv[3],script);
  else{
    const mf=createLocal(Number(process.argv[2])||0,process.argv[3]);
    console.log((await mf.ready).origin);
    const end=()=>mf.dispose().then(()=>process.exit(0));
    process.once('SIGINT',end); process.once('SIGTERM',end);
  }
}
