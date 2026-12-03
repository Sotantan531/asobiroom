# ローカル品質テスト
Node 22.13+（node:sqlite対応）、Python 3、npm、Playwrightブラウザが必要。ルートで:
```sh
node crystal-pop/test-engine.cjs
node ops/test-community.mjs
npm --prefix tests install --no-audit --no-fund
npm --prefix tests exec -- playwright install chromium webkit
npm --prefix tests test
```
テストはカタログの全作品をデスクトップChromium、モバイル相当WebKitで起動し、HTTP、可視の開始ボタン（3D依存のある作品を含む）またはbody、ページ例外、ローカル資産の404をチェック。外部通信はGET/HEADの必要な固定CDN資産以外遮断し、WebSocketとService Workerも禁止。本番の統計などを送信しない。外部フォント等の遮断による見た目の差は別途報告。オンライン対戦、音声、全ゲームの完走、FPS、実機iPhoneは未検証。起動テストはそれらを保証しない。必要な操作テストをゲーム別に追加する。失敗を無視しない。CIは開発基盤とChatGPT第2段階専用ブランチへのpushおよび手動実行のみ。標準Linuxランナー、25分上限、成果物1日保持。verifyで全スイートを実行。公開・デプロイなし。テスト出力は公開配信に含めない。

## プレイ監査

起動テストと同じ localhost・リクエスト隔離を使い、作品別に操作、
画面と約2.5秒のフレーム間隔を記録する。標準プロジェクトは PC Chromium と
iPhone 13 相当 WebKit（390×844）。WebKit が利用できない実行環境の比較用として
`ASOBI_AUDIT_MOBILE_CHROMIUM=1` で同じ縦画面サイズの Chromium を選択できる。
モバイルプロジェクトのボタンはタップで操作する。ドラッグは Chromium の
モバイルプロジェクトでタッチ、WebKit ではマウスとして記録する。
横画面はタイトルの表示を保存する。

```sh
npm --prefix tests run audit
```

出力先は `tests/audit-results/`。リビジョンごとに
`ASOBI_AUDIT_OUTPUT_DIR` で別ディレクトリを指定し、同条件の前後比較に使う。
`observation.json` は操作、レンダリング環境に依存する rAF の頻度と p95 間隔、
Navigation Timing の loadEventEnd、利用可能な場合は Chromium の概算JSヒープ、
水平オーバーフロー、ページ例外とローカル HTTP エラーを記録する。
rAF はGPUのフレーム完了時間を表さず、JSヒープはGPU・プロセス全体のメモリを含まない。
試行の到達点と未確認項目は監査記録を参照。

ネットワークから依存を取得できない場合は、固定バージョンの上流資産を
以下の相対パスで事前取得し、親ディレクトリを `ASOBI_TEST_CDN_DIR` に指定する。
対象は Three.js 0.170.0 の `build/three.module.js`、
`examples/jsm/utils/BufferGeometryUtils.js`、`examples/jsm/environments/RoomEnvironment.js` と、
cannon-es 0.20.0 の `dist/cannon-es.js`。
隔離ルートは許可した固定URLにだけローカルファイルを返す。

PC Chromium ではクイズ3作品のBGMを開始し、オーディオ出力先の直前でサンプルの
RMSを採って、消音ボタンで信号が下がることも確認する。
`npm --prefix tests run audit -- --project=desktop --grep='BGM signal'` で単独実行できる。
この測定の対象はブラウザ内の信号。音質・定位・スピーカー出力は試聴で確認する。

## 同じコミットで一括実行

依存と両ブラウザをインストールした後、リポジトリのルートで実行する。

```sh
git rev-parse HEAD
npm --prefix tests run verify
```

クリスタル・ポップ、コミュニティ、隔離区画02・スポーツ採点・固定刻み・カタログ検索・深海出題集合の単体試験、28件のブラウザ起動・ホーム検索、
全作品の操作監査、PC ChromiumのBGMを順番に実行する。
途中で失敗しても後続のスイートを実行し、最後に失敗を返す。
隔離区画02の操作監査は「やさしい」を使い、表示の切替と敗北後の復帰を検証する。
難易度別の無入力時の接近時間とフラッシュ条件は独立したルールテストで検証する。

第3段階では bowling-replay.test.mjs とボウリング操作監査のリプレイ・得点不変検証を追加。リプレイ画像は audit-results の対象シナリオに記録する。

第3段階第二弾では操作監査にガンマンの5試行の表示、ドボンの全11択復習（ドボン1つ）、2択終了時の復習入口を追加。これらは表示・操作の検証であり、全問題の事実確認や実機の公平性を保証しない。

quiz-bank.test.mjs は実際のクイズ全データを隔離したNode VMで読み込み、ID・選択肢・正解キー・難易度・説明の整合性、深海の10問選択を検査する。正解の事実性は別途出典確認が必要。

第5段階：crystal-practice.test.cjs で5種の練習配置と競技モードの独立性を検査。smokeのcrystal practice is isolated and repeatableで実際の入力・加点・再配置・退出・記録呼出しの不変性を検査する。

ボウリングの実物理エンジンを使う bowling-pin-action.test.mjs：規格値、静止、揺れからの復元、複数の固定投球、COM高さ・ガター・掃除を検査する。vendored cannon-esを使用し外部通信なし。現実との完全な同等性は検査しない。
