// Keep gameplay, physics, spectator rendering and film dependencies lazy.
// Bundle only the reviewed navigation modules on the actual client graph.
// All output stays beside race.html so relative paths retain their meaning.
import {createRequire} from 'node:module';
import {basename} from 'node:path';
import {root} from './pack.mjs';
const {build}=createRequire(import.meta.url)('esbuild');
const base=root+'/grand-prix/';
const deferred=['./cast-sport.mjs','./cast-classics.mjs','./dart-round.mjs','./daily-puzzle.mjs'];
export async function entrance(files){
  const staged={};
  const inputSizes={};
  const result=await build({
    entryPoints:['./prix.mjs'],format:'esm',platform:'browser',target:'es2022',charset:'utf8',
    bundle:true,splitting:true,write:false,metafile:true,legalComments:'inline',
    minifyWhitespace:true,minifySyntax:true,minifyIdentifiers:false,
    outdir:'gp-browser-only',outExtension:{'.js':'.mjs'},chunkNames:'gate-[hash]',
    plugins:[{name:'client-files',setup(build){
      build.onResolve({filter:/.*/},arg=>{
        if(arg.kind==='dynamic-import'&&deferred.includes(arg.path))return {path:arg.path,external:true};
        if(!/^\.\/[a-z-]+\.mjs$/.test(arg.path)||!Object.hasOwn(files,base+arg.path.slice(2)))
          throw Error('Unlisted GP import '+arg.path);
        return {path:arg.path.slice(2),namespace:'stadium'};
      });
      build.onLoad({filter:/.*/,namespace:'stadium'},arg=>{
        const src=files[base+arg.path];
        inputSizes[arg.path]=Buffer.byteLength(src);
        return {contents:src,loader:'js'};
      });
    }}]
  });
  let bytes=0;
  for(const output of result.outputFiles){
    const key=basename(output.path);
    if(!/^(?:prix|gate-[A-Z0-9]+)\.mjs$/.test(key)||Object.hasOwn(staged,base+key)||
       key!=='prix.mjs'&&Object.hasOwn(files,base+key)||output.text.includes(process.cwd()))throw Error('Review GP chunk '+key);
    staged[base+key]=output.text;
    bytes+=output.contents.length;
  }
  if(!staged[base+'prix.mjs']||Object.keys(staged).length>12)throw Error('Unexpected GP split');
  for(const [name,out] of Object.entries(result.metafile.outputs)){
    if(!out.entryPoint?.endsWith(':prix.mjs'))continue;
    const delayed=out.imports.filter(t=>t.kind==='dynamic-import');
    if(delayed.length<3)throw Error('Unexpected eager loads in '+name);
  }
  Object.assign(files,staged);
  return bytes-inputSizes['prix.mjs'];
}
