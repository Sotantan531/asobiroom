# 俺は回転寿司。 開発版

Asobiroom の認証付き DEV 統合一覧から開く一人用ゲーム。作品 ID は `ore-sushi`、入口は `/dev/ore-sushi/`、一覧へ戻るリンクは `/dev/#builds`。本番用のゲーム台帳、広告、サイトマップ、スコア、統計には接続しない。

## 構成

- `ore-sushi/rules.js` はブラウザーとスコア検証で共有するシミュレーション。単位は m と秒。6 m の直線2本と半径2 m の半円2つをつないだ一周約24.57 m の閉路で、物理更新は120 Hz。皿の質量による加速、慣性、ジャンプの先行入力、着地の反動、他の皿との衝突を扱う。
- `scene.js`、`belt.js`、`lens.js`、`motion.js` が Three.js の追従カメラ、周回レーン、反射、被写界深度、警告とスピードの演出を担当する。自動画質は描画解像度と遠距離の人物 LOD を調整する。高画質は皿を中心とする 512 角のシャドウマップを使い、浮動小数点描画が可能な端末では解像度を縦横半分にして近距離の環境遮蔽を計算する。握る指・判定・得点は画質に依存しない。
- 低・中画質では被写界深度用のミップマップを作らない。浮動小数点の描画バッファーに対応していれば、全画質で最終描画の際に輝度差から輪郭の向きを求め、輪郭に沿って補間する。マルチサンプリング用の追加バッファーは確保しない。非対応なら直接描画する。
- `food.js` は陶器・シャリ・ネタを曲面から作る。米粒やいくらはインスタンス描画。ゲーム中の高精細モデルと簡略モデルは形状を共有して必要なときに構築する。別途、詳細モデルを取り出す GLB 書き出し機能を用意した。
- `people.js`、`guest-skin.js`、`guest-faces.js` は38ボーンの上半身と両腕、手指のスキニング、二関節 IK、まばたき・口・笑顔のモーフを使う。皿の直径は170 mm。攻撃の時刻と皿の位置をもとにリム上に目標を置く。捕獲は到達時の横位置と高さで判定する。箸はテーブルに置いた後に現れる。
- `room.js`、`room-geometry.js` は区画ごとに店内のメッシュを結合し、視錐台で表示範囲を絞る。店内の木部などに Blender Cycles のベイク結果を使う。反射は Three.js の環境光を事前に計算した CubeUV テクスチャ。
- `main.js` と `style.css` は操作、結果、設定、画像保存、シェアを担当する。X の投稿画面はボタンを押した場合だけ開く。設定で表示できる FPS は端末上の描画間隔だけを使い、送信しない。
- `audio.js` は専用に生成した `march.mp3` と `dining.mp3`、Web Audio の合成効果音を使用する。音量、消音と一時停止状態を反映する。

## 結果の共有

結果から 1080 × 1350 の PNG を保存できる。横画面でも皿が切れないよう、保存時に捕獲の瞬間を縦構図で再描画する。対応ブラウザーでは「動画を作成」で捕獲前の最大8秒間と食事、最終成績を含む縦長の動画を作る。動画化には走行時間にかかわらず `highlights.js` の小さな入力履歴（1,920バイト）と交互に更新する2つの状態だけを使う。スコア用の履歴とは独立している。動画にはプレイヤー名、通知などの画面情報やマイク音声を含めない。

作成するときだけ `movie.js`、`encode.js`、`mp4.js` を読み込む。WebCodecs 対応環境では 720 × 1280、24 fps の H.264 と、利用可能なら AAC、次に Opus を使い MP4 を生成する。消音時は映像のみ。音声は読み込み済みの素材と効果音を OfflineAudioContext で同期する。必要なエンコーダーがなければ MediaRecorder で端末対応の MP4 または WebM を実時間で作成する。この場合は描画速度によってコマ落ちがあり得る。動画作成は中止可能。端末から外部への共有はシステムの共有画面でプレイヤーが選ぶ。X の投稿画面には成績を含む本文だけを渡し、画像や動画の添付・投稿を自動実行しない。

## 記録

共通テーマ、お気に入り、最近遊んだゲーム、DEV のプロフィールと端末進捗を利用する。共通公開設定、ログアウト、ゲーム内の登録設定を尊重する。端末ベストと称号はローカルに保存する。DEV の開始と終了は `devArcade.record` を使い、通常版のテレメトリ送信スクリプトは読み込まない。

