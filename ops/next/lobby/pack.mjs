// Build-time only. Read precisely the new lounge client assets. GP room
// credentials, the referee and the worker bundle never enter this map.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {catalogue} from '../../../grand-prix/lobby-games.mjs';

export const children=[...new Set(catalogue.map(q=>q.path).filter(Boolean))].sort();
const client=['lobby.mjs','lobby-games.mjs','lobby-records.mjs','lobby-link.mjs',
  'lobby-stage.mjs','lobby-view.mjs','lobby.css'];
const sha=src=>createHash('sha256').update(src).digest('hex');

export function lobbyAssets(files){
  let bytes=0;
  const out={};
  for(const file of client){
    const key='next/grand-prix/grand-prix/'+file;
    if(Object.hasOwn(files,key))throw Error('Review GP lobby client '+key);
    out[key]=readFileSync(new URL('../../../grand-prix/'+file,import.meta.url),'utf8');
    bytes+=Buffer.byteLength(out[key]);
  }
  Object.assign(files,out);
  return bytes;
}

// Copied into existing browser modules below. Resolve a capability only
// inside the exact authenticated same-origin GP document, never by hash,
// query or referrer alone. No additional socket in an embedded game.
function gpDock(){
  if(window===top||location.search!=='?gpview=1')return null;
  const route='/dev/platform/grand-prix/';
  const frame=window.frameElement;
  if(!frame||parent!==top||parent.location.origin!==location.origin||
     ![route,route+'index.html'].includes(parent.location.pathname)||
     typeof frame.connectAsobiLobby!=='function')throw Error('Unknown GP frame');
  return (role,game,methods)=>frame.connectAsobiLobby(window,role,game,methods);
}

const raw={
  'table-room/mount.js':'470eb16cc34394d71131aa65d2193bd2ae623853d08634c5bcfeae7dac0b5fb6',
  'table-room/session.js':'30cf4da65c85da757ecdc5121d231dd775a9b08985e2ba1a2235959602dcde83',
  'core/room.js':'e65d2c0f86265210ac8a1509ed90598a2b2edaaca287e941124d6fa32a2cedf2',
  'quiz/studio.js':'1a3b8ff5266671149757a14f31c11585effabb141f1f7bf45e398a1d37d34468',
  'quiz/runner.js':'6b91f16ec88f9d961568c79f265187d4b5a9342cae0c1f135be9abc2d1fb55a6',
  'trick-shot/entry.js':'9757f8f8df53a65eb4455a31054bc716c7cef8aea3be60e34b1e473aa400e3f5',
  'trick-shot/studio.js':'ffcd148767c27190d8b12db3dbbbe90f24ba990adcecfe7113b46c6596fce76a'
};

