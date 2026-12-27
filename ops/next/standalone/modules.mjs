import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {relative} from 'node:path';

// Bundle local imports, using only installed build tools. The shared room,
// score sheets, QR code and result poster stay on demand.
export function modules(files,game,entries,external=[]){
  if(!/^[a-z0-9-]+$/.test(game))throw Error('Game path');
  const base=fileURLToPath(new URL('../'+game+'/',import.meta.url));
  const {buildSync}=createRequire(import.meta.url)('esbuild');
  const {outputFiles}=buildSync({
    absWorkingDir:base,outdir:base,entryPoints:entries,
    bundle:true,write:false,platform:'browser',format:'esm',splitting:true,
    target:'es2022',charset:'utf8',minify:true,external:['../core/*',...external],
    chunkNames:'part-[hash]',allowOverwrite:false
  });
  for(const {path,text} of outputFiles){
    const name=relative(base,path);
    const dest='next/'+game+'/'+name;
    if(!/^[\w-]+\.js$/.test(name)||Object.hasOwn(files,dest))throw Error('Review '+name);
    files[dest]=text;
  }
}
