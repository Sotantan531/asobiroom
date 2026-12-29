import {captions} from './captions.js';

// Update the DOM on state changes. Durations use simulation time, so reading
// a pause menu never consumes a hint or lets input leak into the next scene.
export function display(prefs,blocked) {
  const hud = document.querySelector('#hud');
  const count = hud.querySelector('#count'), seal = hud.querySelector('#counter img');
  const run = hud.querySelector('#run'), use = hud.querySelector('#use');
  const meter = hud.querySelector('#stamina'), bar = meter.firstElementChild;
  const prompt = hud.querySelector('#prompt'), label = prompt.querySelector('span');
  const message = hud.querySelector('#message');
  const subtitles = captions(hud.querySelector('#stoneSound'),prefs,blocked);
  let aim = '', progress = -1, remaining = -1, shards = -1, active = false;
  let until = 0, priority = 0;
  let firstAttempt = false, coached = false; // Once per visit, including retries and returns from the chart.

  function announce(s, text, seconds, level = 1) {
    if (!text || (priority > level && s.time < until)) return;
    message.textContent = text;
    priority = level;
    until = s.time + seconds;
    message.classList.toggle('major', level > 2);
    message.classList.add('active');
  }
  function reset(first = false) {
    firstAttempt = first;
    subtitles.reset();
    progress = -1;
    shards = -1;
    aim = '';
    until = 0;
    priority = 0;
    message.textContent = '';
    message.classList.remove('active', 'major');
    for (const el of [seal,count]) el.getAnimations?.().forEach(anim => anim.cancel());
  }
  function pickup() {
    if (prefs.reduce) return;
    seal.animate?.([{transform:'none'},{transform:'rotate(14deg) scale(1.09)', filter:'brightness(1.5)'},{transform:'none'}], {duration:620,easing:'ease-out'});
    count.animate?.([{color:'#fff4c1',transform:'scale(1.28)'},{color:'inherit',transform:'none'}], {duration:460,easing:'ease-out'});
  }
  function event(kind, data, s) {
    switch (kind) {
      case 'stoneFoot': subtitles.step(s.player,data,s.time); break;
      case 'shard':
        pickup();
        if (s.found === 5) announce(s, '欠片を祭壇へ戻す', 3, 3);
        break;
      case 'key': announce(s, '古い鍵を手に入れた', 2); break;
      case 'gear': announce(s, '歯車を手に入れた', 2); break;
      case 'lever': announce(s, '鉄格子が動く音がする', 2); break;
      case 'secret': announce(s, '隠し通路が開いた', 2); break;
      case 'locked':
      case 'hint': announce(s, data.text, 2.8); break;
      case 'record':
      case 'sign':
        announce(s, data.text, Math.max(3, Math.min(10, data.text?.length * .15 || 0)), 2);
        break;
      case 'altar': announce(s, '祭壇の奥から冷たい風が吹き上がる', 3.2, 2); break;
      case 'dial': if (s.turns < 3) announce(s, '封印　' + s.turns + ' / 3', 1.6); break;
      case 'escape': announce(s, '聖堂から脱出する', 4, 4); break;
    }
  }
  function update(s) {
    subtitles.update(s);
    if (s.time >= until && priority) {
      message.classList.remove('active');
      priority = 0;
    }
    // Teach the useful counter-move while there is still room to try
    // it. This never reveals an unseen pursuer or interrupts an action.
    if (!coached && s.time > 2.4 && s.time < 45 && !priority && !s.focus &&
        !s.found && s.player.room === 'nave') {
      const p = s.player;
      // On the very first approach the bands in the paving show a way
      // around the pews. Only suggest it while it is still in front.
      const crossing = firstAttempt && s.level === 'normal' &&
        Math.abs(p.x) < 1.7 && p.z > 3 && p.z <= 9 && Math.cos(p.yaw) > .55;
      if ((s.level === 'easy' || crossing) && s.hunters.some(h => {
        if (!h.visible || h.room !== p.room || (crossing && h.z > 1)) return false;
        const d = Math.hypot(h.x-p.x,h.z-p.z);
        return d > 6 && d < 18;
      })) {
        coached = true;
        announce(s,crossing ? '石像を見たまま、横の通路へ' : '石像を見たまま、横へ逃げる',3.1);
      }
    }
    if (s.found !== shards) {
      shards = s.found;
      count.textContent = shards;
    }
    const energy = Math.round(s.stamina * 1000);
    if (progress !== energy) {
      if (Math.round(progress/10) !== Math.round(energy/10) || progress < 0) {
        meter.setAttribute('aria-valuenow', Math.round(energy / 10));
      }
      progress = energy;
      bar.style.transform = 'scaleX(' + energy / 1000 + ')';
    }
    const cooldown = s.dashWait > 0;
    if (cooldown !== remaining || active !== s.fast) {
      remaining = cooldown;
      active = s.fast;
      run.setAttribute('aria-disabled', String(cooldown));
      run.classList.toggle('sprint', active);
      meter.classList.toggle('recovering', cooldown && !active);
    }
    const focus = s.focus, target = focus ? Number(focus.available) + focus.label : '-';
    if (aim !== target) {
      aim = target;
      const ready = !!focus?.available;
      hud.classList.toggle('focused', !!focus);
      hud.classList.toggle('locked', !!focus && !ready);
      label.textContent = focus?.label || '';
      prompt.hidden = !focus;
      use.classList.toggle('ready', ready);
      use.setAttribute('aria-disabled', String(!focus));
      use.setAttribute('aria-label', focus?.label || '調べる');
    }
  }
  return { reset, event, update };
}
