import {patch} from '../table-core/patch.mjs';
import {separate,engine,grip} from './engine.mjs';

const t='next/trick-shot/',src='labs/trick-shot-room/';
const extras=['entry.js','settings.js','studio.css','ledger.js','gates.js','vault.js','studio.js','course.js','room.js','desk.js',
  'rings.js','motion.js','viewer.js','photo.js','replay.css','layout.html'];
export function apply(files,original=files){
  const work={...files};
  for(const [target,stem,source,count] of [
    ['engine.js','game.js',original,9],['stage.js','studio.js',files,6],['grip.js','gestures.js',files,2],
    ['lens.js','lens.js',files,1],['records.js','records.js',files,0],['panels.js','panels.js',files,2]
  ]){
    if(Object.hasOwn(work,t+target))throw Error('Reserved training module: '+target);
    work[t+target]=separate(source['hanger-toss/'+stem],stem,count);
  }
  const job=patch(work,import.meta.url);
  const edit=(file,a,b)=>job.edit(t+file,a,b);
  engine(edit,work[t+'stage.js'].includes('function motionQuality('));grip(edit);
  job.add(t+'referee.js','referee.mjs');
  for(const name of extras)if(name!=='layout.html')job.add(t+name,name);
  const html=(a,b)=>job.edit(src+'index.html',a,b);
  const study=(a,b)=>job.edit(src+'studio.js',a,b);
  job.edit(src+'game.js',"import('../../hanger-toss/game.js?v=20261221')","import('/dev/refresh/next/trick-shot/engine.js')");
  job.edit(src+'tape.js',"return { reset, event, sample, history };",
      "return { reset, event, sample, history, get live(){return running.values().next().value;} };");
  study("import { plot }", "import { attach } from '/dev/refresh/next/trick-shot/entry.js';\nimport { plot }");
  study("export function training({ sim, sound, controls, reduce, start, show, resume, menu }) {",
    `export function training(api) {
  const {sim,sound,controls,reduce,start,show,resume,menu}=api;`);
  study("  function begin(mode, retry) {",`  const lab=attach(api,{
    get current(){return current;},
    get history(){return tapes.history;},
    get live(){return tapes.live;},
    stop,
    restore(n){show('study');if(n>0&&tapes.history[n])load(n);},
    adjust(){ $('dialIn').click(); }
  });
  function begin(mode, retry) {`);
  study("    if (!tapes.event(kind, b) || !practice) return;",`    const shot=tapes.event(kind,b);
    lab.observe(kind,b,shot);
    if (!shot || !practice || lab.locked) return;`);
  study("    if (!current || e.isComposing", "    if (document.querySelector('dialog[open]') || clock.paused || !current || e.isComposing");
  study("  return { begin, event, open, back, close, sample: tapes.sample };",
    "  return Object.assign(lab,{ begin, event, open, back, close, sample:tapes.sample });");
  html("投げたハンガーを立体で巻き戻す。10の部屋でフックを掛けよう。",
    "10の部屋で光の輪を通す全30問。実際の一投を立体で見返して、角度と強さを磨こう。");
  html("            'カメラは2本指",`            '光の輪ではハンガー中央の光を2つの輪に通そう。3投で各項目の最高点を合算。光の輪の記録は通常のタイムに影響しません。',
            '軌道を見る画面の「映像室」で実際の動きをコマ送り。保存した投球は部屋選択の「光の輪・映像室」から再生できます。',
            '微調整では数値欄の上で角度と強さの刻み幅を変更。＋と−の長押しでも動かせます。',
            'カメラは2本指`);
  html("    <link rel=\"stylesheet\" href=\"./style.css\" />",
    '    <link rel="stylesheet" href="./style.css" />\n    <link rel="stylesheet" href="/dev/refresh/next/trick-shot/studio.css" />');
  html('<div class="levelsHead">',`<button id="tsDoor">
            <svg width="58" height="40" viewBox="0 0 58 40" fill="none" aria-hidden="true">
              <ellipse cx="15" cy="24" rx="9" ry="13" stroke="#83ffe1" stroke-width="3"/>
              <ellipse cx="42" cy="16" rx="6" ry="9" stroke="#ffd370" stroke-width="3"/>
              <path d="M1 36Q29 4 57 19" stroke="#fff" stroke-width="1.8" stroke-dasharray="3 3"/>
              <circle cx="35" cy="15" r="4" fill="#fff"/>
            </svg>
            <span>光の輪・映像室<small id="tsDoorLine">全30問　日替わり　みんなで協力</small></span>
            <b aria-hidden="true">›</b>
          </button>
          <div id="tsNotice" role="status" hidden></div>
          <div class="levelsHead">`);
  html("            ['menuBtn', 'レベル選択'],",`            ['menuBtn', 'レベル選択'],
            ['tsDoor', '光の輪・映像室'],
            ['tsFocus', '映像室で見返す'],
            ['tsPick', '一室チャレンジ'],`);
  html('10 ROOMS · PRACTICE & TIME','10 ROOMS');
  html('練習する部屋を選択','部屋を選ぶ');
  html('<span id="dragHelp">ドラッグで回転</span>',
       '<button id="tsFocus">映像室</button><span id="dragHelp">ドラッグで回転</span><small id="tsIssue" role="status" hidden></small>');
  html('<label for="angle">角度 °</label>','<button id="tsStepA" class="tsStep">角度 0.5° 刻み</button>');
  html('<label for="force">強さ</label>','<button id="tsStepP" class="tsStep">強さ 0.1 刻み</button>');
  html('id="angle"','id="angle" aria-label="投げる角度（度）"');
  html('id="force"','id="force" aria-label="強さ"');
  html('Shiftで大きく変え、Spaceで投げます。','Shiftで大きく変え、Spaceで投げます。数値欄の上で刻み幅を切り替え、±の長押しで連続調整できます。');
  html('<div class="attemptbox">',`<div id="tsShot" hidden>
            <b id="tsTurn"></b><span id="tsRoute"></span>
          </div>
          <div class="attemptbox">`);
  html('<button id="viewMode"',`<button id="tsPause" aria-label="一時停止と部屋選択" title="一時停止と部屋選択">Ⅱ</button>
            <button id="viewMode"`);
  html('<button id="resume"',`<fieldset id="tsInput">
            <legend>投げ方と表示</legend>
            <label id="tsScaleRow">スワイプ感度
              <select id="tsScale">
                <option value="0.8">80%</option><option value="0.9">90%</option>
                <option value="1" selected>100%</option><option value="1.1">110%</option>
                <option value="1.2">120%</option>
              </select>
            </label>
            <label><input id="tsLeft" type="checkbox"> 左手で投げる</label>
            <label><input id="tsContrast" type="checkbox"> 輪と軌道を強調</label>
            <label><input id="tsReduce" type="checkbox"> 揺れを減らす</label>
            <label><input id="tsVibe" type="checkbox"> 掛かった時に振動</label>
            <small id="tsLocalOnly" hidden>保存済みの設定を保護しました。変更はこのタブでのみ有効です。</small>
          </fieldset>
          <button id="resume"`);
  html('    </main>',job.read('layout.html')+'    </main>');
  job.commit();
  for(const [file,s] of Object.entries(work))if(files[file]!==s)files[file]=s;
}
