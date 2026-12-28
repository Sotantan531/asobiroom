import { events } from './rules.mjs';
import { sport } from './sport-shared.mjs';
import { cues } from './track-feed.mjs';

// Only the game logic and its renderer/audio run inside race.html. No site
// shell, save bridge, player, submissions, ad scripts or activity tracker.
const assets = {
  gunman: { style: 'gunman.css', module: 'gunman.js' },
  'new-year-jump': { style: 'new-year-jump/jump.css', module: 'new-year-jump/jump.js' },
  'otoshidama-gacha': { style: 'otoshidama-gacha/festival.css', module: 'otoshidama-gacha/gacha.js' },
  darts: {
    frame:'./darts-frame.html', style:'darts/style.css', layout:'darts/layout.css',
    scripts:[
      ...['party','board','workshop','rival','flight','modes','arena'].map(name => 'darts/'+name+'.js'),
      'grand-prix/darts-stage.js','darts/sound.js','darts/game.js'
    ]
  },
  'crystal-pop': {
    style: 'crystal-pop/style.css',
    scripts: ['engine', 'art', 'sound', 'game'].map(name => 'crystal-pop/' + name + '.js')
  }
};

const source = path => new URL('../' + path + '?v=gp1', import.meta.url).href;

function addAsset(doc, tag, attrs) {
  return new Promise((resolve,reject) => {
    const node = doc.createElement(tag);
    Object.assign(node,attrs);
    node.onload = resolve;
    node.onerror = () => reject(Error('種目の読み込みに失敗しました。'));
    doc.head.append(node);
  });
}

export function prepare(host,id,seed,finished,failed,daily=false,replay=null,options={}) {
  const independent=sport(id);
  const track=independent?
    {module:'grand-prix/sport-stage.mjs',style:'grand-prix/sport.css'}:assets[id];
  const cleanups=new Set();
  const clone=v=>JSON.parse(JSON.stringify(v));
  const frame = document.createElement('iframe');
  frame.title = events[id].title;
  frame.src = (track.frame ?? './race.html') + '?v=gp1';
  frame.inert = true;
  const ctrl = new AbortController();
  const signal = ctrl.signal;
  let active = false, settled = false;
  const moves = [];

  function dispose() {
    if(signal.aborted)return;
    active = false;
    for(const cleanup of cleanups){try{cleanup();}catch{}}
    cleanups.clear();
    ctrl.abort();
    clearTimeout(timeout);
    frame.remove();
  }
  function error(cause) {
    if (signal.aborted || settled) return;
    console.warn('GP race failed',cause?.message);
    dispose();
    failed();
  }
  const timeout = setTimeout(error, independent?60000:30000);
  async function load() {
    const [html] = await Promise.all([
      independent?'':fetch(source(events[id].url), {signal, redirect:'error'}).then(response => {
        if (!response.ok) throw Error('読み込み失敗');
        return response.text();
      }),
      new Promise(resolve => {
        frame.onload = resolve;
        host.append(frame);
      })
    ]);
    if (signal.aborted) return;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    if (!doc || doc.location.href !== frame.src) throw Error('種目ページが変わりました。');
    win.addEventListener('error', error, {signal});
    // Parse static, same-origin game markup inertly. Reuse the original DOM,
    // never clone page scripts, telemetry endpoints or navigable links.
    const template = doc.createElement('template');
    template.innerHTML = html;
    const fragment = template.content;
    fragment.querySelectorAll('head,meta,link,base,title,script,noscript,style,iframe,object,embed').forEach(el => el.remove());
    fragment.querySelectorAll('a').forEach(a => a.removeAttribute('href'));
    fragment.querySelectorAll('img').forEach(img => {
      if (img.getAttribute('src') === '/icon-192.png') img.src = source('icon-192.png');
      else img.remove();
    });
    doc.body.dataset.track = id;
    if (replay) doc.body.dataset.replay = 'true';
    doc.body.replaceChildren(fragment);
    if (id === 'otoshidama-gacha') doc.getElementById('notice').textContent = '大会限定の1回勝負。通常の図鑑には登録されません。';
    win.addEventListener('keydown', e => {
      if (id !== 'darts' && e.key === 'Escape') e.stopImmediatePropagation();
    }, { capture:true, signal });

    let onReady, value = seed;
    const cast=(tag,index,move)=>{
      if(signal.aborted||!active||replay||!options.feed)return;
      options.feed({tag,index,move:move===undefined?undefined:clone(move)});
    };
    const meta=options.feed?cues(win,id,seed,cast,signal):()=>({});
    const boot = new Promise(resolve => { onReady = resolve; });
    win.AsobiGrandPrix = Object.freeze({
      seed, daily, replay, cast,
      get online(){return !!options.online;},
      get prior(){return options.prior||[];},
      cleanup(fn){if(!signal.aborted&&typeof fn==='function')cleanups.add(fn);},
      failed:error,
      still:options.still,
      commit(index,move){
        if(!independent||replay||!active||signal.aborted)return;
        return options.commit?.(index,clone(move));
      },
      random() {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 4294967296;
      },
      ready(start) { onReady(start); },
      finish(score,proof,clips) {
        if (replay || !active || signal.aborted) return;
        active = false;
        settled = true;
        frame.inert = true;
        finished(score,independent?clone(proof):id==='darts' ? proof : moves,
          independent?clone(clips):clips,meta());
      }
    });
    const styles = [track.style, track.layout, 'grand-prix/race.css'].filter(Boolean);
    // These two stylesheets import public web fonts, which cannot be
    // requested from the isolated race. Keep their declared font fallbacks.
    if (id === 'gunman' || id === 'crystal-pop') {
      const css = await fetch(source(styles.shift()), {signal, redirect:'error'});
      if (!css.ok) throw Error('スタイルの読み込みに失敗しました。');
      const style = doc.createElement('style');
      style.textContent = (await css.text()).replace(/^@import .*$/gm,'');
      doc.head.append(style);
    }
    await Promise.all(styles.map(path => addAsset(doc, 'link', { rel:'stylesheet', href:source(path) })));
    if (track.module) await addAsset(doc, 'script', { type:'module', src:source(track.module) });
    else for (const path of track.scripts) {
      await addAsset(doc, 'script', { src:source(path) });
      if (path === 'crystal-pop/engine.js') {
        // Keep treasure points but not the normal mode's +2 move bonus.
        // Every GP board ends after exactly five legal exchanges.
        win.CrystalGame = class extends win.CrystalGame {
          gravity() {
            const before = this.moves;
            super.gravity();
            this.moves = before;
          }
          async play(a,b,...rest) {
            if(options.feed&&!this.dead&&!this.busy&&this.legal(a,b))cast('swap',moves.length,[a,b]);
            const applied = await super.play(a,b,...rest);
            if (applied) moves.push([a,b]);
            return applied;
          }
        };
      }
    }
    if (signal.aborted) return;
    const begin = await boot;
    if (typeof begin !== 'function') throw Error('大会モードに対応していません。');
    clearTimeout(timeout);
    return () => {
      if (active || settled || signal.aborted) return;
      active = true;
      if (!replay) {
        frame.inert = false;
        win.focus();
      }
      try { cast('start');begin(); } catch { error(); }
    };
  }
  function choose(index) {
    // A common daily sequence, with one sealed draw for each envelope.
    if (active || settled || !daily || !events[id].luck || ![0,1,2].includes(index)) return;
    for (let i=0; i<index; i++) frame.contentWindow.AsobiGrandPrix.random();
  }
  return { dispose, choose, ready:load().catch(error) };
}
