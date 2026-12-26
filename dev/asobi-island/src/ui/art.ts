import { items } from '../game/items';

export const esc = (s: unknown) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const repeat = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const symbol = (name: string, svg: string) =>
  '<symbol id="i-' + name + '" viewBox="0 0 100 100">' + svg + '</symbol>';
export const icon = (name: string, extra = '') =>
  '<svg aria-hidden="true" class="ic ic-' +
  name +
  ' ' +
  extra +
  '" viewBox="0 0 100 100"><use href="#i-' +
  name +
  '"/></svg>';
const use = (name: string, t = '') =>
  '<g transform="' + t + '"><use href="#i-' + name + '" width="100" height="100"/></g>';
const gradient = (id: string, colors: string[], axis = 'x1="0" y1="0" x2="0" y2="1"') =>
  '<linearGradient id="g-' +
  id +
  '" ' +
  axis +
  '>' +
  colors
    .map((c, i) => '<stop offset="' + (i * 100) / (colors.length - 1) + '%" stop-color="' + c + '"/>')
    .join('') +
  '</linearGradient>';
const hex = (n: number) => n.toFixed(2);
function star(points = 5, radius = 46, inner = 24) {
  return (
    repeat(points * 2, (i) => {
      const a = (i * Math.PI) / points,
        r = i % 2 === 0 ? radius : inner;
      return (i === 0 ? 'M' : 'L') + hex(50 + Math.sin(a) * r) + ' ' + hex(50 - Math.cos(a) * r);
    }) + 'Z'
  );
}
function facetedFive() {
  return (
    '<path d="' +
    star(5, 47, 24) +
    '" fill="url(#g-gold)" stroke="#9f4607" stroke-width="2.2" stroke-linejoin="round"/>' +
    repeat(
      5,
      (i) =>
        '<g transform="rotate(' +
        i * 72 +
        ' 50 50)"><path d="M50 50V3L64.1 30.58Z" fill="' +
        ['#eb860d', '#c45304', '#ba4304', '#cf6800', '#f4ad24'][i] +
        '"/><path d="M50 3L35.9 30.58L50 50Z" fill="' +
        ['#fffcd9', '#fff080', '#ffc72c', '#ffb01c', '#fff6ae'][i] +
        '"/></g>',
    ) +
    '<path d="' +
    star(5, 46, 24) +
    '" stroke="#ffeb8d" stroke-width="1.5" stroke-linejoin="round" fill="none"/>'
  );
}
function jewel(col: string) {
  return (
    '<path d="M24 39 42 6H62L84 41 69 83 36 96Z" fill="' +
    col +
    '" stroke="#6a210d" stroke-width="4"/><path d="M42 6 24 39 48 51Z" fill="#fffbdb"/><path d="M42 6 62 6 48 51Z" fill="#fff" opacity=".65"/><path d="M24 39 36 96 48 51Z" fill="#fff" opacity=".42"/><path d="m48 51 14-45 22 35Z" fill="#fff" opacity=".28"/><path d="m48 51 36-10-15 42-33 13Z" fill="#9c1805" opacity=".37"/><path d="M24 39 48 51 84 41M62 6 48 51 36 96" stroke="#fffbca" stroke-width="2.2" fill="none"/>'
  );
}
function leaf(deg: number, scale: number) {
  return (
    '<g transform="translate(50 79) rotate(' +
    deg +
    ') scale(' +
    scale +
    ')"><path d="M0 0Q-36-39-2-84Q27-61 18-40L14-44L16-36Q16-18 0 0" fill="url(#g-leaf)" stroke="#214e0d" stroke-width="2"/><path d="M0 0Q-3-41-2-84Q23-61 17-40L13-44L15-36Q16-18 0 0" fill="#22681d" opacity=".56"/><path d="M0-1Q-6-50-2-79M-3-28Q0-40 13-52M-3-41Q-7-53-16-57M-3-23Q-9-37-15-40" fill="none" stroke="#e2ec50" stroke-width="1.5"/></g>'
  );
}
function flower() {
  return (
    repeat(
      5,
      (i) =>
        '<g transform="rotate(' +
        (i * 72 - 11) +
        ' 50 50)"><path d="M50 56 Q14 24 33 13 Q53-2 68 12 Q84 23 50 56" fill="url(#g-red)" stroke="#a82513" stroke-width="1.8"/><path d="M50 48 Q42 24 36 23M50 42Q48 12 56 11M52 45Q58 21 68 20" fill="none" stroke="#ffd29b" opacity=".5" stroke-width="1.6"/></g>',
    ) +
    '<path d="M50 50Q58 43 65 28" stroke="#ffb519" stroke-width="4"/><circle cx="51" cy="50" r="7" fill="#ffce09"/>' +
    repeat(
      6,
      (i) => '<circle fill="#fff5a6" r="3" cx="' + (54 + i * 3.5) + '" cy="' + (22 + (i % 2) * 5) + '"/>',
    )
  );
}
const badge =
  '<circle cx="50" cy="50" r="47" fill="url(#g-gold)" stroke="#742d06" stroke-width="3"/><circle cx="50" cy="50" r="42" fill="none" stroke="#fffeb7" stroke-width="3"/><circle cx="50" cy="50" r="37" fill="url(#g-deep)" stroke="#7d3d0b" stroke-width="2"/>';
