import { groups, presets, normalizeForm, randomForm, formFor, gloveColors } from './shooting-profile.js?v=kyudo20261229';
import { distanceLabel, groundMeasurements } from './sen.js?v=kyudo20261229';
import { createStage, cameras, guides } from './form-stage.js?v=kyudo20261229';

const storageKey='asobiroom-kyudo-shooting-v1';
const named=s=>typeof s==='string'?Array.from(s.normalize('NFC').replace(/[<>\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,22).join(''):'';
function library(){
  try {
    const rows=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(rows)) return rows.filter(row=>named(row?.name)).slice(0,24).map(row=>({
      name:named(row.name),favorite:row.favorite===true,shooting:normalizeForm(row.shooting),
    }));
  } catch {}
  return [];
}
const controls=`
<div class="ss-heading">
  <strong></strong><span class="ss-who"></span>
  <button id="ssBefore" aria-pressed="false">変更前</button>
  <button id="ssApply" class="primary">選手に適用</button>
  <button id="ssClose" aria-label="閉じる">×</button>
</div>
<div class="ss-stage">
  <canvas id="ssModel" aria-label="射形の立体表示。ドラッグで回転"></canvas>
  <canvas id="ssOverlay" aria-hidden="true"></canvas>
  <div class="ss-caption"><b></b><output></output></div>
  <div class="ss-floating">
    <button id="ssIn" aria-label="拡大">＋</button>
    <button id="ssOut" aria-label="縮小">−</button>
  </div>
</div>
<div class="ss-transport">
  <div class="ss-view">
    <select id="ssCamera" aria-label="カメラ"></select>
    <select id="ssJump" aria-label="動作に移動"></select>
    <button id="ssLines" aria-pressed="false">補助線</button>
  </div>
  <input id="ssSeek" type="range" min="0" step=".001" aria-label="再生位置">
  <div class="ss-play">
    <button id="ssPlay">再生</button>
    <button id="ssBack" title="1/60秒戻す" aria-label="コマ戻し">前コマ</button>
    <button id="ssStep" title="1/60秒進める" aria-label="コマ送り">次コマ</button>
    <select id="ssSpeed" aria-label="再生速度"><option value="1">1倍</option><option value=".5">0.5倍</option><option value=".25">0.25倍</option><option value=".1">0.1倍</option><option value="2">2倍</option></select>
    <select id="ssArrow" aria-label="甲矢と乙矢"><option value="haya">甲矢</option><option value="otoya">乙矢</option><option value="single">一本矢</option></select>
  </div>
</div>
<aside>
  <div id="ssGuide" hidden><h3>射形の補助線</h3></div>
  <div id="ssEditing">
    <div class="ss-row"><select id="ssPreset" aria-label="射形プリセット"></select>
      <button id="ssRandom">ランダム</button><button id="ssReset">初期化</button></div>
    <div class="ss-chapter">
      <button id="ssPrevious" aria-label="前の項目">‹</button>
      <select id="ssCategory" aria-label="調整項目"></select>
      <button id="ssNext" aria-label="次の項目">›</button>
    </div>
    <div id="ssValues"></div>
    <details id="ssFiles"><summary>射形の登録・呼び出し</summary>
      <select id="ssList" aria-label="保存した射形"></select>
      <input id="ssName" type="text" maxlength="22" placeholder="射形の名前" aria-label="射形の名前">
      <div class="ss-library">
        <button id="ssSave">登録</button><button id="ssCopy">複製</button>
        <button id="ssRename">名前変更</button><button id="ssStar">お気に入り</button>
        <button id="ssExport">書き出し</button><button id="ssImport">読み込み</button>
        <button id="ssDelete">削除</button>
      </div>
      <input id="ssFile" type="file" accept="application/json,.json" hidden>
      <output id="ssNote" aria-live="polite"></output>
    </details>
    <p>射形はゲーム上の表現です。弽や回内による能力差はありません。操作中はご自身で会の長さを決められます。</p>
  </div>
  <div id="ssReview">
    <strong></strong>
    <div class="ss-shortcuts">
      <button id="ssRelease">離れ</button>
      <button id="ssImpact">矢所</button>
    </div>
    <p></p>
  </div>
</aside>`;
function options(el,list,selected){
  el.replaceChildren(...Object.entries(list).map(([key,name])=>new Option(name,key)));
  if(selected!=null) el.value=selected;
}
const identity=names=>Object.fromEntries(names.map(name=>[name,name]));
const chapters=Object.keys(groups);
const angles=['front','upper','upper','upper','upper','upper','upper','upper','rightHand','leftHand','rightHand','leftHand'];
const jumps=['会','弓構え','打起し','大三','引分け','会','離れ','残心','会','会','会','離れ'];
const scales={
  twist:['弱め','やや弱め','標準','やや強め','強め'],
  release:['小離れ','中離れ','大離れ'],
  index:['自然に伸ばす','やや曲げる','曲げる'],
  thumb:['伸ばし気味','標準','やや曲げる'],
  wrap:['浅め','標準','深め'],
  size:['コンパクト','標準','大きめ'],
  pressure:['弱め','標準','強め'],pinky:['弱め','標準','強め'],heel:['控えめ','標準','強め'],
};
function show(base,uniform,commit,recording) {
  if(document.getElementById('shotStudio')?.open) return;
  const root=document.createElement('dialog');
  root.id='shotStudio';
  root.setAttribute('aria-label',recording?'射技の再生':'射形設定');
  root.innerHTML=controls;
  const $=id=>root.querySelector('#ss'+id);
  const canvas=$('Model'),seek=$('Seek'),camera=$('Camera'),jump=$('Jump');
  const stage=createStage(canvas,$('Overlay'),base,uniform,recording);
  const before=normalizeForm(base.shooting);
  let draft=before, comparing=false, playing=false, frame=0,last=null, at=0;
  if(recording) $('Arrow').value=recording.kind || (recording.arrow?.otoya?'otoya':'single');
  let path;
  const selected=new Set();
  const paint=()=>{
    frame=0;
    const pose=stage.paint(at,selected);
    if(!pose) return;
    seek.value=at;
    root.querySelector('.ss-caption b').textContent=(comparing?'変更前　':'')+pose.label;
    root.querySelector('.ss-caption output').textContent=at.toFixed(2)+' ／ '+path.end.toFixed(2)+' 秒';
  };
  function request(){
    if(!frame) frame=requestAnimationFrame(paint);
  }
  function move(value){
    at=Math.max(0,Math.min(path.end,value));
    request();
  }
  let raf=0;
  function advance(ms) {
    const dt=last==null?0:(ms-last)/1000;
    last=ms;
    move(at+dt*Number($('Speed').value));
    if(at>=path.end) play(false);
    else raf=requestAnimationFrame(advance);
  }
  function play(active){
    playing=active;
    $('Play').textContent=playing?'停止':'再生';
    if(playing){
      jump.value='';
      if(at>=path.end){
        if(camera.value==='impact')inspect('upper');
        move(0);
      }
    }
    last=null;
    cancelAnimationFrame(raf);
    if(playing) raf=requestAnimationFrame(advance);
  }
  function jumpTo(mark){
    if(path.marks[mark]==null) return;
    play(false);
    move(path.marks[mark]);
    jump.value=mark;
    // Keep a manually chosen angle where possible. The floor and the
    // target are both outside the default torso framing.
    if(mark==='着弾')inspect('impact');
    else if(mark==='持矢を置く'||mark==='持矢を取る'||mark==='足踏み')inspect('floor');
    else if(['矢番え','取矢','矢送り','筈への持ち替え','筈を送る','取り懸け'].includes(mark)){
      if(!['leftHand','rightHand'].includes(camera.value))inspect('nock');
    }else if(['弦返し','執り弓','胴造り','弓を起こす'].includes(mark))inspect('front');
    else if(['impact','floor','nock'].includes(camera.value))inspect('upper');
  }
  function setup(){
    const old=path;
    path=stage.setup(comparing?before:draft,$('Arrow').value);
    seek.max=path.end;
    const current=jump.value;
    const keys=Object.keys(path.marks).sort((a,b)=>path.marks[a]-path.marks[b]);
    options(jump,{'':'動作に移動',...identity(keys)},current);
    jump.options[0].disabled=true;
    if(old){
      // Keep the selected pose when a slider changes the duration of
      // earlier movements. Compare both profiles at that same point.
      if(current&&path.marks[current]!=null&&old.marks[current]===at){
        move(path.marks[current]);
        return;
      }
      const labels=Object.keys(old.marks).filter(k=>path.marks[k]!=null)
        .sort((a,b)=>old.marks[a]-old.marks[b]);
      const i=labels.findIndex(k=>old.marks[k]>at);
      const prev=i===-1?labels.at(-1):labels[i-1], next=labels[i];
      const a=old.marks[prev]??0, b=old.marks[next]??old.end;
      const c=path.marks[prev]??0, d=path.marks[next]??path.end;
      move(at>=old.release?path.release+(at-old.release):c+(d-c)*(at-a)/(b-a||1));
    }
    request();
  }
  function inspect(angle){
    camera.value=angle;
    stage.reset(angle);
    request();
  }
  options(camera,cameras);
  camera.onchange=()=>{
    if(camera.value==='impact'&&at<path.marks['着弾'])jumpTo('着弾');
    else inspect(camera.value);
  };
  jump.onchange=()=>jumpTo(jump.value);
  function scrub(t){
    play(false);
    jump.value='';
    move(t);
  }
  seek.oninput=()=>{
    if(camera.value==='impact'&&Number(seek.value)<path.release)inspect('upper');
    scrub(+seek.value);
  };
  $('Arrow').onchange=()=>{
    const current=jump.value;
    setup();
    if(current&&path.marks[current]==null)jumpTo('矢番え');
  };
  $('Play').onclick=()=>play(!playing);
  $('Step').onclick=()=>scrub(at+1/60);
  $('Back').onclick=()=>scrub(at-1/60);
  $('In').onclick=()=>{stage.magnify(1.21);request()};
  $('Out').onclick=()=>{stage.magnify(1/1.21);request()};
  $('Lines').onclick=()=>{
    $('Guide').hidden=!$('Guide').hidden;
    $('Lines').setAttribute('aria-pressed',String(!$('Guide').hidden));
    root.querySelector('aside').scrollTop=0;
  };
  const pointers=new Map();
  const span=()=>{
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  canvas.onpointerdown=e=>{
    if(pointers.size===2||e.button!==0) return;
    pointers.set(e.pointerId,e);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    const distance=pointers.size===2?span():0;
    pointers.set(e.pointerId,e);
    if(distance) stage.magnify(span()/distance);
    else stage.rotate(e.clientX-prev.clientX,e.clientY-prev.clientY);
    request();
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();stage.magnify(Math.exp(-e.deltaY*.001));request()};
  guides.forEach((name,i)=>{
    if(i>=3&&recording?.early) return;
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';
    input.onchange=()=>{
      if(input.checked) selected.add(i);
      else selected.delete(i);
      request();
    };
    label.append(input,name);
    $('Guide').append(label);
  });
  const compare=pressed=>{
    comparing=pressed;
    $('Before').setAttribute('aria-pressed',String(pressed));
    $('Before').textContent=pressed?'編集に戻る':'変更前';
  };
  $('Before').onclick=()=>{compare(!comparing);setup()};
  function change(next){
    compare(false);
    draft=normalizeForm(next);
    $('Preset').value='カスタム';
    setup();
  }
  const category=$('Category');
  function render(){
    const content=$('Values');
    content.replaceChildren();
    const values=formFor({shooting:draft});
    for(const [key,name] of Object.entries(groups[category.value])){
      const row=document.createElement('div'), label=document.createElement('label');
      label.textContent=name;
      const glove=key==='glove'||key==='color';
      const control=document.createElement(glove?'select':'input');
      control.id='ss-'+key;
      label.htmlFor=control.id;
      row.append(label);
      if(glove) {
        options(control,key==='glove'?{'3':'三つ弽（みつがけ）','4':'四つ弽（よつがけ）'}:gloveColors,values[key]);
        control.onchange=()=>{change({...draft,[key]:key==='glove'?+control.value:control.value});render()};
      } else {
        const output=document.createElement('output');
        const quick=scales[key]?document.createElement('select'):null;
        if(quick){
          const opts=scales[key];
          options(quick,Object.fromEntries([['custom','微調整'],...opts.map((text,i)=>[i*200/(opts.length-1)-100,text])]));
          quick.setAttribute('aria-label',name+'の段階');
          quick.onchange=()=>{if(quick.value!=='custom'){control.value=quick.value;control.oninput()}};
          row.append(quick);
        }
        output.setAttribute('for',control.id);
        row.append(output);
        control.type='range';
        control.min=-100;
        control.max=100;
        control.value=Math.round(values[key]*100);
        const update=()=>{
          const v=Number(control.value);
          output.textContent=key==='stature'?Math.round(168+.14*v)+' cm':v===0?'標準':(v>0?'+':'')+v;
          if(quick) quick.value=[...quick.options].some(o=>o.value===control.value)?control.value:'custom';
        };
        control.oninput=()=>{update();change({...draft,[key]:Number(control.value)/100})};
        update();
      }
      row.append(control);
      content.append(row);
    }
    if(category.value==='弽'){
      const note=document.createElement('p');
      note.textContent=values.glove===4?'親指から薬指までを覆います。手の甲を上にして乙矢を少し引き出し、握り直します。':'親指から中指までを覆います。手の甲を下にして乙矢の板付を一度に抜き取ります。';
      content.append(note);
    }
  }
  options(category,Object.fromEntries(chapters.map((name,i)=>[name,String(i+1).padStart(2,'0')+'　'+name])),'大三');
  category.onchange=()=>{
    const i=category.selectedIndex;
    inspect(angles[i]);
    jumpTo(jumps[i]);
    if(category.value==='離れ'||category.value==='弓返り') scrub(path.release+.101);
    render();
  };
  for(const [key,d] of [['Previous',-1],['Next',1]]) $(key).onclick=()=>{
    category.selectedIndex=(category.selectedIndex+d+chapters.length)%chapters.length;
    category.onchange();
  };
  options($('Preset'),identity([...Object.keys(presets),'カスタム']),Object.keys(before).length?'カスタム':'基本射形');
  $('Preset').onchange=()=>{
    const name=$('Preset').value;
    if(name==='カスタム')return;
    change({...presets[name],color:draft.color,glove:draft.glove,build:draft.build,stature:draft.stature,reach:draft.reach});
    $('Preset').value=name;
    render();
  };
  $('Random').onclick=()=>{change(randomForm());render()};
  $('Reset').onclick=()=>{change({});$('Preset').value='基本射形';render()};
  $('Apply').onclick=()=>{commit(draft);root.close()};
  $('Close').onclick=()=>root.close();
  root.querySelector('.ss-heading strong').textContent=recording?'射技の再生':'射形設定';
  root.querySelector('.ss-who').textContent=base.initial||base.name||'射手';
  for(const id of ['Before','Apply','Arrow','Editing']) $(id).hidden=!!recording;
  $('Review').hidden=!recording;
  if(recording){
    const shot=recording.shot;
    const {travel}=groundMeasurements(shot);
    $('Review').querySelector('strong').textContent=shot.ground
      ?'手前落ち　飛距離 '+travel.toFixed(1)+' m'
      :'的心から '+distanceLabel(shot.error);
    $('Review').querySelector('p').textContent=(shot.ground?'着地点の目盛りは25 cm間隔です。':'')+'初速 '+shot.speed.toFixed(1)+' m/s　飛翔 '+shot.contactTime.toFixed(2)+' 秒。離れと飛翔には記録された弾道を使います。離れまでの動作は射形から再現しています。';
    $('Release').onclick=()=>{inspect('upper');jumpTo('離れ')};
    $('Impact').onclick=()=>jumpTo('着弾');
    root.querySelector('aside').prepend($('Review'));
    $('Guide').hidden=false;
    $('Lines').setAttribute('aria-pressed','true');
  } else {
    bindLibrary($,base,()=>draft,p=>{change(p);render()});
    render();
  }
  setup();
  jumpTo(recording?'離れ':'大三');
  if(recording) $('Speed').value='.25';
  const observer=new ResizeObserver(request);
  root.onclose=()=>{
    observer.disconnect();
    cancelAnimationFrame(frame);
    play(false);
    stage.close();
    root.remove();
  };
  document.body.append(root);
  root.showModal();
  observer.observe(canvas);
}
function bindLibrary($,base,get,load){
  const rows=library(), list=$('List'), name=$('Name');
  const note=s=>$('Note').textContent=s;
  function refresh(i){
    list.replaceChildren(new Option('新規登録','-1'),...rows.map((item,index)=>new Option((item.favorite?'★ ':'')+item.name,String(index))));
    list.value=String(i);
    name.value=rows[i]?.name||named(base.initial||base.name||'自分')+'の射形';
    $('Save').textContent=i<0?'登録':'上書き';
    $('Star').textContent=rows[i]?.favorite?'お気に入り解除':'お気に入り';
    for(const key of ['Rename','Star','Delete']) $(key).disabled=i<0;
  }
  const save=i=>{
    try{localStorage.setItem(storageKey,JSON.stringify(rows));note('この端末に保存しました。')}
    catch{note('端末に保存できません。ファイルに書き出してください。')}
    refresh(i);
  };
  list.onchange=()=>{const i=+list.value;refresh(i);if(i>=0)load(rows[i].shooting);note('')};
  $('Save').onclick=()=>{
    const i=Number(list.value);
    const label=named(name.value);
    if(!label)return note('射形の名前を入力してください。');
    if(i<0&&rows.length>=24)return note('登録は24件までです。');
    const id=i<0?rows.length:i;
    rows[id]={name:label,shooting:get(),favorite:rows[i]?.favorite||false};
    save(id);
  };
  $('Copy').onclick=()=>{
    if(rows.length>=24) return note('登録は24件までです。');
    list.value='-1';
    name.value=Array.from(name.value).slice(0,18).join('')+'の複製';
    $('Save').onclick();
  };
  $('Rename').onclick=()=>{
    const i=Number(list.value);
    if(!named(name.value))return note('射形の名前を入力してください。');
    rows[i].name=named(name.value);
    save(i);
  };
  $('Star').onclick=()=>{
    const item=rows[+list.value];
    item.favorite=!item.favorite;
    rows.sort((a,b)=>Number(b.favorite)-Number(a.favorite));
    save(rows.indexOf(item));
  };
  $('Delete').onclick=()=>{
    if(!confirm('登録した射形を削除しますか？ 選手への適用はそのまま残ります。'))return;
    rows.splice(+list.value,1);
    save(-1);
  };
  $('Export').onclick=()=>{
    const item={version:1,name:named(name.value),shooting:get()};
    const a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([JSON.stringify(item,null,2)],{type:'application/json'}));
    a.download='kyudo-form.json';a.href=url;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  $('Import').onclick=()=>$('File').click();
  $('File').onchange=async()=>{
    const file=$('File').files[0];if(!file)return;
    try{
      if(file.size>16000) throw Error();
      const data=JSON.parse(await file.text());
      if(data.version!==1||!data.shooting||typeof data.shooting!=='object'||Array.isArray(data.shooting)) throw Error();
      refresh(-1);name.value=named(data.name);load(normalizeForm(data.shooting));
      note('読み込みました。登録または選手に適用してください。');
    }catch{note('射形データを読み込めませんでした。')}
    $('File').value='';
  };
  refresh(-1);
}
export function editForm(cfg,uniform,commit){show(cfg,uniform,commit)}
export function reviewForm(cfg,uniform,flight){show(cfg,uniform,null,flight)}
