import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {buildSync}=createRequire(import.meta.url)('esbuild');
const dir=fileURLToPath(new URL('.',import.meta.url));
const source=path=>readFileSync(new URL(path,import.meta.url),'utf8');

// Both panels import this module. Never import it from a game or from the
// initial library; opening the local profile does not need a network client.
export function social(files,put,originals,change){
  const root='next/awards/';
  const gp='next/grand-prix/grand-prix/';
  const live=Object.entries(files).some(([k,v])=>k.startsWith(gp)&&k.endsWith('.mjs')&&
    typeof v==='string'&&v.includes('asobi-lobby-members'));
  function bundle(contents,format){
    return buildSync({
      stdin:{contents,resolveDir:dir,loader:'js'},bundle:true,write:false,platform:'browser',
      format,charset:'utf8',target:'es2022',define:{LOBBY_HISTORY:String(live)}
    }).outputFiles[0].text;
  }
  const lib=bundle(`export {decorate} from './view.js';
    export {mountRecords} from './panels.js';
    export {duel,sharing} from './friends.js';
    export {rememberInvite} from './history.js';`,'esm');
  put(root+'lounge-social.mjs',lib);
  const board=change(originals['social-dev-board.js'],[
    ['  root.replaceChildren(panel);',`  root.replaceChildren(panel);
  mountRecords(player,root,panel);
  sharing(player,root);`],
    ["  if (data.mine) who.append", "  decorate(avatar,who,data);\n  if (data.mine) who.append"]
  ]);
  put(root+'social-dev-board.js',"import {mountRecords,sharing,decorate} from './lounge-social.mjs';\n"+board);
  const hub=change(originals['home-friends.js'],[
    ["    if(p.avatar)top.prepend(publicAvatar('arcade-rank-avatar',p.avatar));",`    if(p.avatar){
      const avatar=publicAvatar('arcade-rank-avatar',p.avatar);
      decorate(avatar,top.querySelector('strong'),p);
      top.prepend(avatar);
    }`],
    ["    if(p.status==='accepted'){", "    if(p.status==='accepted'){\n      duel(player,card,p);"],
    ["    body.replaceChildren(button('一覧を更新',()=>send('refresh')));",
      "    body.replaceChildren(button('一覧を更新',()=>send('refresh')));\n    showOptions(player,body,()=>send('state'));"],
    ...(live?[
      ["      if(action==='request')invite=null;",`      if(action==='request')invite=null;
      if(action==='invite'&&args.game==='grand-prix'&&data.people.some(p=>p.ref===args.ref&&p.history))
        void rememberInvite(player,args.room);`],
      ["        link.target='_blank';",`        if(p.history&&message.game==='grand-prix')link.addEventListener('click',()=>rememberInvite(player,message.room));
        link.target='_blank';`]
    ]:[])
  ]);
  put(root+'home-friends.js',"import {duel,sharing as showOptions,decorate,rememberInvite} from './lounge-social.mjs';\n"+hub);
  files[root+'journey-launch.js']=change(files[root+'journey-launch.js'],[
    ["'フレンド','XP順位'","'フレンド','ランキング'"],
    ["フレンドとXP順位の公開範囲","フレンドと順位の公開範囲"]
  ]);
  files[root+'journey.css']+='\n'+source('panel.css');
  if(live){
    put(root+'room-link.js',bundle("import './room-link.js';",'iife'));
    files[gp+'index.html']=change(files[gp+'index.html'],[
      ['</head>','<script src="/dev/platform/features/room-link.js"></script>\n</head>']
    ]);
  }
}
