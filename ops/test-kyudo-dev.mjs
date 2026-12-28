// One-shot private Cloudflare integration check. This Worker has no public
// route, scheduled triggers, production bindings, D1, login or player data.
// Bind KYUDO_PREVIEW and KYUDO_MATCH from the authenticated DEV release.
// Optional DEV_GATE is the DEV portal for a credential-free denial check.
// The caller supplies the expected [relative file name, SHA-256] pairs.
import { WorkflowEntrypoint } from 'cloudflare:workers';

const requireTest = (condition, name) => {
  if (!condition) throw new Error(name);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const hash = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)))
  .map(v => v.toString(16).padStart(2, '0')).join('');
const policy = { retries: { limit: 0, delay: '1 second' }, timeout: '45 seconds' };
const base = 'https://kyudo-match.invalid/kyudo-online/';
const origin = 'https://asobiroom-dev.aza106302.workers.dev';

async function verifyAssets(service, revision, files) {
  for (const [path, digest] of files) {
    requireTest(/^(?:kyudo\.html|(?:kyudo-range|guides\/kyudo)\/[a-zA-Z0-9.\/_-]+)$/.test(path) &&
      !path.includes('..'), 'unexpected path');
    const r = await service.fetch('https://kyudo-assets.invalid/' + path);
    requireTest(r.status === 200 && r.headers.get('X-Preview-Build') === revision, 'asset version: ' + path);
    requireTest(await hash(await r.arrayBuffer()) === digest, 'asset content: ' + path);
  }
  return files.length;
}

