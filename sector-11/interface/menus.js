import { duration } from './archive.js';
import { ledger } from './ledger.js';

const $ = selector => document.querySelector(selector);
const all = selector => document.querySelectorAll(selector);

function decorate() {
  for (const sheet of all('.sheet .paper')) {
    if (sheet.lastElementChild?.tagName === 'svg') continue;
    for (let i = 0; i < 4; i++) {
      const corner = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const uses = document.createElementNS(corner.namespaceURI, 'use');
      corner.setAttribute('aria-hidden', 'true');
      uses.setAttribute('href', '#i-corner');
      corner.append(uses);
      sheet.append(corner);
    }
  }
}

function open(sheet) {
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

function pane(tab) {
  for (const other of tab.parentElement.querySelectorAll('[data-pane]')) {
    const id = other.dataset.pane;
    other.setAttribute('aria-pressed', String(other === tab));
    other.setAttribute('aria-controls', id);
    document.getElementById(id).hidden = other !== tab;
  }
}

function pauseSummary(s) {
  $('#roomName').textContent = s.area;
  $('#elapsed').textContent = duration(s.time, false);
  $('#mission').textContent = s.objective;
  const inventory = ['封印の欠片 ' + s.found + ' / 5'];
  if (s.key) inventory.push('古い鍵');
  if (s.gear) inventory.push(s.lever ? '歯車を設置済み' : '歯車');
  if (s.records.size) inventory.push('手記 ' + s.records.size);
  $('#inventory').textContent = inventory.join('　');
  $('#clue').textContent = s.hint || '';
  open($('#pauseMenu'));
}

export function menus({ book, audio, signal, callbacks, phase }) {
  const { prefs } = book;
  const log = ledger({book, ranks: callbacks.ranks, achievements: callbacks.achievements, signal, open});
  const play = $('#start'), retry = $('#retry'), skip = $('#skip');
  const options = $('#options'), sound = $('#sound'), restore = $('#restoreMix');
  const night = $('[data-level=nightmare]');
  const nav = [...all('.choices button')];
  const bind = (selector, func) => {
    for (const button of all(selector)) button.addEventListener('click', func, {signal});
  };
  function warning() {
    for (const p of all('.storageWarning')) p.hidden = !book.temporary;
  }

  function sharedMute() {
    const levels = globalThis.AsobiRoom?.levels;
    return levels?.muted || levels?.master === 0 || levels?.effects === 0;
  }
  // Persist the choice, never the volume or capability of a previous device.
  // Like a physical step, automatic text is decided at the moment of contact.
  Object.defineProperty(prefs, 'captions', {
    get() {
      if (prefs.captionMode !== 'auto') return prefs.captionMode === 'on';
      return !audio.available || audio.unheard || sharedMute() || !prefs.sound || prefs.volume === 0;
    },
  });
  function mix() {
    const muted = sharedMute();
    restore.hidden = !muted || !audio.available;
    if (!audio.available) {
      for (const field of all('#audioPrefs input')) field.disabled = true;
      $('#audioPrefs input[name=sound]').checked = false;
      $('#audioPrefs p').textContent = 'このブラウザでは音を再生できません。「消音時のみ」で石音の方角を表示します。';
    }
    const audible = audio.available && !muted && prefs.sound && prefs.volume > 0;
    const label = !audio.available ? '音を再生できません。設定を開く' :
      muted ? '共通設定で消音中。設定を開く' : audible ? '音を消す' : '音を出す';
    const cue = $('#quietCaptions');
    cue.hidden = audible;
    cue.setAttribute('aria-pressed', String(prefs.captions));
    cue.querySelector('span').textContent = prefs.captions ? 'オン' : 'オフ';
    $('#menu div.listening').hidden = !audible;
    sound.setAttribute('aria-pressed', String(audible));
    sound.setAttribute('aria-label', label);
    sound.title = label;
    sound.querySelector('use').setAttribute('href', audible ? '#i-sound' : '#i-muted');
    audio.volume();
  }
  function refresh() {
    document.body.classList.toggle('reduce', prefs.reduce);
    for (const field of options.querySelectorAll('[name]')) {
      const {name} = field;
      const value = name === 'brightness' ? Math.round(prefs[name] * 100) : prefs[name];
      if (field.type === 'checkbox') field.checked = value;
      else field.value = value;
      if (field.type === 'range') {
        const fill = (value - field.min) / (field.max - field.min);
        field.style.setProperty('--fill', (fill * 100) + '%');
        field.parentElement.querySelector('output').value = value + '%';
      }
    }
    night.disabled = book.stats.normal.wins === 0;
    night.querySelector('span').textContent = night.disabled ? 'NORMAL で脱出すると解放' : '短い疾走、速い追跡。危険な場所に眠る欠片';
    for (const button of all('[data-level]')) button.setAttribute('aria-pressed', String(button.dataset.level === prefs.level));
    for (const el of all('.level')) el.textContent = prefs.level.toUpperCase();
    mix();
    warning();
  }
  function change(name, value) {
    prefs[name] = value;
    if (name === 'volume') prefs.sound = value > 0;
    if (name === 'sound' && value && prefs.volume === 0) prefs.volume = 60;
    book.persist();
    refresh();
    callbacks.change?.(name, value);
  }
  function toggleSound() {
    if (!audio.available || !restore.hidden) {
      pane($('[data-pane=audioPrefs]'));
      open(options);
      return;
    }
    change('sound', !(prefs.sound && prefs.volume));
    if (prefs.sound) audio.unlock();
  }
  options.addEventListener('input', ({target: field}) => {
    const name = field.name;
    if (!Object.hasOwn(prefs, name) || name === 'level') return;
    const value = field.type === 'checkbox' ? field.checked :
      ['quality','chart','captionMode'].includes(name) ? field.value : Number(field.value) / (name === 'brightness' ? 100 : 1);
    change(name, value);
  }, {signal});
  options.addEventListener('change', ({target}) => {
    if (['sound','volume'].includes(target.name) && prefs.sound && prefs.volume) audio.unlock();
  }, {signal});
  bind('#sound', toggleSound);
  bind('#quietCaptions', () => change('captionMode',prefs.captions ? 'off' : 'on'));
  bind('#restoreMix', () => {
    const app = globalThis.AsobiRoom;
    if (!app?.setVolume) return;
    if (app.levels.master === 0) app.setVolume('master', 60);
    if (app.levels.effects === 0) app.setVolume('effects', 60);
    if (app.levels.muted) app.setVolume('muted', false);
    mix();
    audio.unlock();
  });
  document.addEventListener('asobi:mix', mix, {signal});

  decorate();
  for (const tabs of all('.tabs')) pane(tabs.firstElementChild);
  bind('[data-pane]', e => pane(e.currentTarget));
  bind('[data-close]', e => e.currentTarget.closest('dialog').close());
  bind('#guide, #pauseGuide', () => open($('#manual')));
  bind('#settings, #pauseSettings', () => { refresh(); open(options); });
  bind('#difficulty, #nextLevel', () => { refresh(); open($('#levels')); });
  bind('[data-level]', e => {
    if (e.currentTarget.disabled || !['menu','end'].includes(phase())) return;
    change('level', e.currentTarget.dataset.level);
    // The completed attempt keeps its original level and result.
    if (phase() === 'end') retry.textContent = prefs.level.toUpperCase() + ' でリトライ';
    $('#levels').close();
  });
  bind('#start, #retry', e => {
    if (!['menu','end'].includes(phase())) return;
    e.currentTarget.disabled = true;
    audio.unlock();
    callbacks.start();
  });
  bind('#resume', () => { if (phase() === 'paused') callbacks.resume(); });
  bind('#abandon', () => open($('#leaveCheck')));
  bind('#continue', () => $('#leaveCheck').close());
  bind('#return, #back', () => callbacks.home());
  bind('#leave, #lostHome', e => { e.preventDefault(); callbacks.leave(); });
  bind('#skip', () => { if (phase() === 'intro' && book.seen) callbacks.skip(); });
  $('#pauseMenu').addEventListener('cancel', e => {
    if (phase() === 'paused') {
      e.preventDefault();
      callbacks.resume();
    }
  }, {signal});
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (phase() === 'paused' && e.code === 'KeyP' && !e.repeat && !$('dialog[open]:not(#pauseMenu)')) {
      e.preventDefault();
      callbacks.resume();
      return;
    }
    if ($('dialog[open]')) return;
    if (phase() === 'intro' && book.seen && ['Space','Enter','Escape'].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) skip.click();
      return;
    }
    if (phase() === 'menu' && ['ArrowDown','ArrowUp','KeyW','KeyS'].includes(e.code)) {
      e.preventDefault();
      const next = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : -1;
      const index = nav.indexOf(document.activeElement);
      nav[index === -1 && next < 0 ? nav.length - 1 : (index + next + nav.length) % nav.length].focus();
      return;
    }
    if (e.code === 'Enter' && !e.repeat && !e.target.closest('button,input,a,select,summary')) {
      if (phase() === 'menu') play.click();
      else if (phase() === 'end') retry.click();
    }
  }, {signal});
  refresh();
  return {
    close() {
      for (const sheet of [...all('.sheet[open]')].reverse()) sheet.close();
      log.clear();
    },
    title() {
      book.title();
      refresh();
      play.disabled = false;
      $('#menu').scrollTop = 0;
    },
    pause: pauseSummary,
    finish(s) {
      log.finish(s);
      retry.disabled = false;
      warning();
    },
    fail(message) {
      if (message) $('#lost [role=alert]').textContent = message;
      open($('#lost'));
    },
  };
}
