// QA-only controller. It knows the map, the current destinations and danger
// positions. It can only use the ordinary look, act and step entry points.
// No debug hooks, time jumps, immunity, enemy overrides or scene mutations.
import { PLAYER, REACH, angle, clamp, distance, facing, horizontal } from '../../../sector-11/sim/tuning.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { searcher } from '../../../sector-11/sim/search.js';
import { reachable, verifySites } from '../../../sector-11/sim/placement.js';
import { doorShape, gateShape } from '../../../sector-11/sim/shapes.js';

const DIAL = 0.15;
const range = 1.6;

function stops(s, survey, full) {
  const shard = group => s.sites.find(q => q.group === group && q.type === 'shard').id;
  const upper = shard(1), books = shard(2), east = shard(3);
  const visit = (room,x,y,z) => full && { id:'visit-'+room, type:'visit', room,x,y,z };
  if (survey) return [
    'confession', shard(0), 'fountain', visit('cloister',-33,0,-4),
    'rope', upper.startsWith('belfry') && upper, visit('vespers',-14,0,-25.5),
    'letter', 'vigil', !upper.startsWith('belfry') && upper, visit('choir',0,6,21),
    visit('eastLoft',8.95,6,10), 'sleep',
    books.startsWith('reading') && books, 'bookSwitch', 'abbotKey', 'sketch',
    'cog', 'register', !east.startsWith('refectory') && east,
    visit('scriptorium',29.25,0,-24),
    books.startsWith('library') && books, 'margin', visit('east',13.5,0,1),
    east.startsWith('refectory') && east, visit('refectory',23.3,0,10),
    'winchLog', 'winch', shard(4), 'epitaph', visit('undercroft',-17,-4,1.5),
    visit('nave',0,0,-8), 'altar', 'wheel', 'beyond',
  ].filter(Boolean);
  return [shard(0), upper, books.startsWith('reading') && books, 'abbotKey', 'cog',
    !east.startsWith('refectory') && east, books.startsWith('library') && books,
    east.startsWith('refectory') && east, 'winch', shard(4), 'altar', 'wheel', 'beyond'].filter(Boolean);
}

