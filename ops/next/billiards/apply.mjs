// Patch the selected DEV export in one transaction. Never rewrite unknown
// versions of the hosts, including the online referee and game save formats.
import {readFileSync} from 'node:fs';
import {connect} from './connect.mjs';
import {optics} from './optics.mjs';

export function apply(files){
  const changes=Object.create(null);
  const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
  const edit=(file,anchor,replacement)=>{
    const key='billiards/'+file;
    const source=changes[key]??files[key];
    if(typeof source!=='string'||source.split(anchor).length!==2)
      throw Error('Review billiards DEV change '+file+' / '+anchor.slice(0,64));
    changes[key]=source.replace(anchor,()=>replacement);
  };
  connect(edit,read);
  optics(edit);
  for(const name of [
    'studio.css','theater.js','studio.js','atlas.js','adjudicate.js','solver.js','book.js',
    'diagram.js','editor.js','aim.js','pages.js',
  ]){
    const key='next/billiards/'+name;
    if(Object.hasOwn(files,key))throw Error('Review existing '+key);
    changes[key]=read(name);
  }
  Object.assign(files,changes);
}
