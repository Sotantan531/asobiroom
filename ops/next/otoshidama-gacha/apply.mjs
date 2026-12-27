import {edit} from '../edit.mjs';
import {sha} from '../assets.mjs';
export async function apply(files){
  const e=edit(files,'otoshidama-gacha',import.meta.url);
  const game=files['otoshidama-gacha/gacha.js'];
  const saved=game.slice(game.indexOf('try {\n  const v = JSON.parse(localStorage.getItem(key));'),game.indexOf('function discovered()'));
  if(!saved.startsWith('try {')||!saved.includes('function save()')||sha(saved)!=='c556fcbd8e11cde369bfa174c45050b98ee507958450bf70fbcadb2b15277710')
    throw Error('Review the original save format');
  e.asset('fair.js','storage.js','fair.css','booth.js','parcel.js','room.js','parade.js','stamps.js','display.js');
  e.add('bake.js',files['new-year-jump/geometry.js']);
  e.change('showcase.js',['function hardware(canvas) {','export function hardware(canvas) {']);
  const eager=['./showcase.js?v=20261220b','./models.js?v=20261220b','./paper-stage.js?v=20261220'];
  if(process.env.NEXT_VENDOR)eager.push('/dev/refresh/next/vendor/three-0.170.0.js');
  e.change('index.html',
    ['<meta charset="utf-8" />','<meta charset="utf-8" />'+eager.map(p=>'<link rel="modulepreload" href="'+p+'">').join('')],[
    '<div id="theatre">','<div id="theatre"><button id="pass" disabled aria-controls="fair">福の市<span>飾る・配る</span></button>'+
      '<button type="button" id="replayGift" hidden>開封を再生</button>'],
    ['<dialog id="dialog"', '<section id="fair" aria-label="福の市" hidden></section>\n    <dialog id="dialog"']);
  e.change('festival.css',['* {\n  box-sizing: border-box;',e.read('pass.css')+'\n* {\n  box-sizing: border-box;']);
  e.change('gacha.js',
    [saved,e.read('journal.inc')],
    ['    count: (state.found[item.id]?.count || 0) + 1,','    ...state.found[item.id],\n    count: (state.found[item.id]?.count || 0) + 1,'],
    ['function commit(entries) {','function commit(entries) {\n  latest();'],
    ['  save();\n  window.asobiPlayer',`  const stored=save();
  if(stored)import('${e.root}storage.js').then(({notePicks})=>notePicks(entries)).catch(()=>{});
  if(!stored)return '元の記録を保護したため、このページだけの結果です。';
  window.asobiPlayer`],
    ["  const busy = opening || !!batch;",`  const busy = opening || !!batch;
  $('pass').disabled=busy||!!preview;
  $('pass').hidden=!!preview||busy;
  $('replayGift').hidden=phase!=='result'||busy||!!preview||!lastItem;`],
    ['function start() {',e.read('open.inc')+'\nfunction start() {\n  if(atMarket())return;'],
    ["  if (raf || document.hidden || document.querySelector('dialog[open]')) return;", "  if (raf || document.hidden || atMarket() || document.querySelector('dialog[open]')) return;"],
    ["  if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;", "  if(atMarket()||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')) return;"],
    ['  const special = specialReward(item, first);','  const special = entry.replay || specialReward(item, first);'],
    ['  pending = { item, first, special, rare, duration };','  pending = { item, first, special, rare, duration, replay: !!entry.replay };'],
    ["  const award = batch ? '' : commit([entry]);",`  if(entry.replay){
    present(entry,'再生中の品です。図鑑と金額は変わりません。',true);
    return;
  }
  const award = batch ? '' : commit([entry]);`],
    ["  if (\n    ![10, 100].includes(size) ||","  if (\n    atMarket() || ![10, 100].includes(size) ||"],
    ["globalThis.AsobiRoom?.connect({ active: () => phase === 'opening' || !!batch });",`globalThis.AsobiRoom?.connect({
  active:()=>atMarket()?!!fair?.active():phase==='opening'||!!batch,
  online:()=>atMarket()&&!!globalThis.AsobiNext?.roomActive()
});
if(['#fair','#study-delivery'].includes(location.hash)||globalThis.AsobiNext?.challenge('parcels')||
   ['delivery','postcards'].some(id=>globalThis.AsobiNext?.roomInvite(id)))visitMarket();`]);
  e.commit();
}
