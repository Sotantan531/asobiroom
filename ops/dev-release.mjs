// Minimal incremental release for the existing private preview. Build the
// payload locally, apply it only to the active revision, never to a checkout
// of the production Worker. Per-file hashes protect concurrent game work.
import {createHash} from 'node:crypto';
import {patchDisplay} from './dev-display.mjs';
import {sources} from './build-platform.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export function prepareDisplay(previous,revision,gpRevision,updated,gpUpdated){
  const files=patchDisplay(previous);
  const changes=Object.fromEntries(Object.entries(files).filter(([k,v])=>previous[k]!==v)
    .map(([k,v])=>[k,[Object.hasOwn(previous,k)?hash(previous[k]):null,v]]));
  const qa=sources(gpRevision).qa;
  if(!qa.includes('/* dev builds */ {}'))throw Error('Unknown QA version');
  return {revision,gpRevision,updated,gpUpdated,changes,qa};
}

// Runs within an authenticated deployment tool. No filesystem, hidden keys
// or network calls: the caller handles release guards and upload.
export async function patchPortal(previous,payload,priorFeature,feature,digest){
  const {revision,gpRevision,updated,gpUpdated,changes,qa}=payload;
  if(![revision,gpRevision,priorFeature,feature].every(s=>/^[a-f0-9]{40}$/.test(s)))throw Error('Revision');
  const unique=(text,part,replacement)=>{
    if(text.split(part).length!==2)throw Error('Review portal revision');
    return text.replace(part,()=>replacement);
  };
  const files=JSON.parse(previous['refresh-assets.mjs'].slice(15).trim().replace(/;$/,''));
  for(const [k,[old,v]] of Object.entries(changes)){
    if(k.startsWith('labs/')||k.includes('..')||!k.match(/^[a-z0-9./-]+$/))throw Error('Outside renderer scope');
    if(old===null ? k!=='dev-display-client.js'||Object.hasOwn(files,k) : old!==await digest(files[k]))throw Error('Changed '+k);
    files[k]=v;
  }
  const sizes={};
  for(const [name,v] of Object.entries(files)){
    const dir=name.startsWith('labs/')?name.split('/').slice(0,2).join('/'):name.split('/')[0];
    sizes[dir]=(sizes[dir]||0)+(/\.(png|webp|mp3)$/.test(name)?atob(v).length:new TextEncoder().encode(v).length);
  }
  const builds={'grand-prix':{revision:gpRevision,updated:gpUpdated,changes:'ダーツ3投・ローカルの投球再生・大会履歴・再戦'}};
  const m=previous['worker.js'];
  const lib=previous['home-library.mjs'];
  const html=JSON.parse(lib.slice(lib.indexOf('"'),lib.lastIndexOf('"')+1).replace('"+devTracker+"',''));
  const catalog=JSON.parse(/startLibrary\(module.exports, (\[.*?\]), \{/.exec(html)[1]);
  for(const {id,href} of catalog){
    const lab=id==='trick-shot'?'labs/trick-shot-room':'labs/'+id;
    if(Object.hasOwn(sizes,lab)){
      builds[id]={bytes:sizes[lab]};
      continue;
    }
    if(id==='kyudo'){
      const source=m.match(/u\.pathname==='\/kyudo\.html'.{0,200}\n\s*const revision='([a-f0-9]{40})'/)?.[1];
      builds[id]={revision:source,changes:'弓道専用配信。成績・画像の追加は共通DEV側 '+revision.slice(0,7)};
      continue;
    }
    if(!href.startsWith('/dev/refresh/'))continue;
    const file=href.slice('/dev/refresh/'.length)+(href.endsWith('/')?'index.html':'');
    if(!files[file]?.includes('/dev/platform/features/dev-player.js'))continue;
    const bytes=id==='gunman'?['gunman.html','gunman.js','gunman-scene.js','gunman.css'].reduce((n,k)=>n+sizes[k],0)
      :id==='homerun-impact'?['homerun','homerun-fielding.js','homerun-fx.js','homerun-impact.html','homerun-records.js'].reduce((n,k)=>n+sizes[k],0):sizes[id];
    const quality=files[file].includes('data-display-game=');
    builds[id]={revision,updated,bytes,changes:'共通DEV統合版。成績・XP・結果画像'+(quality?'・画質設定':'')};
  }
  let worker=unique(m,"result.headers.get('X-Preview-Build')!=='"+priorFeature+"'","result.headers.get('X-Preview-Build')!=='"+feature+"'");
  const start=worker.indexOf('"// Embedded only in the authenticated portal.');
  const end=worker.indexOf('"+\')()</script>\';',start);
  if(start<0||end<start||!worker.slice(start,end).includes('function platformQA()'))throw Error('Review QA');
  const old=JSON.parse(worker.slice(start,end+1));
  if(old.includes('/* dev builds */')||!old.includes('const revision = \''+gpRevision+'\''))throw Error('Competing QA change');
  const code=unique(qa,'/* dev builds */ {}',JSON.stringify(builds).replaceAll('<','\\u003c'));
  if(code.includes('</script>'))throw Error('Unsafe QA');
  worker=worker.slice(0,start)+JSON.stringify(code)+worker.slice(end+1);
  if(worker.indexOf('if(!ok)return page')<0||worker.indexOf('env.FEATURES.fetch')<worker.indexOf('if(!ok)return page'))throw Error('DEV login');
  return {builds,mods:{...previous,'worker.js':worker,'refresh-assets.mjs':'export default '+JSON.stringify(files)+';\n'}};
}
