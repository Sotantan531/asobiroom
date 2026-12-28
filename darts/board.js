const scaleMM = 170 / (393.7 / 2);
const boardSize = {
  innerBull: (15.9 * scaleMM) / 2,
  bull: (44.5 * scaleMM) / 2,
  tripleIn: 104.7 * scaleMM,
  tripleOut: 123.8 * scaleMM,
  doubleIn: 170 - 19.1 * scaleMM,
  edge: 170,
};
const bands = [
  ['I', boardSize.bull, boardSize.tripleIn, 1],
  ['T', boardSize.tripleIn, boardSize.tripleOut, 3],
  ['O', boardSize.tripleOut, boardSize.doubleIn, 1],
  ['D', boardSize.doubleIn, boardSize.edge, 2],
];
let boardKey = '',
  regions = [],
  lastLight = null;
// Generate both the embossed holes and the attachment points from one
// polar layout. A wire hit can only seat in the segment awarded by hit().
function eachSocket(key, sector, visit) {
  const bull = key === 'DB' || key === 'SB';
  const guard = key === '';
  const [lo, hi, pitch] = key === 'DB' ? [1.6, boardSize.innerBull, 3]
    : key === 'SB' ? [boardSize.innerBull, boardSize.bull, 2.95]
    : guard ? [boardSize.edge + 1, 195, 2.62]
    : [...bands.find(([band]) => band === key).slice(1, 3), 3.08];
  if (key === 'DB') visit(0, 0);
  const count = Math.max(1, Math.floor((hi - lo - 1.4) / pitch));
  for (let j = 0; j < count; j++) {
    const r = lo + .7 + (hi - lo - 1.4) * (j + .5) / count;
    const arc = bull ? tau : rad - 1.5 / r;
    const holes = Math.max(1, Math.round(r * arc / pitch));
    for (let k = 0; k < holes; k++) {
      const angle = sector * rad + arc * ((k + .5) / holes - .5);
      visit(r * Math.sin(angle), -r * Math.cos(angle));
    }
  }
}

