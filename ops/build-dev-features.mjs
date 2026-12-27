// Build outside the checkout. Only explicitly enumerated client assets may
// enter the authenticated preview. No worker config or private code is read.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,extname} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {devView,devPlayer,devFriends} from './dev-journey.mjs';
import {addLessons} from './dev-lessons.mjs';
const [rev,target]=process.argv.slice(2);
if(!/^(?:local|[0-9a-f]{40})$/.test(rev)||!target||resolve(target).startsWith(process.cwd()+'/'))throw Error('Use a revision and an external output file');
const read=name=>rev==='local'?readFileSync(name):execFileSync('git',['show',rev+':'+name],{maxBuffer:4000000});
const files={
  'dev-view.mjs':devView(read),'dev-player.js':devPlayer(read),'home-friends.js':devFriends(read),
  'journey.css':[read('home-community.css'),String(read('asobi-theme.css')).split('/* プロフィールのアイコンとフレーム。')[1].split('*/').slice(1).join('*/'),read('ops/social-dev-board.css'),read('ops/journey.css')].join('\n'),
};
for(const path of ['journey-launch.js','entry.css','social-dev-board.js'])files[path]=read('ops/'+path);
for(const path of ['icon-192.png','home-friends.css','asobi-share.js','asobi-result.mjs','grand-prix/qr.mjs'])files[path]=read(path);
files['asobi-share.js']=String(files['asobi-share.js']).replace('    wrap.append(status);',
  "    if(window.devRoundDetails && !window.asobiPlayer.get().loggedOut && window.HTMLDialogElement?.prototype.showModal)button('成績・XP',()=>window.devRoundDetails(id));\n    wrap.append(status);");
for(const id of ['billiards','bowling','crystal-pop','homerun-impact','kyudo','sector-02','zero-dive']){
  const key='assets/home/play/'+id+'.webp';
  files[key]=read(key);
}
for(const id of ['billiards','bowling','choice-ten','crystal-pop','darts','dobon-quiz','gravity-crash','gunman','hanger-toss','homerun-impact','kyudo','new-year-jump','otoshidama-gacha','reversi','sector-01','sector-02','shogi','zero-dive']){
  const key='thumbs/'+id+'-tile.webp';
  files[key]=read(key);
}
addLessons(files,read);
const contents={};
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
for(const [path,data] of Object.entries(files)){
  const type=types[extname(path)];
  if(!type||path.includes('..')||path.startsWith('/'))throw Error('Unexpected asset '+path);
  contents['/'+path]=[type,gzipSync(data).toString('base64')];
}
const code=`const revision=${JSON.stringify(rev)};
const assets=${JSON.stringify(contents)};
export default {
  async fetch(req){
    const url=new URL(req.url);
    const key=url.pathname+(url.pathname.endsWith('/')?'index.html':'');
    if(url.origin!=='https://features.invalid'||!['GET','HEAD'].includes(req.method)||!Object.hasOwn(assets,key))return new Response(null,{status:404});
    const [type,payload]=assets[key];
    const headers={'Content-Type':type,'X-Preview-Build':revision,'X-Content-Type-Options':'nosniff',
      'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive',
      'X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self';script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline';img-src 'self' blob: data:;media-src 'self' blob:;connect-src 'self';frame-ancestors 'none';object-src 'none';base-uri 'none';form-action 'none'"};
    if(req.method==='HEAD')return new Response(null,{headers});
    const binary=atob(payload);
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),{headers});
  }
};\n`;
const length=gzipSync(code).length;
console.log(Object.keys(files).length,code.length,length,createHash('sha256').update(code).digest('hex'));
if(length>3*1024*1024)throw Error('Exceeds Workers Free limit');
writeFileSync(target,code);
