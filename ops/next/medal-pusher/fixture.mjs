// The approved fixture never needs to be unpacked into a checkout.
import fs from 'node:fs';
import {posix} from 'node:path';
import {apply,gameSources} from './apply.mjs';

export const old=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
export const candidate={...old};
apply(candidate);
export const base='labs/medal-pusher/',ext='next/medal-pusher/';
export function modules(files){
  const cache=new Map();
  function inline(key){
    if(cache.has(key))return cache.get(key);
    if(!Object.hasOwn(files,key))throw Error('Unknown test module '+key);
    const raw=files[key].replace(/from\s*(['"])(\.\.?\/[-./a-zA-Z0-9]+\.js)\1/g,(_,q,name)=>
      'from '+q+inline(posix.join(posix.dirname(key),name))+q);
    const url='data:text/javascript;base64,'+Buffer.from(raw).toString('base64');
    cache.set(key,url);
    return url;
  }
  return key=>import(inline(key));
}
const source={...candidate};
for(const [k,v]of Object.entries(gameSources()))source[ext+k]??=v;
export const get=modules(source),prior=modules(old);
export const C=await get('next/vendor/cannon-es-0.20.0.js');
export const T=await get('next/vendor/three-0.170.0.js');
