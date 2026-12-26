# 弓道の通信対戦

## 構成

既存のゲーム画面から通信対戦を選ぶと `kyudo-range/online.js` が起動する。個人戦では各自が1人、団体戦では各自が自チームの3〜6人全員を操作する。観戦者専用の参加枠や、同じチームへの複数端末の参加は設けていない。男女別立ちは名簿の順を性別ごとに維持し、各チームで男子、女子の順に進む。

* `online-desk.js` が部屋・準備・成績・操作画面を担当する。`online-scene.js` と `shooter.js` はゲーム本体と同じレンダラー、弓具、人物、道場、音、カメラを使う。
* `online-net.js` がHTTP接続とWebSocketの再接続を管理する。復帰用の部屋番号と乱数チケットはそのタブの `sessionStorage` だけに保存する。チケットはURLに含めない。リロード後はオンライン対戦を開き「切断した対戦に戻る」を選ぶ。
* `ops/kyudo-worker.mjs` が入口の検査と部屋の寿命を管理する。ランダム対戦は正規化した同一の競技条件ごとに1つの `KyudoQueue`、対戦は部屋ごとに1つの `KyudoRoom` を割り当てる。コード参加では作成者の条件を共有する。
* `ops/kyudo-referee.mjs` が手番、準備状態、時間、照準の移動範囲・速度を検査し、`kyudo-range/online-rules.js`、`anchor.js`、`flight.js` で射形、疲労、矢速、弾道、地面や的との交点を計算する。クライアントは時刻、的中、点数、勝敗を送れない。各組の横風と初期の狙いは同一で、先攻は競射ごとに交替する。遠近は的面の延長面での距離をミリメートルに丸める。接地が先の矢は有効な距離の矢に次ぎ、同値や両者接地は再競射とする。
* 表示名はプロフィールと名簿を初期値とし、公開用に絞った項目だけを相手に渡す。参加名は本人確認済みのアカウント名を保証しない。開始・完了は既存の `asobiActivity` と `asobiPlayer` に渡す。対戦の自由なルールや棄権による勝敗は公開ランキングへ送らない。チケット保護と入力検査だけでは、自動化された正常入力の完全な識別はできない。

## 遠的60m

遠的射場から開くと記録会で選んだ的を表示する。どの道場からでも対戦画面で近的・遠的を選び直せる。競技条件の `target` で距離と採点方式を指定し、サーバーもクライアントもこれを基準にする。部屋コードでは作成者の条件を採用する。ランダム対戦では距離、的、種別、立ち人数、射数、区分が合う相手を探す。遠的では近的専用の競射条件は照合しない。

* `enteki` は五色的。10・9・7・5・3点の合計、同点なら的中数で決める。外れは0点。会心による加点はない。
* `entekiKasumi` は霞的。的中数のみで決める。
* いずれも個人または団体で各自2射か4射。決着しなければ同じ的で各自1射ずつ競射し、先攻を入れ替える。競射ごとに独立して集計する。
* 屋外の共通の射位で一人ずつ交替する。両者は同じ射場、風、矢所、採点結果を見る。会の目盛りは射手だけに表示する。準備のスキップは射手の手番だけ受け付け、両端末で弓構えに進む。呼吸、引き始め、制限時間は変更しない。的の寸法と境界判定は[遠的の資料](KYUDO-ENTEKI-SOURCES.md)を参照。
* 通信仕様はv2。v1の接続と保存済みの対戦は近的のみ引き続き扱う。遠的への旧版の参加は拒否する。

## 接続と保存

| 環境 | 対戦の入口 | Worker |
| --- | --- | --- |
| ローカル | `http://127.0.0.1:8791/kyudo-online/` | `CHANNEL=local` の workerd |
| DEV | `https://asobiroom-dev.aza106302.workers.dev/kyudo-online/` | 非公開の `asobiroom-kyudo-online-dev` |
| 本番 | `https://asobiroom-kyudo-online.aza106302.workers.dev/kyudo-online/` | `asobiroom-kyudo-online` |

