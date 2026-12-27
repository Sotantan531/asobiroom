// Only checked files from the pinned npm tarball. Build a same-origin ES
// module with the exports actually used by MIDNIGHT GYMKHANA, including
// the new port scenery. The original license travels with the bundle.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {sha} from '../assets.mjs';

export async function rendererSource(sources,dir=process.env.NEXT_VENDOR){
  const tarball=join(dir,'three-0.186.1.tgz');
  if(sha(readFileSync(tarball))!=='8cd068708ea44f2c73c944b1cead2ba2f0d5c15c8fc194e5700f4e4f4a033fe7')
    throw Error('Review the npm archive three@0.186.1');
  const read=p=>execFileSync('tar',['-xOf',tarball,'package/'+p],{encoding:'utf8',maxBuffer:6000000});
  const license=read('LICENSE');
  const {build}=createRequire(import.meta.url)('esbuild');
  const names=new Set(sources.flatMap(src=>Array.from(src.matchAll(/\bTHREE\.([\w$]+)/g),m=>m[1])));
  if(!names.has('WebGLRenderer')||names.has('default'))throw Error('Three imports');
  const r=await build({
    stdin:{contents:"export {"+Array.from(names).sort().join(',')+"} from './three.module.js';",loader:'js'},
    bundle:true,minify:true,format:'esm',target:'es2022',platform:'browser',write:false,
    plugins:[{name:'pinned-three',setup(api){
      api.onResolve({filter:/.*/},({path})=>{
        if(!['./three.module.js','./three.core.js'].includes(path))throw Error('Review '+path);
        return {path:path.slice(2),namespace:'pinned-three'};
      });
      api.onLoad({filter:/.*/,namespace:'pinned-three'},({path})=>({contents:read('build/'+path),loader:'js'}));
    }}]
  });
  return '/*!\n'+license+'\n*/\n'+r.outputFiles[0].text;
}
