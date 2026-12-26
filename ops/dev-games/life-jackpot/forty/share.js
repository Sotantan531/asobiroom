// Results are composed locally. Only explicit clicks below can invoke system
// share, download or clipboard. Never send the DEV route, profile or seed.
import { JOBS } from './engine/index.js';

const homeURL = 'https://asobiroom.net/';
const game = '人生スロット ～運命の40年～';
const formats = [
  { name: '縦長', ratio: '9:16', w: 1080, h: 1920 },
  { name: '正方形', ratio: '1:1', w: 1080, h: 1080 },
  { name: '横長', ratio: '16:9', w: 1920, h: 1080 },
];
const serif = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
const sans = 'Arial,"Hiragino Sans","Noto Sans CJK JP",sans-serif';
const wear = [0, 0, 3, 2, 5, 1, 7, 1, 6, 4, 8, 4];
const cream = '#fff8d5',
  navy = '#040c22',
  amber = '#ffdc89';

function money(n) {
  const v = Math.round(n);
  const large = Math.floor(v / 10000),
    small = v % 10000;
  return (
    (large ? large.toLocaleString('ja-JP') + '億' : '') +
    (small || !large ? small.toLocaleString('ja-JP') + '万' : '') +
    '円'
  );
}
function location(r, field) {
  if (r.job === '山奥の仙人') return 5;
  if (r.home === '丘の上の豪邸') return 1;
  if (r.city === 'パリ') return 4;
  if (field === 10 || r.job.includes('宇宙')) return 7;
  if (r.home === '実家' || r.home === '海を望む家') return 0;
  if (r.home === '眺めのいいアパート') return 2;
  return field === 7 ? 8 : 6;
}
function values(s, r) {
  const field = JOBS.find((j) => j.name === r.job)?.field ?? 7;
  return {
    job: r.job,
    rank: r.rank,
    title: r.title || r.ending,
    quote: r.catchphrase,
    scene: location(r, field),
    suit: wear[field] ?? 1,
    salary: money(s.stats.年収),
    assets: money(s.stats.資産),
    seed: s.seed,
  };
}
function load(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
async function artwork() {
  const [logo, suits, scenes, brand] = await Promise.all([
    load('./forty/art/logo.webp'),
    load('./forty/art/suits.webp'),
    load('./forty/art/bg2.webp'),
    load('/dev/refresh/icon-192.png'),
  ]);
  if (!logo || !suits || !brand) throw new Error('missing card art');
  return { logo, suits, scenes, brand };
}

// Separate compositions for each shape. Positions are in output pixels.
const layouts = [
  {
    actor: [540, 762, 384],
    logo: [540, 60, 592],
    seal: [851, 847, 151],
    story: [540, 1048, 894, 120],
    figures: [540, 1370, 904, 72],
    quote: [540, 1598, 900, 55],
    foot: [540, 1799, 850, 52],
  },
  {
    actor: [782, 331, 264],
    logo: [288, 66, 431],
    seal: [868, 492, 107],
    story: [288, 338, 462, 81],
    figures: [540, 691, 912, 64],
    quote: [540, 852, 905, 43],
    foot: [540, 991, 860, 44],
  },
  {
    actor: [1420, 549, 454],
    logo: [535, 64, 545],
    seal: [1534, 831, 172],
    story: [536, 393, 878, 105],
    figures: [536, 676, 850, 67],
    quote: [536, 835, 895, 46],
    foot: [536, 992, 820, 45],
  },
];
function compose(data, art, choice) {
  const canvas = document.createElement('canvas');
  const { w, h } = formats[choice],
    layout = layouts[choice];
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { alpha: false });
  g.imageSmoothingQuality = 'high';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  function grad(x, y, a, b, ...colors) {
    const fill = g.createLinearGradient(x, y, a, b);
    colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
    return fill;
  }
  function sheen(y, d) {
    return grad(0, y - d * 0.52, 0, y + d * 0.52, '#fff8b9', '#fffde5', '#ffd565', '#e18e29', '#fff197');
  }
  const foil = grad(0, 0, w, h, '#97511a', '#fffade', '#f8cc54', '#ae6523', '#fff5ae', '#fbaa25', '#ffe89e');
  function shape(d, fill, stroke, width = 2) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke(p);
    }
    return p;
  }
  function rect(x, y, a, b, c) {
    g.fillStyle = c;
    g.fillRect(x, y, a, b);
  }
  function ring(x, y, r, tint, width = 1, base) {
    const p = new Path2D();
    p.arc(x, y, r, 0, 2 * Math.PI);
    return shape(p, base, tint, width);
  }
  function label(text, x, y, size, space, fill = cream, font = sans, bold = 800, border = 0) {
    g.font = bold + ' ' + size + 'px ' + font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (border) {
      g.strokeStyle = navy;
      g.lineWidth = border;
      g.strokeText(text, x, y, space);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y, space);
  }
  function star(x, y, d, tint) {
    g.save();
    g.translate(x, y);
    g.scale(d, d);
    shape('M0 -1Q.085 -.1 .79 0Q.085 .1 0 1Q-.085 .1 -.79 0Q-.085 -.1 0 -1', tint);
    g.restore();
  }
  function rule(x, y, width) {
    rect(
      x - width / 2,
      y,
      width,
      2,
      grad(x - width / 2, 0, x + width / 2, 0, '#d78c1200', '#f1c160', '#ffffdf', '#d99625', '#eb950000'),
    );
    star(x, y, 11, cream);
  }
  function dial(x, y, r) {
    g.save();
    g.translate(x, y);
    ring(0, 0, r, foil, 4);
    ring(0, 0, r * 0.976, foil, 1);
    ring(0, 0, r * 0.89, foil, 1);
    for (let i = 0; i < 120; i++) {
      g.rotate(Math.PI / 60);
      if (i % 10 === 0) star(0, -0.936 * r, 0.047 * r, cream);
      else rect(-0.0025 * r, -0.954 * r, 0.005 * r, (i % 2 ? 0.017 : 0.03) * r, foil);
    }
    g.restore();
  }
  function tile(img, id, x, y, width, height) {
    const dx = img.naturalWidth / 3,
      dy = img.naturalHeight / 3;
    const sx = dx * (id % 3),
      sy = dy * Math.floor(id / 3);
    g.drawImage(img, sx + 6, sy + 3, dx - 12, dy - 16, x, y, width, height);
  }
  function portrait(x, y, r) {
    rect(0, 0, w, h, grad(0, 0, w, h, '#071d48', '#113983', '#152865', '#061127'));
    const light = g.createRadialGradient(x, y - r * 0.25, r * 0.1, x, y, r * 1.72);
    ['#ffe299', '#8ab4e9', '#14448c', '#0a1d41', '#050c23'].forEach((c, i) => light.addColorStop(i / 4, c));
    rect(0, 0, w, h, light);
    g.save();
    g.globalAlpha = 0.28;
    dial(x, y, r * 1.45);
    g.restore();
    // A local vignette within the instrument dial keeps distant scenery
    // visible without placing text over high-frequency details.
    g.save();
    g.clip(ring(x, y, r * 0.885, foil, 7));
    if (art.scenes) {
      g.globalAlpha = 0.78;
      tile(art.scenes, data.scene, x - r * 1.6, y - r * 0.9, r * 3.2, r * 1.8);
    }
    const halo = g.createRadialGradient(x, y - r * 0.18, 0, x, y, r * 0.89);
    halo.addColorStop(0, '#ffffe5ee');
    halo.addColorStop(0.65, '#ffcd6d33');
    halo.addColorStop(1, '#03103899');
    rect(x - r, y - r, r * 2, r * 2, halo);
    g.restore();
    dial(x, y, r);
    // Clip the lower edge of the bust; let the character break the upper rim.
    g.save();
    const crop = new Path2D();
    crop.rect(x - r * 1.2, y - r * 1.4, r * 2.4, r * 1.4);
    crop.moveTo(x + r * 0.925, y);
    crop.arc(x, y, r * 0.925, 0, Math.PI);
    g.clip(crop);
    g.shadowColor = '#05123d';
    g.shadowBlur = 28;
    tile(art.suits, data.suit, x - r * 1.015, y - r * 1.048, r * 2.03, r * 2.03);
    g.restore();
    let k = data.seed >>> 0;
    const random = () => {
      k = (Math.imul(k, 1664525) + 1013904223) >>> 0;
      return k / 4294967296;
    };
    for (let j = 0; j < 270; j++) {
      const a = random() * w,
        b = random() * h;
      if (Math.hypot(a - x, b - y) < r * 0.75 || a < 40 || a > w - 40 || b < 40) continue;
      const size = 2 + random() ** 5 * 14;
      star(a, b, size, j % 3 ? '#ffda96cc' : '#fef4e6');
    }
    if (choice === 2)
      rect(0, 0, 1120, h, grad(0, 0, 1120, 0, '#051133c7', '#051133eb', '#051133df', '#051133ba', '#05113300'));
    const boundary = [900, 495, 790][choice];
    rect(0, boundary, w, h - boundary, grad(0, boundary, 0, boundary + 205, '#05133100', '#071534db', '#04102cf5'));
  }
  function stamp(x, y, r) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.09);
    const n = data.rank.length;
    const size = (n > 4 ? 0.52 : n > 2 ? 0.76 : n > 1 ? 0.9 : 1.18) * r;
    const top = ['EX', 'LEGEND', 'GOD', '？？？'].includes(data.rank);
    const blue = top ? '#862478' : ['SS', 'SSS', 'S'].includes(data.rank) ? '#b9133d' : '#13408d';
    const m = g.createRadialGradient(-r * 0.22, -r * 0.33, r * 0.1, 0, 0, r);
    m.addColorStop(0, blue);
    m.addColorStop(0.78, '#081130');
    m.addColorStop(1, '#000517');
    g.shadowBlur = r * 0.12;
    g.shadowColor = '#04061b';
    ring(0, 0, r, navy, r * 0.11, m);
    g.shadowBlur = 0;
    ring(0, 0, r * 0.99, foil, r * 0.063);
    ring(0, 0, r * 0.91, amber, 2);
    for (let i = 0; i < 32; i++) {
      g.rotate(Math.PI / 16);
      rect(-1, -r * 0.91, 2, r * 0.04, cream);
    }
    label('人生ランク', 0, -r * 0.55, r * 0.188, 1.37 * r, cream);
    label(data.rank, 0, r * 0.12, size, r * 1.76, sheen(r * 0.12, size), serif, 900, r * 0.055);
    star(0, 0.707 * r, 0.135 * r, amber);
    for (const i of [-1, 1]) star(i * 0.24 * r, 0.68 * r, 0.065 * r, cream);
    g.restore();
  }
  function career(x, y, width, size) {
    const age = choice === 1 ? 32 : 41;
    label('40歳  ─  ' + data.title, x, y, age, width, amber, serif, 800, 6);
    const scale = Math.min(size, (width / Math.max(1, data.job.length)) * 1.28);
    g.shadowColor = '#000b26';
    g.shadowBlur = 17;
    const cy = y + size * 0.99;
    label(
      data.job,
      x,
      cy,
      scale,
      width,
      grad(0, cy - scale * 0.5, 0, cy + scale * 0.5, '#fff', '#fffde9', '#ffdb79'),
      serif,
      900,
      10,
    );
    g.shadowBlur = 0;
    rule(x, cy + size * 0.72, width * 1.08);
  }
  function figures(x, y, width, size) {
    const gap = width * 0.265;
    for (const [cx, name, value] of [
      [x - gap, '年 収', data.salary],
      [x + gap, '総 資 産', data.assets],
    ]) {
      const cap = width * 0.462;
      label(name, cx, y - size * 0.71, size * 0.52, cap, '#a8defe', sans, 700);
      label(value, cx, y + size * 0.37, size, cap, cream, sans, 900);
    }
    const f = grad(0, y - size, 0, y + size, '#ebd9a100', amber, '#ebd9a100');
    rect(x - 1, y - size, 2, size * 2, f);
  }
  function quote(x, y, width, size) {
    const s = data.quote;
    let split = s.indexOf('、') + 1;
    if (split < 5 || split > s.length - 5) {
      split = Math.ceil(s.length / 2);
      for (let j = 0; j < 4; j++)
        if (/[はもがとにをで]/.test(s[split - 1 + j])) {
          split += j;
          break;
        }
      while (/[。、！）」]/.test(s[split]) || (/[0-9]/.test(s[split - 1]) && /[0-9歳]/.test(s[split]))) split++;
    }
    const lines = s.length > width / size ? [s.slice(0, split), s.slice(split)] : [s];
    lines.forEach((part, i) =>
      label(part, x, y + size * 1.38 * (i - (lines.length - 1) / 2), size, width, '#fff', serif, 700),
    );
  }
  function footer(x, y, width, size) {
    const left = x - width / 2;
    rule(x, y - size * 1.32, width * 1.12);
    g.drawImage(art.brand, left, y - size * 0.6, size * 1.2, size * 1.2);
    label('asobiroom', left + size * 3.9, y, size * 0.94, size * 4.9, '#fff');
    label(homeURL, x + width * 0.278, y, size * 0.71, width * 0.43, '#bcd5f0', sans, 600);
  }
  function edge() {
    for (const [pad, col, stroke] of [
      [19, navy, 38],
      [22, foil, 6],
      [36, '#dbc7969c', 1],
    ]) {
      g.strokeStyle = col;
      g.lineWidth = stroke;
      g.strokeRect(pad, pad, w - 2 * pad, h - 2 * pad);
    }
    for (const dx of [1, -1])
      for (const dy of [1, -1]) {
        g.save();
        g.translate(dx === 1 ? 22 : w - 22, dy === 1 ? 22 : h - 22);
        g.scale(dx, dy);
        shape('M0 0H138L68 8L39 22L22 39L8 68L0 138Z', foil);
        star(30, 30, 21, cream);
        g.restore();
      }
  }
  portrait(...layout.actor);
  const [lx, ly, lw] = layout.logo;
  g.drawImage(art.logo, lx - lw / 2, ly, lw, (lw * art.logo.naturalHeight) / art.logo.naturalWidth);
  stamp(...layout.seal);
  career(...layout.story);
  figures(...layout.figures);
  quote(...layout.quote);
  footer(...layout.foot);
  edge();
  return canvas;
}

