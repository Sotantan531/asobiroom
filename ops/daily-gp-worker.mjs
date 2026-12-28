// Private DEV service. The authenticated gateway forwards only Origin,
// Content-Type and the JSON body. No D1, cookies or profile identifiers.
import { DurableObject } from 'cloudflare:workers';
import { challenge, previousId } from '../grand-prix/daily.mjs';
import { sport } from '../grand-prix/sport-shared.mjs';
import { stroke, complete, releases } from '../grand-prix/sport-referee.mjs';
import { events, validScore } from '../grand-prix/rules.mjs';
import { randomSequence } from '../grand-prix/room-protocol.mjs';
import { validAttempt } from './gp-checks.mjs';

const origin = 'https://asobiroom-dev.aza106302.workers.dev';
const reply = (value,status=200) => Response.json(value,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const reject = status => reply({ok:false},status);
const maxBytes = 1024;
const splitLane = id => id==='bowling';
const collectURL = 'https://internal/lane-score';

async function read(req) {
  const reader = req.body?.getReader();
  if (!reader || Number(req.headers.get('content-length')) > maxBytes) return;
  let length = 0;
  const bytes = new Uint8Array(maxBytes);
  for (;;) {
    const {value,done} = await reader.read();
    if (done) break;
    if (length + value.length > maxBytes) { await reader.cancel(); return; }
    bytes.set(value,length);
    length += value.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)));
}

export default {
  async fetch(req,env) {
    const url = new URL(req.url);
    const local = env.GP_LOCAL==='1' && ['127.0.0.1','localhost'].includes(url.hostname);
    if (req.method!=='POST' || (local ? url.pathname!=='/dev/platform/grand-prix/daily' :
          url.href!=='https://daily-gp.invalid/daily') || url.search ||
        req.headers.get('Origin')!==(local ? url.origin : origin) ||
        req.headers.get('Content-Type')!=='application/json') return reject(403);
    let m;
    try { m = await read(req); } catch { return reject(400); }
    const {day,id} = challenge();
    if (!m || m.day!==day) return reject(409);
    const fields = {
      board:['day','action','token'],
      begin:['day','action','token','envelope','id'],
      stroke:['day','action','token','ticket','index','move'],
      resume:['day','action','token','ticket'],
      submit:['day','action','token','ticket','moves','score']
    };
    if (typeof m.action!=='string' || !Object.hasOwn(fields,m.action) ||
        Object.keys(m).some(k => !fields[m.action].includes(k)) ||
        ((m.action!=='board' || Object.hasOwn(m,'token')) && (typeof m.token!=='string' || !/^[a-f0-9]{64}$/.test(m.token))))
      return reject(400);
    // Isolate the costliest solver from leaderboard reads. Ordinary days
    // still use one object. Bowling distributes release journals among
    // at most sixteen objects, using the rotating anonymous token.
    const name=splitLane(id)&&m.action!=='board' ? day+'/lane/'+m.token[0] : day;
    return env.DAILY_GP.getByName(name).fetch('https://internal/daily',{method:'POST',body:JSON.stringify(m)});
  }
};

