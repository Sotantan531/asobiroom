// Mounted behind the existing DEV login. Only the fields below reach the browser.
const platforms = ['instagram', 'x', 'youtube'];
const paths = {
  account: 'me',
  profile: 'users/default',
  queue: 'queue/settings?profile_username=default',
  schedule: 'schedule?profile_username=default&limit=100',
  history: 'history?profile_username=default&limit=20',
};
const iso = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null;
const text = v => typeof v === 'string' ? v.trim().slice(0, 5000) : '';
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
const valid = (v, max) => count(v) !== null && v <= max;

// Do not pass through arbitrary links, credentials, or preview tokens.
function publicLink(platform, url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return '';
    const host = u.hostname.replace(/^www\./, ''), p = u.pathname;
    if (platform === 'instagram' && host === 'instagram.com' && /^\/(reel|p|tv)\/[\w-]+\/?$/.test(p)) return u.origin + p;
    if (platform === 'x' && ['x.com', 'twitter.com'].includes(host) && /^\/(?:\w+|i\/web)\/status\/\d+\/?$/.test(p)) return u.origin + p;
    if (platform === 'youtube') {
      if (host === 'youtu.be' && /^\/[\w-]+\/?$/.test(p)) return u.origin + p;
      if (host === 'youtube.com') {
        if (/^\/(shorts|live)\/[\w-]+\/?$/.test(p)) return u.origin + p;
        const id = u.searchParams.get('v');
        if (p === '/watch' && id && /^[\w-]+$/.test(id)) return u.origin + p + '?v=' + id;
      }
    }
  } catch {}
  return '';
}

export function normalize(raw, at) {
  const { account, profile, queue, schedule, history } = raw;
  const user = profile?.profile ?? profile?.profiles?.find(v => v.username === 'default');
  const q = queue?.queue_settings;
  // A failed or unexpected response must never look like an empty queue.
  if (!iso(at) || !account || !('api_usage' in account) || user?.username !== 'default' ||
      !user.social_accounts || !q || !Array.isArray(schedule?.scheduled_posts) ||
      !Array.isArray(history?.history)) throw new Error('network');
  const u = account.api_usage ?? {};
  const usage = {
    remaining: count(u.remaining), limit: count(u.limit), used: count(u.used), reset: iso(u.resets_at),
    unlimited: u.unlimited === true, xLinks: typeof account.x_links?.entitled === 'boolean' ? account.x_links.entitled : null,
  };
  const accounts = platforms.map(platform => {
    const a = user.social_accounts[platform], reauth = a?.reauth_required === true;
    return { platform, handle: (text(a?.handle) || text(a?.username)).replace(/^@+/, ''), connected: !!a && typeof a === 'object' && !reauth, reauth };
  });
  const slots = (q.effective_slots ?? q.slots ?? []).filter(s => valid(s?.hour, 23) && valid(s?.minute, 59))
    .slice(0, 24).map(({ hour, minute }) => ({ hour, minute }));
  const days = (q.days_of_week ?? []).filter(n => valid(n, 6)).slice(0, 7);
  const scheduled = [], past = [];
  for (const job of schedule.scheduled_posts.slice(0, 100)) {
    if (job?.profile_username !== 'default' || !Array.isArray(job.platforms)) continue;
    const time = iso(job.scheduled_date);
    if (!time) continue;
    for (const platform of platforms) {
      if (!job.platforms.includes(platform)) continue;
      const variant = job.platform_content?.[platform];
      const title = text(variant?.title) || text(variant?.caption) || text(job.title) || text(job.caption);
      scheduled.push({ time, platform, title });
    }
  }
  for (const row of history.history) {
    if (row?.profile_username !== 'default' || !platforms.includes(row.platform) || typeof row.success !== 'boolean') continue;
    const { platform, success } = row, time = iso(row.upload_timestamp);
    if (!time) continue;
    past.push({ time, platform, title: text(row.post_title) || text(row.post_caption),
      url: success ? publicLink(platform, row.post_url) : '', success });
  }
  return {
    mode: 'live', at: iso(at), issue: '', usage, accounts,
    queue: { configured: queue.configured === true, timezone: text(q.timezone), slots, days },
    scheduled: scheduled.sort((a,b) => a.time.localeCompare(b.time)),
    history: past.sort((a,b) => b.time.localeCompare(a.time)).slice(0,20),
  };
}

