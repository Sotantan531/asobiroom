# 隔離区画11　描画と判定の照合

視認中の停止はシミュレーションが決める。カメラや石像が動くたびに、石像の両方の描画形状から候補頂点、三角形の階層、画面境界と遮蔽体の投影を使って調べる。判定に画質や光量、GPUからの読取りは使わない。

## 物体の形と位置

`model.mjs` は配信経路と同じ組立処理を Node.js で実行し、実際の GLB と建築の三角形、UV、法線を検査する。区画01の顔の原形に由来する既知の折れ目2面はインデックスを変更せず、シェーダーで法線の向きを補正する。

`render/cores.cpp` は36種類の家具・展示彫刻を局所座標の3方向で走査する。6方向で前後を面に挟まれ、近景・遠景両方の内側と推定した格子点を使う。0.5～2cm間隔の格子で、椅子の下や机の脚の間を視認できるようにする。人体が通れない範囲は別に設計してある。格子より小さい輪郭や部品数の上限から、隠れていても石像が止まる場合はある。複合柱は描画と同じ寸法から束ね柱を個々に組み、歯車室は固定架台・軸受けの内側で視線を遮る。回る歯先の隙間は保守的に視線が通る。

`support.mjs` は実物のメッシュにレイを当てる。壁付灯は回転する扉や歯車などを支持面と見なさず、照明の背面から壁面までの寸法を取る。吊り灯の鎖は直上の天井、梁、床のうち最も近い面まで。床の設置物は底面の複数点のうち最も近い支持点で評価する。カーテンなど壁や梁に直接接合する個別構造はこの床検査の対象外。検査許容差は25mm。

`guard.mjs` は同じ設計図から手すりを水平に取り出し、両面の実メッシュで、近景・遠景それぞれに対し遮蔽判定の輪郭を照合する。笠石の継ぎ目と尖頭アーチは歩行判定の直方体から独立させた。検査は部材ごとに両端を含む7mm以下の間隔で行う。各点の許容差は0.01mm。視線のあらゆる角度を保証する試験ではないため、上下階をまたぐ画像検査を併用する。

`soffits.mjs` は地下区画の固定物、外側廊の下屋、各階の調度品について、上階の床面を貫く頂点を近景・遠景の両方で調べる。床内部の接合部、複数階にまたがる階段、構造柱や窓枠は除く。投影範囲の境界に2mm、床の表面に7mmの許容差を置く。

内側のプリズムや灯具の位置を変更したときは、リポジトリのルートで下記の順に再生成する。

```sh
set -eu
tmp=$(mktemp -d)
g++ -O3 -std=c++17 ops/sector-11/render/cores.cpp -o "$tmp/cores"
node ops/sector-11/render/cores.mjs "$tmp/cores" > "$tmp/cores.js"
cp "$tmp/cores.js" sector-11/world/cores.js
SURVEY=1 node ops/sector-11/qa/support.mjs > "$tmp/anchors.js"
cp "$tmp/anchors.js" sector-11/world/anchors.js
node ops/sector-11/qa/support.mjs
node ops/sector-11/qa/model.mjs
node ops/sector-11/qa/soffits.mjs
node ops/sector-11/qa/guard.mjs
node ops/sector-11/qa/seams.mjs
node ops/sector-11/qa/engagement.mjs
python3 -B ops/sector-11/render/bake.py
```

## ブラウザでの検査

`retina.py` はローカルの試験用サイトだけで `game.js` を差し替える。扉、ゲート、姿勢や視点が異なる観測例を用意し、石像1体を識別色で描く。他の2体は検査用の描画から外し、透明面を除き、同じ配置、カリング、LOD、深度検査でピクセルを数える。壁の裏にいるというAIの判定に対して1ピクセルでも露出があれば失敗。差のあったカメラ位置と石像の実配置を保存する。`--focus` では家具・柱・柵などの輪郭を優先する。ピクセルがない例は、サブピクセルの露出、別のLOD、装飾の隙間や保守的な包絡形状を含み得るので、移動すべきことの証明には使わない。プレイ中の視認前後の移動や時間刻みは `ops/sector-11/sim` で独立に検査する。

```sh
python3 -B ops/sector-11/qa/retina.py "$tmp/sight" --trials 1800
python3 -B ops/sector-11/qa/retina.py "$tmp/edges" --focus --seed 782142 --width 812 --height 375 --trials 4200
# 差が見つかった視点だけを再検証する場合
# python3 -B ops/sector-11/qa/retina.py "$tmp/recheck" --trials 0 --replay "$tmp/sight/missed.json"
```

`sight.py` は、入力記録に沿ってカリングあり・なしの2通りの位置パスを同じ画角で比較する。試験用ページはループバックに限定し、どちらのツールも DEV の資産やランキングに入れない。
