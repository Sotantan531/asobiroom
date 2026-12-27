// Private DEV service. The authenticated gateway forwards only Origin,
// Content-Type and the JSON body. No D1, cookies or profile identifiers.
import { DurableObject } from 'cloudflare:workers';
import { challenge } from '../grand-prix/daily.mjs';
import { events } from '../grand-prix/rules.mjs';
import { randomSequence } from '../grand-prix/room-protocol.mjs';
import { validAttempt } from './gp-checks.mjs';

const origin = 'https://asobiroom-dev.aza106302.workers.dev';
const reply = (value,status=200) => Response.json(value,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const reject = status => reply({ok:false},status);
const maxBytes = 1024;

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
    const {day} = challenge();
    if (!m || m.day!==day) return reject(409);
    const fields = {
      board:['day','action','token'],
      begin:['day','action','token','envelope'],
      submit:['day','action','token','ticket','moves','score']
    };
    if (typeof m.action!=='string' || !Object.hasOwn(fields,m.action) ||
        Object.keys(m).some(k => !fields[m.action].includes(k)) ||
        ((m.action!=='board' || Object.hasOwn(m,'token')) && (typeof m.token!=='string' || !/^[a-f0-9]{64}$/.test(m.token))))
      return reject(400);
    return env.DAILY_GP.getByName(day).fetch('https://internal/daily',{method:'POST',body:JSON.stringify(m)});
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
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  board(day, direction, mine) {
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
      const {n} = this.sql.exec(
        'SELECT COUNT(*) AS n FROM (SELECT 1 FROM entries WHERE best > ? LIMIT 100)',mine).one();
      own = {score:direction*mine,rank:n<100 ? n+1 : null};
    }
    return reply({day,top,count,own});
  }

  async fetch(req) {
    const m = await req.json();
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now(), event = challenge(now);
      const {id,day} = event, direction = events[id].direction;
      if (day!==m.day) return reject(409);
      const row = m.token && this.sql.exec('SELECT * FROM entries WHERE token=?',m.token).toArray()[0];
      if (m.action==='board') return this.board(day,direction,row?.best);
      if (m.action==='begin') {
        if (![0,1,2].includes(m.envelope) || (!events[id].luck && m.envelope!==0)) return reject(400);
        if (row && now-row.opened<1000) return reject(429);
        const ticket = crypto.randomUUID();
        if (!(await this.ctx.storage.getAlarm())) {
          await this.ctx.storage.setAlarm(Date.parse(day+'T00:00:00+09:00') + 86400000);
        }
        this.sql.exec(`INSERT INTO entries(token,ticket,opened,envelope) VALUES(?,?,?,?)
          ON CONFLICT(token) DO UPDATE SET ticket=excluded.ticket, opened=excluded.opened,
          envelope=excluded.envelope, last=NULL`,m.token,ticket,now,m.envelope);
        return reply({...event,ticket});
      }
      if (!row || row.ticket!==m.ticket) return reject(409);
      if (row.last!==null) return row.last===m.score ? this.board(day,direction,row.best) : reject(409);
      // Match race.choose: one discarded random value for each preceding envelope.
      const random = randomSequence(event.seed);
      let seed = event.seed;
      for (let i=0; i<row.envelope; i++) seed = Math.floor(random()*4294967296);
      if (m.score==null || !Array.isArray(m.moves) || (id!=='crystal-pop' && m.moves.length) ||
          !await validAttempt(id,seed,now-row.opened,m.score,m.moves)) return reject(422);
      const best = Math.max(row.best ?? -Infinity,direction*m.score);
      this.ctx.storage.transactionSync(() => {
        this.sql.exec('UPDATE entries SET best=?, last=? WHERE token=?',best,m.score,m.token);
        if (row.best===null) this.sql.exec(
          'INSERT INTO totals(id,n) VALUES(1,1) ON CONFLICT(id) DO UPDATE SET n=n+1');
      });
      return this.board(day,direction,best);
    });
  }
}