function compass() {
  return (
    badge +
    repeat(
      4,
      (i) =>
        '<path transform="rotate(' +
        i * 90 +
        ' 50 50)" d="M45 9 49 1 52 1 56 9" fill="url(#g-gold)" stroke="#ad5000" stroke-width="1.5"/>',
    ) +
    repeat(
      8,
      (i) =>
        '<g transform="rotate(' +
        i * 45 +
        ' 50 50) scale(1)"><path d="M39 41L50 ' +
        (i % 2 ? 18 : 5) +
        'L61 41L50 50Z" fill="url(#g-gold)" stroke="#542909" stroke-width="1.5"/><path d="M50 50L50 ' +
        (i % 2 ? 18 : 5) +
        'L61 41Z" fill="#b75400"/><path d="M39 41L50 ' +
        (i % 2 ? 18 : 5) +
        'V50Z" fill="#fff3ac" opacity=".8"/></g>',
    ) +
    '<circle cx="50" cy="50" r="5" fill="#fffebb"/><circle cx="50" cy="50" r="3" fill="#e79207"/>'
  );
}
const chip =
  '<circle cx="50" cy="51" r="47" fill="#bb5706" stroke="#5c2405" stroke-width="4"/><circle cx="50" cy="47" r="44" fill="url(#g-gold)" stroke="#fffac9" stroke-width="3"/><circle cx="50" cy="47" r="36" fill="url(#g-coin)" stroke="#e88708" stroke-width="2.4"/>' +
  use('star', 'translate(14 10) scale(.72)');
const die =
  '<g stroke="#131321" stroke-linejoin="round" stroke-width="6"><path d="M12 27 43 8Q50 4 57 8L88 26Q94 30 94 38V68Q94 73 89 77L57 95Q50 98 43 95L11 77Q6 74 6 67V38Q6 31 12 27Z" fill="url(#g-ivory)"/><path d="M9 32Q26 43 49 55L91 30M49 55V93" fill="none" stroke-width="3"/></g><g fill="#151321"><ellipse cx="35" cy="28" rx="6" ry="4"/><ellipse cx="50" cy="19" rx="6" ry="4"/><ellipse cx="50" cy="37" rx="6" ry="4"/><ellipse cx="65" cy="28" rx="6" ry="4"/><ellipse transform="rotate(-26 28 63)" cx="28" cy="63" rx="5" ry="8"/><ellipse transform="rotate(25 80 49)" cx="80" cy="49" rx="5" ry="8"/><ellipse transform="rotate(25 62 76)" cx="62" cy="76" rx="5" ry="8"/></g><path d="M13 16 3 5M29 9 26 0M81 11 92 1" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/>';
const bag =
  '<g stroke="#10152c" stroke-width="6" stroke-linejoin="round"><path d="M43 16Q43 2 54 5Q64 5 63 17" fill="none"/><path d="M21 45Q4 44 4 59L5 77Q6 86 24 86H76Q94 86 95 77L96 59Q96 45 79 45" fill="#ffc236"/><rect x="19" y="16" width="63" height="76" rx="17" fill="url(#g-ivory)"/><path d="M20 39Q20 19 34 18H66Q81 18 81 39V51H19Z" fill="#fff0a2"/><rect x="43" y="44" width="14" height="22" rx="4" fill="#ffb91c"/><path d="M31 78H69" stroke-width="4"/></g>';
