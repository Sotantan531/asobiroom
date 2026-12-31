import { issueRolls, verifyRolls } from './yacht-replay.mjs';

const YACHT = 'yacht-solo-v1';
// Unversioned starts are from pre-update tabs. Version 2 was DEV-only.
const yachtTables = { 3: () => import('./yacht-faces-v3.mjs') };
const BOARDS=new Set([YACHT,'impact-normal-v1','impact-hard-v1','bowling-standard-v1']);

// Keep scoring independent from the required POST replay check. See
// test-yacht-ranks.mjs for parity with every hand in the game's TS rules.
function yachtRecord({ mode, hands, score }) {
  if (mode !== 'solo' || !Array.isArray(hands) || hands.length !== 12) throw Error('rules');
  const card = [];
  let upper = 0, lower = 0;
  for (const turn of hands) {
    if (!Array.isArray(turn) || turn.length !== 2) throw Error('turn');
    const [role, dice] = turn;
    if (!Number.isInteger(role) || role < 0 || role > 11 || card[role] !== undefined) throw Error('role');
    if (!Array.isArray(dice) || dice.length !== 5) throw Error('dice');
    const counts = [0, 0, 0, 0, 0, 0];
    let sum = 0;
    for (const value of dice) {
      if (!Number.isInteger(value) || value < 1 || value > 6) throw Error('face');
      counts[value - 1]++;
      sum += value;
    }
    const match = Math.max(...counts);
    const straight = counts.map(n => n ? '1' : '0').join('');
    card[role] = [
      ...counts.map((n, i) => n * (i + 1)),
      sum,
      match >= 4 ? sum : 0,
      match === 5 || (match === 3 && counts.includes(2)) ? sum : 0,
      straight.includes('1111') ? 15 : 0,
      straight.includes('11111') ? 30 : 0,
      match === 5 ? 50 : 0,
    ][role];
    if (role < 6) upper += card[role];
    else lower += card[role];
  }
  const total = upper + (upper >= 63 ? 35 : 0) + lower;
  if (score !== total) throw Error('score');
  return { score: total, hrs: 0, maxDistance: 0 };
}

