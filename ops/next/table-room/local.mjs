// Isolated workerd tests only. All assets are already on disk and no
// service other than the local SQLite Durable Object is reachable.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {compose} from './build.mjs';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
export async function local(input,docs=null,port=0){
  let script=await compose(input);
  if(!docs&&process.env.METER==='1'){
    // Local-only, after bundling. Drain each result cursor exactly once
    // before reading the counters. Only aggregate counts leave workerd.
    const marker=/\b((?:this\.ctx\.)?(?:storage\.)?sql)\.exec\(/g;
    if(Array.from(script.matchAll(marker)).length!==14)throw Error('Inspect SQL sites before measuring');
    script=script.replace(marker,'__testMeasure($1,');
    script+=`
      function __testMeasure(sql,text,...args){
        const cursor=sql.exec(text,...args);
        const rows=cursor.toArray();
        const size=text.includes('INSERT INTO live(')?new TextEncoder().encode(args[0]).length:0;
        console.log('TABLE-METER',cursor.rowsRead,cursor.rowsWritten,sql.databaseSize,size);
        return {toArray:()=>rows};
      }
    `;
  }
  if(docs){
    // Keep browser loopback requests same-origin. Serve HTML only; all JS
    // and model assets are intercepted by the test fixture allowlist.
    const anchor='  async fetch(req, env) {';
    if(script.split(anchor).length!==2)throw Error('Missing test-only document hook');
    script=script.replace(anchor,()=>anchor+
      '\n    const html=('+JSON.stringify(docs)+')[new URL(req.url).pathname];'+
      '\n    if(typeof html==="string"&&req.method==="GET")return new Response(html,{headers:{"Content-Type":"text/html;charset=utf-8"}});\n');
  }
  const options=convertV4MiniflareOptions({
    host:'127.0.0.1',port,cf:false,modules:true,script,compatibilityDate:'2026-12-24',
    bindings:{TABLE_LOCAL:'1'},durableObjects:{TABLE_ROOM:{className:'TableRoom',useSQLite:true}},
    outboundService:()=>{throw Error('Unexpected outbound request');}
  });
  if('workers' in options)options.telemetry={enabled:false};
  return new Miniflare(options);
}
if(import.meta.main){
  const [, ,map,html,port]=process.argv;
  const mf=await local(map,html?JSON.parse(readFileSync(html,'utf8')):null,Number(port)||0);
  console.log((await mf.ready).origin);
  const done=()=>mf.dispose().then(()=>process.exit(0));
  process.once('SIGTERM',done);process.once('SIGINT',done);
}
