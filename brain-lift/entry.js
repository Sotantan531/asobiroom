import { $, write, icon } from './ui.js';

const rows = [
  'あかさたなはまやらわ',
  'いきしちにひみゃりを',
  'うくすつぬふむゆるん',
  'えけせてねへめゅれー',
  'おこそとのほもよろょ',
];
const pairs = {
  '゛': ['かきくけこさしすせそたちつてとはひふへほう', 'がぎぐげござじずぜぞだぢづでどばびぶべぼゔ'],
  '゜': ['はひふへほ', 'ぱぴぷぺぽ'],
  小字: ['あいうえおやゆよつわ', 'ぁぃぅぇぉゃゅょっゎ'],
};
export function kanaEdit(s, key) {
  if (key === '全消去') return '';
  if (key === '削除') return s.slice(0, -1);
  if (pairs[key]) {
    for (const [a, b] of [pairs[key], pairs[key].slice().reverse()]) {
      const i = a.indexOf(s.at(-1));
      if (i !== -1) return s.slice(0, -1) + b[i];
    }
    return s;
  }
  return (s + key).slice(0, 60);
}

const Recognizer = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canSpeak = !!Recognizer && !!navigator.mediaDevices?.getUserMedia && isSecureContext;
export async function permission() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
}
export class Entry {
  constructor(submit, onError) {
    this.submit = submit;
    this.onError = onError;
    const a = (this.field = $('answer'));
    this.pad();
    a.addEventListener('compositionstart', () => (this.composing = true));
    a.addEventListener('compositionend', () => (this.composing = false));
    $('entry').onsubmit = (e) => e.preventDefault();
    $('confirm').onclick = (e) => {
      e.preventDefault();
      if (a.value.trim() && !this.composing) this.submit(a.value, e.timeStamp);
    };
    $('repeat').onclick = () => this.listen();
    document.addEventListener('keydown', (e) => {
      if (
        !this.live ||
        $('popup').open ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.isComposing ||
        e.keyCode === 229 ||
        this.composing
      )
        return;
      if (this.type === 'choice' && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        this.submit(this.card.choices[Number(e.key) - 1], e.timeStamp);
      } else if (this.type !== 'choice' && e.key === 'Enter' && e.target !== $('pause')) {
        e.preventDefault();
        if (a.value.trim()) this.submit(a.value, e.timeStamp);
      }
    });
  }
  pad() {
    for (const key of [...rows.join(''), '゛', '゜', '小字', '削除', '全消去']) {
      const button = document.createElement('button');
      button.textContent = key;
      if (key in pairs || key.length > 1) button.className = 'edit';
      button.onclick = () => {
        if (this.live) this.field.value = kanaEdit(this.field.value, key);
      };
      $('pad').append(button);
    }
  }
  abort() {
    if (this.rec) {
      const rec = this.rec;
      this.rec = null;
      rec.onend = rec.onerror = rec.onresult = null;
      try {
        rec.abort();
      } catch {}
    }
  }
  listen() {
    this.abort();
    if (!this.live || this.type !== 'voice') return;
    const rec = (this.rec = new Recognizer());
    rec.lang = 'ja-JP';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    this.field.value = '';
    write('hearing', 'マイクを起動中');
    rec.onstart = () => {
      if (this.rec === rec) write('hearing', '認識中…');
    };
    rec.onresult = (e) => {
      if (this.rec !== rec || !this.live) return;
      const r = e.results[e.resultIndex];
      if (r.isFinal) {
        this.field.value = r[0].transcript;
        write('hearing', '確認して回答');
      } else write('hearing', r[0].transcript + '…');
    };
    rec.onerror = (e) => {
      if (this.rec !== rec || e.error === 'aborted') return;
      if (
        ['audio-capture', 'not-allowed', 'service-not-allowed', 'network', 'language-not-supported'].includes(
          e.error,
        )
      )
        this.onError();
      else write('hearing', '聞き取れませんでした');
    };
    rec.onend = () => {
      if (this.rec !== rec) return;
      this.rec = null;
      if (!this.field.value) write('hearing', '再認識できます');
    };
    try {
      rec.start();
    } catch {
      this.onError();
    }
  }
  show(card, type) {
    this.card = card;
    this.type = type;
    this.live = false;
    this.composing = false;
    $('controls').hidden = false;
    $('controls').classList.remove('locked');
    $('choices').hidden = type !== 'choice';
    $('entry').hidden = type === 'choice';
    $('pad').hidden = type !== 'kana';
    $('speech').hidden = type !== 'voice';
    this.field.readOnly = type !== 'keyboard';
    this.field.value = '';
    this.field.placeholder = type === 'voice' ? '声で答えよう' : '答えを入力';
    if (type === 'choice') {
      $('choices').replaceChildren(
        ...card.choices.map((s, i) => {
          const b = document.createElement('button');
          b.innerHTML = '<b>' + (i + 1) + '</b><span></span>' + icon('check');
          b.querySelector('span').textContent = s;
          if (s.length > 8) b.classList.add('long');
          b.onclick = (e) => {
            if (this.live && this.card === card) this.submit(s, e.timeStamp);
          };
          return b;
        }),
      );
    }
    if (type === 'keyboard') this.field.focus({ preventScroll: true });
  }
  arm() {
    this.live = true;
    if (this.type === 'voice') this.listen();
    if (this.type === 'keyboard') this.field.focus({ preventScroll: true });
  }
  lock() {
    this.live = false;
    this.abort();
    $('controls').classList.add('locked');
    if (this.type === 'choice')
      $('choices').children[this.card.choices.indexOf(this.card.q.answer)]?.classList.add('right');
  }
}
