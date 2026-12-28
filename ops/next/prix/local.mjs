// Run the exact private GP referee and the selected DEV asset bundles in an
// ephemeral, outbound-blocked local fixture. No cookies or live scores.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {legacy} from './pack.mjs';

const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
const entry=fileURLToPath(new URL('../../gp-worker.mjs',import.meta.url));
const license=readFileSync(new URL('../../../bowling/CANNON-LICENSE.txt',import.meta.url),'utf8');
export const room=(await build({
  entryPoints:[entry],bundle:true,platform:'neutral',format:'esm',target:'es2022',charset:'utf8',
  write:false,minifySyntax:false,external:['cloudflare:workers'],
  legalComments:'inline',banner:{js:license}
})).outputFiles[0].text;

export async function offline(folder,preview){
  legacy(preview);
  const {nextPrix}=await import(pathToFileURL(resolve(folder,'next-gateway.mjs')));
  const {default:world}=await import(pathToFileURL(resolve(folder,'world.mjs')));
  const {default:base}=await import(pathToFileURL(resolve(preview)));
  const env={NEXT_WORLD:{fetch:(url,init)=>world.fetch(new Request(url,init))}};
  const gate='  async fetch(req, env) {';
  if(room.split(gate).length!==2)throw Error('Review GP entry');
  const script=room.replace(gate,gate+`
    if(!new URL(req.url).pathname.startsWith('/dev/platform/grand-prix/rooms/'))
      return env.STATIC.fetch(new Request(req.url,{method:req.method}));`);
  const config=convertV4MiniflareOptions({
    host:'127.0.0.1',port:0,cf:false,modules:true,script,compatibilityDate:'2026-12-24',
    bindings:{GP_LOCAL:'1'},durableObjects:{GP_ROOMS:{className:'GrandPrixRoom',useSQLite:true}},
    serviceBindings:{
      STATIC:async req=>{
        const u=new URL(req.url);
        if(!u.pathname.startsWith('/dev/platform/')||!['HEAD','GET'].includes(req.method))return new Response(null,{status:404});
        const path=u.pathname.slice('/dev/platform'.length);
        const origin=await nextPrix(req,env,path)||await base.fetch(new Request('https://platform-assets.invalid'+path,{method:req.method}));
        const headers=new Headers(origin.headers);
        if(headers.has('Content-Security-Policy')){
          headers.set('Content-Security-Policy',headers.get('Content-Security-Policy')
            .replace('wss://asobiroom-dev.aza106302.workers.dev','ws://'+u.host));
        }
        return new Response(origin.body,{status:origin.status,headers});
      }
    },
    outboundService:()=>{throw Error('No external service allowed');}
  });
  if('workers' in config)config.telemetry={enabled:false};
  return new Miniflare(config);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  if(process.argv[2]==='bundle')writeFileSync(join(process.argv[3],'room.mjs'),room);
  else{
    const app=await offline(process.argv[2],process.argv[3]);
    console.log((await app.ready).origin);
    const close=()=>app.dispose().then(()=>process.exit(0));
    process.once('SIGTERM',close);process.once('SIGINT',close);
  }
}
