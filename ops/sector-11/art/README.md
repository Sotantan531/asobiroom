# 隔離区画11　石像・聖具・調度品の再生成

このディレクトリには編集用の原稿と検査用コードを置く。ゲーム側で使うファイルは `sector-11/art/` の GLB、`load.js`、`meshopt.js`。原稿、作業用の Blender ファイル、検査画像は配信しない。

## 生成と検査

リポジトリ直下で実行する。生成環境は Blender 4.3.2、Python 3.12 と NumPy、Node.js 24。最初のコマンドは旧作のデータ抽出、次のコマンドは新規造形を担当する。

```sh
python3 -B ops/sector-11/art/mourners.py
blender -b --factory-startup -t 1 --python-exit-code 2 -P ops/sector-11/art/build.py --
node sector-01/test-sculpture.mjs
node ops/sector-11/art/check.mjs
node ops/sector-11/qa/model.mjs
node ops/sector-11/qa/engagement.mjs
blender -b --factory-startup -t 1 --python-exit-code 2 -P ops/sector-11/art/reimport.py --
```

一部だけ作り直す場合は `-- choir vestry` のようにパック名を並べる。`mourners.py` と `build.py` はどちらも `--out` で別の出力先を指定できる。全パックを別のディレクトリに生成した場合は `check.mjs` の第1引数でその場所を検査できる。

DEV の転送用 GLB は、原本の検査が済んだ後で別の場所に生成する。[配信用の変換・照合手順](DELIVERY.md)にコマンドとライセンスを記載した。ゲームでは `load.js` と `meshopt.js` の両方を配信する。

編集用の例では、1脚の長椅子とその遠景版を Blender の別オブジェクトとして保存する。`--only` は対象モデルの名前を絞り込み、`--draft` は頂点 AO の計算を省く。いずれも配信先への直接出力はできない。

```sh
mkdir -p /tmp/sector11-study
blender -b --factory-startup -t 1 --python-exit-code 2 -P ops/sector-11/art/build.py -- choir \
  --out /tmp/sector11-study --blend /tmp/sector11-study/pew.blend --draft --only pew
```

`check.mjs` はゲームの読込コードを使い、全モデル名、インデックス範囲、三角形の面積、法線、UV、頂点色、旧作との全頂点の一致、遠景版の三角形削減と炎の位置を検査する。祭壇背面の階段開口、告解室の格子、歯車の軸穴、机や台座の上面もメッシュから調べる。ゲームの衝突、視認、進行の検証は別途行う。

`qa/engagement.mjs` は24歯のインボリュート歯車について、隣接する歯車の近景版・遠景版を組み合わせ、GLB の実断面を使って回転中の噛み合いを調べる。鎖のピッチと向き、巻き上げ量、石の重りの移動も調べる。

`qa/model.mjs` は本編と同じ組み立て処理で、全頂点の有限性、法線の長さ、UV の行列式、面積、幾何法線と頂点法線の一致、配置の変換・透明度を検査する。`TRACE=1` で対象モデルと三角形の番号・座標を表示できる。旧作の頭部 `head1` と `head2` の各1面は原作の折り返しを保持する。描画時だけ幾何法線を参照し、光が反対側から入るのを防ぐ。

`reimport.py` は Blender 標準の glTF インポーターで GLB を読み戻す。モデル名、三角形数、各軸の寸法、UV と頂点色の有無を確認する。別の出力先を検査するには末尾の `--` に続けてディレクトリを指定する。

## 形状の確認

`review.py` は Python の Playwright と `/usr/bin/chromium` を使う。ローカルの Three.js と実際の GLB を読み、検査用の固定照明と GLB 内の PBR 基本色で形状を見る。ここで出力する画像はゲーム画面や端末の性能測定には使わない。

```sh
python3 -B ops/sector-11/art/review.py /tmp/sector11-study mourner0 head0+pose0
python3 -B ops/sector-11/art/review.py /tmp/sector11-study choir pew altar organ
S11_PATINA=1 python3 -B ops/sector-11/art/review.py /tmp/sector11-study processionC \
  saint15 saint15Far 'saint15@0,1.54,.04:.35:-.16:4'
```

`+` は同一パック内の部品を重ねる。`@x,y,z` で注視点、`:yaw:pitch:scale` で周回角と仰角（ラジアン）、拡大率を指定する。`S11_PATINA=1` はフィルライトと露出を落とし、彫りの深さを確認する設定。`S11_PACK_DIR` に別の GLB 出力先を渡せる。

## 原稿と配信データ

| パック | 原稿と用途 |
| --- | --- |
| `mourner0` 〜 `mourner3`、`mourners` | `carvings.mjs`、`mourners.py`。旧作の石像の頭部と胴体 |
| `processionA` 〜 `processionC` | `saints.py`、`faces.py`、`drapery.py`、`habits.py`、`regalia.py`、`hands.py`、`socle.py`。回廊の静止像18体、表情、指と持物、彫刻下の厚みのある敷石 |
| `choir`、`vestry`、`reredos` | 長椅子、祭壇、オルガン、燭台、ランタン、シャンデリア、祭壇背面の尖塔群 |
| `crypt`、`ossuary` | `anatomy.py` の骨格造形、石棺、納骨棚、台座、噴水、樽、木箱 |
| `scriptorium` | `manuscripts.py`、`instruments.py`、書斎家具、写本、天球儀、地球儀、砂時計 |
| `refectory`、`abbey` | 寝具、食器、食卓、告解室、暖炉、手押し車、石のベンチ、梯子、卓上燭台 |
| `works` | 鐘、歯車、滑車、鎖の環、古鍵、レバーと軸受 |

追跡する石像にはリポジトリ内の `sector-01/stone.js` が返す形状を使用する。4通りの頭部と4通りの胴体があり、個体数はゲーム側で3体に固定する。両解像度とも元の頂点順・面・法線を保持し、旧作の遠景用 `small` の縮尺 0.55 を戻して実寸を揃える。元の陰影と材質別の濃淡に足元の湿気を加え、石材テクスチャ用の UV を追加する。旧作のファイルは変更しない。

他のモデルはこの作品用の独自造形。外部のモデル、写真、音源は使用していない。`atelier.py` と `ornament.py` は断面掃引、旋削、曲面、面取り、石の透かし彫りを担当する。衣の折り目は腰や膝、手の位置に従い、胸に当てた指は彫刻ごとの衣の表面に沿わせる。Blender が三角形分割と法線の分離を行い、近傍の遮蔽を BVH で計算する。`glb.py` がメートル単位の UV と線形の頂点色を含む glTF 2.0 の GLB を書く。ゲーム側で材質名に応じてテクスチャを適用する。

`await loadPack('choir')` は各名前に `parts` と `wicks` を返す。部品の `geometry` はインデックス付きの Three.js BufferGeometry、`material` は材質名。遠景版は `Far` 接尾辞を使う。石像の縮小版は旧作に合わせて `small` 接頭辞を使う。座標は +Y が上、前面は調度品と静止像が +Z、追跡する石像は −Z。設置品の原点は原則として床面中央。壁付け部品は背面、吊り下げ品と可動部品は支持点や回転軸を原点とする。炎の中心は各ノードの `extras.wicks` にローカル座標で保持する。
