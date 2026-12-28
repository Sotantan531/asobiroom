// Only the private daily referee. Build with the actual Date implementation.
// Shared game physics are bundled with their license. No timers or D1.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const {build}=createRequire(import.meta.url)('esbuild');
const path=name=>fileURLToPath(new URL('../../../'+name,import.meta.url));
const config=JSON.parse(readFileSync(path('ops/daily-gp-wrangler.jsonc')));
const binding=config.durable_objects?.bindings;
if(config.name!=='asobiroom-daily-gp-dev'||config.workers_dev!==false||config.preview_urls!==false||
   config.main!=='daily-gp-worker.mjs'||config.compatibility_date!=='2026-12-24'||
   binding?.length!==1||binding[0].name!=='DAILY_GP'||binding[0].class_name!=='DailyBoard'||
   config.d1_databases||config.routes)throw Error('Check DEV daily service and existing binding');
const directory=path('ops');
const {outputFiles}=await build({
  stdin:{contents:readFileSync(path('ops/daily-gp-worker.mjs'),'utf8'),loader:'js',resolveDir:directory},
  bundle:true,platform:'neutral',format:'esm',target:'es2022',charset:'utf8',
  write:false,minifySyntax:false,external:['cloudflare:workers'],
  legalComments:'inline',banner:{js:readFileSync(path('bowling/CANNON-LICENSE.txt'),'utf8')}
});
const src=outputFiles[0].text;
if(!src.includes('cloudflare:workers')||!src.includes('DAILY_GP')||
  !src.includes('DailyBoard')||!src.includes('https://daily-gp.invalid/daily')||
  !src.includes('Copyright')||src.includes('DB_NAME')||src.includes('/workspace/')||
  src.includes('dailyLocal(')||src.includes('asobiroom.net/api/'))throw Error('Review private daily code');
const sha=createHash('sha256').update(src).digest('hex');
if(!process.argv[2])throw Error('Provide bundle output path');
writeFileSync(process.argv[2],src);
console.log('Daily challenge',sha,Buffer.byteLength(src));
