// One-shot private Cloudflare integration check. This Worker has no public
// route, scheduled triggers, production bindings, D1, login or player data.
// Bind only KYUDO_PREVIEW and KYUDO_MATCH from the authenticated DEV release.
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

async function verifyGame(service) {
  const version = await (await service.fetch(base + 'version')).json();
  requireTest(version.game === 'kyudo' && version.channel === 'dev' && version.protocol === 1, 'DEV only');
  const headers = { 'Content-Type': 'application/json', Origin: origin };
  const post = async packet => {
    const r = await service.fetch(base + 'match', {
      method: 'POST', headers, body: JSON.stringify({ protocol: 1, ...packet }),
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
    send('auth', {protocol: 1, ticket});
    const start = await listen('auth', x => x.type === 'state');
    requireTest(start.code === code && !JSON.stringify(start).includes(ticket), 'bad session');
    return {send, listen, start, ws};
  }
  try {
    const host = await post({kind: 'private', name: '検証甲', options: {arrows: 2, target: 'star', tie: 'enkin'}});
    const a = await client(host);
    const guest = await post({kind: 'join', code: host.code, name: '検証乙'});
    const b = await client(guest);
    a.send('ready', {roster: [{name: '検証甲', model: 'sojin', style: 'shamen', kg: 16}]});
    b.send('ready', {roster: [{name: '検証乙', model: 'chikucho', style: 'shomen', kg: 14}]});
    const [start, mirror] = await Promise.all([a,b].map(p => p.listen('ready', s => s.phase === 'playing')));
    const {id, seat, at} = start.turn;
    requireTest(start.turn.target === 'star' && mirror.turn.seat === seat && mirror.turn.id === id, 'wrong turn');
    const [active, other] = seat ? [b,a] : [a,b];
    await wait(Math.max(0, at - start.now) + 1800);
    active.send('begin', {id});
    const draw = await other.listen('draw', s => s.turn?.began);
    active.ws.close(1000, 'test reconnect');
    await other.listen('absence', s => s.players?.[seat]?.absentUntil > s.now);
    const resumed = await client(seat ? guest : host);
    requireTest(resumed.start.turn.began === draw.turn.began && resumed.start.turn.id === id, 'changed on reconnect');
    await wait(850);
    resumed.send('aim', {id, x: 0, y: 0});
    await other.listen('aim', s => s.type === 'aim');
    await wait(5500);
    resumed.send('release', {id, x: 0, y: 0, hit: true});
    await resumed.listen('reject forged hit', s => s.rejected);
    resumed.send('release', {id, x: 0, y: 0});
    const [one, two] = await Promise.all([resumed, other].map(c => c.listen('shot', s => s.last?.turn.id === id)));
    requireTest(JSON.stringify(one.last) === JSON.stringify(two.last) && !one.last.early &&
      one.turn.id === id + 1 && Number.isFinite(one.last.distance), 'inconsistent shot');
    resumed.send('leave');
    const end = await other.listen('result', s => s.phase === 'ended');
    requireTest(end.winner === 1 - seat && end.reason === 'leave', 'wrong result');
    return {protocol: version.protocol, target: start.turn.target, reconnect: true,
      forgedHitRejected: true, agreedDistanceMM: one.last.distance, result: end.reason};
  } finally {
    for (const ws of sockets) if (ws.readyState === 1) ws.close(1000, 'complete');
  }
}

export class KyudoCheck extends WorkflowEntrypoint {
  async run(event, step) {
    const {files, revision} = event.payload;
    requireTest(/^[0-9a-f]{40}$/.test(revision) && files.length > 0 && files.length <= 150, 'manifest');
    let checked = 0;
    for (let i = 0; i < files.length; i += 18) {
      checked += await step.do('files ' + i, policy, () =>
        verifyAssets(this.env.KYUDO_PREVIEW, revision, files.slice(i, i + 18)));
    }
    if (event.payload.filesOnly) return {checked, revision};
    const match = await step.do('private DEV match', policy, () => verifyGame(this.env.KYUDO_MATCH));
    return {checked, revision, match};
  }
}

export default { fetch() { return new Response(null, { status: 404 }); } };
