// Reproducible, same-origin imports for disconnected/filtered networks.
// Official npm tarballs ONLY, supplied outside the repository. The license
// text stays with every distributed file. No code from npm is executed.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {sha} from './assets.mjs';

const pins=[
  ['three','0.170.0','4a608a355dcaba72e0e5383cdc814303f5b6060b43c238cdf6932dceb699238d'],
  ['three','0.160.1','d462f9bb4a53d0a75f5ebba49ec1c69847f166cd1bd6cbfdd98ce0b5b7988609'],
  ['cannon-es','0.20.0','8bb8590fb142095d506d5a5fe13b0331430d05363eff8b6e33fac83c9dd14a84']
];
export function localModules(root){
  const deps={};
  for(const [name,version,digest] of pins){
    const tarball=join(root,name+'-'+version+'.tgz');
    if(sha(readFileSync(tarball))!==digest)throw Error('Unexpected npm tarball: '+name+'@'+version);
    const read=p=>execFileSync('tar',['-xOf',tarball,'package/'+p],{encoding:'utf8',maxBuffer:3e6});
    const license=read('LICENSE');
    const src=read(name==='three'?'build/three.module.min.js':'dist/cannon-es.js');
    const notice=license.startsWith('/*')?license:'/*!\n'+license+'\n*/';
    deps['next/vendor/'+name+'-'+version+'.js']=notice+'\n'+src;
  }
  return deps;
}
export function offlineFirst(files,ids){
  const touched=[];
  for(const [path,src] of Object.entries(files)){
    if(!/\.(?:js|html|mjs)$/.test(path)||!src.includes('https://cdn.jsdelivr.net/npm/'))continue;
    if(!ids.some(id=>path.startsWith(id+'/')||path.startsWith('labs/'+id+'/')||path===id+'.html'||
        (id==='homerun-impact'&&path.startsWith('homerun/'))||
        (id==='trick-shot'&&path.startsWith('labs/trick-shot-room/'))||
        (id==='table-labs'&&path.startsWith('labs/table/'))))continue;
    let text=src;
    for(const [name,version] of pins){
      const module=name==='three'?'build/three.module.js':'dist/cannon-es.js';
      text=text.replaceAll('https://cdn.jsdelivr.net/npm/'+name+'@'+version+'/'+module,
        '/dev/refresh/next/vendor/'+name+'-'+version+'.js');
    }
    if(text!==src){files[path]=text;touched.push(path);}
  }
  return touched;
}
