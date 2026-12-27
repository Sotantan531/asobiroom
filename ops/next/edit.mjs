import {readFileSync} from 'node:fs';
// Prepare every change in memory. Stop before touching any caller-owned
// assets if a path, anchor or initial version differs from the reviewed one.
export function edit(files,name,source,prefix=name+'/'){
  if(!/^[a-z][\w-]+$/.test(name))throw Error(name);
  const root='/dev/refresh/next/'+name+'/';
  const patch={};
  const read=file=>readFileSync(new URL(file,source),'utf8');
  const add=(path,contents)=>{
    const k='next/'+name+'/'+path;
    if(Object.hasOwn(files,k)||Object.hasOwn(patch,k)||!contents)throw Error('Occupied or empty '+k);
    patch[k]=contents;
  };
  function asset(...paths){for(const path of paths)add(path,read(path));}
  function change(path,...pairs){
    const key=prefix+path;
    let text=patch[key]??files[key];
    for(const [anchor,fresh] of pairs){
      if(!anchor||typeof text!=='string'||text.split(anchor).length!==2)
        throw Error('Review '+key+' / '+anchor.slice(0,69));
      text=text.replace(anchor,()=>fresh);
    }
    patch[key]=text;
  }
  return {root,read,asset,add,change,commit(){Object.assign(files,patch);}};
}
