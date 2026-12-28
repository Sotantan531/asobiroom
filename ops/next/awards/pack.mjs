import {gunzipSync} from 'node:zlib';
import {view,launch} from './view.mjs';
// Generate only the DEV versions of the original progress engine and lounge.
// Input is the reviewed source tree. Refuse to silently modify a new release.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {devPlayer,devView,devFriends} from '../../dev-journey.mjs';
import {sha} from '../assets.mjs';
import {roster} from '../world/pack.mjs';
import {parks} from '../world/atlas.js';
import {goals} from './goals.js';
import {listen} from './entry.js';
import {placeNotice} from './notice.js';
import {social} from '../social/pack.mjs';
const {buildSync}=createRequire(import.meta.url)('esbuild');
const at=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const root=name=>at('../../../'+name);
const helper=()=>{
  const source=buildSync({stdin:{contents:[
    "export {festival} from './progress.js'",
    "export {seasonal,headlines,showMark,extraAxes} from './marks.js'",
    "export {goals} from './goals.js'",
    "export {combine,mergeDates} from './merge.js'",
    "export {readable} from './guard.js'",
  ].join(';'),resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    bundle:true,write:false,platform:'browser',format:'iife',globalName:'festivalKit',target:'es2022',
    minify:true,legalComments:'none'}).outputFiles[0].text;
  if(!source.includes('festivalKit=')||source.includes('fetch('))throw Error('Review local awards');
  return source;
};
function change(src,edits){
  for(const [a,b] of edits){
    if(src.split(a).length!==2||a===b)throw Error('Review lounge '+a.slice(0,80));
    src=src.replace(a,()=>b);
  }
  return src;
}
export function awardsClient(input){
  const games=roster(input);
  const labels=Object.fromEntries(Object.keys(goals).map(id=>{
    const g=games[id];
    if(!g?.title||!g.href)throw Error('Missing destination '+id);
    return [id,{name:g.title,href:g.href,icon:'◇'}];
  }));
  const routes=parks.map(p=>p.ids.map(id=>id==='sector-01'?'sector-09':id));
  const source=devPlayer(root);
  const originalRecords='Object.keys(goals).filter(g=>me.games[g]>0).length';
  const apply=change(source,[
    ['  let toast, timer;',placeNotice.toString()+'\n  let toast, timer,restoreNotice;'],
    ['    timer=setTimeout(()=>toast.remove(),2450);',`    restoreNotice?.();
    restoreNotice=placeNotice(toast);
    timer=setTimeout(()=>{restoreNotice();toast.remove();},2450);`],
    // Old achievements remain permanent, with the original group of 18.
    ['  const records = {',`  const classics=Object.keys(goals);
  Object.assign(goals,festivalKit.goals);
  const groups=${JSON.stringify(routes)};
  const extended=Object.keys(festivalKit.goals).filter(g=>!['sector-11','grand-prix','asobi-island'].includes(g));
  const records = {
    ...festivalKit.headlines,`],
    ['.slice(0,160)', '.slice(0,640)'],
    [originalRecords,'Object.keys(goals).filter(g=>me.games[g]>0||best[g+".observed"]).length'],
    ["add('all','◎','全館踏破','全作品を遊ぶ',known,Object.keys(goals).length,4);",`add('all','◎','全館踏破','従来の18作品を遊ぶ',classics.filter(g=>me.games[g]>0).length,classics.length,4);
    add('world','◎','八つの島の旅人','全48作品を遊ぶ',known,Object.keys(goals).length,4);
    add('areas','◇','八方向の風','ワールドの8つの島から各1作品遊ぶ',groups.filter(r=>r.some(g=>me.games[g]>0||best[g+'.observed'])).length,8,3);
    add('connected','◇','画面の向こう','通信での対戦結果を記録する',+Object.keys(goals).some(g=>best[g+'.online']),1,2);
    add('winter','✦','冬の時計台','八夜のカウントダウンの報酬を受け取る',+Object.keys(me.claimed).some(k=>k.endsWith(':solstice')),1,2);`],
    ["add(key+'.'+t,'◇',title,hint,best[key]||0,t,i,game);","add(key+'.'+t,'◇',title,hint,best[key]||0,t,i,game);".replace(',i,game);',",metric==='reply'?5:i,game);")],
    ['    return tasks;',`    return tasks.concat(festivalKit.seasonal(state,today,games,extended));`],
    ['    const [metric,label,unit]=records[game]||[];',`    if(Object.hasOwn(festivalKit.headlines,game))return festivalKit.showMark(j,game);
    const [metric,label,unit]=records[game]||[];`],
    ['      const samples=fields.filter(',`      const samples=fields.concat(festivalKit.extraAxes[label]||[]).filter(`],
    ["    ['plum','background','初春の梅','season'],",`    ['plum','background','初春の梅','season'],
    ['ice','frame','氷晶の時計','winter'],
    ['coast','background','青い灯台','life-jackpot.harborscore.700'],
    ['blackout','background','閉店後の窓辺','sector-03.mother.1'],
    ['lunar','icon','月を泳ぐ大鯨','kanji-travelers.exact.1'],
    ['engine','icon','鉱石の機関車','treasure-rail.perfect.1'],
    ['champ','icon','青波のトロフィー','baseball-jackpot.champion.1'],
    ['stellar','effect','三つの精霊','dungeon-jackpot.spirits.1'],
    ['tangerine','color','夕映えの光','areas'],
    ['captain','title','七十競技の島長','asobi-island.postmarks.70'],
    ['triad','title','港の最速ライン','gymkhana.full.1'],
    ['prix','title','五種の競技者','grand-prix.diversity.5'],
    ['cloud','frame','摩天楼の冠','sky-stack.perfect.1'],
    ['clock','frame','星時計の秒針','croon.full.1'],
    ['world','frame','八島の祝祭','world'],`],
    ['  const GAMES = Object.freeze({','  const classics = Object.freeze({'],
    ['  const AVATARS = ',`  const GAMES = Object.freeze({...classics,...${JSON.stringify(labels)}});
  const AVATARS = `],
    // Keep the original rotating daily game and previously claimed keys.
    ['Object.keys(GAMES)[Number(today.replaceAll(\'-\', \'\')) % Object.keys(GAMES).length]',"Object.keys(classics)[Number(today.replaceAll('-', '')) % Object.keys(classics).length]"],
    // Keep unknown or corrupt data in place. Never log a new guest over it.
    ['      !saved || typeof saved.id', '      !festivalKit.readable(saved) || typeof saved.id'],
    ['  function recoverableCopy() {','  function recoverableCopy() {\n    writable=false;'],
    ['  normalizeProgress(state);\n  rawSave=null;',`  normalizeProgress(state);
  let persisted=rawSave;
  rawSave=null;
  function fresh(){
    if(!writable)return false;
    try{
      const raw=localStorage.getItem(KEY);
      if(raw===persisted)return true;
      const saved=JSON.parse(raw);
      if(!festivalKit.readable(saved)||saved.id!==state.id||!!saved.loggedOut!==!!state.loggedOut||saved.journey?.v!==1||
         !['xp','starts','clears'].every(k=>Number.isSafeInteger(saved[k])&&saved[k]>=0))return false;
      const updated={...saved,role:state.role};
      normalizeProgress(updated);
      state=updated;persisted=raw;
      return true;
    }catch{return false;}
  }`],
    ["    try { if(writable) localStorage.setItem(KEY, JSON.stringify(state)); } catch { lostSave=true; }",`    try{
      if(!writable||localStorage.getItem(KEY)!==persisted){lostSave=true;return;}
      const next=JSON.stringify(state);
      if(persisted!==next)localStorage.setItem(KEY,next);
      persisted=next;
    }catch{lostSave=true;}`],
    ["if(saved){state={...saved,role:state.role};normalizeProgress(state);settle();dispatchEvent(new CustomEvent('asobi:player-updated'));}","if(saved&&fresh()){settle();dispatchEvent(new CustomEvent('asobi:player-updated'));}"],
    ['    if(state.loggedOut) return 0;','    if(!fresh()||state.loggedOut) return 0;'],
    ['    if(!ledger || state.loggedOut) return false;', '    if(!fresh()||!ledger || state.loggedOut) return false;'],
    ["  function record(game, action = 'start', localOnly = false) {",`  function record(game, action = 'start', localOnly = false) {
    if(!Object.hasOwn(classics,game)||writable&&!fresh())return;`],
    ['if(action===\'start\') active={game,id:state.id',`if(action==='start'&&!state.games[game]&&!state.journey.best[game+'.observed'])ledger.note(state.journey,game,{discovery:1},day(time));
      if(action==='start') active={game,id:state.id`],
    ["function result(game, facts) {","function result(game, facts) {\n    if(writable&&!fresh())return;"],
    ["role:row.role,public:true,loggedOut:false","role:row.role,public:row.progress?.public!==false&&state.public!==false,loggedOut:false"],
    ["const progress=()=>({xp:state.xp", "const progress=()=>({public:state.public!==false,xp:state.xp"],
    ["  async function restoreBackup(key){const token=", "  async function restoreBackup(key){if(!fresh()||lostSave)throw Error('端末の保存状態が変わりました。再読み込みしてからお試しください。');const token="],
    ["  function startGuest(){identityVersion++;", "  function startGuest(){if(!fresh()||lostSave)return;identityVersion++;"],
    ["  function update(values){if(state.loggedOut)return false;", "  function update(values){if(!fresh()||state.loggedOut)return false;"],
    ["    if(identityFlight)return identityFlight;", "    if(!fresh()||lostSave)throw Error('この端末の記録の保存状態を確認してください。');\n    if(identityFlight)return identityFlight;"],
    ["      journeyAccepted=row.progress?.journey?.v===1;", "      if(!fresh())throw Error('別のタブでプロフィールが変更されました。');\n      journeyAccepted=row.progress?.journey?.v===1;"],
    ["        state.claimed={...row.progress.claimed,...state.claimed};",`        state.claimed={...row.progress.claimed,...state.claimed};
        if(row.progress.public===false)state.public=false;`],
    ["          for(const [k,n] of Object.entries(remote.best))local.best[k]=Math.max(local.best[k]||0,n);",
     "          local.best=festivalKit.combine(remote.best,local.best);"],
    ["          local.earned={...remote.earned,...local.earned};", "          local.earned=festivalKit.mergeDates(remote.earned,local.earned);"],
    ["  window.asobiPlayer = { GAMES,",`  const festival=festivalKit.festival({profile:()=>state,level,completed,settle,day,ledger,save,fresh});
  window.asobiPlayer = { festival, GAMES,`],
  ]);
  if(/\/api\/|credentials:'omit'/.test(apply))throw Error('Review transport');
  return '(()=>{if(window.asobiPlayer)return;'+helper()+apply+'\n})();';
}

const styles=()=>[
  root('home-community.css'),
  root('asobi-theme.css').split('/* プロフィールのアイコンとフレーム。')[1].split('*/').slice(1).join('*/'),
  root('ops/social-dev-board.css'),root('ops/journey.css')
].join('\n');

export const baseVersion='0b3b88c7c897894e3f04b80548e2fcf3a32ad36db7c56fb8ad9bff7884d1e076';
export function baseline(path){
  const text=readFileSync(path,'utf8');
  if(sha(text)!==baseVersion)throw Error('Review changed DEV features');
  const old=JSON.parse(text.split('\n')[1].slice(13,-1));
  const current={
    'dev-view.mjs':devView(root),
    'dev-player.js':devPlayer(root),
    'home-friends.js':devFriends(root),
    'journey.css':styles(),
    'journey-launch.js':root('ops/journey-launch.js'),
    'social-dev-board.js':root('ops/social-dev-board.js')
  };
  for(const [key,body] of Object.entries(current)){
    const prior=old['/'+key];
    if(!prior||body!==gunzipSync(Buffer.from(prior[1],'base64')).toString('utf8'))
      throw Error('Review lounge '+key);
  }
  return current;
}
export function packLounge(files,input=process.env.NEXT_SHELF_SOURCE,previous=process.env.NEXT_LOUNGE_SOURCE){
  const originals=baseline(previous);
  const classic=Object.keys(roster(input)).filter(id=>!Object.hasOwn(goals,id)).map(id=>id==='sector-01'?'sector-09':id);
  if(classic.length!==18)throw Error('Review existing titles');
  const put=(path,body)=>{
    if(!body||Object.hasOwn(files,path)||body.includes('https://asobiroom.net/api/')||body.includes('/api/player'))
      throw Error('Unexpected lounge asset '+path);
    files[path]=body;
  };
  const out='next/awards/';
  put(out+'dev-player.js',awardsClient(input));
  put(out+'dev-view.mjs',view(originals['dev-view.mjs'],change));
  put(out+'journey.css',originals['journey.css']+'\n'+at('wardrobe.css'));
  put(out+'journey-launch.js',launch(originals['journey-launch.js'],change,classic));
  const boot=';('+listen.toString()+')(document,window,document.currentScript?.dataset.game);\n';
  const core='next/core/start.js';
  if(!files[core]?.includes('window.AsobiNext = Object.freeze(')||files[core].includes('asobi:ledger'))
    throw Error('Review game record entry');
  files[core]+='\n'+boot;
  put(out+'listen.js',boot);
  for(const [game,path] of [['grand-prix','next/grand-prix/grand-prix/index.html'],['asobi-island','next/asobi-island/index.html']]){
    const script='<script src="/dev/refresh/next/awards/listen.js" data-game="'+game+'"></script>';
    files[path]=change(files[path],[['</head>',script+'\n</head>']]);
  }
  social(files,put,originals,change);
}