ゲーム開始時に使い切りのチケットを受け取り、捕獲時に入力の変化、寿司、経過ステップ数とスコアを送る。サーバーが実時間とのずれを検査し、同じシミュレーションで捕獲と点数を再現した場合だけ確定する。プレイ中の定期通信はない。読み取りはランキングを開いたときに行い、同じ条件のリクエストを15秒間まとめる。期間は通算か日本時間の月曜日0時始まり。全種と寿司別に各人の最高記録だけを保持する。上位20件を取得し、同点は同順位。名前は NFKC で正規化し制御文字を除去する。

D1 は既存の `asobiroom-stats-rollups-dev` だけを使用する。専用サービスの `DB` はこの検証 DB を指す。親ポータルの `DB` を参照しない。`schema.sql` は専用の3表、3索引と3トリガーを追加する。各ベストの条件付き UPSERT 4件とチケットの消費、順位取得は D1 の同じバッチで実行する。いずれかの失敗時にはすべてロールバックする。14日を過ぎたチケットは開始時に約1/16の確率で最大64件ずつ整理する。開始の上限は端末 ID 当たり1時間120件。実行中の時間制限はない。サーバー再生は1回につき2時間、入力変化65,000件、600 KBまでで、超過時は端末にベストを残す。チケットは24時間で失効する。端末 ID は本人認証ではなく、改造クライアントの完全な防止は保証しない。

通算総合の順位は、得点を256点ずつ区切り、各区間の人数と点数ごとの人数を `sushi_dev_bands` に保存して求める。より高い区間の合計に、本人の区間内で上回った人数だけを加える。同点順位は保ち、上位者全員の個人レコードの走査を避ける。集計表には名前やIDを残さない。通算総合の初回登録時に集計表を1回、更新時に旧点数と新点数を各1回更新する。同点と自己ベスト未満では集計表を更新しない。旧版でも記録がずれないよう、集計はテーブルのトリガーで行う。更新時は専用の検証DBで `schema.sql` の追加部分を適用し、既存ベストの人数と集計表の合計が一致することを確認してから新版に切り替える。

## 検証

リポジトリ直下で Node.js 24 と Python 3、Playwright と Chromium を使う。ビルド先には未使用のディレクトリを指定する。ローカルサーバーではメモリー内の SQLite だけを使う。

```sh
node ops/ore-sushi/test.mjs
node ops/ore-sushi/test-records.mjs
node ops/ore-sushi/test-volume.mjs
node ops/ore-sushi/test-food.mjs
node ops/ore-sushi/test-people.mjs
node ops/ore-sushi/test-room.mjs
node ops/ore-sushi/build.mjs /tmp/ore-sushi-build
node ops/ore-sushi/test-build.mjs /tmp/ore-sushi-build
node ops/ore-sushi/local.mjs /tmp/ore-sushi-build 4319
```

`test-volume.mjs` はメモリー内に2万件のベストを用意し、上位20件の順序、同点順位、週間の分離、同点時にベストと集計を更新しないことを確認する。区間の境界、過去の記録の移行、失敗時のロールバックと再試行も検査する。これは順位ロジックと書き込み件数の確認用で、実際のD1の応答時間や請求対象の行数は測らない。

追加の実行環境テストでは、リポジトリの外に Miniflare 5.20261217.1 を用意して `node ops/ore-sushi/test-workerd.mjs /tmp/ore-sushi-build /tmp/ore-workerd` を実行する。第2引数は Miniflare をインストールしたディレクトリ。外部へのリクエストを無効にした使い捨ての workerd とローカル D1 を使用する。テスト用認証を通すポータルと実際のビルドをサービス接続し、記録の検証、競合、週間順位、サムネイルと2万件での読み取り行数を確認する。配信用の追加依存はない。

ローカルサーバーの起動後、別のシェルで以下を実行する。

```sh
python ops/ore-sushi/browser.py /tmp/ore-sushi-browser
python ops/ore-sushi/device.py /tmp/ore-sushi-device
python ops/ore-sushi/smoke.py /tmp/ore-sushi-clock
python ops/ore-sushi/perf.py /tmp/ore-sushi-perf.json 390 844 auto 270
python ops/ore-sushi/video.py /tmp/ore-sushi-video
python ops/ore-sushi/video.py /tmp/ore-sushi-muted mute
python ops/ore-sushi/video.py /tmp/ore-sushi-expert expert
python ops/ore-sushi/video.py /tmp/ore-sushi-fallback fallback
```

