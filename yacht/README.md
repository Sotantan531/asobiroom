# YACHT ／ ヨット

[本番ゲーム](https://asobiroom.net/yacht/) と [認証付き DEV](https://asobiroom-dev.aza106302.workers.dev/dev/yacht/) の共通ソース。ゲームIDは `yacht`。1〜4人の12ターン制。スコアを早く確保するか、キープして上段63点や大きな役に挑むかを、同じ盤面と得点表で判断できるようにした。

## 起動

Node 24 でこのディレクトリから `npm ci`、`npm run check`、`npm run build`。ビルドはここから実行する。共通ナビ、時計、音量、アイコンは親ディレクトリから読み込む。静的資産は dist/public、サービス本体は dist/worker.js と dist/rapier.wasm に分離している。リポジトリ全体をアップロードしない。

- `node serve.mjs` で 127.0.0.1 のポート3377に Miniflare を起動。ローカルの対戦とランキングは停止時に消える。
- `YACHT_TEST_DEV=1 python test/mobile-roll.py` で `dist/public` のタッチ、長押し、画面回転、投球中断からの復帰を検査する。
- `python -m http.server 3378 -d dist/public --bind 127.0.0.1` はオフラインモードの試験用。別プロセスで `python test/browser.py` と `python test/browser.py bench`。画像の保存先は CAPTURES で指定。bench は 390 × 844 と 1366 × 768 を DPR 1、390 × 844 を DPR 2 でも測る。初投を除き、2・3投目の描画間隔を集計する。
- `npm test`、`node --test test/server.mjs`、`node test/gateway.mjs`、`python test/physics-browser.py`。確率の監査とCPUの再計算は [物理検証](test/physics.md) と [戦略](STRATEGY.md) を参照。
- `PORT=3391 node test/gateway.mjs --serve` で認証通過後のルートのみローカルに模擬。別プロセスから `python test/bonus.py`、`python test/timing.py`、`python test/modes.py`。最初の試験は試験用のセーブを使う。ほかは実際に投球する。Python 版 Playwright と Chromium を使う。

## 投球と得点

- 通常の投球ではカップを上下にも振り、落下中は40%、跳ね返りと最後のひと転がりは30%の速さで見せる。着地の瞬間の姿勢も記録し、接触音と同じ時刻で描画する。静止判定に入る頃に等速へ戻す。短縮演出では減速しない。キープ音は移動が終わった時に一度だけ鳴る。
- 罫線入りの得点表で、緑が候補、青が記入した得点。役を選ぶとボーナス込みの合計を確認できる。0点も通常の確定ボタンで記入する。全員の上段・下段とボーナスは「一覧を開く」で比較できる。
- 自動・標準・軽量ではカメラ静止中の背景を再利用し、動く小さなダイスは元の頂点と法線を使って描画する三角形を絞る。静止時は高精細に戻す。画質は物理演算に影響しない。左上のゲームメニューで直前の等速投球の FPS を端末内で確認できる。計測結果は送信しない。

## 3D と音

- Blender で art/ivory.py を実行して models/ivory.glb を生成。ノーマルと頂点色を保持した凹面。art/textiles.py で独自の革・木・フェルトなどを作る。トレイ、卓、カップと照明は src/workshop.ts と src/light.ts。art/covers.py で実際のカメラとロゴから表紙を撮影。紙地はアイボリー色に微量のガウスノイズを加えた WebP。
- オリジナル楽曲、ファンファーレ、衝突素材は Sound で制作。Web Audio で衝突位置、素材、強さに合わせて再生。革擦れと共鳴音は合成。既存の効果音や外部楽曲は使用しない。
- Three.js は MIT、Rapier は Apache-2.0。ビルドで licenses.txt を同梱。クライアントとサーバーで同一の Rapier バイナリを使用。esbuild はコンパイル時のみ使用する。

## 本番ビルドとランキング

- GitHub Pages は `main` のルートから配信する。ゲームのソース変更をコミットし、`yacht/` から `node build.mjs --release` を実行して `compiled/` の配信用ファイルを次のコミットに含める。再生成は `YACHT_REV` にソースの短縮コミットIDを指定できる。開発専用ファイルは `_config.yml` で除外する。DEV は `node build.mjs` で別途生成し、認証済みのポータル経由に限定する。
- ソロの12ターン完走時だけ、プロフィールの公開設定に従い `sports-ranking.js` に記録を渡す。12役の出目、試合ID、合計点を送信し、既存の統計サービスが検算して同一人物の自己ベストだけを上位20人に表示する。同点は同順位。詳しくは [共有ランキング](../ops/SPORTS-RANKINGS.md) を参照。DEVの任意参加データは移行しない。
- 本番の対戦は `dist/rooms.js` と `dist/rapier.wasm` を専用 Worker `asobiroom-yacht` に配信する。初回に SQLite Durable Object `YachtRoom` を `ROOMS` としてバインドし、後続では同じ名前空間を保持する。公開の機能は自サイトからの `/room/<8文字>` WebSocket だけ。共有の統計やDEVのDBへのバインディングを持たせない。
- `python test/public.py` は実際の公開用ファイルとメモリ上のSQLiteでソロ完走・順位・再戦・エラー復帰を試す。全ブラウザHTTP通信をローカルに限定する。`YACHT_TEST_PUBLIC=1 node --test test/server.mjs` で公開用の対戦バンドルもローカル検査する。本番の記録やプロフィールへ試験データを送らない。
- `python test/mobile-roll.py` は公開ビルドをローカルで開き、タッチ終了通知の欠落、キャンセル、音声障害、Worker停止、画面回転、再試行を検証する。Pagesの配信物を使うときは展開先を `YACHT_PUBLIC_ROOT` に指定する。上記ゲートウェイ起動後に `MODE=silent python test/modes.py` で対戦中の投球要求・応答の欠落を検証する。

## DEV の経路

公開カタログ、サイトマップ、本番 Worker は対象外。現行の asobiroom-dev に対し server/gateway.mjs の registerYacht で認証後の /dev/yacht/ と既存一覧、進捗IDのみを追加する。単独ゲーム用サービス asobiroom-yacht-dev を YACHT_DEV で参照する。サービスに公開経路を設定しない。外部ホストからの直接起動を拒否する。セッションCookieをサービスへ転送しない。

- クライアントは共通の AsobiRoom、devArcade、DEV端末のプロフィール、お気に入りと履歴を利用。開始と完了を記録する。公開人気集計、公開XP、公開ランキング、広告への送信は行わない。対戦時のプレイ記録は本人分、交代制では1人目を記録する。
- 既存の GameRoom の8文字コード、トークン、手番検証、部屋ごとの Durable Object という構成を踏襲。既存クライアントは退室・人数や投球状態が異なるため専用 WebSocket を使用。ハイバネーション対応。2時間の無操作で部屋消去。タブを再読み込みした場合は同じコードで「参加」すると同一タブの参加証を再利用する。明示退室すると試合を中断し、残りの人は待機画面へ戻る。
- オンライン対戦では、サーバーが投球を計算し、各端末が同じ物理版・シード・強さで再現する。ソロの任意参加ランキングは DEV 専用のストレージに分離し、署名付きの条件と投球履歴を照合した上で得点を再計算する。詳細は [履歴検証](ROLL-CHECK.md) を参照。
- 物理版3は版2の重力 8.55 m/s² とカップの動きを維持し、最初の着地付近だけ計算を細かくして跳ね返りを出す。旧版で発行済みの参加証と投球中のセーブは元の条件を使う。版3の照合表は `node test/generate-rolls.mjs` で生成し、公開とDEVの両サーバーから `ops/yacht-faces-v3.mjs` を参照する。共通ランキングは指定なしの旧版1と新版3を受け付ける。版2の表はDEVだけに残す。
- デプロイ時は共有ポータルの現在の100%配信版、全モジュール、設定を読み直す。新規バージョンは既存バインディングの継承と1個のサービス追加。直前版が変わった場合は再確認。ポータルを戻す場合は後続の変更がなければ記録した旧バージョンを再指定する。変更があれば現在のモジュールに対しこのゲームの差分だけを逆適用する。対戦データは削除しない。
