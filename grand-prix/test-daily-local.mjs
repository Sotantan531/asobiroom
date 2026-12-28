// Loopback-only daily fixture. A fixed offset from the real clock lets the
// same Worker and browser play future dates, with real elapsed times.
// The test clock is compiled into this local process, never an HTTP/header
// control and never accepted by the deployable entrypoint.
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
const {build}=require('esbuild');

function replaceOne(text,needle,replacement){
  if(text.split(needle).length!==2)throw Error('Review local fixture near '+needle);
  return text.replace(needle,()=>replacement);
}
export async function dailyOptions({day,port=0,legacy,start=Date.now()}={}){
  const input=new URL('../ops/daily-gp-worker.mjs',import.meta.url);
  let contents=readFileSync(legacy||input,'utf8');
  if(legacy&&createHash('sha256').update(contents).digest('hex')!==
      'b104eca5cee0e3d6d0310b089663a9730ad14f02b8f69bafbe8d524cbfe91835')
    throw Error('Review previous daily-gp-worker.mjs for migration test');
  if(day){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Expected local fixture day');
    const offset=Date.parse(day+'T12:00:00+09:00')-start;
    if(!Number.isSafeInteger(offset))throw Error('Expected local fixture date');
    const clock='(Date.now()+('+offset+'))';
    contents=replaceOne(contents,'} = challenge();','} = challenge('+clock+');');
    contents=replaceOne(contents,'now = Date.now(), event','now = '+clock+', event');
    contents=replaceOne(contents,'+ 86400000);','+ 86400000-('+offset+'));');
  }
  const {outputFiles}=await build({
    stdin:{contents,loader:'js',resolveDir:fileURLToPath(new URL('.',input))},
    bundle:true,platform:'neutral',format:'esm',target:'es2022',charset:'utf8',
    write:false,minifySyntax:false,external:['cloudflare:workers'],
    legalComments:'inline',banner:{js:readFileSync(new URL('../bowling/CANNON-LICENSE.txt',import.meta.url),'utf8')}
  });
  const config=convertV4MiniflareOptions({
    host:'127.0.0.1',port,cf:false,modules:true,script:outputFiles[0].text,compatibilityDate:'2026-12-24',
    bindings:{GP_LOCAL:'1'},durableObjects:{DAILY_GP:{className:'DailyBoard',useSQLite:true}},
    outboundService:()=>{throw Error('Unexpected outbound request');}
  });
  if('workers' in config)config.telemetry={enabled:false};
  return config;
}
export async function dailyLocal(options){
  return new Miniflare(await dailyOptions(options));
}
if(import.meta.main){
  const mf=await dailyLocal({day:process.argv[2],port:+process.argv[3]||0});
  console.log((await mf.ready).origin);
  const done=()=>mf.dispose().then(()=>process.exit(0));
  process.once('SIGTERM',done);process.once('SIGINT',done);
}
