import {readFileSync} from 'node:fs';
import {connect} from './connect.mjs';
const modules=['bearing','catalog','director','frame','ledger','metal','relay','results','rig','scenic','sound','statics','station','strip','telemetry','workshop'];
export function apply(files){
  const changes={};
  const edit=(key,from,to)=>{
    const src=changes[key]??files[key];
    if(typeof src!=='string'||src.split(from).length!==2)throw Error('Review '+key+' near '+from.slice(0,74));
    changes[key]=src.replace(from,()=>to);
  };
  for(const file of [...modules.map(name=>name+'.js'),'lab.css']){
    const key='next/gravity-crash/'+file;
    if(Object.hasOwn(files,key))throw Error('Reserved '+key);
    changes[key]=readFileSync(new URL(file,import.meta.url),'utf8');
  }
  const patch=file=>(a,b)=>edit('gravity-crash/'+file,a,b);
  const html=patch('index.html');
  html('</head>',`  <link rel="stylesheet" href="/dev/refresh/next/gravity-crash/lab.css">
</head>`);
  html('        <canvas id="sparks"',`        <canvas id="gcAir" aria-hidden="true"></canvas>
        <button id="gcOpen" disabled>
          <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
            <path fill="#17395a" d="M8 3h24l7 17-8 16H9L1 20z"/>
            <path stroke="#ffdc84" stroke-linecap="round" fill="none" stroke-width="2.6" d="M18 9v17M11 25h14M9 17h18M13 19l-5 9M23 19l6 9M9 11h18"/>
            <path fill="#8df3f1" d="M31 4l-6 11h5l-2 7 9-11h-6z"/>
          </svg>
          <span><b>耐久ラボ</b><small>24 試験・通信</small></span>
          <strong><i aria-hidden="true">★</i> <span id="gcStars">0 / 72</span></strong>
        </button>
        <div id="gcLabState" hidden></div>
        <div id="gcBeacon"></div>
        <button id="gcHalt" hidden>試験を中断</button>
        <canvas id="sparks"`);
  html('<span>LAB &nbsp; 01</span>', '<button id="gcSpeedMode" disabled>描画設定</button>');
  html('オンライン対戦（β）','通信・耐久ラボ');
  html('          <button class="primary" id="retry"',`          <button id="gcLegacy" hidden>崩れ方を再生</button>
          <p id="gcCause" class="gcHelp" hidden></p>
          <button class="primary" id="retry"`);
  html('        <section id="netPanel"',`        <section id="gcGradeSheet" hidden></section>
        <section id="gcCut" hidden></section>
        <section id="netPanel"`);
  html('    <dialog id="settings"',`    <dialog id="gcShop" aria-labelledby="gcHeading">
      <div class="gcTitle">
        <div><small>GRAVITY CRASH　/　TEST FACILITY</small><h2 id="gcHeading">耐久ラボ</h2></div>
        <button id="gcClose">閉じる</button>
      </div>
      <div id="gcTabs"></div>
      <div id="gcBody"></div>
      <div class="gcFooter">
        <output id="gcBrief"></output>
        <p id="gcMemo" role="status"></p>
        <button id="gcLaunch" class="primary">試験を始める</button>
      </div>
    </dialog>
    <dialog id="settings"`);
  html('      <ol>',`      <label id="gcPulseField"><input type="checkbox" id="gcPulse"> 振動・支柱と衝突</label>
      <p id="gcHelpLab" hidden>支柱を選んで DOWN。点線は残る支え、黄色い印は重心。支えの外に重心が出ると転倒の危険があります。稲妻の支柱は近くも爆発します。傾きと揺れに注意して、指定の手数を守り抜きましょう。</p>
      <ol>`);
  const pilot=patch('pilot.js');
  pilot('const navy = 0x14243f,',`import {tuning} from '../next/gravity-crash/metal.js';
import {trims} from '../next/gravity-crash/ledger.js';
const navy = 0x14243f,`);
  pilot(`    const paintColor = r.red ? red : blue,
      trim = r.red ? 0xff9477 : 0x50cde4;`,`    const paintColor = r.red ? red : stage.paint ? trims[stage.paint][3] : blue,
      trim = r.red ? 0xff9477 : stage.paint ? trims[stage.paint][2] : 0x50cde4;`);
  pilot('      const eyes = new Batch(),',`      tuning(T,b,metal,emit,stage.paint||0);
      const eyes = new Batch(),`);
  const arena=patch('arena.js');
  arena('  return (posts, index, t) => {',`  return (posts, index, t) => {
    // The original support batch already animates each shaft's height.
    // The bed moves all visible shafts by a single rigid offset in XZ.
    const q = posts.find(p=>p.g.visible);
    mesh.position.set(q ? q.g.position.x-q.x : 0, 0, q ? q.g.position.z-q.z : 0);`);
  arena('halo.position.set(p.x, TOP + 0.014, p.z);','halo.position.set(p.g.position.x, TOP + 0.014, p.g.position.z);');
  const soft=patch('software.js');
  soft('return (geometry, robot) => {','return (geometry, robot, offset) => {');
  soft('p.getX(i) + sx *','p.getX(i) + offset.x + sx *');
  soft('p.getZ(i) + sz *','p.getZ(i) + offset.z + sz *');
  soft('shade(o.geometry, robot);','shade(o.geometry, robot, o.position);');
  soft('raster.background(scene)','raster.background(scene,scene.id)');
  const mixer=patch('sound.js');
  mixer('export const SINK_SECONDS',`import {machineSound} from '../next/gravity-crash/sound.js';
export const SINK_SECONDS`);
  mixer('    stopDownSound,\n    hold() {',`    stopDownSound,
    lab(kind, pan, spec) {
      if (!noise || muted || !volume || ac.state !== 'running') return;
      machineSound(ac,globalThis.AsobiRoom?.output(ac,'effects',master)??master,noise,kind,pan,spec);
    },
    hold() {`);
  connect(patch('game.js'));
  Object.assign(files,changes);
}
