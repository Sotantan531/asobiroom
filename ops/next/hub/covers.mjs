import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {sha} from '../assets.mjs';
import {games} from './games.mjs';
import {linked} from './linked.mjs';

export const first='f1c8c485c3e9cbf352359197e9ae643d21c0c456b66f79c68d1e57bd35fc65c3';
export const anchor='    startLibrary(module.exports, ';
export function library(input) {
  const source=readFileSync(input,'utf8');
  if(sha(source)!==first)throw Error('Review DEV library before exporting covers');
  const html=JSON.parse(source.slice(source.indexOf('"'),source.lastIndexOf('"')+1).replace('"+devTracker+"',''));
  const call=html.slice(html.indexOf(anchor)+anchor.length).split(');\n  })();</script>')[0];
  const [catalog,covers]=JSON.parse('['+call+']');
  if(catalog.length!==44||new Set(catalog.map(g=>g.id)).size!==44||Object.keys(covers).length!==44)
    throw Error('Reconcile existing registered games');
  const order=/  const order = \[\n((?:    '[\w-]+',\n)+)  \];/.exec(html)?.[1];
  const ids=[...order.matchAll(/'([\w-]+)'/g)].map(m=>m[1]);
  const recent=['kyudo','darts','sector-01'];
  const arranged=ids.filter(id=>!recent.includes(id));
  recent.forEach((id,i)=>arranged.splice(i*2,0,id));
  const unique=[...new Set([...arranged,...catalog.map(g=>g.id),...linked.map(g=>g.id)])];
  if(unique.length!==Object.keys(games).length||unique.some(id=>!Object.hasOwn(games,id)))
    throw Error('Review omitted mode metadata');
  return {source,html,catalog,covers,unique,call};
}
function webp(data,id) {
  if(data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WEBP'||
    data.length<500||data.length>360000||data.readUInt32LE(4)+8!==data.length)throw Error('Invalid cover '+id);
  return 'data:image/webp;base64,'+data.toString('base64');
}
export function strips({covers,unique},replacements={},root) {
  const files={},screens={},raw={...covers};
  for(const [id,file] of Object.entries(replacements)){
    if(!unique.includes(id)||file!==id+'.webp')throw Error('Cover path '+file);
    const source=id==='sector-03'?new URL('../sector-03/sector-03.webp',import.meta.url):resolve(root,file);
    raw[id]=webp(readFileSync(source),id);
  }
  for(let i=0;i<unique.length;i+=4) {
    const strip={};
    for (const id of unique.slice(i,i+4)){
      const url=raw[id];
      if(id==='asobi-island'&&url?.startsWith('/dev/asobi-island/')){screens[id]=url;continue;}
      if(!url?.startsWith('data:image/webp;base64,'))throw Error('Missing screenshot '+id);
      const image=webp(Buffer.from(url.split(',')[1],'base64'),id);
      // The default banner and first card share the same small WebP. Let the
      // browser paint both without waiting for any additional image bundle.
      if(id==='kyudo'){screens[id]=image;continue;}
      strip[id]=image;
    }
    const json=JSON.stringify(strip);
    const path='next/hub/covers/row-'+sha(json).slice(0,20)+'.json';
    if(Object.hasOwn(files,path))throw Error('Duplicate group');
    files[path]=json;
    for(const id of Object.keys(strip))screens[id]='/dev/refresh/'+path;
  }
  return {files,screens};
}
