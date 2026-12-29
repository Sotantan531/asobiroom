# 隔離区画11　DEV 配信用 GLB

原本は `sector-11/art/` の17本。変換スクリプトはファイル名を維持し、別の出力先に glTF 2.0 の GLB を作る。ゲーム側の `loadPack(name)` と同期関数 `unpack(ArrayBuffer)` は原本、配信用、完全可逆版を判別する。既存の制作手順は [README.md](README.md) に記載した。

## オフライン変換と検査

リポジトリ直下から Node.js 24 で実行する。出力先は配信前の作業ディレクトリを指定する。

```sh
node ops/sector-11/art/pack.mjs /tmp/sector11-packed
node ops/sector-11/art/check.mjs /tmp/sector11-packed
node ops/sector-11/art/verify-pack.mjs /tmp/sector11-packed
node ops/sector-11/art/pack.mjs /tmp/sector11-lossless --lossless
node ops/sector-11/art/check.mjs /tmp/sector11-lossless
node ops/sector-11/art/verify-pack.mjs /tmp/sector11-lossless --lossless
python3 -B ops/sector-11/art/test-delivery.py /tmp/sector11-packed /tmp/sector11-lossless --runs 5
```

配信パッケージを組むときは、ステージング先の `sector-11/art/` に配信用 GLB 17本と `load.js`、`meshopt.js` を入れる。バイナリの MIME は `model/gltf-binary`。転送時の gzip は HTTP サーバー側で適用する。原本、別方式の GLB、テスト、エンコーダーの二重配信は不要。

- 配信用と完全可逆版で [KHR_meshopt_compression](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_meshopt_compression) を使う。頂点は v1 の `ATTRIBUTES`、面は順序を保つ `INDICES` で格納する。変換フィルター、頂点の並べ替え、三角形の巡回置換は行わない。圧縮データは先頭バッファー内にある。2番目は展開先の仮想バッファーで、外部データを必要としない。
- 配信用の装飾品に限り、法線を [KHR_mesh_quantization](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_mesh_quantization) の符号付き正規化8ビットで格納する。計算は `sector-11/engine/mason.js` の `packModel()` と同じ `Math.round(127 * 成分)`。読み戻し時、正規化による丸めの変化を防ぐため、同じ量子化区間内で長さを1に戻す。元の浮動小数点法線まで必要な場合は `--lossless` を指定する。
- 01 から継承した `mourner0` 〜 `mourner3` と `mourners` の計5本は両方式とも全属性が可逆。視認判定で参照する位置とインデックスは原本と同じ型・同じ順序・同じビット列になる。
- 全モデルで位置、UV、頂点色、材質、インデックス、炎の座標を保持する。外部の編集ソフトで圧縮版を読むには使用した glTF 拡張の対応が必要。Blender で編集する際は原本を使う。

## スマホの自動・標準と全端末の軽量設定

この設定では初回に上記の17本を取得しない。`art/handheld/` 内の4本だけを読み込む。

- `cloister.glb` と `furnishings.glb` は柱、扉、床、鉄格子、欠片などの輪郭を保ち、細い装飾の面数を減らしたもの。建築と家具の配置、操作対象、ろうそくの火の位置は標準のシーンと照合する。
- `carvings0.glb` と `carvings1.glb` は01の石像用。頭部4種と胴体4種を原作の2段階の精細度で収める。簡略化や頂点の並べ替えはしない。位置と索引は視認判定と描画が同じ配列を参照する。法線と色はシェーダーに渡す形式で保存する。UVは原本の `mourners.py` と同じ投影と丸め順で復元する。
- `phone.mjs --verify` は16形状それぞれの位置、索引、法線、UV、色・材質を原本から生成した描画データと要素ごとに比較する。敵の数、出現位置、視認判定は画質に関係なく共通。

```sh
node ops/sector-11/art/handheld.mjs --check
node ops/sector-11/qa/phone.mjs --verify
```

原本を更新した場合は `--check` を外して再生成してから検証する。軽量版のWebPを作るには Node.js と sharp 0.35.5 で `node ops/sector-11/render/compact.mjs` を実行する。生成後に `--verify` を付けて再現性を確認する。各階の光は三次元のサンプル中心で補間し、画像化した後に隣の高さの光が混ざらないようにする。

## 検査の範囲

`verify-pack.mjs` は原本と配信用を直接比較する。ガラスの別描画を含む全167形状について、`packModel()` が作るシェーダー入力の各バイト、インデックス、境界球と境界ボックスを照合する。デコーダーが破損したメタデータとストリームヘッダーを拒否することも確認する。

`test-delivery.py` には Python の Playwright と Chromium が必要。127.0.0.1 に限定した一時サーバーから CSP `script-src 'self'` の下で本物の `workshop()` を起動する。GPU と WebGL は無効。原本と各配信用の測定を交互に行い、読み込み終了後に描画用バッファー、炎、視認判定用バッファーのダイジェストを比較する。各行は1回分の JSON。

| 項目 | 内容 |
| --- | --- |
| `encoded`、`decoded` | GLB 17本の gzip レベル6の本文バイト数、HTTP 展開後のバイト数 |
| `elapsed` | ローカル HTTP 経由で `workshop()` が終わるまでの実時間（ms） |
| `taskCpuMs` | 同区間の Chromium CDP `TaskDuration` の差分。時計は `threadTicks`（ms） |
| `heapAndBackingBefore` | 開始前の GC 後の JS ヒープ使用量とバッファー等の外部ストレージ（バイト） |
| `heapAndBackingAtReturn` | 読込終了直後の同じ2項目 |
| `heapAndBackingRetained` | 読込終了後に GC を実行し、形状と視認判定データを保持したまま測定した同じ2項目 |

