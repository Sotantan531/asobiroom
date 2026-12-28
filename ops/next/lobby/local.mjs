// Loopback-only workerd with an ephemeral SQLite namespace.
// All static requests are handled by the browser's local asset allowlist.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {compose} from './build.mjs';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
export async function local(source,customize=x=>x,serve=null){
  const script=customize(await compose(source));
  const opt=convertV4MiniflareOptions({
    host:'127.0.0.1',port:0,cf:false,modules:true,script,compatibilityDate:'2026-12-24',
    bindings:{GP_LOCAL:'1'},durableObjects:{GP_ROOMS:{className:'GrandPrixRoom',useSQLite:true}},
    ...(serve?{serviceBindings:{STATIC:serve}}:{}),
    outboundService:()=>{throw Error('No external requests allowed');}
  });
  if('workers' in opt)opt.telemetry={enabled:false};
  return new Miniflare(opt);
}

if(import.meta.main){
  const mf=await local(process.argv[2],script=>{
    if(!process.argv[3])return script;
    const doc=JSON.parse(readFileSync(process.argv[3],'utf8'))['next/grand-prix/grand-prix/index.html'];
    const needle='  async fetch(req, env) {';
    if(typeof doc!=='string'||script.split(needle).length!==2)throw Error('Review loopback GP document');
    return script.replace(needle,()=>needle+
      '\n    if(new URL(req.url).pathname==="/dev/platform/grand-prix/"&&req.method==="GET")return new Response('+
      JSON.stringify(doc)+',{headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"frame-src \'self\'; connect-src \'self\' ws://127.0.0.1:*"}});');
  });
  console.log((await mf.ready).origin);
  const close=()=>mf.dispose().then(()=>process.exit(0));
  process.once('SIGTERM',close);process.once('SIGINT',close);
}
