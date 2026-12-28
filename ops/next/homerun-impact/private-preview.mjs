// Build one authenticated game against an existing NEXT asset archive.
// This tool has no network access or credentials. Output belongs outside Git.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {pack,sha} from '../assets.mjs';
import {diamond} from './diamond.mjs';

const {build}=createRequire(import.meta.url)('esbuild');
const [archive,out,gameRevision,roomArchive]=process.argv.slice(2);
assert.match(gameRevision,/^[a-f0-9]{40}$/);
assert.notEqual(resolve(out),resolve(archive),'Never replace the shared archive');
const read=k=>readFileSync(resolve(archive,k),'utf8');
const parent=JSON.parse(read('report.json'));
const source=read('assets.mjs');
assert.equal(sha(source),parent.digest);
assert.equal(parent.digest,'1af0a94a54ab4f74746377546143e13adc19683fc22100c3a1cd9e27e5ed1ad9');
assert.equal(parent.rev,'f35ce4a8c2a23eaadb66f43686427a789dcd5b08','Review parent gateway build');
const old=JSON.parse(read('candidate.json'));
const entries=JSON.parse(source.split('const data=')[1].split(';\n')[0]);
const assets={};
for(const [key,[,hash,gzip]] of Object.entries(entries)){
  const bytes=gunzipSync(Buffer.from(gzip,'base64'));
  assert.equal(sha(bytes),hash);
  assets[key.slice(1)]=bytes;
}
assert.equal(pack(assets,parent.rev).digest,parent.digest,'Parent archive must reproduce byte for byte');
const edits={};
diamond((k,a,b)=>{
  const input=edits[k]??old[k];
  assert.equal(input.split(a).length,2,'Review '+k+' at '+a.slice(0,45));
  edits[k]=input.replace(a,()=>b);
},edits,old);
const folder='next/homerun-impact/';
const moduleText=k=>readFileSync(new URL(k,import.meta.url),'utf8');
for(const k of ['broadcast.js','flood.js','mound.js','season.js','grandstand.js','battery.js','reel.js','league.js',
  'diamond-field.js','running.js','mechanics.js','innings.js','match.js','dugout.js','stadium.js','motion.js','athlete.js','receiver.js','pitch-control.js'])edits[folder+k]=moduleText(k);
const game={...old,...edits};
const compiled=await build({
  entryPoints:['homerun/game.js'],bundle:true,write:false,format:'esm',platform:'browser',
  target:'es2022',minify:true,plugins:[{name:'isolated-game',setup(api){
    api.onResolve({filter:/.*/},({path,importer})=>{
      const url=new URL(path,'https://preview.invalid/dev/refresh/'+importer);
      assert.equal(url.origin,'https://preview.invalid');
      assert.ok(url.pathname.startsWith('/dev/refresh/'));
      const k=url.pathname.slice('/dev/refresh/'.length);
      if(/^(?:homerun\/|homerun-[\w-]+\.js$|next\/homerun-impact\/)/.test(k)){
        assert.equal(typeof game[k],'string',k);
        return {path:k,namespace:'baseball'};
      }
      assert.ok(['asobi-mesh.js','asobi-raster.js','billiards/vendor/three.module.min.js',
        'next/vendor/three-0.170.0.js','sports-ranking.js'].includes(k),k);
      return {path:url.pathname+url.search,external:true};
    });
    api.onLoad({filter:/.*/,namespace:'baseball'},({path})=>({contents:game[path]}));
  }}],
});
const js=compiled.outputFiles[0].text,css=moduleText('night.css');
const web='/dev/refresh/';
// Keep existing shared DEV links and invitations working on refresh.
const dir=folder+'match-acae4a1a9a/';
const version='?v='+gameRevision.slice(0,10);
const page=dir+'index.html';
const html=game['homerun-impact.html']
  .replace(web+'homerun/game.js?v=20261220room',web+dir+'game.js'+version)
  .replace(web+folder+'night.css',web+dir+'night.css'+version)
  .replace('</head>','<meta name="asobi-baseball-build" content="'+gameRevision+'"></head>');
for(const marker of [web+dir+'game.js',web+dir+'night.css','id="diamondOpen"','noindex',
  '月間リーグ','_isolate.js','data-game="homerun-impact"','/next/core/start.js'])assert.ok(html.includes(marker),marker);
assert.ok(js.includes('inning-duel')&&js.includes('battingGate'));
for(const [path,content] of [[page,html],[dir+'game.js',js],[dir+'night.css',css]]){
  assert.ok(!assets[path]);assets[path]=content;
}
// Only the legacy baseball module navigates. Preserve invites, in-game
// challenges and the old room mode. A future integrated build skips this.
const launch=folder+'league.js';
assert.equal(assets[launch].toString(),old[launch]);
const forward=`if(location.pathname==='/dev/refresh/homerun-impact.html'&&
    !document.getElementById('diamondOpen')&&document.getElementById('nightOpen')&&
    !new URLSearchParams(location.search).has('gpview')){
  const target=new URL(location.href);
  target.pathname=${JSON.stringify(web+page)};
  location.replace(target.href);
}
`;
assets[launch]=forward+old[launch];
// The gateway's existing build ID is the protocol between its two
// asset partitions. The game has its own immutable URL and revision.
const result=pack(assets,parent.rev);
const check=JSON.parse(result.source.split('const data=')[1].split(';\n')[0]);
for(const [key,value] of Object.entries(entries))if(key!=='/'+launch)assert.deepEqual(check[key],value,key);
assert.equal(result.files,parent.files+3);
const delta=Object.keys(check).filter(k=>check[k][1]!==entries[k]?.[1]);
assert.deepEqual(delta.sort(),['/'+launch,'/'+page,'/'+dir+'game.js','/'+dir+'night.css'].sort());
// Keep the archived room worker intact except for the single rule from
// the locally tested build. Only esbuild's source directory labels differ.
const oldRoom=readFileSync(roomArchive,'utf8');
assert.equal(sha(oldRoom),'480684e256dee7a131a89d61103d5561e10e3cd554e744672d94bad934b171ce');
const {script}=await import('../arena/local.mjs');
const rules=script.split('\n').filter(line=>line.startsWith('  ["homerun-impact/inning-duel",'));
assert.equal(rules.length,1);
const room=oldRoom.replace('  ["homerun-impact/plate-battle",',s=>rules[0]+'\n'+s);
assert.ok(room.replaceAll('../next/stage-p26-h9lqTv/','')===script,'Review changes to shared room code');
const report={gateway:parent.rev,parentDigest:parent.digest,gameRevision,page:web+page,roomDigest:sha(room),
  digest:result.digest,bytes:result.bytes,files:result.files,unchanged:parent.files-1,delta};
mkdirSync(out,{recursive:true});
const save=(file,data)=>writeFileSync(resolve(out,file),data);
save('assets.mjs',result.source);
save('room-only.mjs',room);
save('report.json',JSON.stringify(report,null,2));
save('fixture.json',JSON.stringify({...old,...Object.fromEntries(delta.map(k=>[k.slice(1),assets[k.slice(1)]]))}));
console.log(report);
