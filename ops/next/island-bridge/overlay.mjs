// Merge changed Vite outputs into the authenticated DEV client only.
// Keep the island's private Worker, its own immutable assets and its
// WebSocket routing intact, including all existing content-hashed chunks.
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {sha} from '../assets.mjs';

function tree(dir){
  const map=new Map();
  const scan=(base='')=>{
    for(const file of readdirSync(resolve(dir,base),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
      if(file.isSymbolicLink()||file.name.includes('..'))throw Error('Unexpected client path');
      const key=base+file.name;
      if(file.isDirectory())scan(key+'/');
      else if(file.isFile())map.set(key,sha(readFileSync(resolve(dir,key))));
      else throw Error('Unexpected island build entry');
    }
  };
  scan();
  return map;
}

export function applyIsland(files,source=process.env.NEXT_ISLAND_BASE,release=process.env.NEXT_ISLAND_CANDIDATE){
  if(!source||!release||resolve(source)===resolve(release))throw Error('Supply both reviewed island builds');
  const original=tree(source);
  // ca39305e, its locked dependencies and the original game assets.
  if(sha(JSON.stringify([...original].sort()))!=='e81a0e06f682d4e2a12f989c21a5d03d0b3b43311bb70e063da9b3bfaffbecaf')
    throw Error('Review changed base island build');
  const patch=tree(release);
  const controller='next/asobi-island/';
  for(const [key,hash] of patch){
    if(original.get(key)===hash)continue;
    if(!/^(?:index\.html|assets\/[\w.-]+\.(?:js|css|mjs|json))$/.test(key)||key.includes('..')||
      Object.hasOwn(files,controller+key))throw Error('Review new island asset: '+key);
    const src=readFileSync(resolve(release,key),'utf8');
    if(sha(src)!==hash)throw Error('Inconsistent UTF-8 island asset');
    if(key==='index.html'&&(!src.includes('</head>')||!src.includes('data-game="asobi-island"')||!src.includes('content="noindex,nofollow,noarchive"')||
      !src.includes('src="./assets/index-')||!src.includes('src="./room/asobi-runtime.js"')))throw Error('Review island shell');
    files[controller+key]=src;
  }
  if(!files[controller+'index.html'])throw Error('Missing island entry point');
  return Array.from(patch.keys()).reduce((n,name)=>n+statSync(resolve(release,name)).size,0);
}
