// Offline, deterministic staging for the private service only.
import {verifiedGraph} from './graph.mjs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,relative,dirname,extname} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,'../../..'),game=resolve(repo,'sector-11');
const [outDir,packDir,flag]=process.argv.slice(2);
if(!outDir||!packDir||(flag&&flag!=='--local'))throw Error('Use prepare.mjs <empty dir> <packed-art dir> [--local]');
const local=flag==='--local';
const out=resolve(outDir),assets=resolve(out,'public'),packed=resolve(packDir);
for(const dir of [out,packed])assert.ok(relative(repo,dir).startsWith('../'),'Keep staging directories outside the checkout');
assert.ok(!existsSync(out)||!readdirSync(out).length,'Choose an empty output directory');
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();
const revision=git('rev-parse','HEAD');
const branch=git('branch','--show-current');
if(!local){
  assert.equal(branch,'dev/sector-11-cathedral');
  // A single-branch clone may only fetch main. Compare with the actual
  // DEV ref, not a stale or unavailable local tracking ref.
  const ref='refs/heads/'+branch;
  assert.equal(git('ls-remote','--exit-code','--refs','origin',ref),revision+'\t'+ref,
    'Push the verified branch before staging');
  assert.equal(git('status','--porcelain','--','sector-11/','ops/sector-11/'),'','Commit scoped changes before staging');
}
const build=local?'local':revision;
const {build:bundle,version}=await import(process.env.ESBUILD_MODULE?
  pathToFileURL(resolve(process.env.ESBUILD_MODULE)).href:'esbuild');
const read=file=>readFileSync(file,'utf8');
const sha=data=>createHash('sha256').update(data).digest('hex');
const contents=Object.create(null);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.woff2':'font/woff2','.gz':'application/gzip','.png':'image/png',
  '.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.webm':'video/webm'};
function add(path,data){
  assert.ok(!contents[path]&&/^\/[A-Za-z0-9_./-]+$/.test(path)&&!path.includes('..'));
  const file=resolve(assets,'.'+path),bytes=Buffer.from(data),type=types[extname(file)];
  assert.ok(type&&bytes.length>0&&bytes.length<=25*1024*1024,path);
  const hash=sha(Buffer.concat([bytes,Buffer.from(type)])).slice(0,32);
  mkdirSync(dirname(file),{recursive:true});
  writeFileSync(file,bytes);
  contents[path]={type,size:bytes.length,hash,digest:sha(bytes)};
}
const copy=(path,from=game+path)=>add(path,readFileSync(from));
const grid=await verifiedGraph();
const source=text=>text.replace("new URL('./' + name + '.glb'", "new URL('./art/' + name + '.glb'")
  .replace("new URL('../surfaces/'","new URL('./surfaces/'");