DEVは既存ポータルの認証に成功した後にのみサービスバインディングで専用Workerへ転送する。パス、メソッド、Origin、JSON本文、WebSocketのUpgradeと101応答を保ち、認証用CookieやAuthorizationを渡さない。DEV専用Workerの公開URLは無効のままにする。設定の `CHANNEL` と許可Originは環境ごとに固定し、DEVと本番の部屋・待機列・制限カウンターを分離する。共有の `asobiroom-online` は変更しない。

`GET version` でゲーム名、プロトコル、環境を確認できる。`POST match` が参加枠を割り当て、`GET socket/{code}` でWebSocketに切り替え、8秒以内の先頭メッセージでチケットを検査する。切断中の明示的な退出には `POST leave` を使う。HTTPはJSONで最大2048バイト、受信WebSocketはテキストで最大8192文字。入口のレート制限とソケットごとのメッセージ制限を設定する。ブラウザのOrigin検査に加え、再接続も毎回チケットで認証する。

待機は最長180秒、行射は1射65秒、切断猶予は45秒。切断、離席、メニュー表示中も時間は進む。通信が途切れた離れを自動で再送しない。行射が確定していない場合は押し直して続ける。対戦中の確定イベントはSQLite-backed Durable Objectsのストレージに保存し、最新の照準はWebSocket attachmentで休止をまたいで維持する。描画フレームやドラッグごとにDBを更新しない。D1への接続はない。部屋は本戦と直近13回分の確定した競射を保持し、終了120秒後を目安にアラームで消去する。

## ローカル検証

Node.js 24、Wrangler 4、Python版Playwright、Chromiumを使用する。依存パッケージ、状態ファイル、スクリーンショットを公開ディレクトリに置かない。以下をリポジトリ直下から別々の端末で起動する。

```sh
python -m http.server 8771 --bind 127.0.0.1
wrangler dev --config ops/wrangler-kyudo.jsonc --env dev --local --var CHANNEL:local \
  --ip 127.0.0.1 --port 8791 --persist-to /tmp/kyudo-local
```

検証用クライアントの接続先はローカル限定。ブラウザテストは本番プロフィール・統計を含む外部HTTPリクエストを遮断する。クラウド上のソフトウェアGPUでは同時に描画すると遅いため、通常は双方を互換3D、`--gl` ではPC側をWebGL2にして確認できる。`CHROMIUM` で実行ファイルを変更できる。

```sh
node ops/test-kyudo-referee.mjs
node ops/test-kyudo-sockets.mjs
KYUDO_SHOTS=/tmp/kyudo-checks python ops/test-kyudo-online.py 8771 --case all
KYUDO_SHOTS=/tmp/kyudo-gl python ops/test-kyudo-online.py 8771 --case team --gl
wrangler deploy --config ops/wrangler-kyudo.jsonc --env dev --dry-run --minify
wrangler deploy --config ops/wrangler-kyudo.jsonc --env='' --dry-run --minify
```

## 反映と復旧

1. 既存手順に従い、ポータル、対戦Worker、静的ファイルの現行リビジョンと設定を環境ごとに記録する。共通ゲームのWorker、認証、D1や別ゲームの設定には手を加えない。
2. DEV専用Workerを先に反映し、初回のみSQLiteクラスのマイグレーション `v1` を適用する。認証後のポータル経由の接続と更新済みの弓道ファイルを同じ版で確認する。未認証時のアクセス拒否も確認する。
3. 本番への反映はユーザーの許可とDEVの検証成功が前提。対戦Workerと弓道ファイルを対応する版で反映し、既存の公開サイト、認証、統計への影響を確認する。検証用の対戦や架空の記録を本番に送らない。
4. 問題が生じた場合は弓道の静的ファイルと対応するWorkerを記録した直前の版に戻す。初回で戻す版がない場合は新しい接続経路を閉じて旧ゲームに戻す。クラスやデータの削除、共有ポータル全体の上書きは行わない。互換性のない通信変更では `PROTOCOL` を更新し、旧通信を明示的に拒否する。

## 技術資料

* [Cloudflare Durable Objects とWebSocketの休止](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
* [SQLite-backed Durable Object Storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)
* [Durable Object Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)
* [Worker間のサービスバインディング](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/)
* [Workers Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
