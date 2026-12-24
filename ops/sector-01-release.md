# 隔離区画01 石像の庭園　公開前確認

対象は認証付きDEVで配信中の `24d6ab0ec32ab7fcd944ed88c949847997a3ecca`。起点の `13ee559` から本番 `5d76b3f` まで対象パスの変更なし。ゲーム、ガイド、ホームと一覧のカバー4点を含む35ファイルの差分を反映し、対象全ファイルを `git show` と `cmp` で照合した。後続 `67c86e8` からは再検査用スクリプト3点だけを採用。ゲーム、共有基盤、外部依存の追加変更なし。

## 互換性と公開範囲

- ゲームURLは `/sector-01/`、遊び方は `/guides/sector-01/`。既存の一覧、canonical、OGP、サイトマップを維持。庭園の時計塔と噴水、石像の造形と視認時の発光撤去をカバーと遊び方にも反映。
- 統計とプロフィールの既存IDは `sector-09`。設定は `sector09-controls`、自己記録は `asobiroom.sector01.bestSeconds.<難易度>`。既存の自己ベストを保持。DEV専用の敵位置表示はDEVホスト限定で、本番では設定欄を削除する。
- 本番用のゲームとCSSは `v=20261223garden`。各モジュールも同じ版を参照する。広告、共通API、ランキング、データベース、サービスワーカーに変更なし。カバーはゲーム内素材。新しい外部素材、配信ライブラリなし。

## 公開判定用チェック

| 検査 | 結果 | 重要度と根拠 |
| --- | --- | --- |
| 地形と進行 | PASS | 必須。node sector-01/test-garden.mjs で全3難易度の脱出、追跡、視認停止、罠、探知器、ダッシュと出口を確認。node ops/sector-01/check-routes.mjs で43,811区間の通行を照合。 |
| モデルと視野 | PASS | 必須。node sector-01/test-meshes.mjs、node sector-01/test-sculpture.mjs、node ops/sector-01/check-visibility.mjs で造形、LOD、遮蔽と4画角の合計4,096例の視野判定を確認。 |
| WebGL・モデル操作 | PASS | 必須。python ops/sector-01/check-browser.py --browser /usr/bin/chromium で停止直後から620msまで6時点の発光なし、探知エフェクトの維持、タッチ操作、画面回転とタイトル復帰を確認。 |
| 通常プレイ | PASS | 必須。Linux Chromium 156、SwiftShader、PC 1280×768 DPR1、スマホ縦390×844・横844×390 DPR2をエミュレート。通常起動、難易度変更、キーまたはタッチで移動、ダッシュ、Escでゲーム内の一時停止と復帰、タイトルに戻るまで確認。PCで捕獲、結果、再挑戦も確認。DEV専用設定欄はなく、画面に重なりや欠けは見られなかった。初回は共通ポーズのPキーでゲーム内メニューを待ったため検査がタイムアウトし、ゲーム内のEscに修正して3画面を再試験した。 |
| 一覧と共通機能 | PASS | 必須。node ops/test-covers.mjs、node ops/test-game-room.mjs、node ops/test-game-metrics.mjs でカバー、ガイド、時計、音量と18ゲームの集計をローカル検証。 |
| ランキングと対戦 | N/A | 対象外。従来から自己記録型の1人プレイ。 |
| 実機と実サービス | NOT VERIFIED | 非阻害。実GPU、Safari、Androidでの速度と実サービスの集計反映は未検証。外部の書き込みは行わず、通信をテスト用の応答に隔離した。 |

## 切り戻し

公開後に重大な問題があれば、本番の後続変更を確認し、`sector-01/`、`guides/sector-01/index.html`、`assets/home/sector-01.webp`、`thumbs/sector-01-*` の対象差分だけを取り消す。別ゲーム、セーブ、認証付きDEV、集計データは保持する。