function nearbySockets(x, y) {
  // The numbered catch ring ends at 195. The light rail and metal
  // chassis do not hold soft tips, even though the throw is still a miss.
  if (Math.hypot(x, y) >= 195) return [];
  const { key, n } = hit(x, y);
  const sector = n === 25 ? 0 : n ? nums.indexOf(n) : Math.round(Math.atan2(x, -y) / rad);
  const candidates = [];
  eachSocket(n === 25 ? key : key.charAt(0), sector, (sx, sy) => {
    const offset = (sx - x) ** 2 + (sy - y) ** 2;
    if (offset <= 8 ** 2) candidates.push({ x: sx, y: sy, offset });
  });
  return candidates.sort((a, b) => a.offset - b.offset);
}
// Bake the static perforations at resize only. A changing segment or camera
// must not ask the SVG renderer to stroke 13,000 individual recesses.
function paintSockets(scale) {
  const canvas = $('sockets');
  const size = Math.ceil(fieldSpan * Math.max(2, Math.min(5, scale)));
  if (canvas.width === size) return;
  canvas.width = canvas.height = size;
  const a = canvas.getContext('2d');
  const pixel = size / fieldSpan;
  a.setTransform(pixel, 0, 0, pixel, size / 2, size / 2);
  function socket(lip, wall, core) {
    const stamp = document.createElement('canvas');
    stamp.height = stamp.width = 24;
    const ctx = stamp.getContext('2d');
    for (const [y, radius, fill] of [[14, 8, lip], [11, 7.5, wall], [10, 4.6, core]]) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(12, y, radius, 0, tau);
      ctx.fill();
    }
    return stamp;
  }
  const face = socket('#ffffff56', '#03040a50', '#01020856');
  const bull = socket('#ffffff55', '#060611a0', '#0004');
  const guard = socket('#54616e', '#06090f', '#040509');
  const stamp = (image, size) => (x, y) => a.drawImage(image, x - size / 2, y - size / 2, size, size);
  const scoreHole = stamp(face, 3.34), missHole = stamp(guard, 2.93);
  for (let i = 0; i < nums.length; i++) {
    for (const [key] of bands) eachSocket(key, i, scoreHole);
    eachSocket('', i, missHole);
  }
  for (const key of ['DB', 'SB']) eachSocket(key, 0, stamp(bull, 3.34));
}
function drawBoard() {
  if (boardKey === boardTheme && $('led-DB')) return;
  boardKey = boardTheme;
  const paint = BOARD_THEMES[boardTheme];
  let svg =
    `<defs>
    <linearGradient id="bezel" x1=".2" y1="0" x2=".76" y2="1">
      <stop stop-color="#636e76"/><stop offset=".19" stop-color="#202a35"/>
      <stop offset=".42" stop-color="#060b11"/><stop offset=".77" stop-color="#3b4852"/><stop offset="1" stop-color="#18252e"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2=".28" y2="1">
      <stop stop-color="#293742"/><stop offset=".46" stop-color="#101b24"/><stop offset="1" stop-color="#19232b"/>
    </linearGradient>
    <radialGradient id="sheen" cx=".43" cy=".27" r=".74">
      <stop stop-color="#ffffff" stop-opacity=".12"/><stop offset=".47" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset=".90" stop-color="#06101b" stop-opacity=".08"/><stop offset="1" stop-color="#06101b" stop-opacity=".20"/>
    </radialGradient>
    <linearGradient id="relief" x2=".28" y2="1">
      <stop stop-color="#fff" stop-opacity=".42"/><stop offset=".48" stop-opacity=".12"/>
      <stop offset="1" stop-opacity=".58"/>
    </linearGradient>
  </defs>` +
    circle(210, 'url(#bezel)', '#0b1119') +
    circle(207, 'url(#rim)', '#56616c') +
    circle(201, '#080b11', '#04080f') +
    circle(195, '#20252c', '#48515b') +
    circle(boardSize.edge + 1, '#090a11', '#040609');
  let lettering = '';
  nums.forEach((n, i) => {
    const ink = i % 2 ? paint.green : paint.red;
    const seam = polar(210, (i - 0.5) * rad);
    svg += `<path d="M${polar(201, (i - 0.5) * rad)}L${seam}" stroke="#04080e" stroke-width=".95"/>`;
    svg += `<g class="rim" data-n="${n}" style="--delay:${i * 19}ms">
      <path fill="${ink}" opacity=".72" d="${wedge(196, 200, i)}"/>
      <path fill="none" stroke="#060b11" stroke-width=".48" d="${wedge(196, 200, i)}"/><g class="bulbs" fill="#edfff8">`;
    for (let j = -2; j <= 2; j++) {
      const [x, y] = polar(198, (i + j * 0.15) * rad);
      svg += `<circle cx="${x}" cy="${y}" r="1.09"/>`;
    }
    svg += '</g></g>';
    const [xx, yy] = polar(203, (i - 0.5) * rad);
    svg += `<circle cx="${xx}" cy="${yy}" r="1.21" fill="#0c1519" stroke="#545d65" stroke-width=".49"/>`;
    for (const [k, lo, hi, m] of bands) {
      const fill = m === 1 ? (i % 2 ? paint.light : paint.dark) : ink;
      svg += `<path id="led-${k}${n}" class="led" data-n="${n}" data-score="${n * m}"
      fill="${fill}" stroke="#0c0d14" stroke-width="1.65" stroke-linejoin="round" d="${wedge(lo, hi, i)}"/>`;
    }
    const [x, y] = polar(183, i * rad);
    lettering += `<g transform="translate(${x} ${y + 6.45}) scale(.87 1)" text-anchor="middle" font-family="Arial,sans-serif" font-size="19" font-weight="700">
      <text y="1.7" stroke="#03050a" stroke-width="2.4">${n}</text>
      <text y=".85" fill="#878997">${n}</text><text fill="#fffdf5">${n}</text></g>`;
  });
  for (const [key, r, c] of [
    ['SB', boardSize.bull, paint.outer || paint.green],
    ['DB', boardSize.innerBull, paint.inner || paint.red],
  ]) {
    svg += `<circle class="led" id="led-${key}" data-n="25" data-score="50" r="${r}" fill="${c}" stroke="#0d1b25" stroke-width="1.24"/>`;
  }
  $('board').innerHTML = svg;
  $('texture').innerHTML =
    bands.map(([, lo]) => circle(lo + 1, 'none', 'url(#relief)')).join('') +
    circle(boardSize.edge - 1, 'url(#sheen)', 'url(#relief)') + lettering + '<g id="targets"></g>';
  regions = [...$('board').querySelectorAll('[data-n]')];
  lastLight = null;
}
function hit(x, y) {
  const r = Math.hypot(x, y);
  if (r > boardSize.edge) return { n: 0, m: 0, v: 0, label: 'MISS', key: '' };
  if (r < boardSize.bull) {
    const inner = r < boardSize.innerBull;
    return { n: 25, m: inner ? 2 : 1, v: 50, label: inner ? 'D-BULL' : 'S-BULL', key: inner ? 'DB' : 'SB' };
  }
  const n = nums[(Math.floor(Math.atan2(x, -y) / rad + 0.5) + 20) % 20];
  // The room referee assigns the exact inner double wire to outer single.
  const [key, , , m] = r === boardSize.doubleIn ? bands[2] : bands.find((b) => r < b[2]) || bands[3];
  return { n, m, v: n * m, label: ['', 'S', 'D', 'T'][m] + n, key: key + n };
}
function checkout() {
  document.querySelectorAll('.checkout').forEach((el) => el.classList.remove('checkout'));
  const path = is01() && !over ? checkoutRoute(scores[player], 3 - darts.length) : [];
  if (path.length) {
    const t = path[0],
      keys =
        t.n === 25
          ? t.key === 'DB' && rules.bull === 'fat' && (path.length > 1 || rules.out !== 'double')
            ? ['SB', 'DB']
            : [t.key]
          : t.m === 1
            ? ['I' + t.n, 'O' + t.n]
            : [t.key];
    keys.forEach((k) => $('led-' + k)?.classList.add('checkout'));
  }
  $('out').textContent = path.length ? '上がり目　' + path.map((h) => h.key).join(' → ') : '';
}
const palette = {
  'LOW TON': ['#247eff', '#a9d7ff'],
  'HIGH TON': ['#ffd132', '#fff4a3'],
  'NICE ONE': ['#22c46e', '#b9ffd3'],
  'HAT TRICK': ['#f64251', '#ffc1c5'],
  'THREE IN THE BLACK': ['#090c13', '#ccd4ec'],
  'THREE IN A BED': ['#9c52fa', '#e8c8ff'],
  'TON 80': ['#ff812a', '#ffdda4'],
  'WHITE HORSE': ['#f9ffff', '#91eaff'],
};
function awardFor(hits, mode, earned) {
  const three = hits.length === 3,
    all = (test) => three && hits.every(test),
    first = hits[0];
  if (all((h) => h.key === 'DB')) return 'THREE IN THE BLACK';
  if (all((h) => h.key === 'T20')) return 'TON 80';
  if (
    mode === 'cr' &&
    all((h) => h.n >= 15 && h.n <= 20 && h.m === 3 && h.available) &&
    new Set(hits.map((h) => h.n)).size === 3
  )
    return 'WHITE HORSE';
  if (all((h) => h.n === 25)) return 'HAT TRICK';
  if (all((h) => h.n !== 25 && h.m >= 2 && h.key === first.key)) return 'THREE IN A BED';
  if (mode !== 'cr' && earned >= 151) return 'HIGH TON';
  if (mode !== 'cr' && earned >= 100) return 'LOW TON';
  if (hits.filter((h) => h.n === 25).length === 1) return 'NICE ONE';
  return '';
}
function clearLights() {
  if (lastLight) {
    lastLight.forEach((el) => el.classList.remove('rim-hit', 'struck'));
    lastLight = null;
  }
  $('stage').classList.remove('celebrate');
  $('award').hidden = true;
  $('award').textContent = '';
  awardAnimation?.cancel();
}
function lightHit(h) {
  clearLights();
  if (!h.n) return;
  const struck = $('led-' + h.key);
  const lamps = regions.filter((el) => el.classList.contains('rim') && (h.n === 25 || +el.dataset.n === h.n));
  lastLight = lamps.concat(struck ? [struck] : []);
  // At most one style flush per impact, including bull (all 20 groups).
  if (motionOK()) void $('board').getBoundingClientRect();
  for (const el of lamps) el.classList.add('rim-hit');
  struck?.classList.add('struck');
}
function cricketState(n) {
  if (mode === 'cc') return (round === 8 ? targets.includes(n) : n === targets[round - 1]) ? 'live' : 'off';
  if (!cricket()) return '';
  if (!targets.includes(n)) return 'off';
  const you = marks[0][n] === 3,
    cpuOwn = marks[1][n] === 3;
  if (you && cpuOwn) return 'closed';
  return you ? 'you' : cpuOwn ? 'cpu' : 'live';
}
function cricketLights() {
  regions.forEach((el) => {
    const state = cricketState(Number(el.dataset.n));
    if ((el.dataset.territory || '') === state) return;
    if (state) el.dataset.territory = state;
    else delete el.dataset.territory;
  });
}
