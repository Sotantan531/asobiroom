// The cylinder is an optional, nonblocking pickup. Its position and hidden
// tests obey the original collision model and both garden rendering paths.
import { Casting, material as M, TAU } from '../../sector-01/metalwork.js?v=20261223garden';
import { clearLine, distance, hearingRange, walls, gardenDepth, gardenSize } from '../../sector-01/layout.js?v=20261223garden';
import { grant, has, timeText } from '../sector-common/records.js';

export function cylinderModel() {
  const b = new Casting();
  // A scalloped cast-iron pedestal, hand crank, cylinder and flower horn.
  b.turn(M.iron,0,0,0,[[.218,0],[.224,.049],[.142,.075],[.083,.122],[.069,.198],[.141,.245]],10,true);
  b.turn(M.agedBrass,0,0,0,[[.108,.095],[.116,.112],[.085,.128]],10);
  for (const [y,m,s,t] of [[.24,M.agedBrass,.213,.021],[.26,M.cedar,.2,.115],[.375,M.agedBrass,.21,.018]]) {
    b.box(m,-s,y,-s*.74,s*2,t,s*1.48);
  }
  b.wire(M.agedBrass,[[.197,.299,.014],[.27,.299,.014],[.272,.241,.014],[.325,.241,.014]],.012,7);
  b.wire(M.dark,[[-.141,.46,-.053],[.141,.46,-.053]],.052,16);
  for (const x of [-.138,.138]) {
    b.box(M.agedBrass,x-.015,.39,-.09,.03,.107,.07);
    b.wire(M.ember,[[x,.46,-.053],[x+.012,.46,-.053]],.057,16);
  }
  b.wire(M.agedBrass,[[-.159,.39,.099],[-.159,.51,.099],[-.104,.587,.099],[-.031,.605,.099],[.009,.594,.099]],.021,8);
  const point = (i,r,d) => {
    const a = TAU*i/20, s = r*Math.sin(a);
    return [.009 + Math.cos(a)*r, .594+d*.56+s*.828,.099-d*.828+s*.56];
  };
  const rings = [[.021,0],[.039,.096],[.092,.174],[.176,.259],[.208,.275]];
  for (let j=1;j<rings.length;j++) for (let i=0;i<20;i++) {
    const a=point(i,...rings[j-1]),b1=point(i+1,...rings[j-1]);
    const c=point(i+1,...rings[j]),d=point(i,...rings[j]);
    b.face(M.agedBrass,a,b1,c,d);
    b.face(j===1 ? M.dark : M.gold,d,c,b1,a);
    if (!(i%2)) b.wire(M.agedBrass,[a,d],.004,4);
  }
  b.wire(M.ember,Array.from({length:20},(_,i)=>point(i,...rings.at(-1))),.007,5,true);
  return b.build();
}
export function cylinder() {
  return { x:19.97, z:7.42, on:has('01.wax') };
}
export function recover(g) {
  const s = g.cylinder;
  if (s.on || distance(g.p,s) > .79 || !clearLine(g.p,s)) return false;
  s.on = true;
  grant('01.wax');
  return true;
}

