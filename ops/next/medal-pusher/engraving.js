import {coinArt} from '../../labs/medal-pusher/art.js';

// Dies share a 100-unit striking area. The same strokes are stamped into
// the player album, the coloured metal and the relief map on the 3D mesh.
const dies={
  ticket:['M10 25H90V40A10 10 0 0 0 90 60V75H10V60A10 10 0 0 0 10 40Z',
    'M67 26V34 M67 46V54 M67 66V74 M24 50H51 M38 37V63'],
  bloom:['M50 34C17 -18 -9 41 34 50C-9 59 17 118 50 66C83 118 109 59 66 50C109 41 83 -18 50 34Z',
    'M50 50L31 29M50 50L69 29M50 50L31 71M50 50L69 71'],
  crown:['M10 30L32 45L50 13L68 45L90 30L80 78H20Z','M22 65H78 M47 48H53'],
  signal:['M42 16Q50 6 58 16V24Q77 28 76 51Q77 66 87 71H13Q23 66 24 51Q23 28 42 24Z',
    'M41 84Q50 94 59 84 M38 51Q37 38 49 36'],
  train:['M9 26H48V46H66L62 29H82L78 47Q91 48 89 65H16V34Z',
    'M28 38H35V50H28Z M34 79A8 8 0 1 1 18 79A8 8 0 1 1 34 79M74 79A8 8 0 1 1 58 79A8 8 0 1 1 74 79M34 79H58'],
  comet:['M32 45L41 57L56 60L47 70L45 85L32 78L18 85L17 70L8 60L23 57Z',
    'M41 42L69 14 M55 47L86 16 M64 59L89 34'],
  drop:['M50 7C38 29 19 45 19 61A31 30 0 0 0 81 61C81 45 62 29 50 7Z','M35 60Q34 73 49 76'],
  orbit:['M69 54A18 18 0 1 1 33 54A18 18 0 1 1 69 54Z M32 24A9 9 0 1 1 14 24A9 9 0 1 1 32 24Z M82 71A10 10 0 1 1 62 71A10 10 0 1 1 82 71Z',
    'M7 80Q11 61 44 39Q79 16 91 26Q97 35 71 54M27 81Q39 78 52 70'],
  cabin:['M17 44Q17 31 31 31H69Q83 31 83 44V68Q83 85 66 85H34Q17 85 17 68Z',
    'M50 31V9 M40 9H60 M18 59H82 M50 32V58 M36 70H64'],
  hole:['M9 76V50A41 35 0 0 1 91 50V76Z',
    'M31 76V50A19 16 0 0 1 69 50V76M9 50H30M70 50H91M23 25L36 39M77 25L64 39M50 16V34'],
  rain:['M17 57Q0 41 19 33Q24 12 43 20Q64 1 78 30Q99 36 83 57Z',
    'M28 69L21 80 M51 69L44 86 M74 69L67 80'],
  sky:['M16 85V66H34V48H52V30H84V85Z M28 12L33 22L42 25L32 29L28 39L23 29L13 25L23 22Z',
    'M50 69H68 M68 55V69'],
  horse:['M19 87Q18 66 40 51L24 54L12 44L34 20L32 8L49 18C74 15 81 44 84 87Z',
    'M40 33L43 32 M50 20Q65 23 66 40L76 44 M55 60Q62 71 80 71 M12 14V27'],
  moon:['M63 11A40 40 0 1 0 90 67A35 35 0 0 1 63 11Z','M75 22V44M64 33H86 M35 60Q40 72 51 74'],
  arch:['M13 82L18 27H37V36H63V27H82L87 82H67V62A17 17 0 0 0 33 62V82Z',
    'M12 27V15H43V27 M57 27V15H88V27M20 48H30M70 48H80'],
  lucky:['M50 32L56 44L69 50L56 56L50 68L44 56L31 50L44 44Z',
    'M50 8V21M50 79V92M8 50H21M79 50H92M19 19L30 30M81 19L70 30M19 81L30 70M81 81L70 70'],
  lamp:['M23 30L50 10L77 30L66 70H34Z M32 84H68V90H32Z',
    'M50 70V84M25 32H75M50 34V68M33 57H67'],
  sun:['M70 50A20 20 0 1 1 30 50A20 20 0 1 1 70 50Z',
    'M50 6V20M50 80V94 M6 50H20M80 50H94 M18 18L28 28M82 18L72 28M18 82L28 72M82 82L72 72 M44 46L50 40L56 46'],
  light:['M37 37H63L73 86H27Z M32 36V21L50 10L68 21V36Z',
    'M35 55L63 42 M31 73L67 57 M50 21V34M13 22L22 26M87 22L78 26'],
  balloon:['M43 70C43 58 18 54 18 33A32 26 0 0 1 82 33C82 54 57 58 57 70Z M40 79H60V88H40Z',
    'M50 9C32 21 39 43 50 66C61 43 68 21 50 9 M21 39H79'],
  sail:['M15 65H86L73 83H27Z M43 55H14L43 18Z M55 55V10Q81 33 81 55Z',
    'M32 74H68'],
  flag:['M25 21Q38 13 50 21Q65 30 80 16V54Q65 68 49 58Q37 51 25 58Z',
    'M24 14V86M14 86H35 M50 25V53 M31 37Q37 34 50 40Q60 49 76 38'],
  anchor:['M60 19A10 10 0 1 1 40 19A10 10 0 1 1 60 19Z M12 53L26 63L20 64Q39 83 50 77Q61 83 80 64L74 63L88 53Q89 79 50 91Q11 79 12 53Z',
    'M50 29V79 M33 41H67'],
  castle:['M12 79V38H32L50 11L68 38H88V79H62V68A12 12 0 0 0 38 68V79Z',
    'M12 35V24H31V35 M69 35V24H88V35 M24 51V62M76 51V62 M50 34V44']
};
export const forms=Object.keys(dies);

