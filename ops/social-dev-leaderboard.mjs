// A private DEV leaderboard for voluntary participants. The only source of
// points is a newly synced, validated play event. No direct score submissions.
import { authenticateIdentity, decorateAvatar } from './player-identity.mjs';
import { visibleName } from './friends-worker.mjs';
const games = new Set([
  'otoshidama-gacha','new-year-jump','gravity-crash','shogi','reversi','hanger-toss',
  'choice-ten','kyudo','sector-02','gunman','homerun-impact','zero-dive','darts',
  'dobon-quiz','sector-09','billiards','bowling','crystal-pop'
]);
const DAY=86400000, JST=9*3600000;
const date=t=>new Date(t).toISOString().slice(0,10);
function periods(now) {
  const shifted=now+JST;
  const d=new Date(shifted);
  const day=date(shifted);
  const week=date(shifted-((d.getUTCDay()+6)%7)*DAY);
  const month=day.slice(0,7);
  const last=date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-1,1)).slice(0,7);
  return {day,week,month,last,all:'all',start:Date.parse(day+'T00:00:00+09:00')};
}

function enroll(sql,owner,now) {
  // Turn on participation at the current private progress watermark. Joining
  // twice cannot reset limits. Rejoining cannot count progress while private.
  sql.exec(`INSERT INTO social_rank_members(owner,active,since,xp,starts,clears,seen,rules)
    SELECT player_id,1,?,coalesce(json_extract(profile_json,'$.xp'),0),
      coalesce(json_extract(profile_json,'$.starts'),0),coalesce(json_extract(profile_json,'$.clears'),0),?,'{}'
    FROM player_sessions WHERE player_id=?
    ON CONFLICT(owner) DO UPDATE SET active=1,since=excluded.since,xp=excluded.xp,
      starts=excluded.starts,clears=excluded.clears,seen=excluded.seen
    WHERE active=0`,now,now,owner);
}

export function observeProgress(storage,owner,progress,now=Date.now()) {
  const sql=storage.sql;
  const member=sql.exec('SELECT * FROM social_rank_members WHERE owner=? AND active=1',owner).toArray()[0];
  if (!member) return;
  if (progress.starts<=member.starts && progress.clears<=member.clears) {
    // Unrelated rewards (e.g. claims) cannot subsidize a later event.
    if (progress.xp>member.xp)
      sql.exec('UPDATE social_rank_members SET xp=? WHERE owner=?',progress.xp,owner);
    return;
  }
  const p=periods(now);
  const rules=JSON.parse(member.rules);
  if (rules.day!==p.day) {
    rules.day=p.day;
    rules.count=0;
    rules.byGame={};
  }
  rules.pending??={};
  let budget=progress.xp-member.xp, starts=progress.starts-member.starts, clears=progress.clears-member.clears;
  let points=0, high=member.seen;
  for (const event of progress.recent) {
    const {game,action,time}=event;
    if (!Number.isSafeInteger(time) || time<=high || time>now+5000 || time<now-DAY || !games.has(game)) continue;
    high=time;
    if (rules.count>=300 || rules.byGame[game]>=60 || time-(rules[action]||0)<3000) continue;
    const opening=action==='start', award=opening?10:25;
    if (budget<award) continue;
    if (opening) {
      if (starts<=0) continue;
      starts--;
      rules.pending[game]=time;
    } else {
      const started=rules.pending[game];
      if (action!=='clear' || clears<=0 || !started || started<=member.since || time-started>DAY) continue;
      clears--;
      delete rules.pending[game];
    }
    rules[action]=time;
    rules.count++;
    rules.byGame[game]=(rules.byGame[game]||0)+1;
    points+=award;
    budget-=award;
  }
  storage.transactionSync(()=>{
    sql.exec(`UPDATE social_rank_members SET xp=max(xp,?),starts=max(starts,?),clears=max(clears,?),
      seen=?,rules=? WHERE owner=?`,progress.xp,progress.starts,progress.clears,high,JSON.stringify(rules),owner);
    if (!points) return;
    for (const [slot,season] of [['all',p.all],['week',p.week],['month'+(Number(p.month.slice(-2))%2),p.month]]) {
      sql.exec(`INSERT INTO social_rank_scores(owner,slot,season,xp,day,daily)
        VALUES (?,?,?,?,?,?)
        ON CONFLICT(owner,slot) DO UPDATE SET
          xp=CASE WHEN season=excluded.season THEN xp+excluded.xp ELSE excluded.xp END,
          best=CASE WHEN season=excluded.season THEN best END,
          best_friends=CASE WHEN season=excluded.season THEN best_friends END,
          daily=CASE WHEN day=excluded.day THEN daily+excluded.daily ELSE excluded.daily END,
          day=excluded.day,season=excluded.season`,owner,slot,season,points,p.day,points);
    }
  });
}

