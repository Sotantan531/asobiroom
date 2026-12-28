// The DEV scoreboard reads already-synced records. Ranking requests can
// select a game and visibility, never assign an arbitrary score or date.
import {records,points,lifetime,better} from './records.js';
import {decorateAvatar} from '../../player-identity.mjs';
import {visibleName} from '../../friends-worker.mjs';
import {badge} from './privacy.mjs';
import {windowed,invalidate} from './distribution.mjs';

const DAY=86400000;
const day=t=>new Date(t).toISOString().slice(0,10);
export function calendar(now){
  const offset=now+32400000,d=new Date(offset);
  const today=day(offset),n=d.getUTCMonth(),y=d.getUTCFullYear();
  const monday=offset-((d.getUTCDay()+6)%7)*DAY;
  const quarter=yearMonth=>Math.floor(yearMonth/12)+'-Q'+(1+Math.floor(yearMonth%12/3));
  return {today,week:'W'+day(monday),all:'all',month:today.slice(0,7),
    last:day(Date.UTC(y,n-1,1)).slice(0,7),season:quarter(12*y+n),
    past:quarter(12*y+n-3),start:Date.parse(today+'T00:00:00+09:00')};
}

export function snapshot(profile,game,p){
  const j=profile.journey;
  const value=points(j?.best,game);
  const daily=lifetime(game)||p.today!==j?.date?null:points(j?.daily,game);
  return {value,daily:daily<=value?daily:null};
}

const enter=`INSERT INTO lounge_scores_v1(owner,game,slot,season,score,day,published)
  VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,game,slot) DO UPDATE SET
    previous=CASE WHEN season=excluded.season THEN CASE WHEN day=excluded.day THEN previous ELSE score END END,
    score=CASE WHEN season=excluded.season THEN max(score,excluded.score) ELSE excluded.score END,
    high=CASE WHEN season=excluded.season THEN high END,
    high_friends=CASE WHEN season=excluded.season THEN high_friends END,
    season=excluded.season,day=excluded.day
  WHERE season!=excluded.season OR score<excluded.score`;
function record(storage,owner,game,scope,now,p,{value,daily}){
  let changed=false;
  storage.transactionSync(()=>{
    const write=(...params)=>{
      const cursor=storage.sql.exec(...params);
      if(cursor.rowsWritten!==0)changed=true;
    };
    write(`INSERT INTO lounge_entries_v1(owner,game,scope,changed)
      VALUES(?,?,?,?) ON CONFLICT(owner,game) DO UPDATE SET scope=excluded.scope,
      changed=excluded.changed WHERE scope!=excluded.scope`,owner,game,scope,now);
    if(scope==='off')return;
    const show=+(scope==='dev');
    write(enter,owner,game,'all',p.all,value,p.today,show);
    if(daily===null)return;
    for(const [slot,period] of [
      ['w',p.week],['m'+(Number(p.month.slice(-2))%2),p.month],
      ['q'+(Number(p.season.slice(-1))%2),p.season]
    ])write(enter,owner,game,slot,period,daily,p.today,show);
  });
  if(changed)invalidate(storage,game);
}

function group(storage,owner,game,now,p,period,friends){
  const sql=storage.sql;
  const high=friends?'high_friends':'high',season=p[period];
  const {mine:self,rows:result,size}=windowed(storage,owner,game,now,p,season,friends);
  const rows=result.map(r=>({
    rank:r.place,line:r.line,score:r.score,mine:!!r.mine,name:visibleName(r.name),
    avatar:decorateAvatar(r.avatar+'|'+r.frame,r.role),...badge(r,!!r.accepted||!!r.mine)
  }));
  const board={period,season,friends,rows,size};
  if(self){
    const best=Math.min(self.best??Infinity,self.place);
    if(best!==self.best)sql.exec(`UPDATE lounge_scores_v1 SET ${high}=? WHERE owner=? AND game=? AND season=?`,
      best,owner,game,season);
    board.me={score:self.score,rank:self.place,best,top:Math.ceil(100*self.place/self.total),
      change:self.before==null||self.changed>=p.start||['last','past'].includes(period)?null:self.yesterday-self.place,
      target:self.above==null?null:better(game,self.above),tiedTop:self.place===1&&rows[1]?.rank===1};
  }
  return board;
}

export function gameBoard(storage,owner,profile,d,now=Date.now()){
  const {action,game,period,friends,scope}=d;
  const write=action==='gameSet',sql=storage.sql;
  const error=(reason,status=400)=>Response.json({error:reason},{status});
  if(typeof game!=='string'||!Object.hasOwn(records,game)||typeof friends!=='boolean'||
    !['all','week','month','last','season','past'].includes(period)||lifetime(game)&&period!=='all'||
    !['gameRead','gameSet'].includes(action)||Object.keys(d).length!==(write?7:6)||
    write&&!['off','friends','dev'].includes(scope))return error('input');
  const p=calendar(now),pending=snapshot(profile,game,p);
  if(write){
    if(scope!=='off'&&profile.public===false)return error('private',403);
    if(scope!=='off'&&pending.value===null)return error('empty',409);
    record(storage,owner,game,scope,now,p,pending);
  }
  const active=sql.exec("SELECT game,scope FROM lounge_entries_v1 WHERE owner=? AND scope!='off'",owner).toArray();
  const list=Object.fromEntries(active.map(v=>[v.game,v.scope]));
  return Response.json({version:1,game,day:p.today,pending,active:list,scope:list[game]||'off',
    private:profile.public===false,...group(storage,owner,game,now,p,period,friends)});
}