export function apply(files){
  const output={};
  if(children.length!==19)throw Error('Review GP frame paths');
  const patch=(file,edits,dock=true,hash=raw[file])=>{
    const key='next/'+file;
    let body=files[key];
    if(typeof body!=='string'||hash&&sha(body)!==hash||body.includes('gpDock('))
      throw Error('Review lobby client '+key);
    for(const [before,after] of edits){
      if(body.split(before).length!==2)throw Error('Review '+key+' '+before.slice(0,42));
      body=body.replace(before,()=>after);
    }
    if(dock)body+='\n'+gpDock.toString()+'\n';
    output[key]=body;
  };
  if(files['next/table-room/mount.js']){
    patch('table-room/mount.js',[
      ['  let api,loading;',`  let api,loading;
  const dock=gpDock();`],
      ["      api=session(game,driver,invite?{code:invite[1],watch:!!invite[2]}:null);\n      api.open(view);",
        `      api=session(game,driver,invite?{code:invite[1],watch:!!invite[2]}:null,dock);
      if(!dock)api.open(view);`],
      ['  if(invite)queueMicrotask','  if(invite||dock)queueMicrotask']
    ]);
    patch('table-room/session.js',[
      ['session(game,driver,invite){','session(game,driver,invite,dock=null){'],
      [`  const wire=channel(game,{change,problem,consume,disconnected});
  const ui=lobby({game,context,invite,wire,send});`,
       `  const hooks={change,problem,consume,disconnected};
  const bridge=dock?.('table',game,hooks);
  if(dock&&!bridge)throw Error('No GP table');
  const wire=bridge?bridge.wire:channel(game,hooks);
  const ui=bridge?bridge.ui:lobby({game,context,invite,wire,send});`]
    ],false);
  }
  patch('core/room.js',[
    ['export function open(options,api) {',`export function open(options,api) {
  const dock=gpDock();
  if(dock)return dock('arena',api.game,options);`]
  ]);
  if(files['next/quiz/studio.js']){
    patch('quiz/studio.js',[
      ["    if(practiceRoute)start('practice',{ids,lesson:focus});",`    if(practiceRoute)start('practice',{ids,lesson:focus});
    else if(route&&picker.invite()&&gpDock())party(picker.invite());`]
    ]);
    patch('quiz/runner.js',[
      ["  const cache='asobiroom:next:quiz:seat:'+game;",
       "  const cache='asobiroom:next:quiz:seat:'+game+(gpDock()?':gp':'');"]
    ]);
  }
  if(files['next/five-bomber/rail-app.js']){
    // The generated browser chunk carries an esbuild content hash. Keep
    // the existing identifier intact for unchanged code. Rename a changed
    // chunk and update only the clients that actually imported it.
    const prefix='next/five-bomber/';
    const route='"asobiroom:five-bomber:race:1"';
    const part=Object.keys(files).filter(k=>/^next\/five-bomber\/part-[A-Z0-9]+\.js$/.test(k)&&files[k].includes(route));
    if(part.length!==1)throw Error('Review rail dependency');
    const old=part[0],name=old.slice(prefix.length);
    patch(old.slice(5),[[route,'('+route+'+(gpDock()?":gp":""))']],true,null);
    const dest='part-'+sha(output[old]).slice(0,12).toUpperCase()+'.js';
    if(Object.hasOwn(files,prefix+dest))throw Error('Review rail hash');
    let linked=0;
    for(const file of Object.keys(files).filter(k=>k.startsWith(prefix)&&k!==old)){
      if(!files[file].includes(name))continue;
      if(!file.endsWith('.js')||files[file].split('./'+name).length!==2)throw Error('Review rail imports');
      output[file]=files[file].replace('./'+name,'./'+dest);
      linked++;
    }
    if(!linked)throw Error('Unreferenced rail dependency');
    output[prefix+dest]=output[old];
    delete output[old];
    output[old]=files[old]; // Retain old URLs for already open, non-GP tabs.
  }
  if(files['next/trick-shot/entry.js']){
    patch('trick-shot/entry.js',[
      ['      else lab.home();',`      else if(gpDock()&&next.roomInvite('studio-crew'))lab.join();
      else lab.home();`],
      ["  $('tsDoor').onclick=()=>enter();",`  $('tsDoor').onclick=()=>enter();
  if(gpDock()&&next.roomInvite('studio-crew'))queueMicrotask(()=>enter());`]
    ]);
    patch('trick-shot/studio.js',[['    home,\n    revisit:', '    home,join:play,\n    revisit:']],false);
  }
  const index={};
  const allowed=new Set(catalogue.map(q=>q.game||'grand-prix'));
  const target='next/lobby/pictures.json';
  if(Object.hasOwn(files,target))throw Error('Existing GP cover map');
  for(const [key,value] of Object.entries(files)){
    const name=key.match(/^next\/hub\/covers\/(row-[0-9a-f]{20}\.json)$/);
    if(!name)continue;
    for(const [game,src] of Object.entries(JSON.parse(value))){
      if(!allowed.has(game))continue;
      if(!src.startsWith('data:image/webp;base64,')||Object.hasOwn(index,game))throw Error('Review GP cover '+key);
      index[game]=name[1];
    }
  }
  output[target]=JSON.stringify(index);
  Object.assign(files,output);
}
