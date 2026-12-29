# 区画11の端末別描画と回帰試験

## 固定するもの

- `自動`のタッチ端末、タッチ端末の`標準`、全端末の`軽量`で携帯用のデータを選ぶ。`高`と`最高`では通常の立体モデルと照明に戻る。プレイ中の自動調整は描画バッファに限り、視野と入力の基準は CSS の表示サイズに保つ。
- 歩行経路、視線、敵3体、進行、当たり判定、時計、ランキングは共通。`carvings0/1.glb` の頭と体の16ストリームは姿勢、頂点順、索引、UV、法線と色が元の GLB と一致する。閉じた戸、柱や手すりの輪郭は視線に関わる。変更後は必ず `retina.py` で遊びに使う判定と実際の描画を照合する。
- `stonework.js` は動かない建物を16ビットの索引でまとめる。可視性は実際の扉・仕切りの位置とカメラから計算する。視点を回すだけなら石壁の裏かどうかだけを再利用できる。視錐台と開口の投影は毎フレーム更新する。動く物と揺れる布は分割対象から外す。
- 携帯用の一部の壁、柱、階段、開口枠と床は `art/enclosures.mjs` で最終的な三角形を検査する。同一位置の頂点を突き合わせ、辺の相手がちょうど1本で逆向き、かつ符号付き体積が正の成分だけを候補に記録する。判定に使う形状とは別の情報で、手すり、開口や薄い装飾、食器、敵を巻き込まない。
- カメラが部材の境界に近い場合と、階上から壁の上端を見る場合は両面を維持する。それ以外でも視点を囲む一辺90 cmの立方体全体から裏を向く候補だけを省く。表示の順番は動的な扉などを先に、固定部材は近いものから。変化したインデックスの先頭から末尾だけを更新し、前の更新がまだGPUに反映されていなければ両方を含める。
- 端末用の12枚の WebP と4本の GLB はオフラインで作る。空間の光は各階が混ざらないよう3方向のセル中心で再サンプルする。画面の復帰時は圧縮したデータから GPU 資源を作り直す。入力の受け付けは直ちに開始し、追跡の開始はゲーム画面の最初の描画完了まで待つ。

## 検査手順

リポジトリ直下で実施。素材の生成元、バージョン、ライセンスは [配信手順](../art/DELIVERY.md) と各スクリプトを参照。`compact.mjs` は sharp 0.35.5 を使う。`SHARP_MODULE` でインストール先を選べる。生成済みの素材を検証するコマンドは次のとおり。

```sh
sha256sum -c ops/sector-11/art/toolchain.sha256
node ops/sector-11/art/handheld.mjs --check
node ops/sector-11/render/compact.mjs --verify
node ops/sector-11/qa/phone.mjs --verify
node ops/sector-11/qa/presentation.mjs
node ops/sector-11/qa/occlusion.mjs
node ops/sector-11/qa/enclosures.mjs
python3 -B ops/sector-11/qa/texels.py
```

古い入力は階段や扉の衝突判定を改修すると再現できなくなる。現在の仕様で同じシードの経路を生成し、再生時の各チェック地点で位置を照合する。`sight.py` は同じ目線の全描画と省略後の描画を画素で比較する。`retina.py` は目線を変えて石像が実際に見えるときに動けてしまうケースを探す。この2つの検査は目的が異なる。

```sh
out="$(mktemp -d)"
node ops/sector-11/sim/tape.mjs 1 normal 844 390 --direct --verify > "$out/phone.json"
node ops/sector-11/sim/tape.mjs 3 easy 1280 720 --walk --full --verify > "$out/all.json"
python3 -B ops/sector-11/qa/sight.py "$out/phone.json" "$out/phone" --handheld --width 422 --step 159 --turns 3 --threshold 0
python3 -B ops/sector-11/qa/sight.py "$out/all.json" "$out/all" --width 320 --step 268 --turns 3 --threshold 0
python3 -B ops/sector-11/qa/retina.py "$out/statues" --handheld --width 667 --height 375 --seed 20387727 --trials 1900 --focus
```

## プレイ中の負荷

`private.mjs` の引数は `prepare.mjs` の出力先とローカルポート。検査はすべて合成した認証情報とローカルのデータを使う。`S11_TEST_DEV_PROGRESS` を指定した場合だけ手元の DEV 進捗スクリプトも使う。比較時は他の描画や負荷試験を止め、同じブラウザ、スレッド数、描画バックエンドとサイズで複数回実行する。

```sh
node ops/sector-11/qa/private.mjs "$package" 8794
```

別の端末で実行する。

```sh
out="$(mktemp -d)"
python3 -B ops/sector-11/qa/distribution.py "$package" --port 8794
python3 -B ops/sector-11/qa/session.py "$out/run" --port 8794 --touch --skip --size 844x390 --dpr 3 --quality auto
python3 -B ops/sector-11/qa/measure.py "$out/play" --port 8794 --touch --size 844x390 --dpr 3 --quality auto --samples 24 --min-ms 6000 --warm 6
python3 -B ops/sector-11/qa/swipe.py "$out/turns.json" --port 8794 --seconds 12
python3 -B ops/sector-11/qa/rebuild.py "$out/restore" --port 8794
```

`measure.py` は入口の直進入力を一定にするため W を使う。タッチの操作自体は `session.py` と `swipe.py` で検査する。フレーム間隔は GPU の完了待ちを含める。PSS は観測時点での Chromium 子プロセス全体であり、端末の VRAM は含意しない。スワイプは DOM への入力から WebGL コマンドの完了を観測するまでの時間で、センサー、パネルの更新や走査の遅れは計測できない。ソフトウェア描画の値からスマートフォンの FPS を推定しない。
