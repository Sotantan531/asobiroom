// Only station numbers, answer counts and grades are needed in the room.
// The build checks every entry against the reviewed dictionary. Changing its
// ordering requires a new format before any v1 itinerary can be replayed.
const rows=[
  'days.1.7 music.1.7 rainbow.1.7 senses.1.5 zodiac.1.12 planets.1.8 months.1.12 direction.1.8 tasting.1.5 salute.1.5',
  'kanto.1.7 pref.1.47 tohoku.1.6 kyushu.1.7 chugoku.1.5 kinki.2.6 prefmountain.2.6 cities.3.20 landlocked.2.8 neighbor.3.8',
  'base.1.9 npb.2.12 gym.2.6 basket.2.5 rings.1.5 sumo.2.5 decathlon.3.10 judo.3.7 dartboard.2.5 bowling.1.7',
  'northbound.2.7 tokaido.2.8 nozomi.2.11 fuji.2.5 tokyo.2.23 region.2.8 gokaido.2.5 eras.1.5 age.2.16 bakufu.3.15',
  'alphabet.1.26 week.1.7 monthsEn.1.12 wh.2.6 vowels.1.5 kanasu.1.10 parts.3.10 conjugate.3.6 romans.2.7 greek.2.24',
  'un5.2.5 sevencontinents.2.7 nordic.2.5 flags.2.5 lakes.3.5 italy.3.6 australia.3.6 southamerica.2.12 continents.2.6 g7.2.7',
  'yaochu.2.7 chesspiece.1.6 shogipiece.1.8 poker.2.9 pool.2.7 scales.2.7 voices.2.6 starsigns.2.12 buddies.2.8 shichifuku.3.7',
  'wuxing.2.5 wakafu.3.12 stems.3.10 setsu.2.5 rokuyo.2.6 seasons.3.24 grains.2.7 autumn.3.7 organs.1.5 insects.2.6',
  'primes.3.10 dice.1.11 fibonacci.2.11 divisors.2.12 square.1.10 two.2.11 solids.2.5 magnitude.2.10 metabolic.1.5 weather.2.10',
  'halogen.3.6 elements.3.20 noble.2.7 oneletters.3.14 rocks.3.6 oceans.2.5 atmosphere.3.5 dwarfs.3.5 winter.2.6 si.3.7'
];
export const stops=rows.flatMap((row,line)=>row.split(' ').map((token,platform)=>{
  const [id,tier,count]=token.split('.');
  return {id,tier:+tier,count:+count,line,platform};
}));
export const crew='rail-crew',duel='rail-race',league='rail-cup',daily='rail-today';
export const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export const dateKey=(ms=Date.now())=>new Date(ms+32400000).toISOString().slice(0,10);
export const dateSeed=(kind,ms)=>+dateKey(ms).slice(0,kind===league?7:10).replaceAll('-','');
export function random(seed){
  let n=seed|0;
  return limit=>{
    n=(Math.imul(n,1664525)+1013904223)|0;
    return Math.floor(((n>>>0)/4294967296)*limit);
  };
}
export function make(mode,seed,ids=null){
  if(!int(seed,1,2147483647))throw RangeError('seed');
  if(['rail-local','rail-link','rail-stop','rail-school'].includes(mode)){
    if(!Array.isArray(ids)||!int(ids.length,1,3)||!ids.every(i=>int(i,0,99))||new Set(ids).size!==ids.length)
      throw RangeError('path');
    if((mode==='rail-local'&&ids.length!==3)||(mode==='rail-stop'&&ids.length!==1))throw RangeError('length');
  }else{
    if(![crew,duel,league,daily].includes(mode))throw RangeError('mode');
    const r=random(seed^0x7d12f5b);
    ids=[];
    for(const tier of [1,2,3]){
      const pool=stops.map((v,i)=>v.tier===tier?i:-1).filter(i=>i>=0&&!ids.some(n=>stops[n].line===stops[i].line));
      ids.push(pool[r(pool.length)]);
    }
  }
  return {mode,seed,ids:[...ids],timed:[daily,duel,league].includes(mode)};
}
export const depart=spec=>({spec,n:0,points:0,tickets:[],history:[],used:[],done:false});
export function target(s){
  const count=stops[s.spec.ids[Math.floor(s.n/5)]].count;
  const available=Array.from({length:count},(_,i)=>i).filter(i=>!s.used.includes(i));
  const r=random((s.spec.seed+Math.imul(s.n+1,123119))|0);
  return available[r(available.length)];
}
// A carriage can be filled by a recalled word, an assembled ticket,
// a conductor's answer or an expired clock. There are no free-text fields.
export function step(s,m){
  if(s.done||!m||Object.keys(m).sort().join(',')!=='a,k,n'||m.n!==s.n||!int(m.k,0,3))return null;
  const {n,a,k}=m;
  const station=Math.floor(n/5),q=s.spec.ids[station];
  if(k===3){
    if(!s.spec.timed||a!==-1)return null;
  }else if(!int(a,0,stops[q].count-1)||s.used.includes(a)||(k!==0&&a!==target(s)))return null;
  if(n%5&&s.history.at(-1).k===3&&k!==3)return null;
  const value=[100,60,0,0][k];
  const history=s.history.concat({a,k,n});
  let tickets=s.tickets,used=s.used.concat(a);
  if((n+1)%5===0){
    const answers=history.slice(-5);
    const rights=answers.filter(x=>x.k<=1).length,first=answers.filter(x=>x.k===0).length;
    const stars=rights<5?0:first===5?3:first>=3?2:1;
    const bonus=stars===3?100:0;
    tickets=tickets.concat({q,rights,first,stars,bonus,answers});
    used=[];
  }
  const points=s.points+value+(n%5===4?tickets.at(-1).bonus:0);
  return {spec:s.spec,n:n+1,history,tickets,used,points,done:n+1===s.spec.ids.length*5};
}
export const record=s=>({v:1,m:s.spec.mode,seed:s.spec.seed,turns:s.history.map(({a,k})=>[a,k])});
export function replay(spec,moves){
  if(!Array.isArray(moves)||moves.length>spec.ids.length*5)return null;
  let s=depart(spec);
  for(const entry of moves){
    if(!Array.isArray(entry)||entry.length!==2)return null;
    s=step(s,{a:entry[0],k:entry[1],n:s.n});
    if(!s)return null;
  }
  return s;
}
export function check(spec,data,score){
  if(data?.v!==1||data.m!==spec.mode||data.seed!==spec.seed||
    Object.keys(data).sort().join(',')!=='m,seed,turns,v')return false;
  const s=replay(spec,data.turns);
  return Boolean(s?.done&&s.points===score);
}