function readBoard(sql,owner,period,friends,p) {
  const member=sql.exec('SELECT active,since FROM social_rank_members WHERE owner=?',owner).toArray()[0];
  const best=friends?'best_friends':'best';
  const season=p[period];
  // Narrow to the selected season before computing ranks. Keep the exact
  // same visible cohort for yesterday, including today's block settings.
  const filter=friends
    ? "AND (s.owner=me.id OR pair.state='accepted')"
    : "AND (pair.state IS NULL OR pair.state!='blocked')";
  const result=sql.exec(`WITH me(id) AS (VALUES(?)),
    scores AS MATERIALIZED (
      SELECT s.owner,s.xp,s.${best} best,s.xp-CASE WHEN s.day=? THEN s.daily ELSE 0 END previous
      FROM social_rank_scores s JOIN social_rank_members m ON s.owner=m.owner
      CROSS JOIN me
      LEFT JOIN friend_pairs_v1 pair ON pair.lo=min(s.owner,me.id) AND pair.hi=max(s.owner,me.id)
      WHERE m.active=1 AND s.season=? ${filter}
    ), ranked AS MATERIALIZED (
      SELECT *,rank() OVER (ORDER BY xp DESC) AS position,
        row_number() OVER (ORDER BY xp DESC,owner) AS rownum, count(*) OVER () AS size
      FROM scores
    ), own AS (SELECT * FROM ranked WHERE owner=(SELECT id FROM me))
    SELECT r.position,r.xp,r.size,r.best,r.owner=(SELECT id FROM me) AS mine,
      p.name,p.avatar,p.frame,p.role,
      (SELECT previous FROM own) AS before,
      (SELECT count(*)+1 FROM scores WHERE previous>(SELECT previous FROM own)) AS yesterday,
      (SELECT min(xp) FROM scores WHERE xp>(SELECT xp FROM own)) AS next
    FROM ranked r JOIN player_profiles p ON p.player_id=r.owner
    WHERE r.rownum<=10 OR abs(r.rownum-(SELECT rownum FROM own))<=2 ORDER BY r.rownum`,
    owner,p.day,season).toArray();
  const mine=result.find(r=>r.mine);
  const board={
    version:1, enabled:!!member?.active, period, friends, season,
    size:result[0]?.size||0,
    rows:result.map(r=>({rank:r.position,xp:r.xp,mine:!!r.mine,
      name:visibleName(r.name),avatar:decorateAvatar(r.avatar+'|'+r.frame,r.role)}))
  };
  if (mine) {
    const high=Math.min(mine.best??Infinity,mine.position);
    if (high!==mine.best)
      sql.exec(`UPDATE social_rank_scores SET ${best}=? WHERE owner=? AND season=?`,high,owner,season);
    board.me={rank:mine.position,xp:mine.xp,best:high,
      top:Math.ceil(mine.position*100/mine.size),
      change:period==='last'||!mine.before||member.since>=p.start?null:mine.yesterday-mine.position,
      needed:mine.next==null?null:mine.next-mine.xp+1};
  }
  return board;
}

export async function leaderboard(db,storage,data,now=Date.now()) {
  const {playerId,sessionToken,action,period,friends}=data;
  if (Object.keys(data).length!==5 || !['read','join','leave'].includes(action) ||
      !['week','month','all','last'].includes(period) || typeof friends!=='boolean' ||
      typeof playerId!=='string' || !/^[0-9a-f-]{36}$/i.test(playerId) ||
      typeof sessionToken!=='string' || !/^[0-9a-f]{64}$/.test(sessionToken)) return Response.json({error:'input'},{status:400});
  const sql=storage.sql;
  const session=()=>Response.json({error:'session'},{status:401});
  if (!sql.exec('SELECT 1 FROM player_sessions WHERE player_id=?',playerId).toArray().length) return session();
  const identity=await authenticateIdentity({DB:db},playerId,sessionToken);
  if (!sql.exec('SELECT 1 FROM player_sessions WHERE player_id=? AND session_hash=?',
    playerId,identity.sessionHash).toArray().length) return session();
  if (action==='join') enroll(sql,playerId,now);
  if (action==='leave') sql.exec('UPDATE social_rank_members SET active=0 WHERE owner=? AND active=1',playerId);
  return Response.json(readBoard(sql,playerId,period,friends,periods(now)));
}
