import {editChapter} from '../sector-common/build.mjs';

export function apply(files) {
  const kit = editChapter(files, 'sector-01', import.meta.url);
  const patch = (name, from, to) => kit.replace('sector-01/' + name, from, to);
  const link = '/dev/refresh/next/sector-01/';
  const extras = link + 'garden-extras.js';
  kit.common('spatial.js','gesture.js');
  kit.asset('pump-wire.js','pump-radio.js','pump-terminal.js','pump-video.js');
  kit.asset('garden.css','garden-extras.js','pump.js','pump.css','plant.js','plant-art.js','shift.js','instruments.js','facility.js','foundry.js','inspector.js','corridor.js','watchman.js');
  patch('index.html','</head>',`<link rel="stylesheet" href="${link}garden.css">
</head>`);
  patch('index.html','<div class="menu-tools">',`<div class="chapter-links">
          <button id="to-plant" disabled><small>01-B</small>地下揚水棟</button>
          <button id="sector-archive">事件簿</button>
        </div>
        <div class="menu-tools">`);
  patch('index.html','<div id="dot"',`<div id="stone-caption" aria-hidden="true"></div>
      <div id="dot"`);
  patch('index.html','<label>サウンド',`<label>石像の足音を方向で表示<input type="checkbox" name="steps" /></label>
          <label>サウンド`);
  patch('index.html','<button id="back">タイトルに戻る</button>\n        </div>',`<button id="back">タイトルに戻る</button>
        </div>
        <div class="chapter-links" id="film-tools" hidden>
          <button id="rerun">探索の軌跡</button>
          <button id="after-plant">地下揚水棟へ</button>
        </div>`);
  patch('settings.js','  solo: false,','  solo: false,\n  steps: false,');
  patch('settings.js',"'left', 'solo', 'music', 'sound'","'left', 'solo', 'music', 'sound', 'steps'");
  patch('simulation.js','export const HZ = 60,',`import { cylinder, recover, timeline } from '${extras}';

export const HZ = 60,`);
  patch('simulation.js','    detector: scanner(switches),',`    detector: scanner(switches),
    cylinder: cylinder(),
    timeline: timeline(),`);
  patch('simulation.js','    g.outcome = outcome;',`    g.outcome = outcome;
    g.timeline.add(g);`);
  patch('simulation.js','    move(input, fast);',`    move(input, fast);
    if (recover(g)) emit('wax');
    g.timeline.add(g);`);
  patch('simulation.js','  return { g, act, update, look };','  g.timeline.add(g);\n  return { g, act, update, look };');
  patch('scene.js','    detector: g.detector,','    detector: g.detector,\n    cylinder: g.cylinder,');
  patch('scene.js','    parts = relics(),','    parts = relics(),\n    phonograph = cylinderModel(),');
  patch('scene.js','export function coverFrame(aspect) {',`import { cylinderModel } from '${extras}';
export function coverFrame(aspect) {`);
  patch('scene.js','        for (const s of items) {',`        const c = frame.cylinder;
        if (c && !c.on && seen(c.x,.46,c.z,.37,.57,.37) && !hidden(c.x,c.z,.38,.38,.98))
          draw(phonograph,c.x,0,c.z,.15);
        for (const s of items) {`);
  patch('feedback.js','    const d = game.detector;',`    const c = game.cylinder;
    if (c && !c.on && Math.hypot(c.x - game.p.x,c.z - game.p.z) < levels[game.level].fog && clearLine(game.p,c))
      glow(camera,eye,game.hunters,c,.75,gold,reduce ? .3 : .35+.09*Math.cos(time*2.5));
    const d = game.detector;`);
  patch('hud.js',"      case 'picked':",`      case 'wax':
        say(game, '庭師の蝋管を回収　タイトルの事件簿で再生記録を確認', 3.5);
        break;
      case 'picked':`);
  patch('hud.js','    panel.showModal();',`    $('#film-tools').hidden = guide || paused;
    $('#after-plant').hidden = !win;
    $('#rerun').onclick = () => game?.timeline?.show();
    panel.showModal();`);
  patch('audio.js',"      case 'stoneFoot':",`      case 'wax':
        gust(.39,2700,142,.04);
        note(650,.12,.049,.04,160,'triangle');
        break;
      case 'stoneFoot':`);
  patch('game.js',"const activityId = 'sector-09';",`const activityId = 'sector-09';
import { captions } from '${extras}';
import { openArchive } from '/dev/refresh/next/sector-common/archive.js';
import { clearCase, has as hasRecord } from '/dev/refresh/next/sector-common/records.js';
import { best as gardenTime } from './settings.js?v=20261223garden';
const stoneCaptions = captions($('#stone-caption'));
if (['easy','normal','hard'].some(level => gardenTime(level) !== null) ||
    ['01.lone','01.broadcast','01.still'].some(hasRecord)) clearCase('01', true);
if (window.AsobiNext?.roomInvite?.('monitor')) $('#to-plant').innerHTML='<small>01-B</small>協力室の招待';
$('#sector-archive').onclick = () => openArchive('01');
$('#after-plant').onclick = () => { modal.close(); home(); openPlant(); };
$('#to-plant').onclick = openPlant;
async function openPlant() {
  if (state !== 'menu' || disposed) return;
  mode('pump');
  try {
    const { visit } = await import('${link}pump.js');
    if (disposed) return;
    menu.hidden = true;
    await visit(prefs);
  } catch {
    const p = document.createElement('p');
    p.setAttribute('role','alert');
    p.textContent='揚水棟を読み込めません。通信を確認してからもう一度お試しください。';
    $('#to-plant').parentNode.after(p);
    setTimeout(() => p.remove(),6500);
  } finally {
    if (!disposed) home();
  }
}`);
  patch('game.js','  hud.update(game);\n  sound.tick();','  hud.update(game);\n  if (prefs.steps) stoneCaptions.draw(game);\n  sound.tick();');
  patch('game.js','  document.body.dataset.state = next;',`  document.body.dataset.state = next;
  $('#to-plant').disabled = next !== 'menu';`);
  patch('settings.js','    const data = { ...prefs };',`    const previous = JSON.parse(localStorage.getItem(settingsKey) ?? '{}');
    if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return;
    const data = { ...previous, ...prefs };`);
  patch('game.js','  sound.play(kind, data, g);',`  sound.play(kind, data, g);
  if (kind === 'stoneFoot' && prefs.steps) stoneCaptions.step(g,data);`);
  patch('game.js','      record = saveBest(g.level, g.clock);',`      clearCase('01');
      record = saveBest(g.level, g.clock);`);
  patch('game.js','  hud.begin(game);','  stoneCaptions.clear();\n  hud.begin(game);');
  patch('game.js','  mode(\'paused\');','  stoneCaptions.clear();\n  mode(\'paused\');');
  kit.finish();
}
