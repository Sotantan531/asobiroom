// Local-only child, gateway and profile contract in workerd. The upstream
// session and all data in this test are synthetic. No CF account required.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const {Miniflare,convertV4MiniflareOptions=opt=>opt}=await import(process.env.MINIFLARE_MODULE?
  pathToFileURL(resolve(process.env.MINIFLARE_MODULE)).href:'miniflare');
const here=dirname(fileURLToPath(import.meta.url));
const directory=resolve(process.argv[2]);
const port=Number(process.argv[3]||8794);
assert.ok(Number.isInteger(port)&&port>1024&&port<65536);
const testHost='127.0.0.1:'+port;
// Optionally exercise the exact browser-facing progress script from
// the proposed portal. Only serve it to this private Playwright context.
const tracker=process.env.S11_TEST_DEV_PROGRESS?
  readFileSync(resolve(process.env.S11_TEST_DEV_PROGRESS),'utf8'):`(()=>{
  const events=JSON.parse(localStorage.getItem('fixture.log')||'[]');
  window.devArcade={
    record(id,what){events.push([id,what]);localStorage.setItem('fixture.log',JSON.stringify(events));},
    summary(){return {profile:{name:'試験担当'}};}
  };
})();`;
const source=readFileSync(resolve(here,'../dev/route.mjs'),'utf8')
  .replace("'asobiroom-dev.aza106302.workers.dev'",JSON.stringify(testHost))
  .replace('catch{return empty(502);}', 'catch(error){console.error(error.message);return empty(502);}')
  .replace('const status=upstream.status;', 'const status=upstream.status;if(status>=400)console.log("sidecar",status);');
const front=source+`
export default {fetch(request,env){
  const url=new URL(request.url);
  if((request.headers.get('Cookie')||'').split(/; */).indexOf('only-local=test')===-1)
    return new Response('test session required',{status:401});
  if(url.pathname==='/dev/')return new Response('<link rel="icon" href="data:,">LOCAL HOME',{headers:{'Content-Type':'text/html'}});
  return cathedralPreview(request,env,url,${JSON.stringify(tracker)});
}};`;
const common={compatibilityDate:'2026-09-15',modules:true,outboundService:()=>new Response(null,{status:403})};
const mf=new Miniflare(convertV4MiniflareOptions({
  host:'127.0.0.1',port,https:true,cf:false,verbose:false,
  workers:[
    {...common,name:'preview-fixture',script:front,serviceBindings:{CATHEDRAL_PREVIEW:'asobiroom-sector-11-dev'}},
    {...common,name:'asobiroom-sector-11-dev',
      script:readFileSync(resolve(directory,'worker.mjs'),'utf8'),
      durableObjects:{SECTOR_TIMES:{className:'CathedralTimes',useSQLite:true}},
      assets:{directory:resolve(directory,'public'),binding:'ASSETS',run_worker_first:true,
        routerConfig:{has_user_worker:true}}
    }
  ]
}));
console.log(String(await mf.ready));
const finish=async()=>{await mf.dispose();process.exit(0);};
process.once('SIGINT',finish);
process.once('SIGTERM',finish);