async function get(path, key) {
  const response = await fetch('https://api.upload-post.com/api/uploadposts/' + path, {
    method: 'GET', redirect: 'error', signal: AbortSignal.timeout(6000),
    headers: { Authorization: 'Apikey ' + key, Accept: 'application/json' },
  });
  if (response.status === 401 || response.status === 403) throw new Error('auth');
  if (response.status === 429) throw new Error('rate-limit');
  if (!response.ok) throw new Error('network');
  const data = await response.json();
  if (data?.success === false) throw new Error('network');
  return data;
}

function fallback(env, issue) {
  try {
    const { at, raw } = JSON.parse(env.SOCIAL_SNAPSHOT);
    return { ...normalize(raw, at), mode: issue === 'missing-key' ? 'snapshot' : 'stale', issue };
  } catch {
    return { mode: 'unavailable', at: null, issue,
      usage: { remaining:null, limit:null, used:null, reset:null, unlimited:false, xLinks:null },
      accounts: [], queue: { configured:false, timezone:'', slots:[], days:[] }, scheduled:[], history:[] };
  }
}

// Only cache completed, sanitized results in this isolate for one bindings object.
// A new Worker secret version gets a new env. Never share a fetch promise between requests.
const cache = new WeakMap();
async function getSocial(env) {
  const key = env.UPLOAD_POST_API_KEY?.trim();
  if (!key) return fallback(env, 'missing-key');
  const last = cache.get(env);
  if (last && last.until > Date.now()) return last.data;
  let data;
  try {
    const rows = await Promise.all(Object.entries(paths).map(async ([k,path]) => [k, await get(path, key)]));
    data = normalize(Object.fromEntries(rows), new Date().toISOString());
  } catch (err) {
    const issue = ['auth','rate-limit'].includes(err?.message) ? err.message : 'network';
    data = last?.data.at && issue !== 'auth' ? { ...last.data, mode:'stale', issue } : fallback(env, issue);
  }
  cache.set(env, { data, until: Date.now() + (data.issue === 'rate-limit' ? 60000 : 20000) });
  return data;
}

const DAY = 86400000, JST = 32400000;
async function traffic(db) {
  const now = Date.now(), start = Math.floor((now + JST) / DAY) * DAY - JST - 6 * DAY;
  // First tagged arrival per browser/session/JST day. Earlier starts do not convert.
  const { results } = await db.prepare(`
    WITH sessions AS (
      SELECT CAST((created - ?1) / 86400000 AS INTEGER) AS d,
        MIN(CASE WHEN kind='page' AND source='social' THEN created END) AS arrival,
        MAX(CASE WHEN kind='start' THEN created END) AS played
      FROM dev_telemetry
      WHERE created >= ?1 AND created <= ?2 AND session_id <> ''
        AND (kind='start' OR (kind='page' AND source='social'))
      GROUP BY d, browser_id, session_id
    )
    SELECT d, COUNT(*) visits, SUM(CASE WHEN played >= arrival THEN 1 ELSE 0 END) playing
    FROM sessions WHERE arrival IS NOT NULL GROUP BY d
  `).bind(start, now).all();
  const days = Array.from({ length:7 }, (_,i) => {
    const row = results.find(r => r.d === i);
    return { date: new Date(start + i*DAY + JST).toISOString().slice(0,10),
      visits: row?.visits ?? 0, playing: row?.playing ?? 0 };
  });
  return { at: new Date(now).toISOString(), days };
}

export async function socialData(env) {
  const [social, visits] = await Promise.all([getSocial(env), traffic(env.DB).catch(() => null)]);
  return { social, traffic: visits };
}