async function verifyGame(service, target) {
  const version = await (await service.fetch(base + 'version')).json();
  requireTest(version.game === 'kyudo' && version.channel === 'dev' && version.protocol === 3, 'DEV only');
  const headers = { 'Content-Type': 'application/json', Origin: origin };
  const post = async packet => {
    const r = await service.fetch(base + 'match', {
      method: 'POST', headers, body: JSON.stringify({ protocol: version.protocol, ...packet }),
    });
    requireTest(r.status === 200, 'match status ' + r.status);
    return r.json();
  };
  const rejected = await service.fetch(base + 'match', {method: 'POST', headers: {Origin: 'https://invalid.example'}});
  requireTest(rejected.status === 403, 'foreign origin accepted');
  const sockets = [];
  async function client({code, ticket}) {
    const r = await service.fetch(base + 'socket/' + code, {headers: {Origin: origin, Upgrade: 'websocket'}});
    requireTest(r.status === 101 && r.webSocket, 'websocket ' + r.status);
    const ws = r.webSocket;
    sockets.push(ws);
    const packets = [];
    const send = (type, values = {}) => ws.send(JSON.stringify({type, ...values}));
    const listen = async (label, fn) => {
      for (let i = 0; i < 140; i++) {
        const which = packets.findIndex(fn);
        if (which >= 0) return packets.splice(0, which + 1).pop();
        await wait(40);
      }
      throw new Error('timeout at ' + label);
    };
    ws.addEventListener('message', event => {
      if (typeof event.data === 'string' && event.data !== 'pong') packets.push(JSON.parse(event.data));
    });
    ws.accept();
    send('auth', {protocol: version.protocol, ticket});
    const start = await listen('auth', x => x.type === 'state');
    requireTest(start.code === code && !JSON.stringify(start).includes(ticket), 'bad session');
    return {send, listen, start, ws};
  }
  try {
    const host = await post({kind: 'private', name: '検証甲', options: {arrows: 2, target, tie: 'enkin'}});
    const a = await client(host);
    const guest = await post({kind: 'join', code: host.code, name: '検証乙'});
    const b = await client(guest);
    a.send('ready', {roster: [{name: '検証甲', model: 'sojin', style: 'shamen', kg: 16, bowSize: 'nobi', bowString: 'yuki'}]});
    b.send('ready', {roster: [{name: '検証乙', model: 'chikucho', style: 'shomen', kg: 14, bowSize: 'nami', bowString: 'kohaku'}]});
    const [start, mirror] = await Promise.all([a,b].map(p => p.listen('ready', s => s.phase === 'playing')));
    for(const room of [start,mirror]){
      const [one,two]=room.players.map(p=>p.roster[0]);
      requireTest(one.bowSize==='nobi' && one.bowString==='yuki' && two.bowString==='kohaku','bow and string');
    }
    const {id, seat, at} = start.turn;
    requireTest(start.turn.target === target && mirror.turn.target === target && mirror.turn.seat === seat && mirror.turn.id === id, 'wrong turn');
    const [active, other] = seat ? [b,a] : [a,b];
    await wait(Math.max(0, at - start.now) + 1800);
    if (target !== 'star') {
      active.send('skip', {id});
      const prepared = await other.listen('skip', s => s.turn?.skipped);
      requireTest(prepared.turn.began === null && prepared.expires === start.expires, 'skip changed clock');
    }
    active.send('begin', {id});
    const draw = await other.listen('draw', s => s.turn?.began);
    active.ws.close(1000, 'test reconnect');
    await other.listen('absence', s => s.players?.[seat]?.absentUntil > s.now);
    const resumed = await client(seat ? guest : host);
    requireTest(resumed.start.turn.began === draw.turn.began && resumed.start.turn.id === id, 'changed on reconnect');
    const began = draw.turn.began;
    await wait(Math.max(0,began+4110-Date.now()));
    resumed.send('stroke', {id, at:began+4100, events:[[began,1,0],[began+1410,2,0],[began+2280,3,0]]});
    await other.listen('draw to kai', s => s.type === 'aim' && s.turn?.kaiAt);
    const aim = { id, x: -start.turn.wind * (target === 'star' ? 0.002 : 0.006), y: 0 };
    resumed.send('aim', aim);
    await other.listen('aim', s => s.type === 'aim');
    await wait(4500);
    resumed.send('release', {...aim, hit: true});
    await resumed.listen('reject forged hit', s => s.rejected);
    resumed.send('release', aim);
    const [one, two] = await Promise.all([resumed, other].map(c => c.listen('shot', s => s.last?.turn.id === id)));
    requireTest(JSON.stringify(one.last) === JSON.stringify(two.last) && !one.last.early &&
      one.turn.id === id + 1 && Number.isFinite(one.last.distance), 'inconsistent shot');
    const far = target !== 'star';
    requireTest(one.last.shot.target.z === (far ? -60 : -28), 'wrong distance');
    const points = target === 'enteki' ? one.last.verdict.points : Number(one.last.verdict.hit);
    requireTest(one.round.points[seat] === points && one.round.scores[seat][0][0] === points &&
      JSON.stringify(one.round) === JSON.stringify(two.round), 'score mismatch');
    resumed.send('leave');
    const end = await other.listen('result', s => s.phase === 'ended');
    requireTest(end.winner === 1 - seat && end.reason === 'leave', 'wrong result');
    return {protocol: version.protocol, target: start.turn.target, reconnect: true,
      forgedHitRejected: true, points, agreedDistanceMM: one.last.distance, result: end.reason};
  } finally {
    for (const ws of sockets) if (ws.readyState === 1) ws.close(1000, 'complete');
  }
}

export class KyudoCheck extends WorkflowEntrypoint {
  async run(event, step) {
    const payload = typeof event.payload === 'string' ? JSON.parse(event.payload) : event.payload;
    const {files, revision} = payload;
    requireTest(/^[0-9a-f]{40}$/.test(revision) && files.length > 0 && files.length <= 150, 'manifest');
    let checked = 0;
    for (let i = 0; i < files.length; i += 18) {
      checked += await step.do('files ' + i, policy, () =>
        verifyAssets(this.env.KYUDO_PREVIEW, revision, files.slice(i, i + 18)));
    }
    if (payload.filesOnly) return {checked, revision};
    const match = {};
    for (const target of ['star', 'enteki', 'entekiKasumi']) {
      match[target] = await step.do('private DEV match ' + target, policy, () => verifyGame(this.env.KYUDO_MATCH, target));
    }
    const gate = this.env.DEV_GATE && await step.do('DEV sign-in required',policy,async()=>{
      const checks = [];
      for (const path of ['/kyudo.html','/kyudo.html?motion=1','/kyudo-range/motion-lab.js']){
        const response=await this.env.DEV_GATE.fetch(origin+path,{redirect:'manual'});
        const body=await response.text();
        requireTest(response.status===401 && body==='Login required','DEV gate '+path+' '+response.status);
        checks.push([path,response.status]);
      }
      return checks;
    });
    return {checked, revision, match, gate};
  }
}

export default { fetch() { return new Response(null, { status: 404 }); } };
