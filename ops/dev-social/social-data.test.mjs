import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { socialData, normalize } from './social-data.mjs';

const at = '2026-12-22T06:59:00.000Z';
const basePost = {
  profile_username: 'default', platform: 'x', success: true, upload_timestamp: at,
  post_url: 'https://x.com/demo/status/123?secret=private', post_title: 'post',
};
const raw = {
  account: { api_usage: { remaining: 8, limit: 10, used: 2 }, email: 'private', x_links: { entitled:false } },
  profile: { profile: { username:'default', social_accounts: {
    instagram: { handle:'@demo', social_images:'private' }, x: { reauth_required:true }, youtube: '', facebook:{ handle:'private' },
  } } },
  queue: { configured:false, queue_settings: { timezone:'America/New_York', effective_slots:[{hour:9,minute:0}], days_of_week:[0,3] } },
  schedule: { scheduled_posts: [
    { scheduled_date:at, profile_username:'default', title:'base', platforms:['instagram','x','facebook'], platform_content:{ x:{title:'X only'} } },
    { scheduled_date:at, profile_username:'another', title:'private', platforms:['youtube'] },
  ] },
  history: { history: [
    basePost,
    { ...basePost, platform:'instagram', success:false, error_message:'private' },
    { ...basePost, platform:'youtube', post_url:'https://www.youtube.com/watch?v=abc&token=private' },
    { ...basePost, platform:'tiktok', post_title:'private' },
    { ...basePost, profile_username:'another', post_title:'private' },
  ] },
};
const snapshot = JSON.stringify({ raw, at });

test('restricts profile, platforms, returned fields and public links', () => {
  const s = normalize(raw, at);
  assert.equal(s.accounts.length, 3);
  assert.equal(s.accounts[0].handle, 'demo');
  assert.equal(s.accounts[1].reauth, true);
  assert.equal(s.accounts[2].connected, false);
  assert.equal(s.queue.configured, false);
  assert.deepEqual(s.scheduled.map(p => p.title), ['base','X only']);
  assert.deepEqual(s.history.map(p => p.url), ['https://x.com/demo/status/123','','https://www.youtube.com/watch?v=abc']);
  assert.ok(!JSON.stringify(s).includes('private'));
  const history = {history:['javascript:alert(1)','https://x.com.evil.test/demo/status/1','https://foo@x.com/demo/status/1']
    .map(post_url => ({...basePost,post_url}))};
  assert.ok(normalize({...raw, history},at).history.every(p => !p.url));
});

test('no key uses dated snapshot, malformed input stays unavailable, missing D1 stays null', async () => {
  const a = await socialData({SOCIAL_SNAPSHOT:snapshot});
  assert.equal(a.social.at,at);
  assert.equal(a.social.mode,'snapshot');
  assert.equal(a.social.issue,'missing-key');
  assert.equal(a.traffic,null);
  assert.equal((await socialData({SOCIAL_SNAPSHOT:'{}'})).social.mode,'unavailable');
  assert.throws(() => normalize({...raw,profile:{profile:{username:'other'}}},at));
});

test('upstream read-only GETs, isolate cache, errors and credential separation', async t => {
  const endpoints = {
    me:'account','users/default':'profile','queue/settings?profile_username=default':'queue',
    'schedule?profile_username=default&limit=100':'schedule','history?profile_username=default&limit=20':'history',
  };
  const mock = t.mock.method(globalThis, 'fetch', async (url,opts) => {
    const prefix = 'https://api.upload-post.com/api/uploadposts/';
    assert.ok(url.startsWith(prefix));
    assert.equal(opts.method,'GET');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.headers.Authorization,'Apikey test-only');
    assert.ok(opts.signal instanceof AbortSignal);
    return Response.json(raw[endpoints[url.slice(prefix.length)]]);
  });
  const env = { UPLOAD_POST_API_KEY:'test-only' };
  assert.equal((await socialData(env)).social.mode,'live');
  await socialData(env);
  assert.equal(mock.mock.callCount(),5);
  for (const [status,issue] of [[401,'auth'],[429,'rate-limit'],[500,'network']]) {
    mock.mock.mockImplementation(async () => new Response('private',{status}));
    const {social} = await socialData({ UPLOAD_POST_API_KEY:'other', SOCIAL_SNAPSHOT:snapshot });
    assert.equal(social.mode,'stale');
    assert.equal(social.at,at);
    assert.equal(social.issue,issue);
    assert.ok(!JSON.stringify(social).includes('private'));
  }
});

test('real SQLite aggregation checks arrival order, repeated visits, JST midnight and zero days', async t => {
  t.mock.method(Date, 'now', () => Date.parse(at));
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec('CREATE TABLE dev_telemetry(created INTEGER, kind TEXT, source TEXT, session_id TEXT, browser_id TEXT)');
  const add = db.prepare('INSERT INTO dev_telemetry VALUES(?,?,?,?,?)');
  const midnight = Date.parse('2026-12-22T00:00:00+09:00');
  const put = (ms,kind,session='s',source='social') => add.run(midnight+ms,kind,source,session,'b');
  put(-1,'page'); put(1,'start'); // next day cannot convert the previous day
  put(2,'page'); put(3,'page'); // starts before arrival cannot count
  put(4,'page','a'); put(5,'start','a','internal'); put(6,'start','a');
  put(7,'page',''); put(8,'page','b','direct'); put(-7*86400000,'page','z');
  const DB = { prepare:sql => ({ bind:(start,end) => ({ all:() => ({ results:db.prepare(sql).all({1:start,2:end}) }) }) }) };
  const {traffic} = await socialData({DB});
  assert.equal(traffic.days.length,7);
  assert.deepEqual(traffic.days[0],{date:'2026-12-16',visits:0,playing:0});
  assert.deepEqual(traffic.days[5],{date:'2026-12-21',visits:1,playing:0});
  assert.deepEqual(traffic.days[6],{date:'2026-12-22',visits:2,playing:1});
});
