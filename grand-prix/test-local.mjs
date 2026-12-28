// Loopback-only workerd fixture. No Cloudflare account, remote services,
// persisted databases or WebSocket peers outside this ephemeral process.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
const {build}=require('esbuild');

function replaceOne(text,needle,replacement){
  if(text.split(needle).length!==2)throw Error('Review local fixture anchor: '+needle);
  return text.replace(needle,()=>replacement);
}
export async function local({port=0,documents=false,short=false}={}){
  const {outputFiles}=await build({
    entryPoints:[fileURLToPath(new URL('../ops/gp-worker.mjs',import.meta.url))],
    bundle:true,platform:'neutral',format:'esm',target:'es2022',charset:'utf8',
    write:false,minifySyntax:false,external:['cloudflare:workers'],
    legalComments:'inline',banner:{js:readFileSync(new URL('../bowling/CANNON-LICENSE.txt',import.meta.url),'utf8')}
  });
  let script=outputFiles[0].text;
  if(documents){
    // Serve only the top-level test document. All other requests are
    // intercepted by the browser's fixture allow-list.
    const doc=readFileSync(new URL('index.html',import.meta.url),'utf8')
      .replace('<head>','<head><meta name="asobi-room" content="v1">');
    const anchor='  async fetch(req, env) {';
    script=replaceOne(script,anchor,anchor+'\n    if(new URL(req.url).pathname==="/dev/platform/grand-prix/")return new Response('+
      JSON.stringify(doc)+',{headers:{"Content-Type":"text/html;charset=utf-8"}});');
  }
  if(short){
    script=replaceOne(script,'15 * 6e4','13500');
    script=replaceOne(script,'4 * 6e4','1300');
  }
  const config=convertV4MiniflareOptions({
    host:'127.0.0.1',port,cf:false,modules:true,script,compatibilityDate:'2026-12-24',
    bindings:{GP_LOCAL:'1'},durableObjects:{GP_ROOMS:{className:'GrandPrixRoom',useSQLite:true}},
    outboundService:()=>{throw Error('Unexpected outbound request');}
  });
  if('workers' in config)config.telemetry={enabled:false};
  return new Miniflare(config);
}
if(import.meta.main){
  const mf=await local({port:+process.argv[2]||0,documents:true});
  console.log((await mf.ready).origin);
  const done=()=>mf.dispose().then(()=>process.exit(0));
  process.once('SIGTERM',done);process.once('SIGINT',done);
}
