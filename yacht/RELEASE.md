# ヨット　ランキングと本番初回公開の確認

ソース `75aa895620`、配信用ファイル `04f3892be8`。対象は [ヨット](https://asobiroom.net/yacht/)、[ガイド](https://asobiroom.net/guides/yacht/)、サイト内の掲載と既存の共通サービスへのヨットの追加。比較対象は公開前の main `b98580a098`。認証付き [DEV版](https://asobiroom-dev.aza106302.workers.dev/dev/yacht/) の順位や保存状態は本番に移さない。

## リリース前監査

Linux、Node 24.22.3、SQLite、Miniflare、Playwright、Chromium 156 ヘッドレス、WebGL 2 の SwiftShader。PC・スマホの寸法を再現した。試験時はブラウザのAPI通信をローカルに閉じ、本番のランキングや集計に試験データを追加していない。

| 対象 | 判定 | 重要度 | 確認内容 |
|---|---|---|---|
| ビルドと回帰 | PASS | blocking | npm run check、npm run build、node build.mjs --release、git diff --check。ゲーム31件、共通機能とランキング等の29件に合格。 |
| ルールと物理 | PASS | blocking | 全7,776通り×12役で独立実装と照合。最大325、ボーナス62〜64、0点、同点、二重確定、再投球、停止判定、24〜120 Hz相当での表示を確認。ブラウザとNodeは45投で一致。 |
| ソロランキング | PASS | blocking | test/public.py で公開用の実ファイルから12ターン完走、記録1回、順位、再戦、別プロフィールの閲覧、503から再読込を確認。最終試験は112点。別試験で同一人物の75→125→75点が125点の1件だけになることを確認。 |
| 本人と公開設定 | PASS | blocking | 共有プロフィールの認証、開始・完了、二重送信、不整合な役・得点・本人情報の拒否、非公開、オフラインキュー、再送をローカル検証。ソロは手元の12組の出目からの再計算で、すべての投球の真正性の証明は行わない。 |
| 対戦 | PASS | blocking | DEV・公開用の両方で test/server.mjs を実施。2〜4人と観戦者、シードの再現、切断復帰、期限、退室、再戦、手番違反、公開元以外の拒否を確認。公開用 Worker の入口は対戦 WebSocket 限定で、DEVの記録APIや静的ファイルは配信しない。 |
| 操作・演出・資産 | PASS | blocking | 縦390×844とPC1366×768で起動・投球・順位を検査。モデル、音、物理、CPU、役と対戦の基本進行は直前の [音声付き試験](QA-audio.md)、[トレイ更新](QA-update.md)、[初版](QA.md) の証跡も使用。独自モデル・音声・画像、Three.js と Rapier のライセンス同梱、カバーの再生成一致を確認。 |
| 一覧・共通機能 | PASS | blocking | Chromiumの縦・横、PCで新着、検索、お気に入り、人気、順位、ガイドと起動を確認。既存20作品のカバー等64画像、8練習、共通ゲーム時計、一時停止、既存オンライン操作、既存スポーツ記録を回帰試験。 |
| 統計と速報 | PASS | blocking | 共通APIとSQLiteで20作品の4期間・7/28/90日集計、プロフィール、速報と管理画面の表示を検証。既存の統計DBに必要なテーブル5件があることを読み取りで確認。テーブル変更なし。 |
| SEO・配信分離 | PASS | blocking | scripts/check_public_site.py は53ページ、216参照。サイトマップ50 URL、OGP、自己参照canonical、ガイドを検査。test/gateway.mjs でDEVのnoindex、外部書き込みの拒否、経路を検証。広告設定は変更しない。 |
| DEV配信 | PASS | blocking | Cloudflareで専用バージョン `c104ac2b-3fad-45d2-826f-e5ad46f8c899` の配信100%を確認。共有版 `2d972ad1-66bf-4528-abc2-ea3e0e76b3c1` では設定21件を維持。48モジュールのうち6件だけ変更、全変更のハッシュを照合。 |
| 実機・一般回線 | NOT VERIFIED | non-blocking | 実機GPUの60 FPS、Safari、Edge、Firefox、iOS、Android、Bluetooth、実サービスでの外部対戦は未検証。環境プロキシで実URLへの接続が拒否される。ローカルで配信用ファイルと同じWorker、DBスキーマ、独立クライアントを使って主要な動作を検証した。DEVログインは本番の入口とは独立。 |

## 配信・切り戻し

専用対戦 Worker は `asobiroom-yacht`。初回のみSQLite Durable Object の名前空間を新設する。共有統計の `asobiroom-stats` では既存の4モジュール中、worker.js と sports-ranks.mjs に限定。直前の配信バージョンは `4ea2407e-95a7-4475-a2a8-627553a65fec`。本番の静的ファイルはGitHub Pagesの既存のmainルート配信を利用する。

重大な問題があれば、後続変更を確認して公開PRだけを取り消し、必要なら統計サービスの直前バージョンへ切り替える。対戦は専用の公開経路を無効化できる。共有DBや試合データを消去しない。DEV専用の旧版は `6bfdeb2f-e961-4c44-85c1-33605c8d54b8`、共有DEVの旧版は `40e9d2db-aca0-493a-b4dc-cedfb6c703e8`。切り戻し前に最新の配信状況を確認し、後続の変更は維持する。
