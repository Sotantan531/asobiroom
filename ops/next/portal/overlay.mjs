// Exact DEV text snapshots. Keep existing art, fonts, vendor files and
// runtime on each title's authenticated service. Never mutate a checkout.
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {sha} from '../assets.mjs';

export const inputs={
  'treasure-rail':{
    rev:'5e6b91e12929bd77aa3e2621cfeec3b29f20baf1',
    manifest:'c52f4b301e3d944b3d09736361c1166903d9c36392181e7a0a20b82c7ad097ec'
  },
  'kanji-travelers':{
    rev:'ab8263033012c64add820238f8272aeb0966962e',
    manifest:'9c758d6d9870dfb1f9babd8592d2cb67b8509073b92abb3db0eaf1c2035ca565'
  }
};

export function materialize(id,root=process.env.NEXT_EXTRA_ROOT) {
  if(!Object.hasOwn(inputs,id)||!root)throw Error('Specify reviewed portal source');
  const path=resolve(root,id);
  const src={};
  const manifest=[];
  const names=readdirSync(path,{withFileTypes:true});
  for(const item of names.sort((a,b)=>a.name===b.name?0:a.name<b.name?-1:1)){
    const name=item.name;
    if(!/\.(?:html|css|mjs|js)$/.test(name))continue;
    if(!item.isFile()||!/^[\w-]+\.\w+$/.test(name))throw Error('Extra file '+name);
    let text=readFileSync(resolve(path,name),'utf8');
    manifest.push([name,sha(text)]);
    if(name.endsWith('.js'))text=text.replaceAll('../billiards/vendor/','./vendor/');
    if(id==='treasure-rail'&&name==='index.html')text=text.replaceAll('../asobi-runtime.js','./asobi-runtime.js');
    src[id+'/'+name]=text;
  }
  if(sha(JSON.stringify(manifest))!==inputs[id].manifest)
    throw Error('Review changed '+id+' snapshot against '+inputs[id].rev);
  return src;
}

export async function portal(files,id,apply,inject,root) {
  const before=materialize(id,root);
  const after={...before};
  await apply(after);
  const entry=id+'/index.html';
  let page=after[entry];
  if(!page.includes('name="robots" content="noindex')||!page.includes('<title>'))
    throw Error('Review preview head '+id);
  // Kanji uses the two optional HTML head tags implicitly.
  if(id==='kanji-travelers'&&!page.includes('</head>')){
    if(page.split('<html lang="ja">').length!==2||page.split('<main ').length!==2||page.includes('<head>'))
      throw Error('Review Travelers head');
    page=page.replace('<html lang="ja">','<html lang="ja"><head>').replace('<main ','</head><main ');
  }
  after[entry]=inject(page,id);
  if(Object.keys(before).some(k=>!Object.hasOwn(after,k)))throw Error('Removed portal source');
  for(const [key,text] of Object.entries(after)){
    if(text===before[key])continue;
    if(!key.startsWith(id+'/')||!/^[\w-]+\/[\w-]+\.(?:css|html|m?js)$/.test(key)||
      typeof text!=='string'||!text.trim()||Object.hasOwn(files,'next/'+key))
      throw Error('Review portal output '+key);
    files['next/'+key]=text;
  }
  return clientBytes(id,after,root);
}

// Count the *served* inventory, not just the patch, in the one QA list.
// The two independent snapshots may have different runtime dependencies.
export function clientBytes(id,after,root=process.env.NEXT_EXTRA_ROOT){
  let bytes=Object.values(after).reduce((n,s)=>n+Buffer.byteLength(s),0);
  const folder=resolve(root,id);
  for(const e of readdirSync(folder,{withFileTypes:true,recursive:true})){
    if(e.isSymbolicLink())throw Error('Symbolic links are not portal assets');
    if(!e.isFile()||!(/\.(?:js|mjs|css|html|json|glb|mp3|webp|svg|txt)$/.test(e.name)))continue;
    if(id==='treasure-rail'&&['landscape.svg','portrait.svg'].includes(e.name))continue;
    const file=resolve(e.parentPath,e.name);
    if(!Object.hasOwn(after,id+'/'+relative(folder,file)))bytes+=statSync(file).size;
  }
  const base=resolve(root,id+'-common');
  if(id==='treasure-rail')bytes+=statSync(resolve(base,'asobi-runtime.js')).size;
  const vendor=resolve(base,'billiards/vendor');
  const scripts=readdirSync(vendor).filter(k=>/^three\..*\.min\.js$/.test(k));
  if(!scripts.length)throw Error('No pinned Three.js source for '+id);
  return bytes+scripts.reduce((n,k)=>n+statSync(resolve(vendor,k)).size,0);
}
