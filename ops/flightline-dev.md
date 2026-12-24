# FLIGHTLINE DARTS 検証メモ

基点 5d76b3f。添付の電子ソフト盤写真と変更前の Chromium 1280×780 を比較。ミントのブル、格子状の穴、薄い仕切り、端から見たフライト、着弾時に盤が拡大する点を改善する。メーカー固有のマークは使用しない。

- [x] AGENTS、基本方針、共通ランタイム、fl-* 保存、ランキング、ops/multiplayer-worker.js、共有 DEV の refresh 経路を確認。通常のキーボード投球と弱いドラッグを試行。
- [x] 盤・矢の材質と接地点、斜め視点
- [x] LED・効果音・入力
- [x] ルール、画面、性能、DEV候補のローカル試験

## 採点・保存

投球速度の90ms窓、質量、放物線、CPU精度、記録キー、各種保存キーを維持。衝突と弾かれによる加減点は導入しない。チップ座標は連続値のまま。穴への吸着なし。Workerと一致するようにダブル内縁ちょうどを外シングル、トリプル内縁を104.7mm基準に統一（減算の丸め差のみ）。過去の記録は再計算せず同じランキングを使用。連続受信時のみオンラインの直前のマークからWHITE HORSEを判定。

## 検証記録

- PASS（必須） `node darts/test-rules.mjs`。22モード、ブル、アウト、BUST、交代、720境界サンプル、インメモリGameRoom、プロフィールとランキングのモック再送。
- PASS（必須） `node ops/test-online-client.mjs`。古い応答、重複、離脱、再戦。
- PASS（必須） リポジトリ直下で `python -m http.server 3022 --bind 127.0.0.1` を起動し、別プロセスで `python ops/test-flightline.py`。外部通信と送信を遮断。3画面で各24投、1080点、演出中16入力、リトライ。PCではCPU、ローカル対戦、主要アワード、パーティー6種、動き軽減、テーマとパーツ復元も確認。
- PASS（必須） Soundの非音楽7音を編集した専用MP3。デコード、共通エフェクト音量、ミュートを確認。既存の任意BGMは維持。
- 仮想 Chromium 156 / ANGLE Vulkan SwiftShader。loadEventEnd、2R以降の飛翔・演出中のrAF間隔で計測。1280×780 DPR1 は1599ms / 43.9fps / p95 66.6ms、390×844 DPR2 は962ms / 45.1fps / 50ms、844×390 DPR2 は1438ms / 46.8fps / 50ms。PC最大間隔は穴の描画キャッシュ化前583msから150msに短縮。端末性能の保証値ではない。
- PASS（DEV候補） refresh-assets の共通JSと既存DEV用HTMLに差分を適用したローカル配信で、D-BULL、S-BULL、T20の3投後に残り341、矢3本、音声デコード、オフラインAPI経路を確認。
- NOT VERIFIED（DEV配信の妨げなし） 実機、Safari、実サービスでの対戦やランキング登録。DEVは既存の _offline を維持。本番更新は対象外。

## DEV引き継ぎ

認証付き /dev/refresh/darts/。共有Worker asobiroom-dev の差分は refresh-assets.mjs の darts/ 内と refresh-gateway.mjs の対象パスに限定。HTMLはDEV用ヘッダー、パス、noindexを保持し、識別子をGit SHAに更新。公開前に各バージョンとバインディングを照合する。直前のバージョン 1fe09e8b-a380-4247-9c8f-37f80d3fc0bf に戻せるのは後続変更がない場合のみ。後続更新があれば現行版にダーツ差分のみ逆適用する。