const goldHero =
  '<path d="M14 58Q4 45 18 38L32 32 40 11 57 28 86 18 79 44 97 58 71 66 64 86 44 77 22 90Z" fill="#fff" stroke="#10162b" stroke-width="6"/><path d="' +
  star(7, 28, 14) +
  '" fill="#ff9f0b"/>';
const paths: Record<string, string> = {
  pause: 'M35 26V74M65 26V74',
  play: 'M30 23V77L78 50Z',
  back: 'M61 22 32 50 61 78',
  next: 'M39 22 68 50 39 78',
  close: 'M28 28L72 72M72 28 28 72',
  check: 'M16 53 39 76 83 24',
  plus: 'M50 20V80M20 50H80',
  minus: 'M18 50H82',
  home: 'M12 49 50 17 88 49M23 42V82H42V60H58V82H77V44',
  music:
    'M39 68V26L80 17V60M39 40 80 31M39 67A12 10 0 1 0 18 76A12 10 0 0 0 39 67M80 60A12 10 0 1 0 59 69A12 10 0 0 0 80 60',
  audio: 'M13 38H30L51 21V79L30 62H13ZM65 36Q79 50 65 64M77 22Q101 50 77 78',
  mute: 'M13 38H30L51 21V79L30 62H13ZM65 38 87 62M87 38 65 62',
  help: 'M29 35C30 11 71 11 71 36Q71 48 56 54Q50 57 50 65M50 82V83',
  heart: 'M50 84 18 54C-6 21 28 5 50 29C72 5 106 21 82 54Z',
  network: 'M12 37Q50 7 88 37M25 53Q50 32 75 53M37 67Q50 58 63 67M50 81V82',
  map: 'M12 25 36 15 64 27 88 17V75L64 85 36 73 12 83ZM36 16V73M64 28V84',
  retry: 'M21 39A32 32 0 1 1 24 70M21 16V40H44',
  save: 'M17 15H70L84 30V85H17ZM34 15V40H65V15M34 84V60H66V84',
  exit: 'M48 17H17V83H48M43 50H88M68 30 88 50 68 70',
  full: 'M15 37V15H37M63 15H85V37M85 63V85H63M37 85H15V63',
  chart: 'M17 81V36H39V81M39 81V15H62V81M62 81V51H84V81M8 81H92',
  list: 'M34 24H86M34 50H86M34 76H86M12 24H14M12 50H14M12 76H14',
  bagPlus: 'M17 33H83V84H17ZM31 33V26Q31 11 50 11Q69 11 69 26V33M38 58H62M50 46V70',
  copy: 'M12 58V13H58M31 32H84V86H31Z',
};
const action = (body: string, fill = '#fff') =>
  '<g fill="' +
  fill +
  '" stroke="#111833" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round">' +
  body +
  '</g>';
