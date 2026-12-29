// Exercise the exact connector transform without access to any live account.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gardenSurface} from './dev-surface.mjs';

const digest=s=>createHash('sha256').update(s).digest('hex');
const from='a'.repeat(40), revision='b'.repeat(40);
const override="  if(key==='sector-01/hud.js')meta['X-Asobiroom-Preview']='"+from+"';";
const table={
  'sector-01/index.html':'<meta name="robots" content="noindex,nofollow,noarchive">'+
    '<meta name="asobiroom-preview" content="'+from+'"><script src="game.js"></script>',
  'sector-01/game.js':'// independent game changes',
  'sector-02/index.html':'<p>separate preview</p>',
  'sector-01/hud.js':'// shared controls',
};
const changes={};
for(const name of ['materials.js','shaders.js','garden.js','webgl.js']){
  const source=readFileSync(new URL('../../sector-01/'+name,import.meta.url),'utf8');
  const original=table['sector-01/'+name]='// prior '+name;
  changes[name]={before:digest(original),after:digest(source),source};
}
const a='refresh-assets.mjs',g='refresh-gateway.mjs';
const original={
  [a]:'export default '+JSON.stringify(table)+';\n',
  [g]:["const prefix='/dev/refresh/';","  'Cache-Control':'private, no-store',",override,"  return response;"].join('\n'),
  'worker.js':'// private gate',
};
const request={revision,from,changes};
const patch=await gardenSurface(original,request);
assert.deepEqual(Object.keys(patch),[a,g]);
assert.deepEqual(await gardenSurface(patch,request),patch);
const result=JSON.parse(patch[a].slice(15,-2));
for(const [path,value] of Object.entries(table)){
  const key=path.split('/').at(-1);
  if(path==='sector-01/index.html') assert.equal(result[path],value.replace(from,revision));
  else if(path.startsWith('sector-01/') && key in changes)assert.equal(result[path],changes[key].source);
  else assert.equal(result[path],value);
}
assert.equal(patch[g].split('\n').filter(s=>!s.endsWith(' // Garden surface revision')).join('\n'),original[g]);
const fail=(assets,req=request)=>assert.rejects(gardenSurface(assets,req),/precondition failed/);
await fail({...original,[a]:original[a].replace('prior garden.js','other patch')});
await fail({...original,[g]:original[g].replace('no-store','public')});
await fail({...original,[g]:original[g]+'\n'+override});
await fail(original,{...request,revision:'main'});
await fail(original,{...request,changes:{'game.js':changes['shaders.js']}});
await fail(original,{...request,changes:{'shaders.js':{...changes['shaders.js'],source:'wrong'}}});
console.log('PASS garden DEV scope, idempotence, unrelated bytes and concurrent-edit guards');