async function compile(entry,worker=false,instrument=false){
  const r=await bundle({
    bundle:true,write:false,platform:'browser',format:'esm',charset:'utf8',target:worker?'es2022':'es2020',
    minify:true,legalComments:'inline',entryPoints:[entry],external:worker?['cloudflare:workers']:[],
    define:{__S11_BUILD__:JSON.stringify(build),__S11_GRID__:JSON.stringify(grid)},
    plugins:[{name:'relative-urls',setup(b){
      if(instrument)b.onLoad({filter:/\/sector-11\/game\.js$/},args=>{
        const start=read(args.path)
          .replace('const canvas=', 'let replay=null;\nconst canvas=')
          .replace('{...ux.prefs,geometry:view.geometry', '{...ux.prefs,...replay?.options,geometry:view.geometry')
          .replace('function queue() {', 'function queue() {if(replay)return;')
          .replace('function frame(){','function frame(){if(replay){request=0;return;}');
        assert.ok(start.includes('...replay?.options')&&start.includes('queue() {if(replay)'));
        const qa=read(here+'/../qa/campaign.js');
        return {contents:start+'\n'+qa,resolveDir:dirname(args.path),loader:'js'};
      });
      b.onLoad({filter:/\/sector-11\/(art\/load|engine\/source)\.js$/},args=>({
        contents:source(read(args.path)),resolveDir:dirname(args.path),loader:'js'
      }));
    }}]
  });
  assert.equal(r.outputFiles.length,1);
  return r.outputFiles[0].text;
}
const driver=await compile(game+'/game.js');
for(const ref of ['./art/','./surfaces/','./prerender.js'])assert.ok(driver.includes(ref),ref);
assert.ok(driver.includes(grid)&&!driver.includes('window.studies'));
add('/game.js',driver);
if(local)writeFileSync(out+'/campaign.js',await compile(game+'/game.js',false,true));
add('/prerender.js',await compile(game+'/audio/prerender.js'));
const page=read(game+'/index.html')
  .replace('href="../icon-192.png"','href="./icon-192.png"')
  .replace('href="../" id="lostHome"','href="/dev/#builds" id="lostHome"')
  .replace('  <script type="module" src="./game.js"', '  <script src="./dev-progress.js"></script>\n  <script type="module" src="./game.js"')
  .replace('</head>',`  <meta name="asobiroom-build" content="${build}">\n  <meta property="og:image" content="https://asobiroom-dev.aza106302.workers.dev/dev/sector-11/covers/landscape.webp">\n</head>`);
assert.ok(page.includes('./dev-progress.js')&&!page.includes('href="../'));
add('/index.html',page);
copy('/bootstrap.js');
copy('/icon-192.png',repo+'/icon-192.png');
copy('/THREE-LICENSE.txt');
for(const name of readdirSync(game+'/interface').sort().filter(n=>/\.(css|svg|woff2|txt)$/.test(n)))copy('/interface/'+name);
for(const directory of ['/surfaces/','/surfaces/handheld/']){
  const files=readdirSync(game+directory).sort().filter(n=>n.endsWith('.webp'));
  assert.equal(files.length,directory==='/surfaces/'?20:12,directory+' material count');
  for(const file of files)copy(directory+file);
}
const sums=read(here+'/../art/packed.sha256').trim().split('\n');
assert.equal(sums.length,17);
for(const line of sums){
  const [digest,name]=line.split(/\s+/);
  assert.ok(/^[a-zA-Z0-9]+\.glb$/.test(name));
  const data=readFileSync(packed+'/'+name);
  assert.equal(sha(data),digest,name);
  const stream=gzipSync(data,{level:9});
  assert.equal(sha(gunzipSync(stream)),digest);
  add('/art/'+name+'.gz',stream);
}
// The phone masonry is built directly from the full-detail workshop.
// Already meshopt-compressed, so never run the desktop packer over it.
for(const file of ['cloister','furnishings','carvings0','carvings1']){
  const portable='art/handheld/'+file+'.glb';
  add('/'+portable+'.gz',gzipSync(readFileSync(game+'/'+portable),{level:9}));
}
for(const f of ['tile.webp','portrait.webp','landscape.webp','feature.webp','clip.webm']){
  const name='/covers/'+f;
  if(!local||existsSync(game+name))copy(name);
}
const script=await compile(here+'/worker.mjs',true);
writeFileSync(out+'/worker.mjs',script);
const stat=Object.entries(contents).reduce((s,[k,v])=>{
  const part=k.startsWith('/covers/')?'covers':k.startsWith('/art/')?'geometry':k.startsWith('/surfaces/')?'materials':'client';
  s[part]+=v.size;s.bytes+=v.size;
  return s;
},{bytes:0,geometry:0,materials:0,covers:0,client:0});
const receipt={build,revision,branch,esbuild:version,worker:sha(script),route:sha(read(here+'/route.mjs')),
  stat,files:contents};
writeFileSync(out+'/receipt.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({build,files:Object.keys(contents).length,stat,workerBytes:Buffer.byteLength(script)}));
