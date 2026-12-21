const scaleMM = 170 / (393.7 / 2);
const boardSize = {
  innerBull: (15.9 * scaleMM) / 2,
  bull: (44.5 * scaleMM) / 2,
  tripleIn: (123.8 - 19.1) * scaleMM,
  tripleOut: 123.8 * scaleMM,
  doubleIn: 170 - 19.1 * scaleMM,
  edge: 170,
};
const bands = [
  ['I', boardSize.bull, boardSize.tripleIn, 1],
  ['T', boardSize.tripleIn, boardSize.tripleOut, 3],
  ['O', boardSize.tripleOut, boardSize.doubleIn, 1],
  ['D', boardSize.doubleIn, 170, 2],
];
let boardKey = '',
  regions = [],
  lastLight = null;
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
    <pattern id="holes" width="4.14" height="3.69" patternUnits="userSpaceOnUse">
      <circle cx="1.27" cy="1.52" r=".96" fill="#fff" opacity=".22"/>
      <circle cx="1.27" cy="1.23" r=".92" fill="#020912" opacity=".58"/>
    </pattern>
  </defs>` +
    circle(208, 'url(#bezel)', '#374752') +
    circle(205, '#070e15', '#6c7a83') +
    circle(201, 'url(#rim)', '#0c151a');
  nums.forEach((n, i) => {
    const ink = i % 2 ? paint.green : paint.red;
    svg += `<g class="rim" data-n="${n}" style="--delay:${i * 19}ms">
      <path fill="${ink}" d="${wedge(196, 200, i)}"/>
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
      fill="${fill}" stroke="#101921" stroke-width="1.17" d="${wedge(lo, hi, i)}"/>`;
    }
    const [x, y] = polar(183, i * rad);
    svg += `<text x="${x}" y="${y + 6.1}" text-anchor="middle" fill="#f7f5ea" font-family="Arial,sans-serif" font-size="18.2" font-weight="800">${n}</text>`;
  });
  for (const [key, r, c] of [
    ['SB', boardSize.bull, paint.green],
    ['DB', boardSize.innerBull, paint.red],
  ]) {
    svg += `<circle class="led" id="led-${key}" data-n="25" data-score="50" r="${r}" fill="${c}" stroke="#0d1b25" stroke-width="1.24"/>`;
  }
  $('board').innerHTML = svg + circle(170, 'url(#holes)') + circle(170, 'url(#sheen)') + '<g id="targets"></g>';
  regions = [...$('board').querySelectorAll('[data-n]')];
  lastLight = null;
}
function hit(x, y) {
  const r = Math.hypot(x, y);
  if (r > 170) return { n: 0, m: 0, v: 0, label: 'MISS', key: '' };
  if (r < boardSize.bull) {
    const inner = r < boardSize.innerBull;
    return { n: 25, m: inner ? 2 : 1, v: 50, label: inner ? 'D-BULL' : 'S-BULL', key: inner ? 'DB' : 'SB' };
  }
  const n = nums[(Math.floor(Math.atan2(x, -y) / rad + 0.5) + 20) % 20];
  const [key, , , m] = bands.find((b) => r < b[2]) || bands[3];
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
