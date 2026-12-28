import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {relative,resolve} from 'node:path';

export function pack(raw){
  const {buildSync,transformSync}=createRequire(import.meta.url)('esbuild');
  const cwd=fileURLToPath(new URL('.',import.meta.url));
  const result=buildSync({
    absWorkingDir:cwd,entryPoints:['visitor.js','machinery.js'],platform:'browser',
    format:'esm',target:'es2022',bundle:true,splitting:true,write:false,metafile:true,outdir:cwd,
    external:['../../labs/*','../core/*'],chunkNames:'unit-[hash]',minifySyntax:true,
    minifyWhitespace:true,minifyIdentifiers:false
  });
  const modules={};
  for(const src of Object.keys(result.metafile.inputs)){
    const key=relative(cwd,resolve(cwd,src));
    if(!Object.hasOwn(raw,key))throw Error('Unexpected medal-pusher input '+key);
  }
  for(const entry of result.outputFiles){
    const key=relative(cwd,entry.path);
    if(!/^(?:visitor|machinery|unit-[0-9A-Z]+)\.js$/.test(key))throw Error('Unexpected medal-pusher output '+key);
    if(entry.text.includes(cwd))throw Error('Absolute medal path');
    modules[key]=entry.text;
  }
  const style=raw['entrance.css']+'\n'+raw['hall.css'];
  modules['entrance.css']=transformSync(style,{loader:'css',target:'es2022',minifyWhitespace:true}).code;
  return modules;
}
