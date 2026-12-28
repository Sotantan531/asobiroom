// node ops/next/sector-03/test-retired.mjs
import assert from 'node:assert/strict';
import {payload} from '../build.mjs';
import {sha} from '../assets.mjs';
import {integrate,nextAsset} from '../gateway.mjs';
import {mediaRoute} from '../../dev-media.mjs';
import {retireStoreClip} from './retired.mjs';

const old='0c09efb8182f79119878b105ca37fae878a13d2f';
const revision='a'.repeat(40);
const media=JSON.stringify(JSON.stringify({
  'sector-03':'/dev/platform/dev-clips/sector-03.webm?v='+old.slice(0,10),
  'sector-04':'/dev/platform/dev-clips/sector-04.webm?v='+old.slice(0,10),
}));
const route=`if(!ok)return page(403);\n`+mediaRoute(old)+'\nconst clips='+media+';';
const updated=retireStoreClip(route);
assert.equal(retireStoreClip(updated),updated);
assert(!updated.includes('/dev/platform/dev-clips/sector-03.webm'));
assert(updated.includes('/dev/platform/dev-clips/sector-04.webm'));
assert.throws(()=>retireStoreClip(route.replace('if(!ok)','if(ok)')));
const play=new Function('return async (req,p,env,headers,ok,page)=>{'+updated+'}')();
const base='https://asobiroom-dev.aza106302.workers.dev';
const env={DEV_CLIPS:{fetch:async()=>new Response(null,{headers:{'X-Preview-Build':old}})},
  NEXT_ASSETS:{fetch(){throw Error('Retired overlay requested upstream');}}};
for(const method of ['GET','HEAD']){
  for(const id of ['03','04']){
    const p='/dev/platform/dev-clips/sector-'+id+'.webm';
    const res=await play(new Request(base+p,{method}),p,env,{},true);
    assert.equal(res.status,id==='03'?404:200);
  }
  for(const path of ['patrol.js','studio-floor.js','booth.js','cassette.js','service.js','arrival.js','shift-view.js','shift-desk.js','duty.css']){
    const url=new URL('/dev/refresh/next/sector-03/'+path,base);
    const res=await nextAsset(new Request(url,{method}),env,url);
    assert.equal(res.status,404);
    assert.match(res.headers.get('X-Robots-Tag'),/noindex/);
  }
}

const input={'sector-03/broadcast.html':'old','sector-03/covers/play.webp':'image'};
const make=(before,ids)=>payload({},before,ids,revision,'test').patch;
const patch=make(input,['sector-03']);
assert.deepEqual(patch.changes03['broadcast.html'],[sha('old'),null]);
assert.deepEqual(patch.changes03['covers/play.webp'],[sha('image'),null]);
assert.throws(()=>make(input,['sector-01']),/Removed/);
assert.throws(()=>make({'sector-03/index.html':'warehouse'},['sector-03']),/Removed/);
assert.throws(()=>make({'sector-01/game.js':'game'},['sector-03']),/Removed/);
const source='export default '+JSON.stringify({files:{'broadcast.html':'old','index.html':'warehouse'}});
const mods={'sector03-assets.mjs':source,'refresh-assets.mjs':source};
const reject=(edits,changes={})=>assert.rejects(integrate(mods,{...patch,changes03:edits,changes},sha),/Unexpected removal/);
await reject({'broadcast.html':[sha('unexpected change'),null]});
await reject({'index.html':[sha('warehouse'),null]});
await reject({}, {'game.js':[sha('game'),null]});
console.log('PASS retired clip, nine overlay paths, scoped deletions and conflict checks');
