import {readFileSync} from 'node:fs';
import {sha} from '../assets.mjs';

const pin={
  'sports-ranking.js':'3651519cd724695a89ec3d6ce77f39af266b23da22f5432ade3dd47705f555df',
  'homerun/scorebook.js':'01043b1e3d2294e753359069423e11dd5a252cd4d0b46102fc0106822201b51e',
  'bowling/results.js':'76352df8f2e31f902b6a0ba2adc836cde20b4aecbc717c2674308c62ae51d2af'
};
const key='sports-ranking.js';
function segment(s,first,last,value=''){
  const a=s.indexOf(first),b=s.indexOf(last,a+first.length);
  if(a===-1||b===-1||a!==s.lastIndexOf(first))throw Error('Check '+first);
  return s.slice(0,a)+value+s.slice(b);
}
export function optionals(files,original){
  for(const [name,digest] of Object.entries(pin))
    if(sha(original[name])!==digest)throw Error('Review '+name);
  if(files[key]!==original[key])throw Error('Reconcile sports adapter');
  const lib=readFileSync(new URL('local.js',import.meta.url),'utf8');
  const version='sports-ranking.js?v='+sha(lib).slice(0,12);
  let hr=files['homerun/scorebook.js'];
  let lane=files['bowling/results.js'];
  const update=(file,s)=>{
    if(s.split('sports-ranking.js?v=20261119identity').length!==2)throw Error('Check '+file);
    files[file]=s.replace('sports-ranking.js?v=20261119identity',version);
  };
  hr=segment(hr,'import {','} from ','import { battingGate,addPublishControl ');
  hr=segment(hr,'  let rankLoad =', "  $('rankNormal').onclick",`  function showRankings(){
    const mode=rankingMode;
    $('rankNormal').setAttribute('aria-pressed',String(mode==='normal'));
    $('rankHard').setAttribute('aria-pressed',String(mode==='hard'));
    if(!$('rankDialog').open)$('rankDialog').showModal();
    const b=document.createElement('button');
    b.className='primary';
    b.textContent=(mode==='hard'?'ハード':'ノーマル')+'の順位を見る';
    b.onclick=()=>battingGate(mode);
    $('rankingList').replaceChildren(b);
  }
  addPublishControl($('impactPublish'));
`);
  hr=hr.replace("$('rankSave').onclick = saveOnlineImpact;",`$('rankSave').onclick=()=>{
    if(rankingEntry)battingGate(rankingEntry.mode,rankingEntry);
  };`);
  hr=segment(hr,"    const profileName =","  }\n  return {",`    $('rankEntry').hidden=false;
    $('rankSave').hidden=false;
    $('rankMessage').textContent='名前は送信しません。月間リーグの画面で登録を選べます。';
`);
  hr=hr.replace('rankingEntry = null,\n    rankingSaved = false;', 'rankingEntry = null;').replace('      rankingSaved = false;\n','');
  lane=segment(lane,'import { getSportsRankings','} from ','import { bowlingGate ');
  lane=segment(lane,'export async function ranks','export function results',`export function ranks(){return bowlingGate();}
`);
  lane=lane.replace("const board = 'bowling-standard-v1';\n",'');
  lane=segment(lane,"    listenForRank(rankedId, status, signal);","  }\n}",`    status.textContent='全10フレームの成績で月間リーグに参加できます。名前は送信しません。';
    const b=$('resultRanking');
    if(b){b.textContent='月間リーグ・参加と順位';b.onclick=()=>bowlingGate(cards[0]);}
`);
  if([lane,hr].some(s=>/submitSports|自動送信|publishEnabled|isSportsPending|rankingSaved|saveOnlineImpact/.test(s)))
    throw Error('Stale record hook');
  update('homerun/scorebook.js',hr);
  update('bowling/results.js',lane);
  update('bowling/panel.js',files['bowling/panel.js']);
  files[key]=lib;
  const page='homerun-impact.html';
  files[page]=files[page]
    .replace('本番はプロフィール名と成績を自動公開','結果画面から任意で月間リーグに参加できます')
    .replace('登録名<input id="rankPlayer"', '端末内の表示<input id="rankPlayer"')
    .replace('<label>端末内の表示<input id="rankPlayer"','<label hidden><input id="rankPlayer"')
    .replace('id="rankSave">記録を登録','id="rankSave">月間リーグ・参加と順位')
    .replace('オンラインランキング TOP20','月間ランキング')
    .replace('全プレイヤー共通 · 各プロフィールの自己ベスト','能力ごとに集計・任意参加の自己申告記録')
    .replace(/それぞれ別のオンラインランキングに記録し、.*?再送します。/,'各モードで月間リーグに任意参加できます。参加時に打球の内訳を照合し、自己ベストと選手番号を掲載します。自動登録はありません。')
    .replace('共通速報への参加がオンの場合、プレイ開始が速報に掲載されます。ゲーム別ランキングとは別の設定です。','DEVでのプレイを公開サイトへ送信しません。');
  files['bowling/index.html']=files['bowling/index.html'].replace('名前と成績を公開','月間リーグに任意参加');
}
