import { POSITIONS_BY_SIZE } from './competition.js?v=kyudo20261229';
import { printTarget } from './mato.js?v=kyudo20261229';
import { TARGETS } from './targets.js?v=kyudo20261229';
import { distanceLabel, groundMeasurements } from './sen.js?v=kyudo20261229';

export const LANDING_SECONDS = 3;

// All positions are on the inclined paper, just as in the scorebook.
// Scale out for a miss instead of pinning the marker to the edge.
function paint(canvas, type, { x, y }, prior) {
  const ctx = canvas.getContext('2d');
  const radius = TARGETS[type].radius;
  const scale = 91 / Math.max(radius, Math.hypot(x, y));
  ctx.save();
  ctx.setTransform(canvas.width / 208, 0, 0, canvas.height / 208, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = '#e7decb';
  ctx.fillRect(-104, -104, 208, 208);
  printTarget(ctx, type, radius * scale);
  // Preserve the current arrow's scale even if a previous arrow
  // missed by several metres. Never pin a clipped point to the frame.
  for (const p of prior) {
    if (p.fault || p.short || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
        Math.hypot(p.x, p.y)*scale > 95) continue;
    ctx.beginPath();
    ctx.arc(p.x * scale, -p.y * scale, 5.5, 0, 2 * Math.PI);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f9f8ec';
    ctx.fillStyle = '#145b69';
    ctx.fill();
    ctx.stroke();
  }
  ctx.translate(x * scale, -y * scale);
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, 2 * Math.PI);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#112629';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, 2 * Math.PI);
  ctx.fillStyle = '#c73820';
  ctx.fill();
  ctx.restore();
}

// Independent of the active shooter. An immediate handoff can replace the
// entire flight object in the very same simulation step that records it.
export function landingView(node, onDismiss) {
  const stage = node.closest('#stage');
  const paper = node.querySelector('canvas');
  const shooter = node.querySelector('.landing-archer');
  const gauge = node.querySelector('.landing-time');
  const label = node.querySelector('.landing-label');
  const distance = node.querySelector('.landing-distance');
  const detail = node.querySelector('.landing-offset');
  let current = null, until = 0;
  function show(event, now, id, {name='', prior=[]}={}) {
    const { shot, verdict } = event;
    if (verdict.fault) return;
    node.dataset.turn = String(id);
    shooter.textContent = shooter.title = name;
    shooter.hidden = !name;
    gauge.style.transform = 'scaleX(1)';
    const type = verdict.target;
    const scored = type === 'enteki';
    label.textContent = shot.ground ? '手前落ち' : scored ? verdict.points + '点' : verdict.hit ? '的中' : '外れ';
    // A ground contact has no paper coordinate. Its extrapolated offset
    // would falsely look like an arrow that reached the target.
    paper.hidden = shot.ground;
    if (shot.ground) {
      const { travel } = groundMeasurements(shot);
      distance.textContent = '残り ' + Math.max(0, -shot.target.z - travel).toFixed(1) + ' m';
      detail.textContent = '飛距離 ' + travel.toFixed(1) + ' m';
    } else {
      const { x, y } = shot.offset;
      paint(paper, type, shot.offset, prior);
      distance.textContent = '的心から ' + distanceLabel(shot.error, TARGETS[type].line ? 2 : 1);
      const axis = (v, plus, minus) => Math.abs(v) < .0005 ? '' : (v > 0 ? plus : minus) + (100 * Math.abs(v)).toFixed(1);
      const directions = [axis(x,'右','左'), axis(y,'上','下')].filter(Boolean);
      detail.textContent = directions.length ? directions.join('　') + ' cm' : '的心';
    }
    current = event;
    until = now + LANDING_SECONDS;
    stage.classList.add('impact-inspect');
    node.hidden = false;
  }
  function dismiss() {
    if (current) onDismiss();
    current = null;
    stage.classList.remove('impact-inspect');
    node.hidden = true;
    until = 0;
  }
  function clear() {
    dismiss();
    delete node.dataset.turn;
  }
  function tick(now) {
    // Keep the turn id after dismissal. Repeated state packets for the
    // same shot must never reopen a skipped close-up.
    if (current && now + 1e-8 >= until) dismiss();
    else if (current) gauge.style.transform = 'scaleX('+Math.min(1,(until-now)/LANDING_SECONDS).toFixed(3)+')';
    return current;
  }
  function online(room, serverTime) {
    const now = performance.now() / 1000;
    // The server publishes the verdict at release. Never use the current
    // camera, the opponent's flight, or the start of the next turn as a cue.
    const last = room.lasts?.[room.seat];
    if (!room.spectator && last && last.turn.controller === room.id &&
        String(last.turn.id) !== node.dataset.turn && !last.verdict.fault) {
      const age = serverTime - (last.at + 1000 * last.shot.contactTime);
      if (age >= 0 && age < LANDING_SECONDS * 1000) {
        const {seat,lane,kind,no,arrow,slot} = last.turn;
        const roster = room.players[seat].roster;
        const field = kind==='enkin' ? [] : roster.filter(p=>TARGETS[last.turn.target].range===60 || p.gender===last.turn.gender);
        const place = field.length>1 ? POSITIONS_BY_SIZE[field.length]?.[slot] : '';
        const name = [place,roster[lane]?.name].filter(Boolean).join('　');
        const matches = r => r.kind===kind && r.no===no;
        const round = matches(room.round) ? room.round : room.history.find(matches);
        const points = round?.impacts?.[seat]?.[lane] || [];
        const prior = points.slice(arrow-1-(arrow-1)%4,arrow-1).map(([x,y])=>({x,y}));
        show(last, now, last.turn.id, {name, prior});
      }
    }
    return tick(now);
  }
  return { show, tick, online, dismiss, clear, get current() { return current; } };
}