export class DailyBoard extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS entries (
      token TEXT PRIMARY KEY, ticket TEXT NOT NULL, opened INTEGER NOT NULL,
      envelope INTEGER NOT NULL, last INTEGER, best INTEGER)`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS top_scores ON entries(best DESC) WHERE best IS NOT NULL');
    this.sql.exec('CREATE TABLE IF NOT EXISTS totals (id INTEGER PRIMARY KEY, n INTEGER NOT NULL)');
    // Keep the existing leaderboard in place, including already open tickets.
    // At most one short input journal per player. The alarm clears both.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS inputs (
      token TEXT PRIMARY KEY, ticket TEXT NOT NULL, payload TEXT NOT NULL) WITHOUT ROWID`);
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  async expire(day) {
    if (!(await this.ctx.storage.getAlarm())) {
      await this.ctx.storage.setAlarm(Date.parse(day+'T00:00:00+09:00') + 86400000);
    }
  }

  board({day,id}, mine) {
    const direction = events[id].direction;
    const best = this.sql.exec(
      'SELECT best FROM entries WHERE best IS NOT NULL ORDER BY best DESC LIMIT 10').toArray();
    const count = this.sql.exec('SELECT n FROM totals WHERE id=1').toArray()[0]?.n ?? 0;
    const top = best.map(({best:v}) => ({
      score:direction*v, rank:best.findIndex(x => x.best===v)+1
    }));
    let own;
    if (mine != null) {
      // Never scan all entries for a personal rank. A top-100 tie still shows
      // the correct competition rank even if the group extends past #100.
      const {n,next} = this.sql.exec(
        'SELECT COUNT(*) AS n, MIN(best) AS next FROM (SELECT best FROM entries WHERE best > ? ORDER BY best LIMIT 100)',
        mine).one();
      own = {score:direction*mine,rank:n<100 ? n+1 : null,next:n ? direction*next : null};
    }
    return reply({day,id,top,count,own});
  }

  readInputs({token,ticket}) {
    const row = this.sql.exec(
      'SELECT payload FROM inputs WHERE token=? AND ticket=?',token,ticket).toArray()[0];
    return row ? JSON.parse(row.payload) : [];
  }

  saveInputs({token,ticket},data) {
    this.sql.exec(`INSERT INTO inputs(token,ticket,payload) VALUES(?,?,?)
      ON CONFLICT(token) DO UPDATE SET ticket=excluded.ticket,payload=excluded.payload`,
      token,ticket,JSON.stringify(data));
  }

  // In a bowling lane the input row is also the ticket. Do not create
  // or maintain a separate, unused local leaderboard entry and index.
  laneTicket(token) {
    const row=this.sql.exec(
      'SELECT ticket,payload FROM inputs WHERE token=?',token).toArray()[0];
    return row ? {token,ticket:row.ticket,...JSON.parse(row.payload)} : null;
  }

  attempt(event,row,m,now) {
    const {id,day,seed} = event;
    if (!sport(id)) return reject(400);
    const turn = {seed,strokes:row.strokes??this.readInputs(row)};
    if (m.action==='resume') {
      if (row.last!==null) return reject(409);
      return reply({day,id,prior:releases(turn)});
    }
    // Run the actual solver *inside* the SQLite Durable Object. One new
    // input per message. A duplicate gets its receipt without a new run.
    let result;
    try {
      result = stroke(id,turn,m.index,m.move,now-row.opened);
    } catch { return reject(422); }
    if (result.changed) this.saveInputs(row,splitLane(id)?
      {opened:row.opened,last:null,strokes:turn.strokes}:turn.strokes);
    return reply({day,id,index:m.index,points:result.stroke.points});
  }

  // Only a completed three-roll journal can reach this internal hop. The
  // public action allowlist above never accepts a collected score. Retrying
  // when the result acknowledgement was lost cannot increment totals twice.
  async publishLane(event,row,score) {
    const {day}=event,{token,opened,ticket}=row;
    try {
      const response=await this.env.DAILY_GP.getByName(day).fetch(collectURL,{
        method:'POST',body:JSON.stringify({day,token,opened,ticket,score})
      });
      if(response.ok && row.last===null)
        this.saveInputs(row,{opened,last:score,strokes:row.strokes});
      return response;
    } catch { return reject(503); }
  }

  async collectLane(event,row,{token,opened,ticket,score}) {
    if(!splitLane(event.id)||score==null||!validScore(event.id,score)||
       !Number.isSafeInteger(opened)||challenge(opened).day!==event.day)return reject(422);
    if(row?.ticket===ticket)return row.last===score?this.board(event,row.best):reject(409);
    if(row&&row.opened>=opened)return reject(409);
    if(!row)await this.expire(event.day);
    const best=Math.max(row?.best??-Infinity,score);
    this.ctx.storage.transactionSync(()=>{
      this.sql.exec(`INSERT INTO entries(token,ticket,opened,envelope,last,best) VALUES(?,?,?,0,?,?)
        ON CONFLICT(token) DO UPDATE SET ticket=excluded.ticket, opened=excluded.opened,
        last=excluded.last, best=excluded.best`,token,ticket,opened,score,best);
      if(!row)this.sql.exec(
        'INSERT INTO totals(id,n) VALUES(1,1) ON CONFLICT(id) DO UPDATE SET n=n+1');
    });
    return this.board(event,best);
  }

  async finish(event,row,m,now) {
    const {id} = event, direction = events[id].direction;
    const proof = id==='darts' || id==='crystal-pop';
    if (row.last!==null && row.last!==m.score) return reject(409);
    if (m.score==null || !validScore(id,m.score) || !Array.isArray(m.moves) ||
        (!proof && m.moves.length)) return reject(422);
    if (row.last!==null) {
      if (splitLane(id)) return this.publishLane(event,row,m.score);
      if (proof) {
        const before=this.readInputs(row);
        if(before.length?JSON.stringify(before)!==JSON.stringify(m.moves):
          !await validAttempt(id,event.seed,now-row.opened,m.score,m.moves))return reject(409);
      }
      return this.board(event,row.best);
    }
    if (sport(id)) {
      if (!complete(id,{strokes:row.strokes??this.readInputs(row)},m.score)) return reject(422);
      if (splitLane(id)) return this.publishLane(event,row,m.score);
    } else {
      // Match race.choose: discard one random value per preceding envelope.
      const random = randomSequence(event.seed);
      let seed = event.seed;
      for (let i=0; i<row.envelope; i++) seed = Math.floor(random()*4294967296);
      if (!await validAttempt(id,seed,now-row.opened,m.score,m.moves)) return reject(422);
    }
    const best = Math.max(row.best ?? -Infinity,direction*m.score);
    this.ctx.storage.transactionSync(() => {
      if (proof) this.saveInputs(row,m.moves);
      this.sql.exec('UPDATE entries SET best=?, last=? WHERE token=?',best,m.score,m.token);
      if (row.best===null) this.sql.exec(
        'INSERT INTO totals(id,n) VALUES(1,1) ON CONFLICT(id) DO UPDATE SET n=n+1');
    });
    return this.board(event,best);
  }

  async fetch(req) {
    const m = await req.json();
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now(), event = challenge(now);
      const {id,day} = event;
      if (day!==m.day) return reject(409);
      const lane = splitLane(id) && req.url!==collectURL && m.action!=='board';
      const row = lane?this.laneTicket(m.token):
        m.token && this.sql.exec('SELECT * FROM entries WHERE token=?',m.token).toArray()[0];
      if (req.url===collectURL) return this.collectLane(event,row,m);
      if (m.action==='board') return this.board(event,row?.best);
      if (m.action==='begin') {
        // A tab using the old schedule must not replace a current ticket.
        if ((Object.hasOwn(m,'id') ? m.id : previousId(now))!==id) return reject(409);
        if (![0,1,2].includes(m.envelope) || (!events[id].luck && m.envelope!==0)) return reject(400);
        if (row && now-row.opened<1000) return reject(429);
        const ticket = crypto.randomUUID();
        await this.expire(day);
        if(lane)this.saveInputs({token:m.token,ticket},{opened:now,strokes:[],last:null});
        else this.sql.exec(`INSERT INTO entries(token,ticket,opened,envelope) VALUES(?,?,?,?)
          ON CONFLICT(token) DO UPDATE SET ticket=excluded.ticket, opened=excluded.opened,
          envelope=excluded.envelope, last=NULL`,m.token,ticket,now,m.envelope);
        return reply({...event,ticket});
      }
      if (!row || row.ticket!==m.ticket) return reject(409);
      if (m.action==='stroke' || m.action==='resume') return this.attempt(event,row,m,now);
      return this.finish(event,row,m,now);
    });
  }
}