`browser.py` はテストタブの時計を制御してマルチタッチ、キーボード、UI、保存画像、スコア、順位、長い走行、7種類の攻撃と両手回避の加点を調べる。`smoke.py` は実時間で起動、捕獲、再試行、通信失敗、再接続、再読み込みを確認する。`perf.py` は自動操作の計測用で、外部送信とランキングを無効にする。クラウドでの CPU レンダリングの結果は実機 FPS と区別する。`video.py` は H.264 の WebCodecs が使える Chromium と ffprobe 用。実時間で動画作成の中止、再作成、保存、再生とフレーム数、音声の有無・同期を検証する。expert 指定時だけ入力を制御して12周の走行を早送りし、直近8秒の復元と共有文、保存画像も確認する。fallback 指定時は VideoEncoder を無効にし、MediaRecorder と模擬のファイル共有をテストする。実際に外部への投稿は行わない。

`device.py` は Chromium のセーフエリア指定で縦横の操作領域を検査する。描画の合間の短い入力、WebGL コンテキストの喪失と復帰、リトライ時の形状とテクスチャ数、浮動小数点描画に対応しない場合の処理も検証する。メモリーの測定部分では明示的なガベージコレクションを使う。

別の描画エンジンを確認する場合は WebKitGTK 4.1 と PyGObject のある Linux 環境で `python3 ops/ore-sushi/webkit.py /tmp/ore-webkit` を実行する。仮想画面は Xvfb でも可。iOS の実機計測とは別に扱う。

## アセット

- `make-food-textures.py` が食品の色と法線のアトラスを生成する。`print-room.py` が看板、木目やメニューなどのアトラスを作る。`bake-room.py` は Blender 用。`bake-reflections.py` はオフラインで環境マップの粗さ別の反射を計算する。
- `guests.webp` はこのゲーム用の架空の人物の顔のテクスチャ。顔と髪の曲面は `guest-faces.js` にある。`make-skin.py` は指の関節の皺、肌、爪や衣服の織り目を `fabric.webp` に生成する。実在チェーンの客、ロゴや店舗写真は使っていない。
- `logo.py` が Reggae One の題字を生成する。`covers.py` はゲーム内の実際の手と寿司を撮影し、`ore-sushi/covers/` に DEV 限定の横長、縦長、一覧サムネイル、プレイ画像を保存する。
- `export-food.mjs` はブラウザー版と同じ高精細形状を使い、1ファイル内に6種類の皿と寿司を名前付きで書き出す。インスタンスの色と配置を展開し、2枚の PNG を埋め込む。ImageMagick の convert が必要。

```sh
node ops/ore-sushi/export-food.mjs /tmp/ore-sushi.glb
blender -b --factory-startup --python-exit-code 1 -P ops/ore-sushi/check-glb.py -- /tmp/ore-sushi.glb
```

## DEV 反映の範囲

専用の `asobiroom-ore-sushi-dev` はサービスバインディング専用。公開サブドメイン、プレビュー URL、外部ルートは付けない。受理する内部ホストは `ore-sushi.invalid` のみ。DEV 配信は noindex。専用ビルドにはリポジトリの Three.js、ブランドアイコン、テーマを同梱する。

`portal.mjs` の `patchPortal` は初回登録用。共有 `asobiroom-dev` の稼働版の `worker.js` に、一覧項目、サムネイル、認証後のゲートウェイだけを加える。親の既存モジュールと全バインディングを維持し、`ORE_SUSHI` を追加する。検証していないリビジョンは配信しない。登録済みの状態で二重登録を試みると失敗する。新版を切り替える際は配信中のバージョンと最新アップロードが一致すること、および待機版が全設定を継承したことを確認する。直前の稼働版 ID を記録し、競合があれば新しい稼働版を基準に再確認する。

更新時は `rollPortal` で一覧のサムネイルのリビジョンとサービス応答の検証条件だけを更新する。共有側から先に切り替え、次に専用サービスを100%新版にする。切り替え中と切り戻し時にも認証が維持されるよう、検証済みの当該版と直前の一版だけを受理し、配信中の版は Cloudflare のデプロイ履歴と配信内容の両方で照合する。
