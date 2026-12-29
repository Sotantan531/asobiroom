import {doorShape} from '../sim/shapes.js';

// Numbered from the catacombs upward. Choir and nave are a single room
// visually but separate walking levels. A stair belongs to both leaves.
export const story = y => y < -1.75 ? 0 : y > 3 ? 2 : 1;
export const pageNames = ['地下','1階','2階'];
export const initialView = () => ({x:-1,z:-1.5,zoom:1});
export const titles = [
  [
    ['cellar',28.4,21.6,'倉庫'], ['works',16.4,10.2,'歯車室'],
    ['ossuary',1.25,19.5,'納骨堂'], ['chapel',11.85,-4,'礼拝堂'],
    ['undercroft',-20,1.8,'地下回廊'], ['seal',0,-30.5,'封印室'],
    ['escape',21.86,-30.1,'脱出通路'],
  ],[
    ['nave',0,4,'大聖堂'], ['altar',0,-20,'主祭壇'],
    ['entry',0,25,'前室'], ['apse',-.45,-26.5,'周歩廊'],
    ['procession',-14,4,'彫像回廊',1], ['court',-24,7.5,'中庭'],
    ['cloister',-33.5,-7,'西回廊',1], ['vespers',-14,-20.4,'晩祷'],
    ['tower',-26.85,-25,'鐘楼下'], ['confession',-26,26,'告解室'],
    ['east',13.5,6,'東回廊',1], ['library',25.72,-4,'図書室'],
    ['archive',20.32,-24,'禁書庫'], ['scriptorium',29.25,-24,'写字室'],
    ['refectory',21.1,15.3,'食堂'], ['kitchen',30.17,10.27,'厨房'],
  ],[
    ['westLoft',-8.93,-1,'西高廊',1], ['eastLoft',8.9,5,'東高廊',1],
    ['choir',0,21.3,'聖歌隊席'], ['belfry',-25.6,-25.7,'鐘楼'],
    ['reading',27.1,4.95,'閲覧回廊'], ['abbot',25.21,-24.3,'院長室'],
    ['cells',24.8,16,'居住区'],
  ]
];
export function survey(map) {
  const begun=new Set();
  const floors=[[],[],[]], rooms=[new Set(),new Set(),new Set()];
  for(const f of map.floors){
    const n=story(f.y);
    floors[n].push(f);
    rooms[n].add(f.room);
  }
  // A sight portal can be thirty metres wide across a void, or lead
  // through iron bars. Only mark fixed archways and genuinely missing
  // sections of the court parapet. Stairs carry their own symbols.
  const portals=[[],[],[]];
  for(const q of map.portals){
    if(q.type!=='arc'&&!q.gardenStep&&!q.walkThrough)continue;
    const {x,z,w,rot}=q,n=story(q.y);
    const side=d=>floors[n].find(f=>Math.abs(f.x-x-d*Math.sin(rot))<f.w/2&&
      Math.abs(f.z-z-d*Math.cos(rot))<f.d/2)?.room;
    const a=side(-.48),b=side(.48);
    if(a&&b)portals[n].push({x,z,w,rot,a,b});
  }
  const trail=[],unfinished=new Map();
  // Remember only a latch the player tried in person. The map does not
  // read other doors, what opened them, or coordinates of missing keys.
  function note(kind,data){
    if(!state||state.level==='hard'||state.level==='nightmare')return;
    if(kind==='unlock'||kind==='lever')unfinished.delete(data.id);
    if(kind!=='locked'||!['key','gear'].includes(data.needs))return;
    const {id,needs}=data;
    // The plan records the hinge. Mark the centre of the closed leaf.
    const d=needs==='key'&&map.doors.find(q=>q.id===id&&q.lock==='key');
    const {x,y,z}=d?doorShape(d,0):data;
    unfinished.set(id,{x,z,n:story(y),needs});
  }
  // Recorded on simulation ticks as well as display updates. Bound the
  // deviation from the true curve to keep a sharp turn around a column
  // even when many simulation ticks share a single video frame.
  const recent=new Float64Array(64);
  let state,previous,roomAt,count=0;
  function mark(x,z,n){
    previous={x,z,n};
    if(trail.length>=84)trail.shift();
    trail.push(previous);
    count=0;
  }
  function clear() {
    begun.clear();unfinished.clear();
    trail.length=0;
    count=0;
    previous=roomAt=null;
    state=null;
  }
  function trace(s) {
    if(s!==state){
      clear();
      state=s;
    }
    const {x,y,z,room}=s.player,n=story(y);
    if(!previous||previous.n!==n||room!==roomAt){
      begun.add(n+'/'+room);
      roomAt=room;
    }
    if(!previous||previous.n!==n)return mark(x,z,n);
    const x0=count?recent[count-2]:previous.x,z0=count?recent[count-1]:previous.z;
    if((x-x0)**2+(z-z0)**2<.018**2)return;
    const dx=x-previous.x,dz=z-previous.z,d2=dx*dx+dz*dz;
    let split=count===recent.length;
    for(let i=0;i<count&&!split;i+=2){
      const a=recent[i]-previous.x,b=recent[i+1]-previous.z;
      const t=d2?Math.max(0,Math.min(1,(a*dx+b*dz)/d2)):0;
      split=(a-dx*t)**2+(b-dz*t)**2>.055**2;
    }
    if(split)mark(x0,z0,n);
    if((x-previous.x)**2+(z-previous.z)**2>.6**2)return mark(x,z,n);
    recent[count++]=x;recent[count++]=z;
  }
  function leaf(n) {
    const s=state;
    const seen=new Set([...rooms[n]].filter(id=>begun.has(n+'/'+id)||
      (id!=='entry'&&s.visited.has(id))));
    const easy=s.level==='easy', difficult=s.level==='hard'||s.level==='nightmare';
    const hidden=id=>(id==='escape'&&!s.escape)||(id==='seal'&&!s.altar);
    // A faint foundation recalls the building plan on EASY and NORMAL.
    // The hidden stair and the final corridor aren't in any initial map.
    const known=id=>!hidden(id)&&(seen.has(id)||!difficult);
    const marked=id=>known(id)&&(seen.has(id)||easy);
    const floor=floors[n].filter(f=>known(f.room));
    if(n===1&&known('altar')&&!s.altar){
      const stair=map.ramps.find(f=>f.room==='seal');
      const altar=map.rooms.find(q=>q.id==='altar');
      const gap=stair.z2-altar.z1;
      floor.push({room:'altar',x:stair.x2,z:altar.z1+gap/2,w:stair.w,d:gap});
    }
    const contains=(x,z,withEdge=0)=>floor.some(f=>Math.abs(f.x-x)<=f.w/2+withEdge&&Math.abs(f.z-z)<=f.d/2+withEdge);
    function flight(f){
      if(story(f.y1)!==n&&story(f.y2)!==n)return false;
      if(f.room==='seal'&&!s.altar)return false;
      // Stairs that cross a floor boundary become visible on both levels
      // when a player finds either landing.
      if(difficult&&!s.visited.has(f.room)){
        return contains(f.x1??f.x,f.z1??f.z,.4)||contains(f.x2??f.x,f.z2??f.z,.4);
      }
      return true;
    }
    const steps=map.ramps.filter(flight);
    const coils=map.spirals.filter(flight);
    const walls=map.walls.filter(w=>{
      const y=[-2.91,1.15,7.12][n];
      return y>=w.y&&y<w.top;
    });
    const locks=[...unfinished.values()].filter(q=>q.n===n&&contains(q.x,q.z,.5))
      .map(q=>({...q,ready:!!s[q.needs]}));
    // Reveal the stone jambs of a room on the same terms as its furniture.
    // In the harder modes the opposite surface must also have been seen.
    const passages=portals[n].filter(({a,b})=>known(a)&&known(b)&&(marked(a)||marked(b)));
    const names=titles[n].filter(([id])=>marked(id));
    return {n,seen,known,marked,contains,walls,floor,steps,coils,names,locks,passages,
      archiveOpen:s.sites.some(q=>q.id==='bookSwitch'&&q.taken),
      level:s.level,room:s.player.room,altar:s.altar,escape:s.escape,lever:s.lever};
  }
  return {trace,leaf,trail,clear,note};
}

