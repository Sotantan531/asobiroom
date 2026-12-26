// Called after DEV login. No caller-supplied SQL, date, API path or database.
import stats, { popularity } from './stats-worker.mjs';
import { localReport } from './dev-acquisition.mjs';
import { reference } from './acquisition-reference.mjs';

const fixedTime = Date.parse('2026-12-23T12:00:00+09:00');
const labels = ['人気順（全期間・今日・7日・30日）','訪問・プレイ（累計）','XP・直近の開始速報','集客分析（28日）','ゲーム記録（全期間）','速報だけの更新（同じ12件を比較）'];
const asNumber = value => Number.isSafeInteger(value) ? value.toLocaleString('ja-JP') : '—';

async function measure(db, index, enabled) {
  let read = 0, written = 0, queries = 0, usedSummary = false;
  function account(row) {
    if (!row.success || !Number.isSafeInteger(row.meta?.rows_read) || !Number.isSafeInteger(row.meta?.rows_written)) {
      throw Error('Missing D1 counters');
    }
    read += row.meta.rows_read;
    written += row.meta.rows_written;
    queries++;
    return row;
  }
  const DB = {
    prepare(sql) {
      if (!/^\s*(SELECT|WITH)\b/i.test(sql)) throw Error('Only reports allowed');
      let stmt = db.prepare(sql);
      return {
        get rawStatement() { return stmt; },
        bind(...args) { stmt = stmt.bind(...args); return this; },
        async all() { return account(await stmt.all()); },
      };
    },
    async batch(statements) {
      const rows = await db.batch(statements.map(s => s.rawStatement));
      usedSummary = rows[0]?.results?.[0]?.id === 1;
      return rows.map(account);
    },
  };
  const env = {DB, STATS_ROLLUPS_V1:enabled?'1':'0', STATS_RECORDS_V1:enabled?'1':'0'};
  let data;
  if (index === 3) {
    data = await (enabled ? localReport : reference)(DB,28,fixedTime);
  } else {
    const path = ['popularity','activity?period=all','community?period=all',null,'records',
      enabled?'community?period=all&view=feed':'community?period=all'][index];
    const request = new Request('https://stats.invalid/api/'+path);
    const res = index === 0 ? await popularity(request,env,fixedTime) : await stats.fetch(request,env);
    if (!res.ok || (enabled && index!==5 && !usedSummary)) throw Error('Summary not active');
    data = await res.json();
    if (index === 5) {
      if (!Array.isArray(data.feed) || (enabled && 'leaderboard' in data)) throw Error('Invalid feed');
      data = data.feed;
    }
  }
  if (written !== 0) throw Error('Unexpected write');
  return {data,read,queries};
}

export async function checkStats(db) {
  const ready = await db.prepare("SELECT id FROM dev_stats_fixture WHERE id='synthetic-v1'").all();
  if (ready.results[0]?.id !== 'synthetic-v1') throw Error('Test data not ready');
  const rows = [];
  for (const [index,label] of labels.entries()) {
    const before = await measure(db,index,false);
    const after = await measure(db,index,true);
    const match = JSON.stringify(before.data) === JSON.stringify(after.data);
    rows.push({label,match,before:before.read,after:after.read,oldQueries:before.queries,newQueries:after.queries});
  }
  return rows;
}

export async function statsCheckPage(env) {
  const intro = '<p>検証専用 D1 ／ 合成データのみ</p><p class="note">2026年12月23日 12時（日本時間）を基準に、同じ入力で集計結果と読み取り行数を比較します。公開サイトの利用者数や削減率を示す値ではありません。速報だけの更新ではランキングの再取得を省きます。</p>';
  let rows;
  try { rows = await checkStats(env.STATS_TEST_DB); }
  catch {
    return intro+'<section class="panel"><h2>未測定</h2><p>検証データの準備中、または D1 の利用制限などで比較できませんでした。</p></section>';
  }
  const delta = (a,b) => a>0 ? ((b-a)*100/a).toFixed(1)+'%' : '—';
  const tr = rows.map(r=>'<tr><td>'+r.label+'</td><td>'+(r.match?'一致':'要確認')+'</td><td>'+asNumber(r.before)+'</td><td>'+asNumber(r.after)+'</td><td>'+delta(r.before,r.after)+'</td></tr>').join('');
  return intro+'<section class="panel"><h2>集計結果と読み取り行数</h2><div class="scroll"><table><thead><tr><th>集計</th><th>結果</th><th>変更前</th><th>変更後</th><th>増減</th></tr></thead><tbody>'+tr+'</tbody></table></div><p class="note">各行は1回あたりの D1 rows_read です。新方式の準備確認を含みます。初期移行と記録時の書き込みは含みません。</p></section>';
}