function risk(player, hunters, nav, fee) {
  fee.fill(0);
  for (const h of hunters) {
    if (Math.abs(h.y - player.y) > 5) continue;
    nav.region(h.x, h.z, 3, 3, q => {
      const d = distance(h, q);
      if (d > 2.5 || Math.abs(h.y - q.y) > 1) return;
      const danger = d < 0.68 ? Infinity : d < 0.83 ? 8 : Math.max(0, (2.1 - d) * 4);
      fee[q.id] = Math.max(fee[q.id], danger);
    });
  }
  return q => fee[q.id] + nav.doors[q.id] * 2;
}
function obstruction(a, b, hunters) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
  const div = x*x + y*y + z*z;
  if (!div) return false;
  for (const h of hunters) {
    const u = h.x - a.x, v = h.y - a.y, w = h.z - a.z;
    const t = clamp((u*x + v*y + w*z) / div);
    if (t <= 0) continue;
    if ((u - t*x)**2 + (v - t*y)**2 + (w - t*z)**2 < (h.frozen ? 0.54 : 0.68)**2) return true;
  }
  return false;
}
function eye(p) {
  return { x: p.x, y: p.y + 1.31, z: p.z };
}
function shift(a, b) {
  return Math.atan2(b.y - a.y, horizontal(a,b));
}
export function pilot(map, sim, opts = {}) {
  const s = sim.state, p = s.player;
  let hunters = opts.recall ? [] : s.hunters;
  const aspect = opts.aspect || 16/9;
  const doorBodies = s.doors.map(d => doorShape(d));
  const gateBodies = s.gates.map(g => gateShape(g));
  const space = createSpace(map, [...doorBodies, ...gateBodies]);
  const nav = createNavigation(map, space), search = searcher(nav);
  const proof = verifySites(map);
  const trip = opts.stops || stops(s, opts.survey, opts.full);
  const fee = new Float32Array(nav.count);
  let index = 0, path = [], at = 0, next = 0, refresh = true;
  let route = null, waypoint, attention, stepHint, stuck = 0;
  let pass = 0;
  const inView = h => opts.recall || h.visible || !sim.blocked(sim.camera(aspect), eye(h));

  function update() {
    s.doors.forEach((d,i) => doorShape(d, d.angle, doorBodies[i]));
    s.gates.forEach((g,i) => gateShape(g, g.progress, gateBodies[i]));
    if (s.tick < next && !refresh) return;
    // Avoid paying for a complete A* flood every few ticks as a raised
    // final gate still leaves no path. Wait and watch the stair instead.
    const waiting = route.type === 'exit' && s.gates.some(g => g.lock === 'dial' && g.progress < 0.936);
    // A second policy heads for the grille as soon as the dial is free,
    // using only the conventional walking and aiming controls. It does
    // not shorten the mechanical cycle or edit the enemy positions.
    const approach = waiting && opts.withdraw;
    if (waiting && !approach) {
      path = [];
      at = 0;
      return;
    }
    if (route.group === 4 && s.gates.some(g => g.lock === 'lever' && g.progress < 0.92)) {
      path = [];
      at = 0;
      return;
    }
    nav.refresh(s.doors.map(d => ({
      ...d, locked: d.locked && (d.lock !== 'key' || !s.key),
    })), s.gates);
    let start = -1, shortest = 1.25;
    nav.region(p.x, p.z, 1.25, 1.25, q => {
      const d = distance(p,q);
      if (d >= shortest || nav.blocked[q.id] || obstruction(p,q,hunters)) return;
      if (!space.clear(p,q,PLAYER)) return;
      start = q.id;
      shortest = d;
    });
    if (start < 0) start = nav.cell(p, true);
    let goal = approach ? nav.cell({x:7.62,y:-4,z:-29.48}, true) : proof.approaches.get(route.id)?.id;
    let best = 2;
    if (goal === undefined || nav.blocked[goal]) {
      goal = -1;
      nav.region(route.x, route.z, 1.8, 1.8, q => {
        const d = Math.abs(horizontal(q, route)-1.15);
        if (nav.blocked[q.id] || d >= best) return;
        if (route.type === 'visit') {
          if (space.surfaces[q.floor].room !== route.room) return;
        } else if (!reachable(space, { ...q, y: q.y + PLAYER.eye }, route)) return;
        goal = q.id;
        best = d;
      });
    }
    const avoid = risk(p, hunters, nav, fee);
    path = search.path(start, goal, avoid, 1.28);
    if (!path.length) path = search.path(start, goal, q => Math.min(40, avoid(q)), 1.28);
    at = 0;
    next = s.tick + (path.length ? 24 : 6);
    refresh = false;
  }
  function decide() {
    while (index < trip.length) {
      route = typeof trip[index] === 'string' ? s.sites.find(q => trip[index] === q.id) : trip[index];
      if (!route) throw Error('Unknown destination ' + trip[index]);
      // Familiar route trials check the actual plinth from within use
      // range, at which point the interaction can be seen on screen.
      const done = route.type === 'stand' ? s.fragments.has(route.group) ||
        ((!opts.controls||opts.controls.checked.has(route.id)) &&
          horizontal(route,p) <= REACH.use - .04 && reachable(space,sim.camera(aspect),route) &&
          !s.sites.some(q=>q.id===route.id&&!q.taken)) :
        route.type === 'visit' ? s.visited.has(route.room) :
        route.taken || (route.type === 'bell' && s.bellWait > 0);
      if (!done) break;
      index++;
      refresh = true;
    }
    if (index === trip.length) return false;
    const recalled = opts.recall?.observe();
    if (recalled) hunters = recalled.targets;
    update();
    let face = null, use = null, wait = false;
    const camera = sim.camera(aspect);
    const danger = hunters.slice();
    if (recalled?.bearing) danger.push(recalled.bearing);
    danger.sort((a, b) => distance(p, a) - distance(p, b));
    const nearby = !opts.forward && danger.find(h => distance(h, p) < 12 && inView(h));
    if (nearby) face = eye(nearby);
    if (route.type !== 'visit' && route.type !== 'exit' &&
        horizontal(route,p) <= REACH.use - 0.035 && reachable(space, camera, route)) {
      use = route;
      face = route;
      wait = true;
    } else {
      checkDoors: for (let j = at; j < Math.min(at + 10, path.length); j++) {
        const q = path[j];
        if (distance(q, p) > 2.9 || !nav.doors[q.id]) continue;
        for (let i = 0; i < s.doors.length; i++) {
          const d = s.doors[i], o = doorBodies[i];
          if (Math.abs(d.target) >= 1 || Math.abs(d.y - p.y) > 1 || horizontal(o,q) > d.w / 2 + 0.45) continue;
          if (horizontal(o,p) <= REACH.use - 0.04) {
            use = d;
            face = eye(o);
            break checkDoors;
          }
        }
      }
    }
    let move;
    while (at < path.length && distance(p, path[at]) < 0.09) at++;
    if (!wait) {
      for (let j = Math.min(path.length-1,at+9); j >= at; j--) {
        const q = path[j];
        if (distance(p,q) > range || !space.clear(p,q,PLAYER) || obstruction(p,q,hunters)) continue;
        move = q;
        at = j;
        break;
      }
    }
    if (!move && !wait && s.tick >= next-18) next = s.tick + 1;
    if (!face && opts.watch && route.type === 'exit' && p.room==='seal')
      face={x:-.82,y:-2.59,z:-25};
    if (!face && move) face = eye(move);
    if (face) {
      const yaw = angle(facing(p,face) - p.yaw);
      const pitch = shift(camera,face) - p.pitch;
      const speed = opts.turn || 0.22;
      const lift = opts.controls ? speed * .73 : DIAL;
      sim.look(clamp(yaw,-speed,speed) / 0.004,-clamp(pitch,-lift,lift) / 0.002);
    }
    attention = use?.id || (nearby ? 'hunter'+nearby.id : '-');
    stepHint = path.length - at;
    const press=opts.controls?opts.controls.consider(use):use && s.focus?.id === use.id && s.focus.available;
    if (press) sim.act('use');
    if (move && !s.dashWait && !opts.noDash && stepHint > 9 &&
        (!opts.controls||opts.controls.dash(nearby))) sim.act('run');
    const inputs = { x: 0, y: 0, use: use?.type === 'dial' };
    if (move && horizontal(p, move) > 0.01) {
      const dyaw = facing(p,move) - p.yaw;
      inputs.x = Math.sin(dyaw);
      inputs.y = Math.cos(dyaw);
    }
    waypoint = move;
    const x = p.x, z = p.z;
    sim.step(inputs, aspect);
    pass += Math.hypot(x-p.x,z-p.z);
    if (p.speed > 0.03) stuck = 0;
    else stuck++;
    return true;
  }
  return {
    decide, trip,
    status: () => ({ target: route?.id, attention, left: stepHint, waypoint, pass, stuck,
      next: stuck > 100 ? path.slice(at,at+5).map(p=>[p.x,p.y,p.z]) : undefined }),
  };
}