CPU とメモリの値は読込区間の測定。ネットワークの実効速度、ゲーム全体の初回転送量、プロセスのピークメモリ、GPU メモリ、FPS は別の検査で確認する。

## 製作途中の17本の測定結果

Chromium 156.0.8078.79、Linux の共有クラウド環境で3通りを交互に5回ずつ測定した。時間とメモリは各方式の中央値。メモリは上記の2項目を各回で合計し MiB に換算した。容量は GLB の本文のみ。

| 方式 | GLB 合計（バイト） | gzip 合計（バイト） | CPU（ms） | 実時間（ms） | 読込直後（MiB） | GC 後（MiB） |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 原本 | 60,323,416 | 31,656,004 | 748.20 | 930.3 | 89.44 | 61.87 |
| 配信用 | 28,921,180 | 17,137,593 | 981.16 | 1,081.0 | 108.16 | 54.99 |
| 完全可逆 | 36,380,212 | 23,528,489 | 900.71 | 1,002.7 | 110.02 | 54.99 |

配信用では gzip の転送量が45.9%減った。配信用の読込直後のヒープ等の使用量は原本より18.72 MiB大きかった。配信用の実時間は各回 855.9 〜 1,334.7 ms で、負荷の影響を受ける。全15回でブラウザ上のデータの SHA-256 は `02aad329709771bac9d232b424d2e2e4262a82c495faaada88eb066f2d50798a` と一致した。Node.js 側の比較では最終の155形状、全47,922,120バイトも一致した。

別途 npm 配布物の標準デコーダー `meshopt_decoder.mjs` で各方式の1,665ストリームを照合した。完全可逆版は原本と全バイト一致。配信用は装飾品の法線のみ上記8ビットの期待値と一致し、ほかは原本と全バイト一致した。標準デコーダーは検査時のみに使用。

## 祭壇の天蓋、回廊の彫刻、調度品、機構と透かし彫りの灯具を含む17本の再測定

2026年12月29日、Linux、Chromium 156.0.8078.79。家具と食器などを含む165メッシュ。隔離区画01の16部位は完全一致。Blender 4.3.2 で17本を再読込し、1,909,338三角形を確認。各方式を交互に5回ずつ実行した。経路探索の試験等と並行した共有CPU環境の中央値で、上の測定と実行時負荷は異なる。

| 方式 | GLB 合計（バイト） | gzip 合計（バイト） | CPU（ms） | 実時間（ms） | 読込直後（MiB） | GC 後（MiB） |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 原本 | 67,772,896 | 34,821,681 | 1,989.19 | 3,200.3 | 112.22 | 67.54 |
| 配信用 | 32,113,868 | 18,526,065 | 2,277.91 | 2,620.5 | 120.56 | 60.66 |
| 完全可逆 | 40,501,720 | 25,650,939 | 2,626.96 | 3,244.9 | 122.19 | 60.64 |

標準デコーダーで各2,275ストリームを照合。ゲームで使用する167形状、53,829,189バイトの頂点・索引データは両方式とも原本を読んだ結果と全バイト一致。ブラウザでの読込後のハッシュは15回とも `208aa503173551e89f1172c734decfdf84518278e1df7fa97b66c67fb18a2c86`。ここでの転送量は GLB だけを gzip レベル6にした値。DEV版のパッケージ全体の容量は別途集計する。

## 出典・ライセンス・ハッシュ

[meshoptimizer 1.3.0](https://www.npmjs.com/package/meshoptimizer/v/1.3.0) の MIT ライセンスに基づき使用。著作権表示と許諾文は [vendor/LICENSE.md](vendor/LICENSE.md) および配信用 `meshopt.js` に収録。

| ファイル | 由来 |
| --- | --- |
| `vendor/meshopt_encoder.js` | npm 配布物の同名ファイルを無改変で収録。Node.js のオフライン変換時にのみ内蔵 WebAssembly を利用 |
| `sector-11/art/meshopt.js` | 同配布物の Jasper St. Pierre 氏による `meshopt_decoder_reference.js` を基に、使う2モード用に書き換えた同期 JavaScript。ブラウザでの WebAssembly、動的コード生成、外部 CDN への依存はない |
| `pack.mjs`、`verify-pack.mjs`、`test-delivery.py`、`sector-11/art/load.js` | 本作の変換・検査・読込用に作成 |

- [配布アーカイブ](https://registry.npmjs.org/meshoptimizer/-/meshoptimizer-1.3.0.tgz) の SHA-256 は `6c3e8d653702333ce392cfa377065a9e38531285b74721d7ceffea53e025252b`。
- 参照した改変前の `meshopt_decoder_reference.js` の SHA-256 は `207f64595be3d5d0c0d728a981673c3fee8b4d9e671341831d556485d96de8dc`。
- 独立検査用の `meshopt_decoder.mjs` の SHA-256 は `10b313edaa0e322b0c1b46443f6c8b186b42139fe1eca189d50c09511d0ebedc`。
- 変換ツール、配信用 JS、ライセンスのハッシュは [toolchain.sha256](toolchain.sha256)、既定の配信用 GLB 17本は [packed.sha256](packed.sha256) に記録した。

```sh
sha256sum -c ops/sector-11/art/toolchain.sha256
manifest="$PWD/ops/sector-11/art/packed.sha256"
(cd /tmp/sector11-packed && sha256sum -c "$manifest")
```

原本または変換方法を変更したときは、上記の比較検査に合格した生成物のハッシュを記録し直す。
