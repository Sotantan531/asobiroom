import {gallery} from './gallery.mjs';
import {icons} from './icons.js';
import {joinBooks} from './join.js';

export function view(source,change){
  const joined=`        <details class="journey-panel journey-join">
          <summary>この端末に残る過去の記録を確認</summary>
          <p>プレイした作品の実績や最高記録を選んで追加できます。元のセーブはそのままです。過去の回数・時間の推定や、XP・今日の報酬の付与はありません。</p>
          <p>別サイトの隔離区画11は、他の隔離区画で資料コードを追加してから確認してください。個人記録や獲得日時はコードに含まれません。</p>
          <button type="button" class="find">取り込める記録を調べる</button>
          <p role="status" aria-live="polite"></p>
          <ul hidden></ul>
          <button class="take" hidden type="button">取り込む</button>
          <button class="cancel" hidden type="button">やめる</button>
        </details>`;
  const target=change(source,[
    ['    const iconArt={','    const iconArt={...'+JSON.stringify(icons)+','],
    ['        <details class="arcade-game-history">',joined+'\n        <details class="arcade-game-history">'],
    ['<p class="arcade-small" id="journeyRecent"></p>',`<p class="arcade-small" id="journeyRecent"></p>
      <details class="journey-scope"><summary>記録の対象</summary>
        <p>このラウンジは開発一覧のプロフィールと別に保存されます。従来の18作品はゲーム側の開始・クリア記録を、新しく対応した作品は対象モードの結果を使います。計測時間には対応作品で操作中の時間だけを含めます。過去の実績は下の「この端末に残る過去の記録を確認」から選べます。</p>
      </details>`],
    ['  const player =', '  '+joinBooks.toString()+'\n  const player ='],
    ['  return {publicAvatar,render};','  joinBooks(player,main,render);\n  return {publicAvatar,render};'],
    ["  const profileSection=$('#arcadeProfile');\n  let profilePending=true;",''],
    ["    if(document.readyState==='loading'||hub.hidden||profileSection.hidden){profilePending=true;return;}\n    profilePending=false;",
     '    if(!hub.isConnected)return;'],
    ['正確性　ダーツ3投180点、ボウリング300点、弓道4射以上で的中率100%。',
     '正確性　ダーツ3投180点、ボウリング300点、弓道4射以上で的中率100%、トリックショットの光の輪1,000点。'],
    ['知識　深海ゼロダイブと2択ラッシュで各10正解。','知識　深海ゼロダイブと2択ラッシュで各10正解、漢字トラベラーズの星渡り航路14,000点。'],
    ['戦略性　リバーシと将棋のCPU勝利レベルを各20段階で評価。','戦略性　CPUに勝利した最高難度をリバーシと将棋は20段階、対局室の各競技は3段階で評価。'],
    ['試着はここだけ。','獲得前も試着できます。'],
    ['played.filter(x=>x.count>0).length',"played.filter(x=>x.count>0||me.journey?.best[x.id+'.observed']).length"],
    ["number(count)+' 回'", "count?number(count)+' 回':me.journey?.best[id+'.observed']?'記録あり':'未記録'"],
    ["      link.href=game.href;","      link.href=game.href;link.dataset.title=id;"],
    ["const item = node('div', 'arcade-mission');","const item = node('div', 'arcade-mission');\n      item.dataset.mission=mission.id;"],
    ['        item.dataset.rarity=badge.rarity;','        item.dataset.rarity=badge.rarity;item.dataset.award=badge.id;']
  ]);
  if(target.includes('profilePending')||target.includes('profileSection.hidden'))throw Error('Stale lounge');
  return gallery(target,change);
}

export function launch(source,change,classic){
  return change(source,[
    ['18作品のプレイヤーズラウンジ','48作品のプレイヤーズラウンジ'],
    ['  function install(){',`  document.addEventListener('dev:open-rank',event=>{
    event.preventDefault();
    show(5);
  });
  function install(){`],
    ['18作品の記録・装備','48作品の記録・装備'],
    ['18作品の端末記録です。DEV共通プロフィールとは別に保存します。名前・装備・成績をDEV専用サーバーに同期すると、引き継ぎ、フレンド、順位が使えます。公開は個別に選べます。','全48作品の端末記録。引き継ぎやフレンドには名前・装備・成績のDEV同期が必要です。公開範囲は個別に選べます。'],
    ['    for(const [id,g] of Object.entries(player.GAMES)){',
      '    const hasGuide=new Set('+JSON.stringify(classic)+');\n    for(const [id,g] of Object.entries(player.GAMES)){\n      if(!hasGuide.has(id))continue;'],
    ["    const script=link(document.head,'script');","    const script=window.asobiPlayer?.festival?null:link(document.head,'script');"],
    ['    const loaded=new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;});',
      '    const loaded=script?new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;}):Promise.resolve();'],
    ["    script.src=base+'dev-player.js';","    if(script)script.src=base+'dev-player.js';"],
    ["    const player=window.asobiPlayer;\n    view=mount(main);",
      "    const player=window.asobiPlayer;\n    if(!player?.festival)throw Error('Please reload the lounge');\n    view=mount(main);"]
  ]);
}
