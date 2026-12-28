// Private DEV service build. Preserve the production identity module and
// reject unreviewed changes instead of changing shared account behaviour.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sha} from '../assets.mjs';
import {goals} from './goals.js';
import {hooks,sourceHash,xpBadge} from '../social/adapt.mjs';
import {combine,mergeDates} from './merge.js';
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
const file=name=>new URL('../../'+name,import.meta.url);
export const config=JSON.parse(readFileSync(file('social-dev-wrangler.jsonc')));
export const {name,class_name}=config.durable_objects.bindings[0];
if(config.name!=='asobiroom-social-dev'||name!=='SOCIAL_ROOM'||class_name!=='SocialRoom'||
   config.workers_dev||config.preview_urls||config.d1_databases)throw Error('Review private DEV binding');

function strict(file,expected,edits){
  let body=readFileSync(file,'utf8');
  if(sha(body)!==expected)throw Error('Identity source changed');
  for(const [before,after] of edits){
    if(body.split(before).length!==2||before===after)throw Error('Review '+before);
    body=body.replace(before,()=>after);
  }
  return body;
}
export const identity=()=>combine.toString()+'\n'+mergeDates.toString()+'\n'+strict(file('player-identity.mjs'),
  'd6997b96507f7aba68a8400e5ad97ce32789f19f1705345d5f6ac16c0a939058',[
    ['.slice(0,160)','.slice(0,640)'],
    ['.slice(0,32)','.slice(0,64)'],
    ['const result={journey:journeyPayload(value.journey)};',`const result={journey:journeyPayload(value.journey)};
      if(typeof value.public==='boolean')result.public=value.public;`],
    ['const result={...value,journey:mergeJourney(journeyPayload(old.journey),value.journey)};',
      `const result={...value,journey:mergeJourney(journeyPayload(old.journey),value.journey)};
      if(!Object.hasOwn(result,'public')&&typeof old.public==='boolean')result.public=old.public;`],
    ['best:maxima(previous.best,current.best)','best:combine(previous.best,current.best)'],
    ['earned:{...previous.earned,...current.earned}','earned:mergeDates(previous.earned,current.earned)']
  ]);
// A start and clear may have one shared timestamp in a stored result.
// The shared high-water mark still rejects every subsequent retry. The
// pair must be present, ordered, budgeted and for the same game.
export const board=()=>strict(file('social-dev-leaderboard.mjs'),
  'a72c582a3078dabbec15cc2d5de6af74ebe8208cf82ea1dca1837d950c2a09cf',[
    ...xpBadge,
    ['const games = new Set([','const games = new Set([\n  ...'+JSON.stringify(Object.keys(goals))+','],
    ['  for (const event of progress.recent) {','  let paired=null;\n  for (const event of progress.recent) {'],
    ['    if (!Number.isSafeInteger(time) || time<=high ||',`    const matching=time===high&&time>member.seen&&paired===game&&action==='clear';
    if (!Number.isSafeInteger(time) || (time<=high&&!matching) ||`],
    ['    high=time;','    high=time; paired=null;'],
    ['      rules.pending[game]=time;','      paired=game;\n      rules.pending[game]=time;']
  ]);

const replacements=new Map([
  [fileURLToPath(file(config.main)),()=>strict(file(config.main),sourceHash,hooks)],
  [fileURLToPath(file('player-identity.mjs')),identity],
  [fileURLToPath(file('social-dev-leaderboard.mjs')),board]
]);
let seen=new Set();
const {outputFiles}=await build({
  entryPoints:[fileURLToPath(file(config.main))],bundle:true,write:false,
  platform:'browser',target:'es2022',format:'esm',
  external:['cloudflare:workers'],loader:{'.sql':'text'},
  plugins:[{name:'private-progress-limits',setup(build){
    build.onLoad({filter:/\/(?:player-identity|social-dev-leaderboard|social-dev-worker)\.mjs$/},args=>{
      const make=replacements.get(args.path);
      if(!make)throw Error('Unexpected module');
      seen.add(args.path);
      return {contents:make(),loader:'js'};
    });
  }}]
});
export const script=outputFiles[0].text;
if(seen.size!==replacements.size||script.includes('asobiroom.net/api/')||script.includes('DB_NAME'))
  throw Error('Review DEV-only service');

export function createLocal(port=0){
  const options=convertV4MiniflareOptions({
    host:'127.0.0.1',port,cf:false,modules:true,script,compatibilityDate:config.compatibility_date,
    bindings:{SOCIAL_LOCAL:'1'},durableObjects:{[name]:{className:class_name,useSQLite:true}},
    outboundService:()=>{throw Error('Unexpected external call');}
  });
  if('workers' in options)options.telemetry={enabled:false};
  return new Miniflare(options);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  if(process.argv[2]==='bundle')writeFileSync(process.argv[3],script);
  else{
    const app=createLocal();
    console.log((await app.ready).origin);
    const close=()=>app.dispose().then(()=>process.exit(0));
    process.once('SIGTERM',close);process.once('SIGINT',close);
  }
}