function imageBlob(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('png'))), 'image/png'),
  );
}
function dataURL(blob) {
  return new Promise((resolve, reject) => {
    const file = new FileReader();
    file.onload = () => resolve(file.result);
    file.onerror = reject;
    file.readAsDataURL(blob);
  });
}
const css = `
.forty-share{text-align:center;display:grid;gap:10px;min-width:0}
.forty-share>div{display:flex;justify-content:center;gap:8px;align-items:stretch}
.forty-share img{display:block;max-width:100%;max-height:45vh;max-height:45dvh;width:auto;height:auto;object-fit:contain;justify-self:center;box-shadow:0 8px 18px #0006;user-select:auto;-webkit-user-select:auto;-webkit-touch-callout:default;pointer-events:auto}
#content .forty-share button{min-width:0;flex:1;min-height:44px;padding:6px 3px;margin:0;border:1px solid #577394;border-radius:11px;background:linear-gradient(#254668,#132942);box-shadow:inset 0 1px #c4e8ff41,0 2px #071324;color:#f9fbff;font-size:clamp(12px,3.45vw,14px);line-height:1.4}
#content .forty-share button[aria-pressed=true]{background:linear-gradient(#174489,#0d3275);color:#fff4bb;border-color:#fff2b4;box-shadow:0 0 8px #4bcfff55}
#content .forty-share button[data-primary]{background:linear-gradient(#fff2b1,#ffcb55);border-color:#ffe28a;color:#311a14}
#content .forty-share button:disabled{opacity:.4}
#content .forty-share button:active{transform:translateY(2px)}
#content .forty-share button:focus-visible{outline:3px solid #bff4ff}
.forty-share [role=status]{color:#fff6c6;min-height:2.7em;font-size:13px}
.forty-share textarea{width:100%;height:8em;user-select:text;-webkit-user-select:text}
`;

