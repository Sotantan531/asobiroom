# 人生スロット ～運命の40年～ 開発記録

対象は共有DEVの /dev/refresh/labs/life-jackpot/。dev/resume-life-preview-20261223 の 148600a から分岐。main には未登録。クラシック版は同じ階層の classic.html と旧保存領域を維持。以前のテストや試遊用ZIPはクラシック版用。
- [x] 現行実装・共有時計と音量・認証配下の配信経路を調査。旧単独Worker・他作品・D1・本番には変更を加えない。
- [x] 20ターンの抽選をengineに分離。選択とタイミングは確定前だけに反映し、確定データを保存してから演出へ渡す。
- [x] 筐体、人物、モード、連動演出、40歳の回想と結果、記録、音響を統合。通常起動と検証用の入口を分離する。
- [x] 実ブラウザ操作・再現・端末幅・短縮30周と10万回検証、測定と分布調整。記録は forty-qa を参照。
- [x] ゲーム本体を dev/life-forty の 1f0a932 に保存し、共有DEV版195に反映。配信差分、認証設定、復旧先、残項目は[検証一覧](forty-qa/checklist.md)と[実測記録](forty-qa/measurement.md)を参照。
- [ ] 共有DEVでのログイン後のプレイと管理画面集計、iPhoneとAndroid実機、実時間の連続プレイ、端末の共有シートを確認する。公開の許可は未取得。

[共有DEV](https://asobiroom-dev.aza106302.workers.dev/dev/refresh/labs/life-jackpot/) ・ [演出スタジオ](https://asobiroom-dev.aza106302.workers.dev/dev/refresh/labs/life-jackpot/?effects=1) ・ [クラシック版](https://asobiroom-dev.aza106302.workers.dev/dev/refresh/labs/life-jackpot/classic.html) はいずれも既存の認証が必要。

ローカル確認はリポジトリ直下で node ops/dev-games/serve.mjs。ブラウザで http://127.0.0.1:4177/ を開く。

## 遊び方と構成

- 赤いレバーのタップか下へのドラッグで始動。番号順以外でも停止可。PUSH かスペースで一括停止。次のレバーで進み、13・18・22・28・32歳で進路を選ぶ。オート中は時間切れで最初の候補を選択。11・21・36歳でタイミングに成功すると有利になる。補助は初期ON。オートと補助は成功扱い。
- `engine` の抽選にはシード、履歴、選択と目押しの成否を渡す。停止の順序、回転中の経過秒数、フレームレートは影響しない。`direction.js` は当選済みの記録を演出へ割り当て、`cinema.js` が共通時計で再生する。確定と復活は最終的に成功する場合に限定する。回想は当人の履歴から再構成する。
- `reels` は共有の Three.js と自作の図柄アトラスを使い、WebGL 2 を利用できない端末では Canvas 2D で続行する。`art` にはこの作品向けに画像生成したイラストを WebP で収録。36背景、表紙、タイトルロゴ、主人公9段階、9衣装、関係者と特殊ルート18枠、横長カット24枚を収納。人物カットはこのうち関係者9枠も使用。場面や人物の表示にはタイルの一部を切り出す。映像はイラストを使ったカット編集、演出用図柄、パーティクル、筐体、音声の同期で構成する。
- `audio` は既存のWeb Audioによる自作音楽の方式を採用。効果音の試聴名と楽曲構成、動画収録条件は同フォルダのREADMEを参照。
- `journal.js` は新規の端末内キーを用い、途中の1件、直近20件の完走、通算の図鑑と最高記録、獲得演出の再現情報を別管理。記録の追加は40歳到達時。旧版との能力値の相互変換は行わない。共有DEVの通常版は既存の認証・共通ヘッダー・お気に入り・時計・音量を使用する。この作品は正式ランキング未登録。ゲームからのD1呼び出し・広告・本番APIへの送信なし。
- `?effects=1` で検証画面に入る。シードと年齢を選び、演出を指定したら「抽選を再生」。Lキーで戻る。検証画面は通常保存を更新しない。`node ops/dev-games/build-forty.mjs /path/patch.json.gz` は共有DEV配信用の対象ファイルのみ出力する。`--release-check` は lab.js、engine/preview.js、テスト用入口と外部からの結果指定を除去する検査用。認証や配信を扱わない。本番公開用構成やカタログの変更は別途監査が必要。

## 再検証

リポジトリの `ops/dev-games/` で以下を実行する。Node 24、Playwright、Chromium を使用。映像収録はFFmpegも必要。
- `node test-forty-engine.mjs 100000 simulation.json` で[シミュレーション](forty-qa/balance.md)。平均所要秒数の推定には `forty-duration.mjs` を使用する。
- `node test-forty-run.mjs` と `node test-forty-run.mjs --normal` は同一のシード1317で20回の履歴全体を照合する。前者は高速と高速＋演出省略、後者は等速オート。画像保存先は環境変数 SNAP_DIR で指定可。
- `node test-forty-save.mjs` はタブ間の競合、入力間隔のみを短縮した30周、保存、図鑑再生を検査。 `node test-forty-devices.mjs` は端末寸法別の操作可能領域と、回転中の6秒間を測定。
- `node test-forty-lab.mjs --sweep` は各演出を8倍速で呼び出す。音の試聴や通常版の記録が変化しないことも検査する。
- `node test-forty-reels.mjs`、`node test-forty-audio.mjs`、`node test-forty-share.mjs` で個別機能を検査し、`node test-story.mjs` で旧版の進行を検査する。
- `node test-forty-highlights.mjs /tmp/forty-film` で冒頭2回と39歳からの再開、40歳の回想・発表を収録する。運命再編の指定収録は `test-forty-audio-rewrite.mjs` を参照。