function stamp(c,id,gold,relief){
  const [edge,detail]=dies[id].map(d=>new Path2D(d));
  const dark=relief?'#202020':gold?'#85460d':'#334869';
  const light=relief?'#eeeeee':gold?'#fff6b4':'#fcffff';
  const ground=relief?'#888':gold?'#e09120':'#859bb7';
  c.save();
  c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.arc(50,50,51,0,Math.PI*2);c.fillStyle=ground;c.fill();
  c.strokeStyle=light;c.lineWidth=2;c.stroke();
  const g=c.createLinearGradient(9,8,91,90);
  for(const [p,col] of [[0,light],[.39,light],[.68,ground],[1,light]])g.addColorStop(p,col);
  c.save();c.translate(0,2.4);c.lineWidth=6;c.strokeStyle=dark;c.stroke(edge);c.restore();
  c.fillStyle=relief?light:g;c.strokeStyle=dark;c.lineWidth=3.4;c.fill(edge);c.stroke(edge);
  c.lineWidth=4.8;c.strokeStyle=light;c.stroke(detail);
  c.translate(0,1.3);c.lineWidth=4;c.strokeStyle=dark;c.stroke(detail);
  c.restore();
}
export function engraved(id,gold=false,relief=false){
  const skin=coinArt(gold,relief);
  if(id==='original'||!Object.hasOwn(dies,id))return skin;
  const g=skin.getContext('2d');
  g.save();g.translate(128,112);g.scale(1.58,1.58*.875);g.translate(-50,-50);
  stamp(g,id,gold,relief);
  g.restore();
  return skin;
}
export function medal(c,id,gold){
  const r=c.canvas.width/2;
  c.clearRect(0,0,2*r,2*r);
  c.save();c.translate(r,r);c.rotate(-.09);c.scale(r/128,r/128);
  for(const y of [6,0]){
    c.beginPath();c.arc(0,y,121,0,Math.PI*2);
    c.fillStyle=y?gold?'#97430b':'#38445b':'#eee';c.fill();
  }
  c.beginPath();c.arc(0,0,121,0,Math.PI*2);c.clip();
  c.drawImage(engraved(id,gold),0,0,256,224,-128,-128,256,256);
  c.restore();
}