export function mountShare(container, state, result) {
  const details = values(state, result);
  const text = [
    game,
    '40歳の職業は' + details.job + '。人生ランク ' + details.rank,
    '称号「' + details.title + '」',
    '年収 ' + details.salary + '　総資産 ' + details.assets,
    details.quote,
    '#人生スロット #asobiroom',
  ].join('\n');
  const full = text + '\n' + homeURL;
  const root = document.createElement('div');
  root.className = 'forty-share';
  container.replaceChildren(root);
  function add(parent, tag, label) {
    const element = document.createElement(tag);
    if (label) element.textContent = label;
    parent.appendChild(element);
    return element;
  }
  function control(parent, label, action) {
    const b = add(parent, 'button', label);
    b.type = 'button';
    b.onclick = action;
    return b;
  }
  add(root, 'style', css);
  const options = add(root, 'div');
  const toggles = formats.map(({ name, ratio }, i) => {
    const b = control(options, name, () => display(i));
    add(b, 'small', ratio);
    return b;
  });
  const preview = add(root, 'img');
  preview.hidden = true;
  preview.alt = full;
  const actions = add(root, 'div');
  const save = control(actions, '画像を保存', () => {
    const link = document.createElement('a');
    link.href = preview.src;
    link.download = current.name;
    root.appendChild(link);
    link.click();
    link.remove();
    say('保存されないときは、画像を長押ししてください。');
  });
  save.dataset.primary = '';
  const share = control(actions, '共有する', async () => {
    try {
      const files = [current];
      const packaged = navigator.canShare?.({ files })
        ? { title: game, text: full, files }
        : { title: game, text, url: homeURL };
      await navigator.share(packaged);
      say('');
    } catch (e) {
      if (e.name !== 'AbortError') say('共有できませんでした。画像保存をお試しください。');
    }
  });
  if (!navigator.share) share.hidden = true;
  const imageCopy = control(actions, '画像コピー', async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': current })]);
      say('画像をコピーしました。');
    } catch {
      say('画像をコピーできませんでした。保存をお試しください。');
    }
  });
  if (!window.ClipboardItem || !navigator.clipboard?.write) imageCopy.hidden = true;
  const more = add(root, 'div');
  control(more, '結果の文章をコピー', async () => {
    try {
      await navigator.clipboard.writeText(full);
      say('文章をコピーしました。');
    } catch {
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      say('選択した文章をコピーしてください。');
    }
  });
  const status = add(root, 'div');
  status.setAttribute('role', 'status');
  const fallback = add(root, 'textarea');
  fallback.hidden = true;
  fallback.readOnly = true;
  fallback.value = full;
  fallback.setAttribute('aria-label', '共有用の文章');
  function say(s) {
    status.textContent = s;
  }
  let current,
    serial = 0,
    assets;
  async function display(i) {
    const token = ++serial;
    const format = formats[i];
    const fresh = () => serial === token && container.contains(root);
    toggles.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    save.disabled = share.disabled = imageCopy.disabled = true;
    say('画像を作成しています…');
    try {
      const sprites = await (assets ??= artwork());
      if (!fresh()) return;
      const picture = compose(details, sprites, i);
      const blob = await imageBlob(picture);
      picture.width = 1;
      if (!fresh()) return;
      const uri = await dataURL(blob);
      if (!fresh()) return;
      current = new File([blob], 'asobiroom-life-' + format.w + 'x' + format.h + '.png', { type: 'image/png' });
      preview.src = uri;
      preview.hidden = false;
      save.disabled = share.disabled = imageCopy.disabled = false;
      say(format.w + ' × ' + format.h + ' px ・ PNG');
    } catch {
      if (!fresh()) return;
      assets = null;
      preview.hidden = true;
      say('画像を作成できませんでした。サイズを選び直すと再試行できます。');
    }
  }
  display(0);
}
