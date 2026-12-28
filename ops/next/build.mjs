// node ops/next/build.mjs INPUT OUTDIR REVISION ID,ID... [LAST_IDS] [LAST_FILES]
// INPUT contains only permitted DEV game assets. All outputs are private
// deployment artifacts. The script never contacts a server.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localModules,offlineFirst} from './dependencies.mjs';
import {prixAsset} from './prix/serve.mjs';
import {roomQR} from './core/qr.mjs';
import {pack,sha,worldPath} from './assets.mjs';
import {plan as shelfPlan,applyLibrary,reconcile} from './hub/apply.mjs';
import {children} from './lobby/pack.mjs';
import {summarySource} from './discovery/pack.mjs';
import {nextAsset,lobbyHeaders,featureOverlay,nextArena,nextTable,integrate} from './gateway.mjs';
import {preservePractice} from './hanger-toss/practice.mjs';
import {optionals} from './sport/preview.mjs';
import {retired03,retireStoreClip} from './sector-03/retired.mjs';
import {seasonOverlay} from './kyudo/apply.mjs';

// Dev QA counts the full island client, including unchanged Vite assets
// still served by its private binding. Symbols never enter the manifest.
const measured=Symbol('complete client lengths'),shelfDelta=Symbol('DEV library delta');
const notes={
  'grand-prix':'同じメンバーで8競技の大会、単独競技、15卓、クイズや協力ゲームを横断。交代、観戦、復帰と部屋の通算成績。',
  'medal-pusher':'メダル遊園地で記念メダルを集めよう。ナイトパレードで照明ゲートを狙う月例、通信個人戦、協力戦。',
  'treasure-rail':'星図の特急で路線を選び、橋が崩れたら線路をつなごう。5匹の星の仲間と日替わり問題や交代リレー。',
  'kanji-travelers':'漢字トラベラーズ。世界をつなぐ航路、漢字の図鑑、日替わりと復習の旅。',
  'steel-ball':'精密鋳造所。動く鋳型に鉄球を運んで誤差と時間を競う。月例、個人通信戦と2対2のチーム戦。',
  'gymkhana':'港の4地区・24コース。車庫と教習、走行比較、コース設計、日替わりと月例、通信スプリント。操舵後のタップと繰り返し中断を修正。',
  'asobi-island':'島の郵便局で12の航路と27通の謎解きへ。70競技の消印、3地域の住民からの手紙、絵はがき。',
  'croon':'星時計工房。公転ピン、振り子、双ピストン、噴流、双極磁石、三枚羽根の6機構と、ばね・傾斜・12目盛りで12星座を攻略。108台の試運転、軌跡から再調整、銀玉収集、月例杯と2〜4人の対戦・協力。',
  'trick-shot':'光の輪30問。日替わり三室と最大4人の交代・通信協力、実投の4視点再生、前の軌道との比較、映像保管庫と画像・動画保存。',
  'five-bomber':'星継ぎ鉄道。100駅を走り、ことばの切符で客車をつなぐ。1台と通信で最大5人のリレー、日替わり急行と月例杯。',
  'dungeon-jackpot':'逆さの塔。3職業と18種の装備、分岐する全12階で3体の守護者と戦う。灯の精の救出で変わる5つの結末と手順再生・途中練習。',
  'sky-stack':'スカイ工務店。風と慣性を読むクレーン、6都市の18区画、共同建設と月例、建てた街と屋上装飾。',
  'otoshidama-gacha':'福の市。100種を三つの封から引き、飾り棚と十二景、年賀状交換、12街道と日替わり・月間配達、最大4人の通信協力。',
  'baseball-jackpot':'青波カップ。8球団による大会。先発9人の打順や投打の作戦を選んで3試合、立体リプレイと記念写真。',
  'new-year-jump':'四季の夜祭。12か月の舞台、月間三跳、着地の重ね再生、JSTの時報、1台・通信で最大4人の同時ジャンプ。',
  'gravity-crash':'強風・地震・氷・低重力・動く床・巨大タワー・爆発の耐久試験。重心解析、崩壊の再生、2〜4人の交代対戦と協力。',
  gunman:'夕映え急行の6駅と列車の立体射的、再生・早撃ち稽古、2本先取の通信対戦と月間リーグ。',
  'homerun-impact':'ナイトリーグ。3球場別の飛距離・200km/h・9回裏満塁・選手育成、投打を交代する2人戦と5視点リプレイ。',
  'life-jackpot':'灯台通り編。立体の港町で仕事と家庭を選ぶ12の決断、20回転で14種類の結末。通常の記録とは別に保存。',
  'sector-04':'逆送試験、暗闇で音と視線をたどる追手、3種類の制御盤と3つの結末、5段階画質、行動リプレイ。',
  'hanger-toss':'旅する洗濯ツアー27面、服やハンガー同士の衝突と揺れ、風・重力・動くラックの配置作成、3面戦・4人通信・追尾リプレイ。',
  'zero-dive':'11の立体海域、生き物22種の撮影と観察図鑑、調査艇3隻、今日の航路、単位練習と弱点復習。',
  checkers:'連続取り・キング昇格を読む24問、跳び越す経路の分析、上級CPU、棋譜研究。',
  'diamond-game':'連続ジャンプ経路と到達距離、24問、上級CPU、棋譜研究。',
  'marble-push':'盤端の危険と味方の連結、押し出しを狙う24問、上級CPU、棋譜研究。',
  'kingdom-wars':'騎兵と砲台の射程、城を巡る戦術24問、上級CPU、棋譜研究。',
  'labyrinth-duel':'壁と最短距離を比べる24問、上級CPU、棋譜研究。',
  'gravity-balance':'重さと支点からの距離、負荷の計算と安全な手の分析24問、上級CPU、棋譜研究。',
  'balance-tower':'54本の姿勢を記録、120Hzで抜き取りと再積載の物理判定、崩れる瞬間の再生と4教材。',
  'sector-03':'無音倉庫。ゲーム開始の下を「操作ガイド」と「探索設定」の2つに統一。',
  'choice-ten':'全5,393問の校正・解説、ハイパードライブ、連続正解とフィーバー、苦手復習、8人通信。',
  'dobon-quiz':'改訂246問、最後の選択肢の解説、立体ステージ、3回戦、最後の1人までの対決、通信協力。',
  billiards:'球の反射と回転・カーブ・ジャンプ、トリックショット100面、配置エディター、月替わり5台戦・最大4人通信、縦動画。',
  chess:'立体の駒、戦術32問、上級CPU、候補比較、棋譜研究とPGN出力。',
  go:'呼吸点・石の連絡、9・13・19路、死石の検討、定石6教材、SGF出力。',
  gomoku:'自由・黒禁、三三・四四・長連、詰め24問、勝ち筋と棋譜研究。',
  'connect-four':'支えと同時脅威を読むCPU、詰め24問、落下から分岐までの棋譜研究。',
  'cube-four':'立体の詰め24問、盤の透過、勝ち筋・空間対角と棋譜研究。',
  backgammon:'16種の剛体ダイス、36通りの確率、初手7教材、出目指定と両目使用。',
  darts:'3Dダーツバー、空気抵抗・矢の接触、道場とアラウンド・ザ・クロック、通信ダブルス、投球解析・リプレイ。',
  'crystal-pop':'星図300面・12守護獣、星の遠征、星空リレー、15手対戦、同じ初期配置と手順の再生。',
  'sector-02':'呪われた屋敷。ゲーム開始の下を「操作ガイド」と「探索設定」の2つに統一。',
  kyudo:'弓道専用配信 7294acf を維持。四季の射会12戦、横風の稽古、実測の矢所と弾道、挑戦状。',
  reversi:'詰めリバーシ128問、上級CPU、棋譜の保存・分岐・形勢グラフ、盤と視点。',
  'sector-01':'石像の庭園。ゲーム開始の下を「操作ガイド」と「探索設定」の2つに統一。',
  shogi:'7定跡と詰将棋50問、局面編集、秒読み、棋譜保存と感想戦、強化CPU、駒・駒台。',
  bowling:'100本ピン、世界ツアー、トリック、スプリット練習、投球解析・リプレイ。',
};
const tableIds=new Set('chess,go,gomoku,connect-four,cube-four,backgammon,checkers,diamond-game,marble-push,kingdom-wars,labyrinth-duel,gravity-balance,balance-tower'.split(','));
const file=p=>readFileSync(new URL(p,import.meta.url),'utf8');
export const inject=(s,id)=>{
  if(!/^[\w-]+$/.test(id)||s.split('</head>').length!==2||s.includes('next/core/start.js'))throw Error('Review '+id);
  return s.replace('</head>',()=>'<script data-game="'+id+'" src="/dev/refresh/next/core/start.js"></script></head>');
};
export async function build(original,ids) {
  const files={...original};
  let tablesReady=false;
  for(const name of ['start.js','sheet.css','sheet.js','film.js','room.js','league.js','vault.js','mesh.js','match.js'])files['next/core/'+name]=file('core/'+name);
  files['next/core/qr.js']=roomQR();
  for(const id of ids){
    if(!Object.hasOwn(notes,id))throw Error('Document DEV QA revision '+id);
    if(['treasure-rail','kanji-travelers'].includes(id)){
      const {portal}=await import('./portal/overlay.mjs');
      const {apply}=await import('./'+id+'/apply.mjs');
      (files[measured]??={})[id]=await portal(files,id,apply,inject);
      continue;
    }
    if(id==='grand-prix'){
      const {prixAssets}=await import('./prix/pack.mjs');
      const {smallPicks}=await import('./prix/tiles.mjs');
      const {entrance}=await import('./prix/entrance.mjs');
      const {patchQuiz}=await import('../../grand-prix/test-daily-assets.mjs');
      const {lobbyAssets}=await import('./lobby/pack.mjs');
      (files[measured]??={})[id]=prixAssets(files)+lobbyAssets(files)+await smallPicks(files)+await entrance(files);
      files['dev-quiz.js']=patchQuiz(files['dev-quiz.js']);
      continue;
    }
    if(id==='asobi-island'){
      const {applyIsland}=await import('./island-bridge/overlay.mjs');
      (files[measured]??={})[id]=applyIsland(files);
      continue;
    }
    if(id==='kyudo'){
      for(const name of ['tour.js','analysis.js','seasons.js','notebook.js','book.css'])
        files['next/kyudo/'+name]=file('kyudo/'+name);
      continue;
    }
    if(['five-bomber','gymkhana'].includes(id)){
      const {prepare}=await import('./standalone/preview.mjs');
      const entry=prepare(files,id);
      const {apply}=await import('./'+id+'/apply.mjs');
      await apply(files);
      files[entry]=inject(files[entry],id);
      continue;
    }
    if(id==='sector-03'){
      const {buildEscape}=await import('./sector-03/escape-build.mjs');
      const base=Object.fromEntries(Object.entries(files).filter(([k])=>k.startsWith('sector-03/'))
        .map(([k,v])=>[k.slice('sector-03/'.length),v]));
      const active=buildEscape(base);
      for(const k of Object.keys(base))if(retired03(k))delete files['sector-03/'+k];
      for(const [k,v] of Object.entries(active))files['sector-03/'+k]=v;
      files['next/sector-common/records.js']=file('sector-common/records.js');
      continue;
    }
    const entry = id==='trick-shot'?'labs/trick-shot-room/index.html':id==='choice-ten'?'choice-ten/play.html':[id+'/index.html',id+'.html','labs/'+id+'/index.html'].find(k=>Object.hasOwn(files,k));
    if(!entry)throw Error('Select the game entry for '+id);
    if(tableIds.has(id)){
      if(!tablesReady){
        const {apply}=await import('./table-labs/apply.mjs');
        await apply(files);
        tablesReady=true;
      }
    }else{
      const lib=await import('./'+id+'/apply.mjs');
      if(id==='trick-shot')await lib.apply(files,original);
      else await lib.apply(files);
    }
    files[entry]=inject(files[entry],id);
    if(id==='sector-01'||id==='sector-02'){
      const {series}=await import('./sector-common/series.mjs');
      files[entry]=series(files[entry],id.slice(-2));
    }
  }
  if(tablesReady&&['reversi','shogi',...tableIds].every(id=>ids.includes(id))){
    const club=await import('./table-room/apply.mjs');
    club.apply(files);
  }
  if(process.env.NEXT_SHELF_SOURCE) {
    const {files:rows,patch}=shelfPlan(process.env.NEXT_SHELF_SOURCE,process.env.NEXT_SHOT_DIR);
    for(const [name,data] of Object.entries(rows)){
      if(!name.startsWith('next/hub/')||Object.hasOwn(files,name))throw Error('Review home overlay '+name);
      files[name]=data;
    }
    const previous=process.env.NEXT_SHELF_PREVIOUS;
    files[shelfDelta]=reconcile(patch,previous?JSON.parse(readFileSync(previous,'utf8')).shelf:null);
    if(ids.includes('grand-prix')){
      const {packLounge}=await import('./awards/pack.mjs');
      packLounge(files);
    }
    const {attractions}=await import('./world/pack.mjs');
    attractions(files,process.env.NEXT_SHELF_SOURCE,process.env.NEXT_WORLD_THEME);
  }
  if(ids.includes('grand-prix')){
    const {apply}=await import('./lobby/pack.mjs');
    apply(files);
  }
  const practice=ids.includes('hanger-toss')&&!ids.includes('trick-shot');
  if(practice)preservePractice(files,original);
  if(ids.includes('bowling')&&ids.includes('homerun-impact'))optionals(files,original);
  if(process.env.NEXT_VENDOR){
    Object.assign(files,localModules(process.env.NEXT_VENDOR));
    offlineFirst(files,practice?[...ids,'trick-shot']:ids);
  }
  return files;
}
export function payload(files,previous,ids,rev,now) {
  const statics={},changes={},changes03={},meta={};
  for(const [k,v] of Object.entries(files)){
    if(k.startsWith('next/')) {statics[k]=v;continue;}
    if(v===previous[k])continue;
    if(!Object.hasOwn(previous,k)){
      // Sector 03 is a standalone authenticated asset map. Its relative
      // URLs must stay on that route.
      if(!/^sector-03\/(?:escape\.css|(?:escape(?:-input|-guide|-scene)?|warehouse|figures|pursuit)\.js)$/.test(k))
        throw Error('New files belong to next/: '+k);
      changes03[k.slice('sector-03/'.length)]=[null,v];
      continue;
    }
    const dst=k.startsWith('sector-03/')?changes03:changes;
    dst[k.replace(/^sector-03\//,'')]=[sha(previous[k]),v];
  }
  for(const k of Object.keys(previous)){
    if(k.startsWith('next/')||Object.hasOwn(files,k))continue;
    const name=k.slice('sector-03/'.length);
    if(!ids.includes('sector-03')||!k.startsWith('sector-03/')||!retired03(name))throw Error('Removed '+k);
    changes03[name]=[sha(previous[k]),null];
  }
  for(const id of ids){
    const size=Object.entries(files).filter(([k])=>k.startsWith('next/'+id+'/')||k.startsWith(id+'/')||
      k.startsWith('labs/'+(id==='trick-shot'?'trick-shot-room':id)+'/')||k===id+'.html').reduce((n,[k,v])=>
      n+(/\.(png|mp3|webp)$/.test(k)&&!k.startsWith('next/')?Buffer.from(v,'base64').length:Buffer.byteLength(v)),0);
    const club=Object.hasOwn(files,'next/table-room/mount.js')&&(tableIds.has(id)||id==='reversi'||id==='shogi');
    meta[id]={updated:now,changes:notes[id]+(club?' 対局室で観戦、交代、別の卓へ移動、作品別レート。':'')};
    if(statics['next/grand-prix/grand-prix/lobby.mjs']&&
       (club||['choice-ten','dobon-quiz','five-bomber','trick-shot'].includes(id)))
      meta[id].changes+=' GPの共通ロビーから同じ仲間で参加可能。';
    if(statics['next/awards/dev-player.js'])meta[id].changes+=' ラウンジで作品別実績と記録を確認。';
    if(id!=='kyudo' && size>0)meta[id].bytes=files[measured]?.[id]||size;
  }
  const prix=Object.keys(statics).filter(k=>k.startsWith('next/grand-prix/')).map(k=>k.slice('next/grand-prix'.length)).sort();
  const lobby=!!statics['next/grand-prix/grand-prix/lobby.mjs'];
  const frames=lobby?children:[];
  for(const url of frames){
    if(!/^\/dev\/refresh\/(?:[a-z0-9-]+\/){1,2}(?:index|play)\.html$/.test(url)||
      !Object.hasOwn(files,url.slice('/dev/refresh/'.length)))throw Error('Review frame source '+url);
  }
  const gateway='const revision='+JSON.stringify(rev)+';\n'+
    'const lobbyPaths=new Set('+JSON.stringify(frames)+');\n'+
    (files[shelfDelta]?summarySource(process.env.NEXT_SHELF_SOURCE):'')+
    [worldPath,seasonOverlay,lobbyHeaders,nextAsset,featureOverlay,nextArena,nextTable]
    .map(fn=>'export '+fn.toString()).join('\n')+'\n'+(prix.length?[
      'const prixPaths=new Set('+JSON.stringify(prix)+');',
      prixAsset.toString(),
      'export function nextPrix(req,env,path){return prixAsset(req,env,path,prixPaths,nextAsset);}',
      ''
    ].join('\n'):'');
  const split=Object.keys(statics).some(worldPath);
  const part=world=>Object.fromEntries(Object.entries(statics).filter(([key])=>worldPath(key)===world));
  const bundle=pack(split?part(false):statics,rev);
  const world=split?pack(part(true),rev):null;
  const tables=Object.hasOwn(files,'next/table-room/mount.js');
  const island=Object.keys(statics).filter(k=>k.startsWith('next/asobi-island/')).map(k=>k.slice('next/asobi-island/'.length)).sort();
  const portal={};
  for(const id of ['treasure-rail','kanji-travelers']){
    const base='next/'+id+'/';
    if(Object.hasOwn(meta,id))portal[id]=Object.keys(statics).filter(k=>k.startsWith(base)).map(k=>k.slice(base.length)).sort();
  }
  const shelf=files[shelfDelta]||null;
  const lounge=Object.keys(statics).filter(k=>k.startsWith('next/awards/')&&k!=='next/awards/listen.js')
    .map(k=>k.slice('next/awards'.length)).sort();
  return {patch:{changes,changes03,meta,revision:rev,gateway,tables,island,portal,shelf,prix:prix.length,lounge,lobby,
    world:world?.digest||null},bundle,world};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [input,out,rev,ids,lastIds='',previous]=process.argv.slice(2);
  const list=s=>s.split(',').filter(Boolean);
  const original=JSON.parse(readFileSync(input,'utf8'));
  // The source map can grow as unchanged, hash-verified game dependencies
  // become available for the first time. Existing delivered versions always
  // take precedence over the original input when calculating a patch.
  const prior=previous?JSON.parse(readFileSync(previous,'utf8')):null;
  const before=prior?{...original,...prior}:original;
  // An already migrated build must not attempt to delete the same files again.
  if(prior?.['sector-03/escape.js']){
    for(const k of Object.keys(original)){
      if(k.startsWith('sector-03/')&&retired03(k.slice('sector-03/'.length))&&!Object.hasOwn(prior,k))
        delete before[k];
    }
  }
  const files=await build(original,list(ids));
  const changed=list(ids).filter(id=>!list(lastIds).includes(id));
  if(list(ids).includes('sector-03')&&!changed.includes('sector-03')&&Object.hasOwn(before,'sector-03/game.js'))
    changed.push('sector-03');
  const {patch,bundle,world}=payload(files,before,changed,rev,new Date().toISOString());
  mkdirSync(out,{recursive:true});
  const write=(k,v)=>writeFileSync(join(out,k),typeof v==='string'?v:JSON.stringify(v));
  write('candidate.json',files);
  write('patch.json',patch);
  write('assets.mjs',bundle.source);
  write('next-gateway.mjs',patch.gateway);
  write('integrate.js',[integrate,retired03,retireStoreClip,applyLibrary].join('\n'));
  if(world){
    const {source,...manifest}=world;
    write('world.mjs',source);
    write('world-report.json',{...manifest,rev});
    console.log('Private world',world.files,world.bytes,'bytes compressed');
  }
  const {source,...report}=bundle;
  const assets=Object.keys(patch.changes),assets03=Object.keys(patch.changes03);
  write('report.json',{...report,ids,rev,assets,assets03,meta:patch.meta});
  console.log(ids,rev.slice(0,8),'static',bundle.files,bundle.bytes,'bytes compressed, changed',assets.length+assets03.length,'files');
}
