import { lockFace } from './sweep.js?v=20261220b';
import { LEVELS, LOCK } from './rules.js?v=20261220';
import { clamp } from './forms.js?v=20261220';

const $ = (id) => document.getElementById(id);
function put(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function flag(el, name, value) {
  value = String(value);
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
function hide(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden;
}
export function hud(prefs) {
  const dial = lockFace(prefs);
  const action = $('action'),
    charge = $('charge'),
    caption = $('caption'),
    cells = $('energyCells');
  const actionLabel = action.querySelector('span'),
    actionIcon = action.querySelector('use'),
    key = action.querySelector('kbd');
  const pins = [...document.querySelectorAll('.lock-pin')],
    views = [...document.querySelectorAll('[data-view]')];
  let note,
    subtitle,
    previous = {},
    power = [],
    lastStrike = 'good';
  function reset() {
    dial.reset();
    note = subtitle = null;
    previous = {};
    lastStrike = 'good';
  }
  function notify(s, text, duration = 1.15, tone = '', side = s.look) {
    note = { text, until: s.time + duration, tone, side };
  }
  function step(s, data) {
    const sounds = ['木のきしみ', '足音', '荒い息', '擦れる音'];
    subtitle = {
      message: (data.side < 0 ? '◀ 左　' : '右 ▶　') + sounds[data.stage - 1],
      side: data.side,
      until: s.time + 0.79,
    };
  }
  function contact(s, angle, amount) {
    const perfect = amount === LEVELS[s.level].perfect;
    const kind = amount ? (perfect ? 'perfect' : 'good') : 'miss';
    lastStrike = kind;
    dial.hit(s, angle, kind, amount);
    if (amount && s.progress >= 20 && s.progress % 20 < amount) {
      const i = Math.floor(s.progress / 20) - 1;
      if (!prefs.reduce)
        pins[i].animate?.(
          [{ transform: 'translateY(-4px)' }, { transform: 'translateY(3px)' }, { transform: 'none' }],
          { duration: 220, delay: 105, easing: 'ease-out' },
        );
    }
  }
  function readout(s) {
    if (previous.progress !== s.progress) {
      put($('percent'), Math.floor(s.progress) + '%');
      put($('count'), '成功 ' + s.successes + '回');
      $('progress').style.width = s.progress + '%';
      flag($('progressWrap'), 'aria-valuenow', s.progress);
      pins.forEach((p, i) => p.classList.toggle('released', s.progress >= (i + 1) * 20));
      document.body.dataset.alarm =
        s.phase === 'escape' ? '0' : s.progress >= 80 ? '2' : s.progress >= 50 ? '1' : '0';
      previous.progress = s.progress;
    }
    const t = Math.floor(s.time);
    if (t !== previous.seconds) {
      put($('timer'), String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'));
      previous.seconds = t;
    }
    const cap = LEVELS[s.level].capacity;
    if (previous.cap !== cap) {
      power = Array.from({ length: cap }, () => document.createElement('i'));
      cells.replaceChildren(...power);
      previous.cap = cap;
    }
    if (previous.energy !== s.energy || previous.charging !== s.charging) {
      put($('flashStatus'), Math.floor(s.energy) + ' / ' + cap);
      power.forEach((cell, i) => cell.style.setProperty('--fill', clamp(s.energy - i) * 100 + '%'));
      put($('chargeText'), s.charging ? '充電中 ' + Math.floor((100 * s.energy) / cap) + '%' : '長押し充電');
      charge.style.setProperty('--charge', (s.energy * 100) / cap + '%');
      charge.classList.toggle('empty', s.energy < 1);
      flag(charge, 'aria-pressed', s.charging);
      previous.energy = s.energy;
      previous.charging = s.charging;
    }
  }
  function draw(s) {
    if (s.phase !== 'play' && s.phase !== 'escape' && s.phase !== 'paused') return;
    const front = s.look === 0,
      exit = s.phase === 'escape';
    hide($('lockPanel'), !front || (exit && s.escape >= 1.27));
    if (!$('lockPanel').hidden) dial.draw(s);
    readout(s);
    if (exit) {
      put($('message'), s.escape < 1.48 ? '錠が外れた' : s.escape < 4.46 ? '外へ、走れ。' : '');
      flag($('message'), 'data-tone', '');
      return;
    }
    hide($('aim'), front || s.flashTime > 0 || !!(s.look === s.enemies[0]?.side && s.enemies[0]?.retreat));
    if (previous.look !== s.look) {
      put($('viewLabel'), front ? '玄関' : s.look < 0 ? '左の廊下' : '右の廊下');
      actionIcon.setAttribute('href', front ? '#i-key' : '#i-flash');
      flag(action, 'data-mode', front ? 'lock' : 'flash');
      put(key, front ? 'Space' : 'F');
      views.forEach((b) => flag(b, 'aria-pressed', s.look === Number(b.dataset.view)));
      previous.look = s.look;
    }
    const wait = front ? s.lockCooldown : s.flashCooldown;
    const span = front ? (lastStrike === 'miss' ? LOCK.missCooldown : LOCK.cooldown) : LOCK.recharge;
    const empty = !front && s.energy < 1,
      blocked = s.charging || wait > 0 || empty;
    flag(action, 'aria-disabled', blocked);
    if (wait !== previous.wait) {
      action.style.setProperty('--wait', clamp(wait / span) * 100 + '%');
      previous.wait = wait;
    }
    const jammed = front && wait > 0 && lastStrike === 'miss';
    const label = s.charging
      ? '充電中'
      : empty
        ? '残量不足'
        : jammed
          ? '待機 ' + (Math.ceil(wait * 10) / 10).toFixed(1) + '秒'
          : front
            ? '解錠'
            : 'フラッシュ';
    put(actionLabel, label);
    const explain = s.charging
      ? '離すと操作できます'
      : empty
        ? '長押しで充電'
        : front
          ? '薄紫で解錠、金色で大成功'
          : '近づく音を聞いて光を焚く';
    const show = note && note.side === s.look && s.time < note.until && !s.charging;
    put($('message'), show ? note.text : explain);
    flag($('message'), 'data-tone', show ? note.tone : empty ? 'danger' : '');
    const has = !!(prefs.captions && subtitle && s.time < subtitle.until);
    hide(caption, !has);
    if (has) {
      put(caption, subtitle.message);
      flag(caption, 'data-side', subtitle.side);
    }
  }
  return {
    draw,
    contact,
    step,
    notify,
    reset,
    get needle() {
      return dial.needle;
    },
  };
}
