import {readFileSync} from 'node:fs';
import {autoscale} from './autoscale.mjs';
import {visual} from './visual.mjs';
import {connect} from './connect.mjs';
import {diamond} from './diamond.mjs';
const scripts=['broadcast.js','stadium.js','motion.js','athlete.js','receiver.js','pitch-control.js','innings.js','diamond-field.js','running.js','mechanics.js','match.js','mound.js','season.js','flood.js','grandstand.js','battery.js','diagrams.js','dugout.js','reel.js','league.js','night.css'];
export function apply(files){
  const changes={};
  const edit=(k,a,b)=>{
    const old=changes[k]??files[k];
    if(typeof old!=='string'||old.split(a).length!==2)throw Error('Review '+k+' near '+a.slice(0,70));
    changes[k]=old.replace(a,()=>b);
  };
  for(const path of scripts){
    const key='next/homerun-impact/'+path;
    if(Object.hasOwn(files,key))throw Error('Reserved '+key);
    changes[key]=readFileSync(new URL(path,import.meta.url),'utf8');
  }
  const html=(a,b)=>edit('homerun-impact.html',a,b);
  html('</head>',`  <link rel="stylesheet" href="/dev/refresh/next/homerun-impact/night.css">
  </head>`);
  html('      <canvas id="show"',`      <canvas id="nightAir" aria-hidden="true"></canvas>
      <canvas id="show"`);
  html('          <div id="ballIndicator"',`          <div id="nightReport" hidden><b id="nightStat"></b><span id="nightDetail"></span></div>
          <div id="ballIndicator"`);
  html('      <div id="menu"',`      <div id="nightBeacon"></div>
      <div id="nightPanel" hidden></div>
      <div id="nightStamp" hidden></div>
      <div id="nightCut" hidden>
        <div class="nlTime">
          <output id="nightClock"></output>
          <input type="range" id="nightSeek" aria-label="再生位置" min="0" max="1000" value="0">
        </div>
        <div class="nlLenses">
          <button id="nightPause">停止</button>
          <button id="nightHit">打点</button>
          <select id="nightLens" aria-label="カメラ">
            <option value="follow">追走</option>
            <option value="barrel">打撃</option>
            <option value="broadcast">塁側</option>
            <option value="upper">俯瞰</option>
            <option value="wall">スタンド</option>
          </select>
          <select id="nightRateReplay" aria-label="再生速度">
            <option value=".25">¼倍</option><option value=".5">½倍</option>
            <option value="1" selected>1倍</option><option value="2">2倍</option>
          </select>
          <button id="nightFilm" hidden>縦動画</button>
          <button id="nightEnd">戻る</button>
        </div>
      </div>
      <div id="menu"`);
  html('            <div class="bar"><strong>打席を選ぶ',`            <button id="nightOpen" disabled>
              <svg viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="20" fill="#fff9e9"/>
                <g fill="none" stroke="#cd3a2b" stroke-width="2">
                  <path d="M8 8 Q22 22 8 36 M36 8 Q22 22 36 36"/>
                  <path d="M9 14l5 -3m-2 8 5 -2m-5 7h6m-7 4 6 2m12 -19 6 3m-8 3 5 2m-6 5h6m-5 6 6 -2"/>
                </g>
              </svg>
              <b>ナイトリーグ</b><span>育成・投打対戦 ほか</span><i>›</i>
            </button>
            <div class="bar"><strong>打席を選ぶ`);
  html('    <dialog id="options">',`    <dialog id="nightBox" aria-labelledby="nightHeading">
      <div class="nlShell">
        <div class="nlTop">
          <div><span id="nightCaption"></span><h2 id="nightHeading"></h2></div>
          <button id="nightClose" aria-label="閉じる">閉じる</button>
        </div>
        <div id="nightTabs"></div><div id="nightBody"></div><div id="nightAction"></div>
      </div>
    </dialog>
    <dialog id="options">`);
  html('      <label class="row">フレームレート',`      <label class="row" id="nightFeel">打球の振動<input type="checkbox" id="nightVibrate"></label>
      <label class="row">フレームレート`);
  const field=(a,b)=>edit('homerun-fielding.js',a,b);
  field('export function integrateBall(p,v,spin,_legacyArtist,dt){',`import {withWind,underDome} from './next/homerun-impact/mound.js';
export function integrateBall(p,v,spin,_legacyArtist,dt){
 if(spin?.dome)return underDome(freeBall,p,v,spin,_legacyArtist,dt);
 if(spin?.air&&(spin.air.x||spin.air.z))return withWind(freeBall,p,v,spin,_legacyArtist,dt);
 return freeBall(p,v,spin,_legacyArtist,dt);
}
function freeBall(p,v,spin,_legacyArtist,dt){`);
  edit('homerun/atbat.js','export function pitchPosition(pitch, p) {',`import {path} from '../next/homerun-impact/mound.js';
export function pitchPosition(pitch, p) {
  if(Number.isInteger(pitch.kind))return path(pitch,p);`);
  edit('homerun/club.js','    updateDefense,',`    updateDefense,
    playDefense(i,f){
      const g=fielders[i],start=POSITIONS[i];
      if(f.age<=0||!Number.isFinite(f.a)){
        g.position.set(start[0],0,start[1]);g.rotation.y=0;
        animatePlayer(g,0);
      }else{
        g.position.set(f.a,f.b,f.c);g.rotation.y=f.yaw;
        animatePlayer(g,f.age*17,f.b>.003?.65:0);
      }
      sync();
    },`);
  visual(edit);
  autoscale(edit);
  connect((a,b)=>edit('homerun/game.js',a,b));
  diamond(edit,changes,files);
  Object.assign(files,changes);
}
