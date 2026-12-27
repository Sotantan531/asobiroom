// NODE_PATH=<Wrangler installation>/node_modules node ops/social-dev-local.mjs [port]
// Uses an ephemeral local workerd database. No cloud credentials or network.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const require=createRequire(import.meta.url);
const {Miniflare, convertV4MiniflareOptions = value=>value}=require('miniflare');
const {buildSync}=require('esbuild');
export const config=JSON.parse(readFileSync(new URL('social-dev-wrangler.jsonc',import.meta.url)));
const script=buildSync({entryPoints:[fileURLToPath(new URL(config.main,import.meta.url))],
  bundle:true,write:false,platform:'browser',target:'es2022',format:'esm',
  external:['cloudflare:workers'],loader:{'.sql':'text'}}).outputFiles[0].text;
export const {name,class_name}=config.durable_objects.bindings[0];
export function createLocal(port=0) {
  const options=convertV4MiniflareOptions({
  host:'127.0.0.1',port,cf:false,
  modules:true, script, compatibilityDate:config.compatibility_date,
  bindings:{SOCIAL_LOCAL:'1'},
  durableObjects:{[name]:{className:class_name,useSQLite:true}},
  outboundService:()=>{throw Error('Unexpected external call');}
  });
  if ('workers' in options) options.telemetry={enabled:false};
  return new Miniflare(options);
}

if(import.meta.main) {
  const port=Number(process.argv[2]??8798);
  if (!Number.isInteger(port) || port<0 || port>65535) throw Error('Invalid port');
  const mf=createLocal(port);
  console.log((await mf.ready).origin);
  const end=()=>mf.dispose().then(()=>process.exit(0));
  process.once('SIGINT',end);
  process.once('SIGTERM',end);
}
