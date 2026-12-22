# D1 統計の読み取り削減案

対象は stats-worker.mjs と認証済み DEV の dev-acquisition.mjs。ゲームや外部 API の仕様は変更しない。コードを置くだけでは統計 Worker の新しい読み方は有効にならない。DEV と公開統計の DB が共通の環境では、DEV の操作でもこの移行を行わない。

## 集計の仕様

- 人気順は JST 当日、直近 7×24 時間、直近 30×24 時間、全期間。日別と累計を使い、7日・30日の最初の端数だけ zero_events_created で区間検索する。開始時刻を含み、次の JST 0 時を含まない。端数がないときは空区間。人気順の sector-01 と通信上の sector-09 を区別する。
- activity は JST 0 時、月曜 0 時、月初 0 時、全期間。対象は plays、末尾が _play のキー、site_visit。新しい命名規則を採る場合は移行 SQL と境界集計を併せて改修する。day=0 は累計専用で、JST 0 時の UNIX ミリ秒とは一致しない。
- XP は日別・元の ID 別に最初の時刻と合計を保持する。読み取り時点の別名を反映してから XP 降順、初回時刻昇順で上位 20 件を決める。プロフィール変更・不適切名の非表示・直近 12 件の開始速報・XP 上限の判定は既存仕様を維持する。
- records は設問別の全履歴集計と best の最大値を維持する。低頻度のこの読み取りは従来方式のまま。設問数に比例する追加書き込みを避けた。records 経由の plays は人気順と activity に反映される。
- 集客分析は 4 パネルで 1 文を共有する。対象期間は JST の初日から集計時刻の直前まで。期間より前にページ記録があるセッションは除外し、同時刻は ID 順で最初の入口を決める。開始済みセッションを一度だけ、ゲーム別では異なるゲームごとに一度数える。dev_telemetry_time と dev_telemetry_session を利用する。Google 側の集計、秘密情報の扱い、画面、認証は変更しない。

## ネットワーク不要の検証

Node.js 22.13 以上。リポジトリのルートで次を実行する。

```sh
node --test ops/test-stats-rollups.mjs ops/test-acquisition-reads.mjs ops/test-game-metrics.mjs ops/test-community.mjs
```

test-stats-rollups はメモリ上の SQLite で旧経路と新経路の HTTP 応答を比較し、実行計画も検査する。120 日間、各日 100 件、各イベントに 3 指標の合成例では、人気順の入力は 12,000 件から境界 98 件と集計 93 行になる。XP の検証例は週初めの月曜、当日 100 件、5 人。これらは集計対象の件数であり、索引・仮想表・準備状態の確認等を含む D1 の rows_read 実測値ではない。データ分布で効果は変わる。

## 隔離した環境での導入確認

1. 実際に配信する Worker のクエリ、ゲーム ID、バインディングと対象リビジョンを照合する。統計 Worker と DEV のコードは別々に扱う。公開中のゲームの追加・削除をこの変更に混ぜない。
2. 本番と異なる隔離 DB で zero_events と community_events の ID 一意性、created が非負の整数ミリ秒、delta_json が正常な計測 JSON、zero_events_created 索引の存在を確認する。community-schema.sql、identity-schema.sql、dev-usage-schema.sql が前提。入力は追記専用の INSERT OR IGNORE とする。REPLACE、トリガー無効化、手動の派生表変更には対応しない。
3. stats-rollups-v1.sql は単一トランザクションで実行する。D1 の場合はファイル全体を文字列として信頼できる管理処理で次のように渡す。公開ルートやリクエスト処理からは呼ばない。トリガー内部のセミコロンでは分割しない。

```js
const statements = migrationText.split(/^-- statement\r?$/m).map(s => s.trim()).filter(Boolean);
await isolatedDB.batch(statements.map(s => isolatedDB.prepare(s)));
```

4. 初回と再構築では元ログの走査と派生表の再作成分を見込む。失敗したら分割適用せず旧経路を維持する。stats_ready_v1 の id=1 と既存ログから再計算した値の一致を確認する。移行後は受理した計測キーごとに日別と累計の 2 件、コミュニティイベントごとに 1 件の追加更新が発生する。索引やトリガーを含む実負荷は隔離環境で rows_read と rows_written の両方を確認する。
5. stats-rollup-queries.mjs を含めて統計 Worker を構成し、隔離環境でのみ STATS_ROLLUPS_V1 を文字列の 1 に設定して比較する。未設定時は旧 SQL を使う。新経路は同一 batch で準備状態を確認する。元ログの UPDATE・DELETE で準備状態が解除されると旧 SQL に戻る。移行前の表欠落にも対応し、上限超過などのエラー時に全走査で再試行しない。集客分析はこの設定に依存しない。
6. 切り戻しは設定を解除し、必要なら旧 Worker に戻す。設定解除だけではトリガーによる書き込みは続く。完全に撤回するときは旧経路への復帰を確認し、承認済みの対象で stats_counts_*_v1 と stats_xp_*_v1 の各 insert / update / delete トリガーのみを停止してから派生表を扱う。元ログを削除しない。再有効化前には移行を丸ごと再実行する。

本番変更、課金、運用データを使った実測はこの検証に含まない。

## DEV での比較

認証済みの `/dev/control/stats-check/` は `STATS_TEST_DB` の合成データだけを読み取る。統計 Worker の公開 URL を呼ばず、既存の DB への代替接続もしない。比較のたびに旧 SQL も走るので自動更新は行わない。集客・検索分析の通常画面は既存の接続先を維持し、1 文の SQL を利用する。

- `node ops/test-isolated-d1.mjs` で画面の未測定表示と新旧比較をメモリ内で検証する。
- `node ops/test-isolated-d1.mjs --plan` は、未使用の検証専用 DB 向けの SQL と期待行を JSON で出力する。対象は asobiroom-stats-rollups-dev に限定する。実行前に識別子と名前の両方を確認する。
- 初回のみ、空 DB を確認後、setup、migration、verifyWrites の順で一括実行する。この 3 組は DDL と合成データを含む。重複 ID を再送しても一度だけ加算されることを照合する。初期データは 640 件の計測、240 件の XP イベント、90 件のテレメトリ。実際のプレイヤーの履歴は不要。
- assertions は読み取り専用。先頭は合成データ識別用の 1 文で、以降は groups の順で oldQueries 件、newQueries 件を比較する。各 SQL と params を指定し、結果を expected と比較する。各組の meta.rows_read を加算し、報告する。全ての集計で meta.rows_written は 0 であること。初期作成とトリガーによる追加書き込みは別に評価する。