export function bowlingTotal(frames){if(!Array.isArray(frames)||frames.length!==10)throw Error('frames');let score=0;const flat=frames.flat();let at=0;for(let i=0;i<10;i++){const f=frames[i];if(!Array.isArray(f)||f.some(n=>!Number.isInteger(n)||n<0||n>10))throw Error('pins');if(i<9){if(f[0]===10){if(f.length!==1)throw Error('strike');score+=10+flat[at+1]+flat[at+2];at++;}else{if(f.length!==2||f[0]+f[1]>10)throw Error('frame');score+=f[0]+f[1]+(f[0]+f[1]===10?flat[at+2]:0);at+=2;}}else{if(f.length<2||f.length>3||f[0]!==10&&f[0]+f[1]>10||f.length!==((f[0]===10||f[0]+f[1]===10)?3:2)||f[0]===10&&f[1]!==10&&f[1]+f[2]>10)throw Error('tenth');score+=f.reduce((a,b)=>a+b,0);}}if(!Number.isInteger(score)||score>300)throw Error('score');return score;}
export function validateSports(d){if(!d||!BOARDS.has(d.board))throw Error('board');if(d.board===YACHT)return yachtRecord(d);if(d.board==='bowling-standard-v1'){if(d.mode!=='ranked'||d.weight!==13||d.oil!=='house'||d.assist!==false||d.bumpers!==false)throw Error('rules');const score=bowlingTotal(d.frames);if(d.score!==score)throw Error('score');return {score,hrs:0,maxDistance:0};}
 const rank=d.board==='impact-hard-v1'?'E':'S';if(d.meet!==rank||d.power!==rank||d.mode!==(rank==='E'?'hard':'normal')||!Array.isArray(d.shots)||d.shots.length!==10)throw Error('rules');const counts={normal:0,silver:0,gold:0,diamond:0},multipliers={normal:1,silver:2,gold:3,diamond:4};let score=0,combo=0,hrs=0,maxDistance=0;
 for(const s of d.shots){if(!s||!Object.hasOwn(counts,s.rarity)||!Number.isFinite(s.distance)||s.distance<0||s.distance>270||!Number.isInteger(s.bases)||s.bases<0||s.bases>4)throw Error('shot');counts[s.rarity]++;if(!s.bases){combo=0;continue;}combo++;if(s.bases===4)hrs++;maxDistance=Math.max(maxDistance,s.distance);const bonus=s.bases===4?(s.distance>=130?500:300):s.bases*50;score+=(Math.round(s.distance)+bonus+combo*30)*multipliers[s.rarity];}
 if(counts.normal!==5||counts.silver!==3||counts.gold!==1||counts.diamond!==1||score!==d.score||d.hrs!==hrs||Math.round(maxDistance)!==Math.round(d.maxDistance))throw Error('score');return {score,hrs,maxDistance:Math.round(maxDistance)};
}
export async function sportsRanks(request,env,url,helpers){const {json,payload,idOK,nameOK,visibleName,normalizeName,ensureIdentity}=helpers,board=url.searchParams.get('board');if(request.method==='GET'){if(!BOARDS.has(board))return json({error:'board'},400);const {results}=await env.DB.prepare(`SELECT COALESCE(p.name,s.name) name,s.score,s.hrs,s.max_distance AS maxDistance,s.created,COALESCE(p.role,'player') role FROM sports_bests s LEFT JOIN player_profiles p ON p.player_id=s.player_id WHERE s.board=? ORDER BY s.score DESC,s.hrs DESC,s.max_distance DESC,s.created,s.player_id LIMIT 20`).bind(board).all();return json(results.map(r=>({...r,name:visibleName(r.name)})));}if(request.method!=='POST')return json({error:'method'},405);const d=await payload(request);if(!d||!idOK(d.id)||!idOK(d.playerId)||!nameOK(d.name)||d.publish!==true)return json({error:'input'},400);
 // Yacht launched after authenticated profiles. Do not allow the historical
 // anonymous fallback, or create a profile for a malformed result.
 const yacht = d.board === YACHT;
 if (yacht && (typeof d.sessionToken !== 'string' || !/^[a-f0-9]{64}$/.test(d.sessionToken)))
   return json({error:'input'},400);
 const start = yacht && d.action === 'start';
 if (yacht && (!env.YACHT_ROLL_KEY || env.YACHT_ROLL_KEY.length < 32))
   return json({error:'ranking_unavailable'},503);
 let record;
 try {
   if (start) {
     if (d.mode !== 'solo' || 'score' in d || 'hands' in d || 'proof' in d) throw Error('start');
     if (d.physics !== undefined && d.physics !== 3) throw Error('physics');
   } else {
     record = validateSports(d);
     if (yacht) await verifyRolls(env.YACHT_ROLL_KEY,d.playerId,d,yachtTables);
   }
 } catch { return json({error:'invalid_result'},400); }
 const identity = await ensureIdentity(env,d.playerId,d.sessionToken,d.name,nameOK,!yacht);
 if (start) return json(await issueRolls(env.YACHT_ROLL_KEY,d.playerId,d.id,d.physics));
 d.playerId = identity.player_id;
 d.name = identity.name;
 const old = await env.DB.prepare('SELECT player_id,board FROM sports_attempts WHERE id=?').bind(d.id).first();
 if (old) {
   if (yacht && (old.player_id !== d.playerId || old.board !== d.board))
     return json({error:'event_conflict'},409);
   return json({saved:true,duplicate:true});
 }
 const now=Date.now(),rate=await env.DB.prepare('SELECT COUNT(*) AS n FROM sports_attempts WHERE player_id=? AND created>?').bind(d.playerId,now-86400000).first();if((rate?.n||0)>=100)return json({error:'daily_limit'},429);const data=JSON.stringify({board:d.board,playerId:d.playerId,...record,name:normalizeName(d.name)});
 await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO sports_attempts(id,player_id,board,data_json,created) VALUES(?,?,?,?,?)').bind(d.id,d.playerId,d.board,data,now),env.DB.prepare(`INSERT INTO sports_bests(board,player_id,name,score,hrs,max_distance,created) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM sports_attempts WHERE id=? AND data_json=?) ON CONFLICT(board,player_id) DO UPDATE SET name=excluded.name,score=excluded.score,hrs=excluded.hrs,max_distance=excluded.max_distance,created=excluded.created WHERE excluded.score>sports_bests.score OR (excluded.score=sports_bests.score AND excluded.hrs>sports_bests.hrs) OR (excluded.score=sports_bests.score AND excluded.hrs=sports_bests.hrs AND excluded.max_distance>sports_bests.max_distance)`).bind(d.board,d.playerId,normalizeName(d.name),record.score,record.hrs,record.maxDistance,now,d.id,data)]);return json({saved:true});}