// The route indication is at the scale of a wing, never a hidden object's
// coordinate. Remaining wings are tied to the actual five pieces in a run.
export function clue(s){
  if(s.level==='nightmare'||s.level==='hard')return '';
  if(s.escape)return '封印室の東へ。合流したら南へ。';
  if(s.altar)return '祭壇の裏から地下へ。石盤は長押しでも回せる。';
  if(s.found===5)return '大聖堂の北端に主祭壇がある。';
  if(s.level==='easy'&&s.lever)return s.hint;
  const names=['西棟','高廊・鐘楼','図書室','東棟','地下'];
  const areas=names.filter((_,i)=>!s.fragments.has(i));
  const quest=!s.key?'2階の院長室で鍵を探す':!s.gear?'1階の禁書庫で歯車を探す':!s.lever?'地下の歯車室で格子を開く':'';
  return [quest,'欠片　'+areas.join('、')].filter(Boolean).join('\n');
}

// A loss can teach a counter-move. The chart only needs the player's
// landing, route, actions and progress. No hidden threat data is requested.
export function reflection(s){
  if(s.level==='hard'||s.level==='nightmare')return '捕まるまでの足跡';
  const {room,material}=s.player;
  if(s.touched)return '石像から一歩離れ、横をすり抜けよう。';
  if(s.escape){
    if(room==='seal')return '石盤を回したら、階段を見たまま東の格子へ。';
    return '逃げ道は一つではない。分岐を覚えておこう。';
  }
  if(room==='seal')return '石盤は長押しで三度回せる。先に退路を確かめよう。';
  if(room==='procession')return '台座から離れ、柱の間を抜けて中庭へ。';
  if(s.time<60&&!s.found)return '石像を見たまま、横や後ろへ逃げよう。';
  if(room==='reading'&&s.visited.has('abbot'))return '院長室から東高廊へも抜けられる。';
  if(room==='tower'||room==='belfry')
    return s.bellWait>0?'鐘の余韻が残るうちに、塔から離れよう。':'鐘を鳴らすと、一体が音を追う。';
  if(material==='stairs')return '階段では、踊り場の先と背後を交互に見よう。';
  if(room==='library'||room==='reading')return '本棚の角を大きく回り、次の通路を見渡そう。';
  if(room==='ossuary')return '石棺を回って距離を取り、別の階段へ。';
  if(room==='chapel')return '地下礼拝堂には、納骨堂へ戻る階段が二つある。';
  if(room==='nave'||room==='altar')return '柱で石像が隠れる前に、距離を取ろう。';
  if(s.level==='easy')return '走ると足音が遠くまで響く。';
  return '石像も扉を開ける。次の曲がり角を探そう。';
}
