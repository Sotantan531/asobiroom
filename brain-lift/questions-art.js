// Original vector plates. Each SVG is self-contained so the same decoded Image
// can be reused in the question, review and result screens without any I/O.
const svg = (body, width=320, height=200) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 3}" height="${height * 3}" viewBox="0 0 ${width} ${height}">${body}</svg>`
);
const rect = (x,y,w,h,c,r=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const circle = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const oval = (x,y,w,h,c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
const path = (d, c, stroke='none', w=0) => `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const line = (d,c,w=3) => path(d,'none',c,w);
const move = (body,transform) => `<g transform="${transform}">${body}</g>`;
const repeat = (n,fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
const spin = (body,a,x,y) => move(body,`rotate(${a} ${x} ${y})`);
function star(x,y,r,c) {
  return path('M' + repeat(10,i => {
    const radius = i % 2 ? .381966 * r : r;
    return [x + Math.sin(i * Math.PI/5)*radius, y - Math.cos(i * Math.PI/5)*radius].join(',') + ' ';
  }) + 'Z',c);
}

const white = '#fff';
const cross = (w,h,x,y,t,c) => rect(0,y-t/2,w,t,c)+rect(x-t/2,0,t,h,c);
const vertical = (a,b,c,w=300) => svg(rect(0,0,w,200,b)+rect(0,0,w/3,200,a)+rect(2*w/3,0,w/3,200,c),w);
const horizontal = (a,b,c,w=300) => svg(rect(0,0,w,200,b)+rect(0,0,w,200/3,a)+rect(0,400/3,w,200/3,c),w);
const bi = (a,b) => svg(rect(0,0,300,200,a)+rect(0,100,300,100,b));
const field = (c,w=300,h=200) => rect(0,0,w,h,c);
export const flags = {
  jp:svg(field(white)+circle(150,100,60,'#bc002d')),
  fr:vertical('#000091',white,'#e1000f'),
  it:vertical('#009246',white,'#ce2b37'),
  de:horizontal('#000','#d00','#ffce00',333.33),
  ch:svg(field('#da291c',200)+rect(50,85,100,30,white)+rect(85,50,30,100,white),200),
  se:svg(field('#006aa7',320)+cross(320,200,120,100,40,'#fecc02'),320),
  cn:svg(field('#de2910')+star(50,50,30,'#ffde00')+
    [[100,20],[120,40],[120,70],[100,90]].map(([x,y])=>spin(star(x,y,10,'#ffde00'),Math.atan2(50-y,50-x)*180/Math.PI+90,x,y)).join('')),
  nl:horizontal('#ae1c28',white,'#21468b'),
  pl:svg(field(white,320)+rect(0,100,320,100,'#dc143c'),320),
  ua:bi('#0057b7','#ffd700'),
  at:horizontal('#ed2939',white,'#ed2939'),
  ru:horizontal(white,'#0039a6','#d52b1e'),
  vn:svg(field('#da251d')+star(150,100,60,'#ff0')),
  be:vertical('#000','#fdda24','#ef3340',230.77),
  ie:vertical('#169b62',white,'#ff883e',400),
  fi:svg(field(white,360,220)+cross(360,220,130,110,60,'#002f6c'),360,220),
  dk:svg(field('#c60c30',370,280)+cross(370,280,140,140,40,white),370,280),
  no:svg(field('#ba0c2f',330,240)+cross(330,240,120,120,60,white)+cross(330,240,120,120,30,'#00205b'),330,240),
  th:svg(field('#a51931')+rect(0,100/3,300,400/3,white)+rect(0,200/3,300,200/3,'#2d2a4a')),
  bd:svg(field('#006a4e',300,180)+circle(135,90,60,'#f42a41'),300,180),
  gr:svg(field('#0d5eaf',270,180)+repeat(4,i=>rect(100,20+40*i,170,20,white))+
    rect(0,100,100,20,white)+rect(0,140,100,20,white)+cross(100,100,50,50,20,white),270,180),
  cz:svg(field(white)+rect(0,100,300,100,'#d7141a')+path('M0 0 150 100 0 200Z','#11457e')),
  hu:horizontal('#ce2939',white,'#477050',400),
  bg:horizontal(white,'#00966e','#d62612',333.33),
  ee:horizontal('#0072ce','#000',white,314.286),
  lt:horizontal('#ffb81c','#006a4e','#c1272d',333.33),
  lv:svg(field('#9e3039',400)+rect(0,80,400,40,white),400),
  is:svg(field('#02529c',350,252)+cross(350,252,126,126,56,white)+cross(350,252,126,126,28,'#dc1e35'),350,252),
  ng:vertical('#008751',white,'#008751',400),
  ci:vertical('#f77f00',white,'#009e60'),
  ml:vertical('#14b53a','#fcd116','#ce1126'),
  cm:svg(field('#ce1126')+rect(0,0,100,200,'#007a5e')+rect(200,0,100,200,'#fcd116')+star(150,100,30,'#fcd116')),
  gh:svg(field('#fcd116')+rect(0,0,300,200/3,'#ce1126')+rect(0,400/3,300,200/3,'#006b3f')+star(150,103.52,36.85,'#000')),
  sn:svg(field('#fdef42')+rect(0,0,100,200,'#00853f')+rect(200,0,100,200,'#e31b23')+star(150,100,30,'#00853f')),
  so:svg(field('#4189dd')+star(150,100,50,white)),
  la:svg(field('#ce1126')+rect(0,50,300,100,'#002868')+circle(150,100,40,white)),
  pw:svg(field('#4aadd6',320)+circle(140,100,60,'#ffde00'),320),
  cl:svg(field(white)+rect(0,100,300,100,'#d52b1e')+rect(0,0,100,100,'#0039a6')+star(50,50,25,white)),
  co:svg(field('#fcd116')+rect(0,100,300,50,'#003893')+rect(0,150,300,50,'#ce1126')),
  jm:svg(field('#009b3a',400)+path('M0 0 200 100 0 200Z M400 0 200 100 400 200Z','#000')+
    line('M0 0 400 200M400 0 0 200','#fed100',33.33),400),
  bs:svg(field('#00abc9',400)+rect(0,200/3,400,200/3,'#fae042')+path('M0 0 173.205 100 0 200Z','#000'),400),
  bh:svg(field('#ce1126',300,180)+path('M0 0H75 '+repeat(5,i=>'L120 '+(18+i*36)+' 75 '+(36+i*36)+' ')+'H0Z',white),300,180),
  qa:svg(field('#8a1538',448,176)+path('M0 0H126 '+repeat(9,i=>'L168 '+((i+.5)*176/9)+' 126 '+((i+1)*176/9)+' ')+'H0Z',white),448,176),
  ae:svg(field(white,400)+rect(0,0,400,200/3,'#00732f')+rect(0,400/3,400,200/3,'#000')+rect(0,0,100,200,'#f00'),400),
};
export const illustrations = {};
export const diagrams = {};

// Vector illustrations with individual silhouettes, highlight planes and contact shadows.
const gradient = (id, colors, x=0) => `<linearGradient id="${id}" x2="${x}" y2="1">` +
  colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')+'</linearGradient>';
const ink='#18213c', light='#f7fbff', pearl='url(#pearl)', dark='url(#dark)', metal='url(#metal)';
const leaf='url(#leaf)', red='url(#red)', gold='url(#gold)', orange='url(#orange)';
const gradients = gradient('sky','f7fcff c5effb 87b8f0',.5)+gradient('leaf','b7ea50 4cb84a 008559',.4)
  +gradient('pearl','ffffff f7faff d5e3f5 a5bada',.5)+gradient('dark','394f69 18213c 0b1024',.25)
  +gradient('metal','9aa6bc ffffff adb8c5 596984 243757 9aa6bc')+gradient('red','ff9a71 fd3e4a b90747',.35)
  +gradient('gold','fff37c ffb709 e46300',.2)+gradient('orange','ffcb69 ff812d d83e05',.2);
function art(body, defs='', ground=true) {
  return svg('<defs>'+gradients+defs+'</defs>'+rect(0,0,320,200,'url(#sky)',8)+
    (ground ? oval(160,178,101,11,'#5484c848')+oval(160,178,72,6,'#41618d42') : '')+body);
}
const mirror = body => body + move(body,'translate(320 0) scale(-1 1)');
const eye = (x,y,r=6) => circle(x,y,r,ink)+circle(x-r*.23,y-r*.3,r*.32,white);
illustrations.panda = art(
  mirror(circle(103,49,32,dark)+circle(104,50,19,'#566480')+oval(97,150,32,29,dark))+
  oval(160,116,82,65,pearl)+oval(160,116,82,65,dark)+oval(160,146,50,36,pearl)+
  path('M160 21C118 21 96 43 87 70C80 91 75 100 81 118C87 143 126 154 160 154C194 154 233 143 239 118C245 100 240 91 233 70C224 43 202 21 160 21',pearl)+
  mirror(spin(oval(123,91,20,30,dark),34,123,91)+circle(129,87,10,'#697889')+eye(129,87,8)+oval(105,117,10,4,'#ffa6a1'))+
  oval(160,116,27,21,white)+path('M149 107Q160 102 171 107Q171 114 160 118Q149 114 149 107',ink)+
  line('M160 117V121Q154 128 148 122M160 121Q166 128 172 122',ink,2.3)+
  spin(rect(206,115,12,70,leaf,4)+path('M212 134Q242 96 267 106Q249 133 212 134M212 125Q186 108 193 78Q212 98 212 125',leaf),15,212,134)+
  spin(oval(208,154,26,17,dark),-32,208,154)+spin(oval(117,156,24,16,dark),28,117,156));
illustrations.penguin = art(
  mirror(spin(oval(138,171,26,9,orange),-7,138,171)+path('M121 75Q87 101 86 143Q93 152 124 117Z',dark))+
  path('M112 71C110 -11 210 -10 208 72C240 167 203 173 160 173C118 173 80 166 112 71',dark)+
  path('M160 96C128 75 109 124 119 149Q130 171 160 169Q190 171 201 149C211 124 192 75 160 96',pearl)+
  mirror(path('M160 66Q127 37 118 62Q113 85 160 109Z',pearl)+eye(137,54,7))+
  path('M137 74Q160 61 183 74L160 91Z',orange)+path('M137 74Q160 61 183 74L160 77Z',gold));
illustrations.elephant = art(
  path('M86 87Q42 98 52 136', 'none','#526988',5)+path('M53 121Q68 138 53 149Q40 143 53 121',dark)+
  rect(111,123,31,54,'#697eaa',7)+rect(175,119,31,58,'#697eaa',7)+
  oval(140,97,79,60,'url(#skin)')+rect(74,110,32,70,'url(#skin)',8)+rect(148,112,32,68,'url(#skin)',8)+
  path('M177 43C214 9 253 52 238 93C230 123 243 155 259 138Q265 132 263 124L275 124C288 159 245 181 222 151L198 121Q145 119 177 43','url(#skin)')+
  path('M225 104Q224 134 247 143Q207 140 211 115',pearl)+
  path('M201 54C144 1 128 72 156 116Q171 139 195 109Q211 89 201 54','url(#skin)','#62779e',3)+
  path('M194 60C151 28 149 81 169 105Q193 113 194 60','#e49caa')+eye(218,70)+
  line('M222 114L235 110M227 125L237 121M232 135L242 131','#516891',2)+
  repeat(3,i=>oval(83+i*8,175,4,5,pearl)+oval(157+i*8,175,4,5,pearl)),gradient('skin','b4c7de 899fc4 607aa0',.45));
illustrations.turtle = art(
  path('M81 106L44 127Q54 134 92 131',leaf)+
  mirror(path('M98 117Q94 144 75 154Q83 178 118 171L135 123Z',leaf))+
  path('M186 125Q217 121 225 86C232 57 285 62 282 100Q283 126 246 123Q232 152 198 152Z',leaf)+
  path('M71 119C79 13 212 15 233 119L216 146Q144 175 82 140Z',gold)+
  path('M65 118C83 16 208 12 236 118Q166 154 65 118',leaf,'#45773d',5)+
  line('M88 68L111 83 122 123M111 83L148 61 144 41M148 61L184 79 207 65M184 79L180 126','#366f37',6)+
  path('M125 86L148 72 172 85 167 115Q144 122 132 113Z','#b8e44d')+
  line('M71 119Q164 149 232 119','#f8d867',7)+eye(257,88,7)+line('M258 108Q270 112 280 102',ink,2.4));
illustrations.fox = art(
  path('M148 165C95 190 53 153 63 80C91 133 145 85 154 157Z',orange)+path('M63 80Q74 99 97 103L89 116L77 119L69 135Q58 104 63 80',pearl)+
  oval(176,128,49,50,orange)+move(mirror(path('M107 63L95 10Q126 15 141 40L160 36V108H103Z',orange)+
    path('M113 56L104 25Q124 34 127 45Z',ink))+
    path('M160 33C111 33 108 69 86 82Q104 115 160 135Q216 115 234 82C212 69 209 33 160 33',orange)+
    mirror(path('M160 124Q134 75 86 82Q98 113 160 136',pearl)+eye(131,76,7))+
    path('M147 106Q160 99 173 106Q172 116 160 121Q148 116 147 106',dark)+
    mirror(oval(140,171,16,9,dark)),'translate(15 0)'));
illustrations.octopus = art(
  mirror(repeat(4,i=>spin(path('M150 109Q145 190 123 164Q139 188 151 176Q171 165 166 117',red,'#ad254d',2),i*18,154,109)))+
  oval(160,84,66,70,red)+mirror(eye(135,91,9)+oval(120,113,10,6,'#ffbca1'))+
  oval(160,115,19,16,'#ffa584')+oval(160,115,11,9,'#8c153e')+spin(oval(130,42,15,8,'#ffccad'),-33,130,42));
illustrations.onigiri = art(
  path('M133 37Q161 5 190 37L261 131Q282 171 235 177H85Q35 173 58 129Z',pearl,'#8aa9ce',2)+
  repeat(51,i=>spin(oval(160+Math.sin(4.71*i+i*i*.08)*(12+i*1.42),40+2.4*i,3.4,6,i%2?'#ffffff78':'#9db1d94a'),i*41,160+Math.sin(4.71*i+i*i*.08)*(12+i*1.42),40+2.4*i))+
  rect(116,99,88,79,dark,4)+repeat(9,i=>line('M'+(123+i*9)+' 104l4 70','#6a9e9055',2)));
illustrations.burger = art(
  rect(54,126,212,51,orange,25)+rect(48,109,224,40,'url(#beef)',20)+
  repeat(45,i=>oval(63+(i*33.4)%198,118+(i*1.7)%24,4,2,'#31102377'))+
  path('M53 110L215 98L269 116L216 141L160 116L128 131Z',gold)+rect(54,90,212,22,red,10)+
  path('M59 79Q24 88 50 104Q69 91 89 105T132 104T179 107T224 105T275 106Q291 90 251 82Z',leaf)+
  path('M51 81C51 -3 269 -3 269 81Q258 99 160 94Q62 99 51 81',orange)+
  repeat(16,i=>spin(oval(81+(i*43)%158,42+(i*13)%38,6,2.5,'#fff1be'),i*29,81+(i*43)%158,42+(i*13)%38)),
  gradient('beef','af5a36 733020 54161d'));
illustrations.melon = art(
  path('M46 58A114 114 0 0 0 274 58Z',leaf)+path('M55 58A105 105 0 0 0 265 58Z','#efffc9')+
  path('M64 58A96 96 0 0 0 256 58Z',red)+repeat(8,i=>spin(oval(160,129,3.5,6.4,ink),-72+i*20,160,58))+
  repeat(4,i=>spin(oval(160,96,3.3,5.6,ink),-47+i*31,160,58))+line('M72 61H243','#ffc7b9',4));
illustrations.dango = art(spin(rect(154,-37,12,279,'#ab652a',4)+rect(156,-37,4,279,'#ffe097',2)+
  circle(160,154,39,leaf)+circle(160,90,39,pearl)+circle(160,26,39,'url(#pink)')+
  repeat(3,i=>oval(140,10+64*i,7,10,'#ffffff7a')),-55,160,100),gradient('pink','ffdbda f38692 dd5076'),false);
illustrations.croissant = art(
  path('M105 175C32 155 24 47 161 43C293 42 282 154 222 175L213 168Q247 103 162 106Q84 106 112 167Z',orange)+
  path('M77 152Q48 123 67 71Q114 62 131 111Q86 118 77 152',gold)+
  path('M245 151Q277 114 254 69Q215 61 190 111Q240 119 245 151',gold)+
  mirror(path('M109 130Q72 103 82 56Q98 39 133 40L154 102Z',orange)+
    line('M93 62Q88 88 108 112M82 141Q87 126 102 120M72 127L84 112','#ffdc72',4))+
  path('M133 113Q101 88 116 34Q157 17 204 34Q219 81 187 113Q164 103 133 113',gold)+
  line('M125 44Q118 74 138 101M137 39Q129 76 148 98M194 46Q202 70 184 100','#ffde82',4));
illustrations.sushi = art(
  oval(160,155,141,26,'#163465')+oval(160,149,140,25,pearl)+rect(52,77,206,78,pearl,30)+
  repeat(40,i=>spin(oval(70+(i*37)%180,102+(i*13)%46,4,6,'#ffffff88'),i*31,70+(i*37)%180,102+(i*13)%46))+
  rect(121,90,61,70,dark)+
  path('M29 102Q103 23 236 64Q251 54 276 26L271 60L301 74Q274 87 246 80Q215 110 99 96L41 115Z',orange)+
  repeat(4,i=>line('M'+(86+i*39)+' '+(61-Math.sin(i)*8)+'q23 11 22 33','#fff3d0',7))+
  path('M121 52L175 50L184 102L120 100Z',dark));
const stem = line('M160 178Q164 114 153 60','#248745',10)+
  path('M160 167Q104 172 77 109Q134 108 160 167M162 148Q218 148 237 96Q183 95 162 148',leaf)+
  line('M97 121L157 163M218 110L164 145','#dbe75b',2);
illustrations.sunflower = art(stem+repeat(18,i=>spin(oval(154,29,12,25,gold),i*20,154,73))+
  circle(154,73,37,'#53211b')+repeat(82,i=>spin(circle(154,73+3.6*Math.sqrt(i),2.4,i%3?'#8d4921':'#d18332'),i*137.51,154,73)));
illustrations.tulip = art(stem+
  path('M153 115Q111 119 100 24Q120 31 133 43L154 10L176 42Q190 31 211 25Q202 119 153 115',red)+
  path('M154 113Q141 68 100 24Q99 114 154 113',orange)+
  path('M142 111Q151 46 211 25Q204 128 142 111',red));
illustrations.sakura = art(
  line('M34 187Q93 145 266 19M129 122L111 49M184 82L252 121','#633137',11)+
  [ [97,50,.61],[235,125,.73],[201,48,.61],[144,111,1] ].map(([x,y,s])=>move(
    repeat(5,i=>spin(path('M0 4Q-48 -29 -13 -66L0 -55L12 -66Q48 -29 0 4','url(#sakura)','#ed8eaa',1.4),i*72,0,0))+
    repeat(13,i=>spin(line('M0 0L0 -24','#fe82a5',1.6)+circle(0,-24,3,'#df960f'),i*360/13,0,0))+circle(0,0,6,gold),
    'translate('+x+' '+y+') scale('+s+')')).join(''),gradient('sakura','fff9f7 ffc7d6 ff608c'),false);
illustrations.cactus = art(
  path('M135 163V115Q80 115 80 82V60A15 15 0 0 1 110 60V79Q110 87 135 86V41A24 24 0 0 1 183 41V107Q212 107 212 94V70A15 15 0 0 1 242 70V100Q242 139 183 139V163Z',leaf,'#318349',2)+
  line('M157 154V19M169 146V28M145 145V31M139 101Q95 100 95 79V46M181 124Q228 125 228 100V58','#398e48',3)+
  repeat(6,i=>path('M152 '+(36+i*18)+'l-8 -7 2 11Z M169 '+(44+i*18)+'l12 -8 -4 11Z',white))+
  path('M113 134H209L197 181H125Z',orange)+rect(105,132,111,17,orange,5));
illustrations.lotus = art(
  oval(175,159,119,28,leaf)+path('M167 160L62 186L112 190Z','#acd9f5')+
  line('M160 162L160 85','#248344',7)+
  mirror(repeat(3,i=>spin(path('M160 135Q93 88 160 13Q215 75 160 135','url(#lotus)','#df6e96',2),-22*(i+1),160,134)))+
  path('M160 134Q103 78 160 14Q217 78 160 134','url(#lotus)','#df6e96',2)+
  oval(160,124,32,12,gold)+mirror(path('M160 135Q93 131 78 81Q131 81 160 135','url(#lotus)','#df6e96',2)),
  gradient('lotus','dc1f65 ff9cb3 fff7ee'),false);
illustrations.ginkgo = art(
  line('M138 186Q158 151 158 120','#94621e',5)+
  path('M158 135Q62 110 37 61Q49 58 50 48L61 48L67 37L86 35L97 25L116 25L122 17L143 19L161 80L171 19L183 23L194 16L206 25L221 24L229 37L247 39L252 51L268 51L282 62Q239 115 158 135',gold)+
  repeat(21,i=>spin(line('M158 132Q164 74 158 '+(Math.abs(i-10)<2?85:28),'#f4a523',1.6),-53+i*5.3,158,135)),
  '',false);

const handle = rect(33,79,103,42,red,12)+rect(29,78,18,44,dark,6)+
  rect(117,73,20,54,dark,6)+repeat(4,i=>rect(54+i*14,87,7,25,'#7f1d37',4));
illustrations.screwdriver = art(spin(rect(124,94,148,12,metal)+
  path('M267 94L288 90H301V110H288L267 106Z',metal)+handle,-31,160,100),'',false);
illustrations.spanner = art(spin(
  path('M107 85H213Q242 34 286 71L249 77L242 99L254 117L292 111Q265 169 213 115H107Q74 163 28 129L71 118L77 96L64 84L25 92Q51 28 107 85Z',metal,'#495a70',3)+
  rect(107,94,108,12,'#566882',6)+rect(114,96,94,4,'#a9c6d8',2),-27,160,100),'',false);
illustrations.pliers = art(spin(
  rect(43,58,120,26,red,12)+rect(43,116,120,26,red,12)+
  path('M141 65Q180 74 201 98L283 108L279 126L201 132L142 83Z',metal,'#596580',3)+
  path('M141 136Q179 123 194 100L283 92L279 74L205 66L142 117Z',metal,'#596580',3)+
  circle(182,100,27,dark)+circle(182,100,18,metal)+circle(182,100,9,'#495570')+
  repeat(7,i=>line('M'+(226+i*8)+' 84l2 14m-2 4l2 14','#526179',2)),-28,160,100),'',false);
illustrations.hammer = art(spin(
  rect(35,87,206,26,'#c47b39',6)+line('M51 93H223M51 107H223','#f4b463',3)+
  rect(29,79,109,42,dark,9)+repeat(10,i=>line('M'+(41+i*9)+' 83l-2 34','#63718d',3))+
  path('M211 29H253V43L248 48L248 77L258 85V113Q247 132 278 168Q237 151 228 122L208 115V82L217 75V47L211 43Z',metal,'#465477',3)+
  line('M261 153L245 131','#1c3751',4),-19,160,100),'',false);
illustrations.saw = art(spin(
  path('M113 55L306 81V121H302'+repeat(17,()=> 'l-6 12 -5 -12')+'Z',metal,'#43607e',2)+
  path('M15 58Q11 86 36 142Q66 151 96 123H120V47Z M39 75Q43 102 56 116L77 103L62 72Z',orange,'#aa482e',3)+
  circle(99,69,8,metal)+circle(99,108,8,metal),-22,160,100),'',false);
illustrations.caliper = art(spin(
  rect(41,89,245,22,metal,2)+rect(283,97,31,6,dark)+
  path('M46 87L22 74V56L57 75H66V160L46 131Z M90 87L114 74V56L79 75H70V160L90 131Z',metal,'#426584',2)+
  rect(69,74,52,55,'#53657a',2)+rect(73,77,44,41,pearl,2)+circle(111,127,8,metal)+
  repeat(23,i=>rect(125+i*7,90,1.6,i%5===0?16:9,ink))+repeat(9,i=>rect(76+i*4,84,1.5,i%4===0?19:11,ink)),
  -24,160,100),'',false);
illustrations.compass = art(
  mirror(spin(rect(150,51,16,93,metal)+path('M150 144H166L158 179Z',dark),22,160,49))+
  rect(149,10,22,42,dark,5)+circle(160,54,22,red)+circle(160,54,12,metal)+
  line('M132 106H188','#53677d',5)+rect(154,94,12,24,metal)+
  rect(106,131,29,12,red,2),'',false);
illustrations.magnifier = art(spin(
  rect(196,90,83,20,metal)+rect(214,81,88,38,dark,8)+rect(212,79,11,42,gold,2)+
  circle(128,100,76,metal)+circle(128,100,66,dark)+circle(128,100,61,'url(#lens)')+
  line('M86 82Q99 56 127 55',white,9)+line('M138 145Q166 141 175 112','#a5ddfc',6),25,164,100),
  gradient('lens','ffffff a8eaff 3f89c5',.7),false);
illustrations.baseball = art(circle(160,97,82,pearl)+mirror(
  line('M104 39Q173 99 104 155','#b4142b',2.5)+
  repeat(14,i=>spin(line('M127 96L135 99L144 94','#dd2542',3),-48+i*7.35,72,97))));
illustrations.basket = art(circle(160,97,82,orange)+spin(mirror(line('M92 57Q166 98 92 138',ink,5))+
  line('M79 97H241M160 16V178',ink,5),-28,160,97));
illustrations.badminton = art(spin(
  path('M118 73L258 25V175L118 127Z',pearl,'#7891b6',3)+
  repeat(9,i=>path('M120 '+(74+i*6)+'L248 '+(22+i*16)+'Q288 '+(31+i*16)+' 256 '+(47+i*16)+'Z',pearl,'#9eaac5',1.5))+
  repeat(3,i=>path('M'+(181+i*25)+' '+(53-i*9)+'l4 -1v'+(96+i*18)+'l-4 -1Z',light,'#929eba',1.5))+
  path('M127 64H92C47 64 47 136 92 136H127Z',pearl,'#758aa4',2)+rect(113,65,16,70,dark),-10,160,100),'',false);
illustrations.rugby = art(spin(
  path('M34 100C54 18 266 18 286 100C266 182 54 182 34 100',pearl,'#5c758d',2)+
  line('M35 100Q158 145 285 100M35 100Q155 70 285 100','#58768d',2)+
  mirror(path('M88 55Q56 100 88 145L111 152Q78 100 111 48Z',red))+
  repeat(8,i=>line('M'+(121+i*11)+' 71V90',ink,3)),-21,160,100));
illustrations.pingpong = art(spin(
  rect(148,110,146,33,'#b55d2d',5)+rect(150,115,139,23,'#edaa65',5)+
  oval(114,122,83,67,dark)+oval(114,116,83,66,'#fda358')+
  path('M178 76Q190 87 156 106V125Q181 145 176 156C125 208 26 176 30 115C33 44 127 32 178 76',red)+
  rect(163,110,122,6,'#ffcc7e',2),-12,160,70)+circle(240,139,23,pearl));
illustrations.bowling = art(
  [-58,58,0].map(x=>move(
    path('M144 52C136 19 185 19 176 52C166 98 201 110 182 171Q160 181 138 171C118 110 154 99 144 52',pearl,'#a2b1cb',2)+
    line('M147 66H173M146 78H174','#e52539',6),'translate('+x+' 0)')).join('')+
  circle(188,142,44,'url(#ball)')+circle(172,121,6,ink)+circle(190,115,6,ink)+circle(185,138,7,ink),
  gradient('ball','4a9dfc 693bbc 2a1443',.45));

// Architectural silhouettes. Visible arches, layers and support structures are
// represented in the same coordinate system to stay legible on small screens.
function city(body,defs="") {
  return art(repeat(23,i=>{
    const y=107+i*51%57;
    return rect(i*15,y,23,190-y,'#6f9ec035') + rect(i*15,y,6,190-y,'#42679e2b');
  })+rect(0,174,320,26,'#8eab95')+rect(0,181,320,19,'#bacca5')+body,defs,false);
}
const tower = (c1,c2) => mirror(
  path('M156 36L154 38L137 115L110 180H130L152 115L160 39Z',c1,c2,2)+
  repeat(6,i=>line('M'+(121+i*6)+' '+(167-i*15)+'l17 -6 -7 -9',c2,2))+
  line('M160 29L147 116L121 179',c2,3));
illustrations.eiffel = city(
  line('M160 9V38','#644031',4)+rect(155,21,10,13,'#835938')+
  tower('#b58458','#674138')+mirror(line('M128 155L160 141 M137 128L160 116 M145 101L160 93','#674138',3))+
  path('M116 180Q151 100 204 180L193 179Q160 134 127 180Z','#684235')+
  rect(120,142,80,8,'#78513f')+rect(134,110,52,7,'#78513f')+rect(149,32,22,6,'#78513f')+
  rect(118,147,84,3,'#472d2c')+rect(132,114,56,3,'#472d2c'));
illustrations.tokyo = city(
  tower('#ffdede','#b92819')+path('M158 27L151 103H169L162 27Z',red)+line('M160 6V44','#c4301a',4)+
  line('M160 14V21M160 29V34M160 64V77',white,5)+line('M157 86H162',white,7)+
  mirror(path('M128 138L145 140L136 161L119 159Z',pearl,'#815446',1))+
  path('M119 176Q160 118 201 176L192 179Q160 142 128 179',red)+
  rect(135,102,50,17,'#e73520',2)+rect(133,105,54,10,'#6b717c')+rect(132,108,56,3,white)+
  rect(148,46,24,13,'#7f7f93',3)+rect(146,50,28,5,white));
illustrations.skytree = city(
  rect(157,5,6,62,metal)+line('M160 4V30',white,2)+
  path('M157 40L146 122L135 183H185L174 122L163 40Z',pearl,'#374765',1.5)+
  mirror(line('M160 44L154 142L145 183M160 44L160 183','#8196a8',2)+
  repeat(9,i=>line('M'+(140+i*1.3)+' '+(178-i*10)+'L160 '+(160-i*10),'#839cb6',1.3)))+
  path('M132 88H188L174 110H146Z M145 61H175L170 73H150Z',metal,'#45667c',1.5)+
  rect(132,88,56,6,'#326098')+rect(143,61,34,4,'#326098')+line('M151 71L171 65',white,2));
illustrations.pisa = city(spin(
  rect(113,38,94,143,'#dfbd85',4)+rect(129,18,62,20,'#805b48')+
  repeat(7,i=>rect(133+i*8,18,4,24,pearl))+rect(127,14,66,6,pearl,3)+
  repeat(6,i=>move(rect(115,1,90,15,'#795c4d')+rect(110,-1,100,5,pearl,2)+
    repeat(8,j=>path('M'+(114+11.6*j)+' 20v-11q-1 -4 -5 -5h15q-6 1 -6 6v10Z',pearl))+
    rect(111,17,98,4,pearl),'translate(0 '+(39+i*19)+')'))+
  rect(109,168,102,12,pearl,2)+repeat(6,i=>rect(118+i*15,155,7,20,'#805b48',3)),7,160,180));
illustrations.taj = city(
  mirror(rect(59,83,15,96,pearl)+rect(57,120,19,6,pearl)+rect(57,151,19,6,pearl)+
    rect(56,83,21,6,pearl)+path('M56 81Q55 71 66 62Q80 72 77 81',pearl)+
    rect(86,104,45,72,pearl)+path('M89 104Q83 92 106 73Q128 91 122 104',pearl)+
    repeat(2,i=>rect(91+i*15,114,11,24,'#6d6f7b',5)+rect(91+i*15,144,11,24,'#6d6f7b',5)))+
  line('M160 13V34','#87663a',3)+
  path('M126 98Q90 64 160 23Q230 64 194 98',pearl,'#aaa5a6',2)+
  rect(122,91,76,87,pearl,3)+rect(130,98,60,80,'#bbada4')+
  path('M137 174V131Q137 119 160 104Q183 119 183 131V174Z','#696b7d')+
  rect(149,147,22,29,ink,8)+rect(47,174,226,10,pearl,2));
illustrations.colosseum = city(
  path('M39 169L39 94Q53 41 175 39V69H212V97H258V111L281 118V169Q164 203 39 169','url(#stone)')+
  repeat(4,i=>repeat([6,8,11,11][i],j=>{
    const x=42+22*j, y=62+29*i+Math.abs(j-5)**1.82*(i===3?-.52:1.45);
    return rect(x,y,15,26,'#71443b',7)+rect(x+1,y+6,14,18,'#442f30',7)+rect(x+16,y,5,24,'#ecb871');
  }))+line('M46 173Q162 199 282 172','#c68540',6),gradient('stone','e7ac62 d58749 b95b2d'));

const cyan='#54eafa', amber='#ffc845';
function plot(body) {
  return svg(rect(0,0,320,200,'#0b2145',8)+
    repeat(15,i=>rect(20+i*20,0,1,200,'#75aef226'))+
    repeat(9,i=>rect(0,20+i*20,320,1,'#75aef226'))+body);
}
const surface = d=>path(d,'#13aeec61',cyan,4);
const marker = (x,y)=>circle(x,y,5,amber);
const base = circle(160,100,86,cyan)+circle(160,100,82,'#0a4163')+marker(160,100);
diagrams.radius=plot(base+line('M160 100L230 54',amber,5)+marker(230,54));
diagrams.diameter=plot(base+line('M76 100H244',amber,5)+marker(76,100)+marker(244,100));
diagrams.chord=plot(base+line('M81 71L210 167',amber,5)+marker(81,71)+marker(210,167));
diagrams.tangent=plot(base+line('M35 184H285',amber,5)+marker(160,184));
diagrams.square=plot(surface('M90 30H230V170H90Z')+
  line('M90 51H111V30M209 30V51H230M90 149H111V170M209 170V149H230',light)+
  line('M160 22V38M160 162V178M82 100H98M222 100H238',amber));
diagrams.triangle=plot(surface('M63 161H257L160 23Z'));
diagrams.trapezoid=plot(surface('M56 161H264L213 39H126Z')+
  line('M155 153L165 161L155 169M155 31L165 39L155 47',amber));
diagrams.parallelogram=plot(surface('M39 161H221L281 39H99Z')+
  line('M126 153L136 161L126 169M186 31L196 39L186 47M58 89L73 84L79 99M54 98L69 93L75 108M240 89L255 84L261 99M236 98L251 93L257 108',amber));
diagrams.rhombus=plot(surface('M30 100L160 24L290 100L160 176Z')+
  line('M90 54L100 70M90 146L100 130M220 70L230 54M220 130L230 146',amber));
diagrams.diagonal=plot(surface('M60 37H260V163H60Z')+line('M60 37L260 163',amber,5)+marker(60,37)+marker(260,163));
diagrams.sector=plot(surface('M160 170L27 100A150 150 0 0 1 293 100Z')+marker(160,170));
diagrams.prism=plot(surface('M75 81L177 96L244 53L143 38ZM75 81L75 142L177 157V96ZM177 96V157L244 114V53Z'));
diagrams.cone=plot(oval(160,144,79,28,'#0c6080')+surface('M81 144L160 20L239 144A79 28 0 0 1 81 144Z')+
  '<path d="M81 144A79 28 0 0 1 239 144" fill="none" stroke="#54eafa" stroke-dasharray="6 6" stroke-width="3"/>');
diagrams.cylinder=plot(surface('M81 53A79 28 0 0 1 239 53V144A79 28 0 0 1 81 144Z')+surface('M81 53A79 28 0 0 0 239 53A79 28 0 0 0 81 53Z'));
diagrams.pyramid=plot(surface('M160 20L44 134L179 177L276 125ZM160 20L179 177')+
  '<path d="M44 134L136 94L276 125M136 94L160 20" fill="none" stroke="#54eafa" stroke-dasharray="6 6" stroke-width="3"/>');
diagrams.parabola=plot(line('M20 163H300M160 15V184','#b8cadf')+
  line('M64 19Q160 307 256 19',amber,5)+marker(160,163));
diagrams.sine=plot(line('M10 100H310M30 15V184','#b8cadf')+
  line('M30 100C52 22 75 22 95 100S138 178 160 100S203 22 225 100S268 178 290 100',amber,5));
diagrams.ellipse=plot(oval(160,100,124,74,cyan)+oval(160,100,120,70,'#0a4163')+
  marker(61,100)+marker(259,100)+line('M61 100L160 28L259 100',amber));
diagrams.hexagon=plot(surface('M66 100L113 19H207L254 100L207 181H113Z'));
diagrams.parallel=plot(line('M46 105L247 26M73 174L274 95',cyan,4)+
  line('M136 60L146 66L143 78M163 129L173 135L170 147',amber));
