export function hooks(change){
  const port=change('transport.js');
  port('function transport({ clock, ready, onEvent, onError })', 'function transport({ clock, ready, onEvent, onError, sample })');
  port('        if (read > restoring) for (const e of current.events) onEvent(e, current);',
       '        if (read > restoring) for (const e of current.events) onEvent(e, current);\n        sample?.(current);');
  const pad=change('controls.js');
  pad('    light,\n    release,',`    light,
    aim,
    restore(pair){aim(0,pair[0],true);aim(1,pair[1],true)},
    release,`);
  pad('      if (!active() || clock.paused) return;', '      if (!active() || clock.paused || $(\'drop\' + side[i]).disabled) return;');
  const game=change('game.js');
  game("import { nameplate }",`import {retain} from '../../next/medal-pusher/store.js';
import {fair,screen} from '../../next/medal-pusher/fair.js';
import { nameplate }`);
  game("const persist = () => book.save(saved);","const persist = retain(saved);");
  game("onEvent: (event, f) => fx.receive(event, f, board)", "onEvent: (event, f) => park.event(event, f), sample:f=>park.sample(f)");
  game("  active,\n  board: () => board,", "  active:()=>active()&&!park.locked(),\n  board: () => board,");
  game("function enter(next) {",`const park=fair({state:()=>state,view:()=>view,picture:()=>picture,board:()=>board,
  resize,render,enter,pad,angles,audio,fx,saved,reset});
function enter(next) {`);
  game("['menu', 'play', 'results', 'error']", "['menu','play','results','error','parade','collection','models','replay','poster']");
  game("  board.render(picture, state === 'menu' ? -1 : view, angles, fx.shine, fx.bonus, fx.kick(t), force);",
       "  park.paint(picture, state === 'menu' ? -1 : view, force);");
  game("  const info = frame.info;","  if(park.status(frame))return;\n  const info = frame.info;");
  game("  picture = sim.advance();", "  if(park.go(sim))picture=sim.advance();");
  game("  render();\n  if (active()) job", "  render();\n  if(active()&&park.done(picture.frame))finish();\n  if (active()) job");
  game("  sim.start();","  park.go(sim);");
  game("  put('loadMessage', '300枚スタート　・　時間制限なし');",`  put('loadMessage', '通常台は300枚　・　時間制限なし');
  park.ready();`);
  game("persist() ? '' : 'この環境では最高記録を保存できません'","park.saveInfo(persist())");
  game('  const m = picture.frame.info;', '  if(park.end())return;\n  const m = picture.frame.info;');
  game("function reset(next) {\n  if (!loaded || state !== 'results') return;",`function reset(next,spec=null) {
  if (disposed||state==='error')return;
  if(job)clock.cancelAnimationFrame(job);
  job=0;sim.stop();
  park.reset(spec);`);
  game("  sim.reset();","  sim.reset(spec);");
  game("  if (active() && !clock.paused) sim.input('fill');","  if (active() && !clock.paused && !park.night.run) sim.input('fill');");
  game("$('finish').onclick = finish;", "$('finish').onclick = ()=>{if(!park.blocked()&&!park.locked())finish()};");
  game("  if (state === 'results' && loaded) {","  if (state === 'results' && loaded && !park.night.run?.completed) {");
  game("$('retry').onclick = () => reset('play');", "$('retry').onclick = () => {if(park.night.run)park.night.retry();else reset('play')};");
  game("common({\n  active,", "common({\n  active:()=>active()&&!park.night.online(),");
  game("    const m = picture?.frame.info;",`    const f=picture?.frame.parade;
    if(f)return 'パレード '+f.score+' 点　残り '+f.remaining+' 枚';
    const m = picture?.frame.info;`);
  game("  if (e.persisted) return;", "  park.pagehide(e);\n  if (e.persisted) return;");
  game("通信環境とブラウザの3D表示（WebGL 2）をご確認ください。", "通信状態とブラウザの描画設定をご確認ください。");
  game(`import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')
  .then((T) => {
    if (disposed || state === 'error') return;
    board = studio(T, $('canvas'), $('drawView'), reduced);`,`screen(studio,()=>import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'),reduced)
  .then((screen) => {
    if(disposed||state==='error'){screen.dispose();return}
    board=screen;`);
}
