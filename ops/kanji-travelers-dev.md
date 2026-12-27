# 漢字トラベラーズ DEV 検証記録

対象はこのファイルと同じコミットの kanji-travelers/。基点 ec8092a。未公開、開発中。Three.js r181（既存 billiards/vendor）、Noto Serif CJK JP Bold の輪郭（OFL.txt）、Blender生成機体、Soundで作成した専用音楽とWeb Audio。完成版の公開判定は保留。

## 再現

- ルートで python -m http.server 3022 --bind 127.0.0.1 を実行。node ops/test-travelers.mjs と python ops/test-travelers.py を実行。?test=1 の仮想時刻は localhost と 127.0.0.1 限定。
- 検証画面は kanji-travelers/?scene=0 から 3。桜、火山、隕石、逆鱗。履歴と記録の保存は停止。撮影は 390×844 DPR2 の ?test=1&scene=N で kt.step(0) を呼び、sceneN.png に保存。ゲームディレクトリで python ../ops/travelers-covers.py 撮影フォルダ。再生成には Debian fonts-noto-cjk と Pillow が必要。
- python ops/travelers-dev.py $(git rev-parse HEAD) で独立したサービスバインディング専用Workerを生成。外部アクセスは拒否。現行の共有devから読み直した認証付き worker.js だけに ops/travelers-portal.mjs を適用。既存バインディングは維持し、KANJI_PREVIEWを追加。既存モジュールの置き換えや本番API接続は禁止。切り戻しは後続変更の有無を確認し、後続変更があればこの経路と一覧の登録、バインディングのみ逆適用。

## 判定

- PASS 必須。Nodeで締切と着弾、低頻度更新、再送、同時判定、全84問の字形データ存在と入力可能性、重複抑制。読み・意味は作成者確認。辞書との全件照合は未実施。
- PASS 必須。仮想Chromium、WebGL2 SwiftShader。テスト時計による全40問、全キー、交代、リトライ、7画面サイズの境界検査。実時間でも日本でタイムアウト。16エリアの描画、4場面の統合画像を目視。メモリはJSヒープのみ。強制GC後4周で7.14、7.31、7.32、8.25 MB。GPUリークの有無は未確定。
- PASS 非阻害。既存 ops/test-catalog-modes.cjs、test-covers.mjs、test-game-metrics.mjs。既存ランキング・プロフィール・統計の実サービスに送信せず、同一オリジンの保存名を読取。
- FAIL 公開阻害。参考の造形・演出密度に未到達。通常敵は共通造形に差分。建物内部、竜の精密な動き、破片と文字の厳密な一致、重力レンズ等に不足。60fpsは仮想環境で未達。実機・Safari・長時間の性能、全読みの第三者校閲、商標は NOT VERIFIED 公開前に確認。
- NOT VERIFIED 公開阻害。共通お気に入り・プロフィール同期、ランキング、統計、速報、実広告、公開SEO、ライトテーマの本番統合。DEVでは本番登録と公開サイトマップは N/A 対象外。オンライン対戦・課金は N/A 対象外。