const crafted: Record<string, string> = {
  jump: action(
    '<circle cx="61" cy="16" r="12"/><path d="M14 48 28 32 58 34 77 20 92 21 71 43 62 50 78 60 71 82 59 78 62 66 47 62 29 87 10 88 35 53 40 45 32 43 24 52Z"/>',
  ),
  slide: action(
    '<circle cx="78" cy="25" r="13"/><path d="M60 32 46 44 19 46Q7 53 16 59H37L16 71 26 79 47 67 71 77 89 76 87 65 74 64 60 56 74 43Z"/><path d="M5 27H41M12 16H31M10 88H93"/>',
  ),
  brake: action(
    '<path d="M22 12H70L84 26 66 61 18 56 8 41ZM24 61 19 80 33 84 40 64 52 66 47 86 61 88 68 67"/><path d="M32 30H60M24 42H52"/>',
  ),
  shield: action(
    '<path d="M50 10Q67 23 89 22Q93 65 50 90Q7 65 11 22Q33 23 50 10Z"/><path d="M50 24Q69 34 76 34Q72 58 50 74Z" fill="#83c7e0" stroke="none"/>',
  ),
  watch:
    badge +
    '<circle cx="50" cy="52" r="29" fill="#fffaea"/><path d="M50 30V53L64 42" stroke="#17162b" stroke-width="7" stroke-linecap="round" fill="none"/><rect x="39" y="1" width="22" height="8" rx="3" fill="#ffb924"/>',
  crown: action(
    '<path d="M15 32 34 51 50 16 67 51 87 31 77 76H24Z" fill="url(#g-gold)"/><path d="M24 83H78"/>',
  ),
  gear:
    '<path d="' +
    star(9, 46, 35) +
    '" fill="currentColor" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="50" r="22" fill="#132645"/><circle cx="50" cy="50" r="12" fill="currentColor"/>',
  players: action(
    '<circle cx="70" cy="32" r="15"/><path d="M50 81V68Q51 51 70 51Q91 51 93 69V81Z"/><circle cx="36" cy="27" r="19"/><path d="M7 83V72Q9 51 36 51Q62 51 64 72V83Z"/>',
  ),
  goal: '<path d="M18 90 36 6" stroke="#1a1522" stroke-width="10"/><path fill="url(#g-check)" d="M36 9 94 20 84 64 26 53Z" stroke="#161720" stroke-width="4"/>',
  hit: goldHero,
  star: facetedFive(),
  compass: compass(),
  coin: chip,
  die,
  bag,
  flower: flower(),
  plant: leaf(-55, 0.76) + leaf(-15, 0.95) + leaf(26, 0.98) + leaf(63, 0.8),
  shards:
    use('shard', 'translate(0 -4) rotate(-27 50 100) scale(.75)') +
    use('shard', 'translate(21 1) scale(.9)') +
    use('shard', 'translate(55 26) rotate(35 26 65) scale(.61)'),
  shard: jewel('#ff9507'),
};
const inventory: Record<string, string> = {
  double: use('die', 'translate(1 15) scale(.62)') + use('die', 'translate(36 28) scale(.62)'),
  triple: use('double', 'translate(0 14) scale(.95)') + use('die', 'translate(23 0) scale(.54)'),
  exact:
    use('die') +
    '<circle cx="78" cy="24" r="18" fill="#ec2442" stroke="white" stroke-width="4"/><path d="M70 22 78 29 87 17" stroke="white" stroke-width="5" fill="none"/>',
  rocket: action(
    '<path d="M19 52Q14 29 36 26L74 64Q71 88 48 81Z" fill="#d72010"/><path d="M20 62Q36 6 91 9Q94 62 40 80Z" fill="url(#g-ivory)"/><path d="m17 69 14 14L8 93Z" fill="#f58914"/><circle cx="61" cy="37" r="11" fill="#33d7ec"/>',
  ),
  banana: action(
    '<path d="M59 8 72 10 69 23Q77 64 94 72Q61 89 49 48Q44 82 5 78Q41 53 53 26Q62 14 59 8Z" fill="url(#g-gold)"/><path d="M51 36Q72 74 34 94Q50 58 45 44" fill="#fff291"/>',
  ),
  hammer: action(
    '<path d="m17 83 40-49 14 13-39 49Z" fill="#c57827"/><path d="M37 7 91 50 72 73 19 31Z" fill="url(#g-steel)"/><path d="M40 47 58 25" stroke="#ffd54e"/>',
  ),
  magnet: action(
    '<path d="M22 8H44V58Q50 72 57 58V8H80V58C80 101 22 101 22 58Z" fill="#e32730"/><path d="M22 8H44V30H22ZM57 8H80V30H57Z"/>',
  ),
  mirror: action(
    '<path d="M47 56 31 92 17 85 32 49Z" fill="url(#g-gold)"/><ellipse cx="56" cy="36" rx="31" ry="27" transform="rotate(-40 56 36)" fill="url(#g-crystal)"/><path d="M39 38 57 22" fill="none" stroke="#fff"/>',
  ),
  glove: action(
    '<path d="M34 81Q10 63 13 45Q15 36 33 49L23 23Q24 10 33 17L46 37 41 13Q47 4 54 15L61 35 64 19Q69 11 75 21L76 43Q88 23 90 48Q90 67 76 81L75 92H35Z" fill="url(#g-ivory)"/>',
  ),
  snail: action(
    '<circle cx="40" cy="52" r="30" fill="#e85328"/><path d="M20 55C18 31 50 26 53 46Q56 58 44 60Q31 60 38 47" fill="none"/><path d="M9 78Q71 82 70 45Q84 33 91 50L81 78Q71 92 9 78Z" fill="#9fdb38"/><path d="M76 44 70 23M84 44 95 28"/>',
  ),
  warp: action(
    '<ellipse cx="50" cy="50" rx="40" ry="32" fill="#b25aef"/><path d="M14 48Q66 84 75 41Q73 20 51 32Q36 39 52 50" fill="none" stroke="#fff"/>',
  ),
  parachute: action(
    '<path d="M9 48 50 82 91 48M33 48 50 82 65 48" fill="none"/><path d="M6 52A44 41 0 0 1 94 52Q80 40 67 52Q50 37 33 52Q18 40 6 52Z" fill="#fc5343"/><path d="M33 51Q35 22 50 12Q65 22 67 51" fill="#fff8e7"/><rect x="40" y="72" width="20" height="21" rx="5" fill="#ffbd17"/>',
  ),
  chart: action(
    '<path d="M10 23 35 12 66 25 90 14V76L66 87 35 75 10 86Z" fill="url(#g-ivory)"/><path d="M18 65Q48 66 40 45Q35 31 61 42" fill="none" stroke-dasharray="3 7"/><path d="M56 55 77 31M56 31 77 55" stroke="#da3b1a"/>',
  ),
  feather: action(
    '<path d="M18 87Q6 24 87 6Q87 45 76 53L58 58 69 65Q49 82 18 87Z" fill="url(#g-gold)"/><path d="M10 92 68 33" stroke="#ffef82"/>',
  ),
  bomb:
    action(
      '<path d="M56 35Q53 12 79 16"/><circle cx="43" cy="58" r="34" fill="url(#g-deep)"/><path d="M21 56Q22 39 39 37" fill="none" stroke="#cde3f3"/>',
    ) + use('star', 'translate(61 0) scale(.4)'),
  charm:
    action(
      '<path d="M47 24 Q24 4 47 6Q72 8 52 24" fill="none"/><path d="M33 24H67L80 39V91H20V39Z" fill="url(#g-red)"/>',
    ) + use('star', 'translate(27 34) scale(.46)'),
};
export function artDefs() {
  return (
    '<svg id="vectors" width="0" height="0" aria-hidden="true" focusable="false"><defs>' +
    gradient('gold', ['#fff7c7', '#ffae13', '#ffe98a', '#ffb114', '#a94c04']) +
    gradient('coin', ['#d97900', '#ffb108', '#ffd823']) +
    gradient('ivory', ['#fff', '#fff8e5', '#ffe390', '#ffb21c']) +
    gradient('steel', ['#f6f5fb', '#819bb7', '#f4f5ff', '#547695']) +
    gradient('deep', ['#16436c', '#032548', '#007d93']) +
    gradient('leaf', ['#dbf534', '#a7df12', '#347512', '#103f18']) +
    gradient('red', ['#ff7860', '#fa3725', '#d11610', '#911214']) +
    gradient('crystal', ['#eafaff', '#24c2ff', '#1040b8']) +
    '<pattern id="g-check" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><rect width="24" height="24" fill="white"/><path d="M0 0H12V12H0ZM12 12H24V24H12Z" fill="#171a25"/></pattern>' +
    Object.entries(paths)
      .map(([key, d]) =>
        symbol(
          key,
          '<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="' +
            (key === 'pause' ? 14 : key === 'play' ? 10 : 9) +
            '" fill="' +
            (key === 'play' ? 'currentColor' : 'none') +
            '" d="' +
            d +
            '"/>',
        ),
      )
      .join('') +
    Object.entries({ ...crafted, ...inventory })
      .map(([key, body]) => symbol(key, body))
      .join('') +
    '</defs></svg>'
  );
}
export function itemPic(id: number) {
  const it = items[id];
  return '<span class="supply" style="--tint:' + it.tint + '">' + icon(it.icon) + '</span>';
}
