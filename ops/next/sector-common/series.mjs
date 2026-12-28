// One title screen for the three campaigns. Keep the original element IDs
// used by game logic, accessibility controls and the two chapter selectors.
import {readFileSync} from 'node:fs';

const style=readFileSync(new URL('./series.css',import.meta.url),'utf8');
const chapters={
  '01':{name:'石像の庭園',en:'THE WEEPING GARDEN',mission:'振り返れば、石像は止まる。<br>封印の欠片を集めて、北の鉄門へ。',
    episode:'地下揚水棟',select:'to-plant'},
  '02':{name:'呪われた屋敷',en:'CURSED MANOR',mission:'足音が近づいたら、光で追い払え。<br>鍵を開けて、屋敷を脱出しろ。',
    episode:'連夜観測',select:'duty-select'},
  '03':{name:'無音倉庫',en:'SILENT WAREHOUSE',mission:'音もなく追う人形を、振り返って止めろ。<br>鍵を３本集めて、南の搬出口へ。'},
};
const paths={
  right:'M4 12h16m-6-6 6 6-6 6',
  episode:'M3 4h13v16H3zM7 8h5m-5 4h2m7-5h5v13h-5',
  guide:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3M6 5h5v4H6zm7 10h5v4h-5z',
  warning:'M12 3 1.8 21h20.4L12 3zm0 6v5m0 3v.25',
};
const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
function hero(id){
  const c=chapters[id],warehouse=id==='03';
  const levels=Object.entries({easy:'やさしい',normal:'ふつう',hard:'むずかしい'}).map(([key,label])=>
    `<button type="button" data-${warehouse?'level':'difficulty'}="${key}" aria-pressed="${key==='normal'}">${label}</button>`).join('');
  const extra=c.select?`<button id="${c.select}" disabled>${icon('episode')}${c.episode}</button>`:'';
  return `
    <section class="hero series-hero" aria-labelledby="series-title">
      <div class="series-mark" lang="en">${c.en}</div>
      <h1 id="series-title">隔離区画<span>${id}</span></h1>
      <div class="series-name">${c.name}</div>
      <p class="series-mission">${c.mission}</p>
      <fieldset class="series-difficulty"${warehouse?' id="levels"':''}>
        <legend>難易度</legend>
        <div class="series-levels">${levels}</div>
        <p class="series-detail" id="${warehouse?'levelNote':'difficultyNote'}" aria-live="polite"></p>
      </fieldset>
      <button type="button" id="start" class="primary" disabled><span>${id==='01'?'庭園を準備中…':'ゲーム開始'}</span>${icon('right')}</button>
      <div class="series-tools">
        <button id="guide">${icon('guide')}操作ガイド</button>
        <button id="settings">${icon('settings')}探索設定</button>
        ${extra}
      </div>
      ${id==='01'?'':`<p id="best"></p><p id="loading" role="status">${warehouse?'倉庫':'屋敷'}を準備中…</p>`}
      <p class="series-warning">${icon('warning')}突然の演出や大きな音、光の変化があります。</p>
      ${warehouse?'':'<p id="bootError" role="alert" hidden>読み込みに失敗しました。<a href="./">再読み込み</a></p>'}
      <noscript>プレイには JavaScript が必要です。</noscript>
    </section>
  `;
}

export function series(page,id){
  const menu='<main id="menu">';
  const start=page.indexOf(menu);
  const end=page.indexOf('</main>',start);
  const anchor=id==='03'?menu:'</header>';
  const index=page.indexOf(anchor,start);
  if(!chapters[id]||start<0||index<0||index>=end||!page.includes('</head>')||
     !page.slice(index,end).includes('id="start"')||page.includes('id="series-title"'))
    throw Error('Review title markup for sector-'+id);
  // The independently served garden and manor scripts still attach
  // listeners by ID at boot. Keep inert targets outside the title screen.
  const legacy={'01':'sector-archive','02':'duty-archive'}[id];
  const target=legacy?`<template id="${legacy}"></template>`:'';
  const updated=page.slice(0,start)+target+page.slice(start,index+anchor.length)+hero(id)+page.slice(end);
  return updated.replace(/>設定(?=\s*<\/button>)/,'>探索設定')
    .replace('>タイトルへ</button>','>タイトルに戻る</button>')
    .replace('</head>',()=>`<style id="sector-series">${style}</style>\n</head>`);
}
