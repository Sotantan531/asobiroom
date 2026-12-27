import {SourceTextModule} from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export const source=JSON.parse(readFileSync(process.argv[2],'utf8'));
export function library(files){
  const cache=new Map();
  function get(key){
    if(!cache.has(key)){
      assert.ok(files[key],'Missing '+key);
      cache.set(key,new SourceTextModule(files[key],{identifier:key}));
    }
    return cache.get(key);
  }
  const link=(name,owner)=>{
    const url=new URL(name,'https://dev.invalid/dev/refresh/'+owner.identifier);
    assert.ok(url.href.startsWith('https://dev.invalid/dev/refresh/'));
    return get(url.pathname.slice('/dev/refresh/'.length));
  };
  return {
    get count(){return cache.size;},
    async check(key){const m=get(key);if(m.status==='unlinked')await m.link(link);},
    async load(key){await this.check(key);const m=get(key);await m.evaluate();return m.namespace;}
  };
}
export function withSource(prefix,filenames,folder=import.meta.url){
  const m={...source};
  for(const file of filenames)m[prefix+file]=readFileSync(new URL(file,folder),'utf8');
  return library(m);
}
