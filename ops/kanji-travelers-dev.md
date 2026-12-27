# 漢字トラベラーズ DEV 検証記録

対象はこの文書と同じコミットの kanji-travelers/。前回の開発版 a1a5f44 からの更新。開発中、非公開。実装は既存の Three.js r181（billiards/vendor）、Noto Serif CJK JP Bold の輪郭（OFL.txt）、Blender で生成した4機のGLB、独自曲面、Sound で制作した8曲と演出音、Web Audio。公開判断は保留。

## 再現

- リポジトリ直下で python -m http.server 3022 --bind 127.0.0.1 を実行。node ops/test-travelers.mjs、python ops/test-travelers.py、python ops/test-travelers-glyphs.py、python ops/test-travelers-perf.py。要 Playwright と Chromium。?test=1 の仮想時刻は localhost と 127.0.0.1 限定。
- kanji-travelers/?scene=0 から 3 は桜、火山、隕石、逆鱗の検証画面。履歴・記録の対象外。撮影は 390×844 DPR2 の ?test=1&scene=N で kt.step(0) を呼び、sceneN.png に保存。ゲームディレクトリで python ../ops/travelers-covers.py 撮影フォルダ。再生成には Debian fonts-noto-cjk と Pillow が必要。
- python ops/travelers-dev.py $(git rev-parse HEAD) >/tmp/bundle.mjs でサービスバインディング専用 Worker を生成。node ops/test-travelers-bundle.mjs /tmp/bundle.mjs $(git rev-parse HEAD) で照合。認証付き共有 dev の現在版を読み、ops/travelers-portal.mjs の rotateTravelers でこのゲームだけに許可するリビジョンを前回と今回の2つに更新。既存の一覧とバインディングは変更しない。dev へは両サービスともアクティブ版と最新アップロードの一致、全モジュールの一致、設定とバインディングの一致を確認してから反映。共有 dev の許可を先に更新し、次に非公開ゲームを切り替える。
- 戻す場合は後続作業を確認し、専用 asobiroom-kanji-travelers-dev の旧版 d325e019-9de9-4eac-8cfb-2c3878aa15f4 へ戻す。共有 asobiroom-dev の旧版 db10a485-7e88-4231-9d64-fb4f190c4f33 に後続の変更がある場合、他のゲームや改善を巻き戻さず当該経路の許可だけを直す。公開サブドメインの有効化、認証の解除、本番 API 接続は禁止。

## 判定

- PASS 必須。Node で締切直前1ms、正誤、着弾の同時処理、低頻度更新、再送、直前の弾が飛行中に入ったイベントの除外、全315問（104、94、77、40）の字形と355通りの読みの入力、重複抑制。501字・558形態を WebGL で元の輪郭と比較。穴の欠落を修正。読み・意味は作成者点検のみ。
- PASS 必須。仮想 Chromium と WebGL2 SwiftShader。テスト時計で4コース全40問、全55文字、交代、全滅、リトライ、着弾直前の一時停止と復帰、7画面サイズで境界検査。16エリア、参考4場面、最終問題で残り0.3秒の発射から撃破までを描画確認。実時間でも日本の時間切れを確認。
- PASS 必須。配信候補41ファイルの原本照合と非公開ホスト以外の拒否。開発中の登録は既存の1件のみを利用。noindex、private, no-store。保存は同一オリジンのブラウザに限定。プロフィールはログアウトしていない場合の保存名を初期値として読む。誤答のリストは問題IDのみ保存。
- PASS 非阻害。既存 ops/test-catalog-modes.cjs、test-covers.mjs、test-game-metrics.mjs をローカルで確認。本番へ記録を送信しない。
- 性能は実機値ではない。ローカルHTTP、DPR1、画質自動、日本1問目の残り15.9秒未満から1.5秒後に約5秒間の描画要求数を集計。390×844 と 1440×900 の順に 7.14、2.92 回/秒。ナビゲーションは 471、442 ms。コース選択から同じ計時点（15.9秒未満）まで 3.70、4.65 秒、登場・読み込み・初回描画を含む。使用中の JS ヒープ 17.83、17.22 MB。GPUメモリや実機の画面提示FPSは未計測。
- FAIL 公開前に改善。参考画像の精細さと演出密度に未到達。通常敵には共通の頭部や装甲、背景には繰り返しが残る。水面反射と空間の歪みは近似。全ての景物や専用の移動演出を網羅していない。
- NOT VERIFIED 公開前に確認。実機の60fps目標、Safari、長時間のメモリ、全問の第三者校閲、商標、認証先でのブラウザ実行。仮想環境の接続プロキシが workers.dev への CONNECT を拒否。
- NOT VERIFIED 公開阻害。共通お気に入り・プロフィール同期、ランキング、統計、速報、実広告、公開SEO、ライトテーマの本番統合。DEVでは本番への登録・サイトマップ変更は N/A 対象外。オンライン対戦と課金も対象外。