// Bounded 5 Hz history, adapted to 2.5 Hz, 1.25 Hz, … on longer runs.
// Keep the first point, recent direction of travel and actual hunter positions.
export function timeline() {
  let samples=[], rate=12;
  return {
    add(g) {
      if (!g.outcome && g.tick % rate) return;
      if (samples.length >= 3000) {
        samples = samples.filter((_, index) => !(index % 2));
        rate *= 2;
      }
      if (samples.at(-1)?.clock === g.clock) return;
      const {clock, angle, p, fast, found} = g;
      samples.push({ clock, angle, x:p.x, z:p.z, fast, found, hunters:g.hunters.map(h => ({ x:h.x,z:h.z })) });
    },
    show() {
      const d = document.createElement('dialog');
      d.id = 'route-film';
      d.setAttribute('aria-label','庭園での移動経路');
      d.innerHTML = '<div><div class="route-head"><strong>探索の軌跡</strong><button>閉じる</button></div>' +
        '<canvas width="760" height="690" role="img" aria-label="自分の移動経路とその時点での石像の位置"></canvas>' +
        '<output></output><input type="range" min="0" aria-label="探索時刻">' +
        '<small>水色は移動経路、金色はダッシュ、赤丸は石像。スライダーで時間を戻せます。</small></div>';
      const input = d.querySelector('input'), output = d.querySelector('output');
      const ctx = d.querySelector('canvas').getContext('2d');
      const scale = 720 / gardenSize;
      const X = x => 20 + x*scale, Y = z => 20 + (gardenDepth-z)*scale;
      input.value = input.max = samples.length-1;
      const draw = () => {
        const index = Number(input.value), s = samples[index];
        ctx.fillStyle = '#0b1920'; ctx.fillRect(0,0,760,690);
        ctx.fillStyle = '#43635f';
        for (const [x,z,x2,z2] of walls)
          ctx.fillRect(X(x),Y(z2),Math.max(1,(x2-x)*scale),Math.max(1,(z2-z)*scale));
        ctx.lineCap = 'round'; ctx.lineWidth = 5;
        for(let i=1;i<=index;i++) {
          const prev=samples[i-1], now=samples[i];
          ctx.strokeStyle = now.fast ? '#ffc067' : '#80efe0';
          ctx.beginPath(); ctx.moveTo(X(prev.x),Y(prev.z)); ctx.lineTo(X(now.x),Y(now.z)); ctx.stroke();
        }
        ctx.fillStyle='#ff785d';
        for (const h of s.hunters) { ctx.beginPath(); ctx.arc(X(h.x),Y(h.z),9,0,TAU); ctx.fill(); }
        ctx.save(); ctx.translate(X(s.x),Y(s.z)); ctx.rotate(s.angle);
        ctx.beginPath(); ctx.moveTo(0,-17); ctx.lineTo(-11,11);ctx.lineTo(0,7);ctx.lineTo(11,11);ctx.closePath();
        ctx.strokeStyle='#0b1920';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fcf8e4';ctx.fill();ctx.restore();
        const gap=Math.min(...s.hunters.map(h=>distance(s,h)));
        output.textContent = timeText(s.clock)+'　欠片 '+s.found+' 個　最寄りの石像 '+gap.toFixed(1)+' m';
      };
      input.oninput = draw;
      d.querySelector('button').onclick = () => d.close();
      d.onclose = () => d.remove();
      document.body.append(d); draw(); d.showModal();
    }
  };
}

// Captions report only real, audible steps; no continuous enemy tracker.
export function captions(container) {
  const spots = Array.from({length:3}, () => {
    const mark=document.createElement('i');
    container.append(mark);
    return {mark,until:-1};
  });
  const clear = () => { for (const s of spots) {s.until=-1;s.mark.hidden=true;} };
  clear();
  return {
    clear,
    step(g, hunter) {
      const gap=distance(hunter,g.p), spot=spots[g.hunters.indexOf(hunter)];
      if (!spot || gap >= hearingRange) return;
      spot.x=hunter.x; spot.z=hunter.z;
      spot.until=g.clock+.62;
      spot.mark.dataset.range = gap<3 ? 'near' : gap<7 ? 'middle' : 'far';
    },
    draw(g) {
      for(const s of spots) {
        if(s.until<=g.clock) {
          if(!s.mark.hidden) s.mark.hidden=true;
          continue;
        }
        s.mark.hidden=false;
        const a=Math.atan2(s.x-g.p.x,s.z-g.p.z)-g.angle;
        s.mark.style.transform='rotate('+a+'rad) translateY(calc(-1 * var(--ear-ring)))';
        s.mark.style.opacity=Math.min(1,(s.until-g.clock)*3.4);
      }
    }
  };
}
