// Inline instrument artwork. Every instance gets its own paint servers, even
// while the departing and arriving floor signs are both visible.
let serial = 0;
const svg = (w,h,body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;
const ramp = (id,colors,angle=90) =>
  `<linearGradient id="${id}" gradientTransform="rotate(${angle} .5 .5)">` +
  colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')+'</linearGradient>';
const use = (id,attrs='') => `<use href="#${id}" ${attrs}/>`;
const group = (transform,body) => `<g transform="${transform}">${body}</g>`;
const path = (d,attrs='') => `<path d="${d}" ${attrs}/>`;

const segments = [
  'M2 0H41L34 7H10Z', 'M42 1V19L37 23L34 20V9Z',
  'M42 44L34 36V27L38 24L42 28Z', 'M1 45L9 38H33L41 45Z',
  'M0 44V27L4 24L8 27V36Z', 'M0 1L8 9V19L4 22L0 19Z',
  'M6 23L10 19H32L36 23L32 26H10Z',
];
const masks = [63,6,91,79,102,109,125,7,127,111];
function number(value) {
  return segments.filter((_,i)=>masks[value] & (1<<i)).join('');
}

export function dial(seconds) {
  const key = 'bl-clock-' + (++serial);
  const value = Math.max(0,Math.min(99,Math.ceil(seconds)));
  const lcd = Number.isFinite(value) && Number.isFinite(seconds)
    ? path(number(Math.floor(value/10))) + group('translate(54 0)',path(number(value%10)))
    : path('M48 23C12 -26 -12 42 20 42C44 42 52 4 76 4C108 4 84 72 48 23Z',
      'fill="none" stroke="currentColor" stroke-width="9"');
  const time = 'M0 0H14V5H10V20H4V5H0ZM17 0H23V20H17ZM27 0H34L37 9L40 0H47V20H42V9L39 20H35L32 9V20H27ZM51 0H64V5H57V8H63V12H57V15H64V20H51Z';
  const box = (inset,r,paint) =>
    `<rect x="${inset}" y="${inset}" width="${154-2*inset}" height="${67-2*inset}" rx="${r}" fill="${paint}"/>`;
  return svg(154,90,`
    <defs>
      ${ramp(key+'case',['644329','ffee92','fffab3','9c752e','4b270c','fff588','915017'],18)}
      ${ramp(key+'light',['9d9038','fffba3','e8dc5b','fff87e','9c8b29'],13)}
      ${ramp(key+'lcd',['4166ff','153da4','102882','002168','193997'],55)}
      ${ramp(key+'foil',['fffdc3','ffdf4b','eda41b','ffe153'])}
      <g id="${key}digits">${lcd}</g>
      ${path(time,`id="${key}time"`)}
    </defs>
    ${group('translate(0 3)',box(0,10,'#1d0d06'))}
    ${box(0,10,'#341e10')}${box(2,8,'url(#'+key+'case)')}${box(6,6,'#66441c')}${box(8,5,'url(#'+key+'light)')}
    <g transform="translate(31 11) skewX(-5)">
      ${use(key+'digits','fill="#25190b" color="#25190b" opacity=".45" transform="translate(2 3)"')}
      ${use(key+'digits',`fill="url(#${key}lcd)" color="#092982"`)}
    </g>
    <g transform="translate(45 63)" stroke-linejoin="round">
      ${use(key+'time','fill="#4b230a" stroke="#361506" stroke-width="4" transform="translate(1 2)"')}
      ${use(key+'time',`fill="url(#${key}foil)" stroke="#916021" stroke-width="1"`)}
    </g>`);
}

// Custom glyphs on a 250-unit cap grid. The narrower first digit and smaller
// unit keep the optical centre stable from 1F through the three-digit levels.
const glyphs = {
  0:[180,'M54 0H126Q180 0 180 53V197Q180 250 126 250H54Q0 250 0 197V53Q0 0 54 0ZM69 60Q62 60 62 69V181Q62 190 69 190H111Q118 190 118 181V69Q118 60 111 60Z'],
  1:[106,'M0 53L61 0H106V250H31V93H0Z'],
  2:[185,'M5 0H139Q185 0 185 44V90Q185 117 158 130L59 176V189H185V250H0V188Q0 144 36 126L125 84V65H5Z'],
  3:[183,'M3 0H139Q182 0 182 42V87Q182 111 154 122Q183 131 183 160V208Q183 250 139 250H0V190H115V153H35V96H115V60H3Z'],
  4:[194,'M0 139L98 0H170V144H194V202H170V250H105V202H0ZM105 144V86L64 144Z'],
  5:[182,'M0 0H179V60H65V91H135Q182 91 182 137V202Q182 250 136 250H0V190H117V148H0Z'],
  6:[184,'M184 0V60H79Q63 60 63 75V92H137Q184 92 184 139V202Q184 250 136 250H49Q0 250 0 202V51Q0 0 51 0ZM63 146V194H120V146Z'],
  7:[178,'M0 0H178V63L90 250H16L106 63H0Z'],
  8:[181,'M45 0H136Q181 0 181 43V90Q181 110 157 122Q181 133 181 159V206Q181 250 136 250H45Q0 250 0 206V159Q0 133 24 122Q0 110 0 90V43Q0 0 45 0ZM63 53V97H118V53ZM63 149V197H118V149Z'],
  9:[184,'M0 250V190H106Q121 190 121 175V158H47Q0 158 0 111V48Q0 0 48 0H135Q184 0 184 48V199Q184 250 133 250ZM64 56V104H121V56Z'],
  R:[187,'M0 0H131Q180 0 180 49V111Q180 147 144 156L187 250H115L77 164H66V250H0ZM66 57V108H116V57Z'],
  F:[157,'M13 56H157V103H64V134H139V179H64V250H13V179H0V134H13Z'],
};
const startWord = 'M3 42L16 29Q32 40 55 37L17 25Q3 20 9 9Q18 -6 71 4L61 17Q40 11 28 13L66 26Q79 31 68 42Q49 57 3 42Z M82 0H156V15H131V48H107V15H82Z M146 48L183 0H200L236 48H210L205 41H175L170 48ZM184 30H198L191 20Z M245 0H302Q321 0 321 16Q321 27 305 31L324 48H294L277 32H267V48H245ZM267 12V21H293Q301 16 293 12Z M332 0H406V15H381V48H357V15H332Z';

function triangle(key) {
  const outline='M83 7Q104 -9 107 19V168Q105 194 84 180L9 109Q-4 94 9 79Z';
  return `
    ${path(outline,'fill="#090d29" opacity=".65" transform="translate(0 6)"')}
    ${path(outline,`fill="url(#${key}ice)" stroke="#c1dcff" stroke-width="2"`)}
    ${path('M87 15Q99 7 99 23V164Q99 181 87 171L17 106Q5 94 17 81Z','fill="#77e2ff"')}
    ${path('M88 16Q99 7 99 23V56Q67 49 47 55Z','fill="#f0ffff"')}
    ${path('M17 81L47 55Q63 51 93 56V118Q93 144 55 139L18 106Q5 94 17 81','fill="#a4fbff"')}
    ${path('M55 139Q94 146 99 119V164Q99 181 87 171Z','fill="#8abaff"')}
    ${path('M12 85L84 15Q95 4 100 14','fill="none" stroke="white" stroke-width="5" stroke-linecap="round"')}
  `;
}

export function plate(label, start = false) {
  const key = 'bl-sign-' + (++serial);
  const text = String(label).toUpperCase();
  const name = text==='RF' ? 'RF' : String(Math.min(999,parseInt(text,10)||1)) + 'F';
  let w=0;
  const letters = [...name].map(c=>{
    const [width,d] = glyphs[c];
    const x=w;
    w+=width+25;
    return path(d,`transform="translate(${x} 0)"`);
  }).join('');
  w-=25;
  const sx=Math.min(1.48,550/w), sy=start?1.35:1.47;
  const face = key+'face';
  const edge = (y,stroke,width)=>use(face,`transform="translate(0 ${y})" stroke="${stroke}" stroke-width="${width}" fill="${stroke}"`);
  return svg(840,490,`
    <defs>
      ${ramp(key+'ice',['ffffff','e4ecff','8baaff','686fc5'])}
      ${ramp(key+'side',['402400','976113','290e03','f3b529','5a2600','291203','996415','391c00'],0)}
      ${ramp(key+'rim',['fffaaa','ba7e03','fff361','fdfcc0','d3a600','936006','fff579','bc8008','fff48a'],24)}
      ${ramp(key+'yellow',['ffef00','ffff14','ffec00','fff42a','ffe604','efc400'])}
      ${ramp(key+'red',['ff6940','e52308','ba0805','ff3915'])}
      <pattern id="${key}brush" patternUnits="userSpaceOnUse" width="317" height="13">
        <path d="M0 2H230M100 6H317M42 9H291" stroke="white" stroke-width=".9" opacity=".21"/>
        <path d="M20 4H300M69 8H220M5 12H317" stroke="#924100" stroke-width=".7" opacity=".14"/>
      </pattern>
      <g id="${face}" fill-rule="evenodd">${letters}</g>
      ${start ? path(startWord,`id="${key}start" fill-rule="evenodd"`):''}
    </defs>
    ${group('translate(9 136)',triangle(key))}
    ${group('translate(831 136) scale(-1 1)',triangle(key))}
    ${start ? `<g transform="translate(112 13) scale(1.52 1.22)" stroke-linejoin="round">
      ${use(key+'start','stroke="#280d04" stroke-width="9" transform="translate(1 6)"')}
      ${use(key+'start',`stroke="url(#${key}rim)" stroke-width="6"`)}
      ${use(key+'start',`fill="url(#${key}red)" stroke="#771e0b" stroke-width="1.8"`)}
    </g>`:''}
    <g transform="translate(${420-w*sx/2} ${443-250*sy}) scale(${sx} ${sy})" stroke-linejoin="round">
      <g opacity=".3">${edge(14,'#130906',25)}</g>
      ${edge(10,'#261006',20)}
      ${edge(9,`url(#${key}side)`,18)}
      ${edge(5,'#734100',18)}
      ${edge(2,'#422600',18)}
      ${edge(0,`url(#${key}rim)`,16)}
      ${use(face,`stroke="#613604" stroke-width="2.8" fill="url(#${key}yellow)" paint-order="stroke fill"`)}
      ${use(face,`fill="url(#${key}brush)"`)}
    </g>`);
}
