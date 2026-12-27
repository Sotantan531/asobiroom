// Metres, +x east, -z north. The room mesh, collision checks, sound
// occlusion, floor-plan and navigation graph all originate here.
export const plan = [
  '#############',
  '#.....#.....#',
  '#.###.#.###.#',
  '#...#...#...#',
  '###.#.#.#.###',
  '#.....#.....#',
  '#.###...###.#',
  '#...#...#...#',
  '#.#.##.##.#.#',
  '#...........#',
  '#############',
];
export const pitch = 3.3;
export const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const cell = (x,z) => ({x:x*pitch,z:z*pitch});
export const open = (c,r) => plan[r]?.[c] === '.';
export const walkable = (x,z) => open(Math.round(x/pitch),Math.round(z/pitch));
export const label = ({x,z}) => String.fromCharCode(64+Math.round(x/pitch))+Math.round(z/pitch);
export const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
export const start = cell(6,9);
export const states = [
  ['field','標準','ヒューズの位置は毎回変化。監視員は足音と光に反応する。'],
  ['red','深夜','鋭い聴覚と長い追跡。手持ちの硬貨は２枚。'],
  ['time','タイムアタック','全員同じ配置と巡回順。脱出までの時間をこの端末に記録。'],
  ['tour','下見','監視員なし。道順と操作を練習できる。記録と事件簿は更新しない。'],
];
export const pads = [[1,1,'北西'],[11,1,'北東'],[1,9,'南西'],[11,9,'南東']].map(([x,z,name]) => ({...cell(x,z),name}));
export const sigils = ['波','月','目','羽'];
const key = (c,r) => r*plan[0].length+c;
const graph = new Map();
for (let r=1;r<plan.length;r++) for (let c=1;c<plan[0].length;c++) if (open(c,r)) {
  const links = dirs.filter(([x,z])=>open(c+x,r+z)).map(([x,z])=>key(c+x,r+z));
  graph.set(key(c,r),{...cell(c,r),links});
}
export const nodes = [...graph.values()];
const nearest = p => key(Math.round(p.x/pitch),Math.round(p.z/pitch));
export function route(start,end) {
  const a = nearest(start), b = nearest(end);
  if (!graph.has(a) || !graph.has(b)) return [];
  const seen = new Map([[a,null]]), queue=[a];
  for (let i=0;i<queue.length && !seen.has(b);i++) {
    const id = queue[i];
    for (const next of graph.get(id).links) if (!seen.has(next)) {
      seen.set(next,id);
      queue.push(next);
    }
  }
  if (!seen.has(b)) return [];
  const path = [end];
  for (let id=b;id!=null;id=seen.get(id)) path.push(graph.get(id));
  return path.reverse();
}
export function createPlant(random) {
  const objects = [];
  function place(kind,c,r,side,extras) {
    // Centreline remains unobstructed. Cabinets are recessed into the wall.
    if (side == null) side = dirs.findIndex(([x,z])=>!open(c+x,r+z));
    if (side<0 || open(c+dirs[side][0],r+dirs[side][1])) throw Error('Wall missing at '+kind);
    const [dx,dz] = dirs[side], p=cell(c,r);
    objects.push({kind,...p,x:p.x+dx*1.35,z:p.z+dz*1.35,side,...extras});
  }
  const choose = arr => arr[Math.floor(random()*arr.length)];
  place('exit',1,5,3);
  place('panel',6,3,0);
  place('valve',11,9,1);
  place('log',1,9,3);
  place('tape',11,1,0);
  for (const [c,r,side] of [[3,3,1],[9,3,3],[3,7,1],[9,7,3],[5,6,3],[7,6,1]])
    place('locker',c,r,side,{visits:0});
  for (const [tag,positions] of [
    ['A',[[3,1,0],[1,3,3],[5,1,0]]], ['B',[[9,1,0],[11,3,1],[7,1,0]]]
  ]) place('fuse',...choose(positions),{tag,code:Math.floor(random()*4)});
  const doors = [[3,4.5],[9,4.5],[6,7.5]].map(([x,z])=>({
    ...cell(x,z),kind:'door',aperture:.115,until:0,
  }));
  return {objects,doors};
}
export function crosses(d,a,b,radius=0) {
  if ((a.z-d.z)*(b.z-d.z)>0) return false;
  const u=(d.z-a.z)/(b.z-a.z||1e-9);
  const x=Math.abs(a.x+(b.x-a.x)*u-d.x);
  return x < pitch*.51 && x+radius > d.aperture;
}
export function line(world,a,b,r=0,ignoreDoors=false) {
  if (!ignoreDoors && world.doors.some(d=>crosses(d,a,b,r))) return false;
  const n=Math.ceil(gap(a,b)/.14);
  for (let i=1;i<n;i++) {
    const u=i/n, x=a.x+u*(b.x-a.x), z=a.z+u*(b.z-a.z);
    if (!walkable(x,z)) return false;
    if (r && (!walkable(x-r,z-r)||!walkable(x-r,z+r)||!walkable(x+r,z-r)||!walkable(x+r,z+r))) return false;
  }
  return true;
}
export function fits(world,x,z,r=.28) {
  if (!walkable(x-r,z-r)||!walkable(x-r,z+r)||!walkable(x+r,z-r)||!walkable(x+r,z+r)) return false;
  for (const d of world.doors) {
    const xGap=Math.abs(x-d.x);
    if(Math.abs(z-d.z)<r+.12 && xGap<pitch*.51 && xGap+r>d.aperture) return false;
  }
  for (const o of world.objects) {
    const dx=Math.abs(x-o.x),dz=Math.abs(z-o.z);
    if ((o.side%2?dz:dx)<r+.48 && (o.side%2?dx:dz)<r+.25) return false;
  }
  return true;
}
export function heading(a,b) { return Math.atan2(b.x-a.x,a.z-b.z); }
export function arc(a,b) { return Math.atan2(Math.sin(a-b),Math.cos(a-b)); }
export function move(world,p,dx,dz,r) {
  const x=p.x,z=p.z;
  if(fits(world,x+dx,z,r)) p.x+=dx;
  if(fits(world,p.x,z+dz,r)) p.z+=dz;
  return Math.hypot(p.x-x,p.z-z);
}
