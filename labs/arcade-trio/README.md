# asobiroom DEV ミニゲーム3作

ベース 8160710。python build.py で各ゲームの自己完結HTMLと Workers 用 trio.mjs を生成する。認証済みの共有DEVでのみ portal.mjs の registerTrio を現行 worker.js に適用し、trio.mjs を追加する。公開サイトには組み込まない。DEVプロフィール表示名を参照し、開始数・終了数・最高点と音量は専用の端末内ストレージに保存。外部リクエストは行わない。

## 検証

Chromium 131 ヘッドレス、DPR1。CHROME を実行ファイルに設定し、Playwright Python で python check.py と python flows.py を実行。後者はブラウザの描画時刻と乱数を固定して操作する。各行の必須項目は本番公開前に再確認する。

|対象|必須のゲーム進行|DEV表示・操作|本番連携・公開資材|
|---|---|---|---|
|hanabi|PASS 初弾300点、45秒終了、再挑戦|PASS 4サイズ、停止・再開|NOT VERIFIED 公開を保留|
|koori|PASS 12面最短12000点、再挑戦|PASS 4サイズ、停止・再開|NOT VERIFIED 公開を保留|
|sushi|PASS 3ミス終了、再挑戦、ロジック単体で全12組|PASS 4サイズ、停止・再開|NOT VERIFIED 公開を保留|

4サイズは 390×844、320×568、844×390、1280×800。実機とSafariはNOT VERIFIED。全作共通で公開用ランキング、統計、速報、プロフィール連携、お気に入り、カタログ画像、SEOは本番前の必須残作業。広告とマルチプレイは今回対象外。描画は独自Canvas、音はWeb Audioの効果音のみ。DEVロールバック候補は a3575a6e-af13-445d-8097-8074254e160c（後続の変更がある場合は差分のみ戻す）。
