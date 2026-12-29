# トロッコアドベンチャー　DEV 検証記録

対象は dev/treasure-rail-adventure のこの文書と同じコミット。元の DEV 専用 ID は treasure-rail。公開の対象外。

## データ・ゲーム仕様

- ベースは 5e6b91e12929bd77aa3e2621cfeec3b29f20baf1。実際の DEV に重ねて配信されていた 7407e3eb6747b5c757fdf71ec1fdbb17231d723d の「星図の特急」も express/ にまとめた。旧モード専用の映像、交代プレイ、日替わり、挑戦状、記録の形式を保持。通常コースの演出変更と分離した。旧映像の再生は旧モードの記録が対象。
- 通常は5区間、二択8秒。練習は1区間15秒で記録なし。締切前の最後の選択で決定。正解ごとに1,000点と、最後に選択を変えた時点の残り時間の比率に応じて最大1,000点。従来の満点10,000点・保存形式を維持。早期決定や残り10秒での得点から計算を変更したため旧記録と秒単位の比較はできない。
- 旧150問の ID と正誤を維持し、154問に拡張。初めての各区間は指定のテーマを含む画像問題。左右はランダム。直近70問を避ける。画像に問題がある場合は読み取れる文字で表示。結果で正解と解説を表示。
- 通常のランキングは端末内の名前別ベスト。既存プロフィールから名前のみを読む。DEV 共通の AsobiNext.finish で通常の完走・失敗を各1回記録。ローカル保存のみ。統計や公開ランキング API への送信、D1 の変更はしない。
- コースは弧長から座標を算出。視点高1.43 m、設問中の縦画角57度。速度変化、カメラと演出時間の基準は ride.mjs。自動・軽量・標準・高・最高の画質、揺れ・ブラー・酔いの軽減と振動を個別に設定できる。

## 再現・チェックリスト

Chromium + ANGLE SwiftShader、DPR 1。ルートで `python -m http.server 3022 --bind 127.0.0.1` を実行。以下の URL は `http://127.0.0.1:3022/treasure-rail/`、OUT は空の結果保存用ディレクトリとする。仮想時刻は localhost と 127.0.0.1 の ?test=1 限定。実時間の性能試験では使わない。

|項目|状態|DEV 判断|根拠|
|---|---|---|---|
|進行・コース・問題・旧モード|PASS|必須|node --test ops/test-rail.mjs ops/test-rail-express.mjs で41件。時間境界、誤答、選び直し、重複、弧長、画角、救出を含む|
|ゲーム本体|PASS|必須|python ops/test-treasure-rail.py URL OUT で5問正解、各問失敗と時間切れ、救出3種、再挑戦、タッチとキー、休止・復帰、画面回転。実 WebGL、操作は自動、時刻は仮想|
|レイアウト|PASS|必須|python ops/test-rail-hud.py。154問を指定7サイズを含む9サイズで検査。全サイズで3Dを通しプレイしたわけではない|
|音声|PASS|必須|python ops/test-rail-audio.py。実デコード、休止、復帰、オフライン音声経路の全問正解、各区間失敗、連打、消音。最大ピーク0.726|
|継続プレイ|PASS|必須|360×240、軽量、同一タブで3連続クリア。リスナー89で一定。強制GC後JSヒープ5.78→6.06 MB。長時間やGPUメモリは未測定|
|配信候補・一覧|PASS|必須|120ファイルのバイト照合、GET、HEAD、拒否系、no-store、noindex、ビルド照合。DEVから取得した一覧生成処理・実際の登録情報を使うローカル試験で「修正中」1件、一覧から起動、星図の特急を開く、通常結果1回と一覧復帰|
|既存の画像・分類・統計|PASS|必須|node ops/test-covers.mjs、node ops/test-catalog-modes.cjs、node ops/test-game-metrics.mjs。共有実装や公開登録は変更なし|
|実時間の描画|FAIL|非阻害|python ops/test-rail-live.py と pc 引数。クラウドのソフトウェア描画では30/60 FPSを下回る。ハードウェア描画の性能は推定しない|
|実機、Safari、長時間、全問の第三者校正、認証後の実URLでの試遊|NOT VERIFIED|DEV非阻害・公開前に再確認|実機と実URLの認証セッションがこの環境にない。ゲーム挙動・構成はローカル実行と管理APIを分けて確認する|
|公開側のSEO、広告、実績、集計、通信ランキング、マイグレーション|N/A|対象外|未公開ゲームの認証付きDEV限定。共有機能に運営用データを送らない。交代プレイは同じ端末を使用|

## 素材

- 既存の Three.js r181（MIT、billiards/vendor）を利用。ロゴ・HUD の字形は Noto Sans CJK JP Bold（SIL OFL 1.1、OFL.txt 同梱）。旧モードのコード・QR描画は従来の DEV 実装。
- 守護獣は Blender 用 ops/temple-guardian.py、石材は temple-stone.py、地表テクスチャは rail-surface.py。UI は rail-hud.py。レール・坑道・水・溶岩・植物・神殿は独自メッシュ、GLSL とテクスチャ。照明や接触影は軽量な近似も使用。新カバーは実プレイから rail-covers.py で生成。
- 12枚の写真風 WebP は新規生成のイラストで、現地写真や科学資料としての利用を想定しない。図版27枚は rail-diagrams.mjs。映像や番組のロゴ・音源を転用せず、Sound による新規音源4本と既存の独自音源、Web Audio の合成効果音を使用。既存モードの ride.mp3 は容量対策としてモノラル48kbpsに再圧縮。

## DEV 限定の再現手順

1. クリーンな作業ツリーで `python ops/treasure-rail-dev.py REVISION > /tmp/bundle.mjs` を実行。REVISION は対象の40桁のコミット。続いて `node ops/test-rail-bundle.mjs /tmp/bundle.mjs REVISION`。3番目の引数にディレクトリを指定するとローカル試遊用に展開できる。コピーした DEV 共通 start.js も同じ階層構造で用意する。`python ops/rail-journey.py URL OUT` で5問と再挑戦の実画面を保存。
2. 共有 asobiroom-dev の現行ソース、稼働中の版、全モジュールと設定のハッシュを照合。更新直前にも再取得し、他の更新があった場合は差分を取り直す。今回の移行用 updateRail は旧版からの一度限り。worker.js の既存ルート、許可する SHA と一覧の当該行を更新し、treasure-rail.mjs を同梱する。旧オーバーレイの本体や他ゲームは変更しない。
3. 認証・ホスト制限の後に /dev/treasure-rail/ で配信。変更先は asobiroom-dev の content のみ。設定、バインディング、DB、本番ブランチには触れない。配信後に全モジュールと設定、稼働率、SHA を再照合する。
4. 検証時点の退避版は 1fedaa7b-3f10-4647-94a9-04b0ebc3568c。復旧時には実際の直前版を確認し、後続の他ゲームの更新があれば当該ゲームの差分のみを戻す。
