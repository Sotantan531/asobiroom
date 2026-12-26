# ASOBI ISLAND の冒険者

## 実装と編集箇所

4人を正面・斜め・背面から描ける立体モデルとして作成した。ゲーム内で使う形状の原本は `src/art/` の TypeScript。輪郭断面、曲面、毛束の制御点、関節とウェイトを同じ座標系で調整できる。画像を貼った平面は使わない。HUD の顔アイコンだけは実機用の 3D 描画から透過 WebP を出力する。

| キャラクター | ID | 特徴 |
| --- | ---: | --- |
| カイ | 0 | 後ろ向きの赤いキャップ、反り返る茶色の毛束、赤いジャケット、白いインナー、紺のパンツ、時計、バックパック |
| マリン | 1 | 青いボブ、水中ゴーグル、フード、波模様、ウェストポーチ、水筒、ピアス、ブレスレット、ウインクとピース |
| ロイ | 2 | 緑の探検帽、黒い巻き毛、ベスト、カーゴパンツ、太い靴、巻き地図、ロープ、バックパック |
| ルナ | 3 | オレンジのポニーテール、黄色いリボンと服、そばかす、革の指なし手袋、ロープ、ランタン |

仕上げで頭部を横約8％、縦約6％大きくし、首元を少し下げた。接地や操作判定を変えずに、低めの頭身で表情を見せる。各自の衣装に八方のコンパスを付けた。色と体形は `design.ts`、頭と表情は `face.ts`、髪と頭飾りは `hair.ts`、服と装備は `costume.ts`、手足と靴は `limbs.ts` で編集する。歩幅やリーチなどの見た目は勝敗判定に使わない。

## 呼び出し

```ts
const hero = await createHero(id, true)
scene.add(hero.root)
hero.pose('roll', elapsed)
hero.dispose()
```

+Y が上、+Z が正面。足裏が原点付近で、待機時の頭頂までの高さは髪・リボンを含め約 1.8～1.91 m。呼び出し元が移動、回転、縮尺、ジャンプの高さを決める。時間の単位は秒。モーションを変えた直後の約 0.11 秒は前の姿勢から補間する。途中の時刻を指定すればその時点の姿勢から描ける。

- `walk` は 0.72 秒で 1 サイクル、基準速度は 1.17 m/s。`run` は 0.49 秒、2.8 m/s。進行速度に応じてローカル時間を補正する。
- `ride` の第3引数は進行方向を見る角度の指定。−1～1 で中央は 0、正の値はローカル +X 方向。手元の中心は足元基準でおおむね (±0.204, 0.758, 0.34) m。
- `roll` はサイコロを見上げて拳を掲げるループ。`punch` は約 0.17 秒で腕を伸ばす。`jump` の脚は約 0.14 秒でたたみ、0.55 秒で伸ばす。`land` は約 0.28 秒。
- 28 モーションの名前と書き出し用の長さは `tools/characters/clips.ts` にある。37 ボーン、腕と脚の 2 関節 IK、指の屈伸と開閉、靴底の接地、12 個の表情用モーフを使用。視線、まぶた、虹彩と白目の隠れ、口形を組み合わせる。前髪、後ろ髪、ペンダント、リュック、ポーチにも動きを付ける。

`createHero(id, false)` が軽量版。4人の本体と表情は合わせて通常版 253,364 三角形、軽量版 123,182 三角形、どちらも影を除いて 8 描画。複数の同一キャラクターは静的な形状とマテリアルを共有する。ボーンと表情の状態は別々。最後の利用者の `dispose()` で共有 GPU リソースを解放する。

## 光とアイコンの更新

以下は `dev/asobi-island` で実行する。形状を直したら、頂点ごとの遮蔽を再計算してからアイコンを撮り直す。遮蔽データは通常版と軽量版の計 8 ファイル。各頂点から半球方向へ 112 本のレイを飛ばして近接面を調べ、結果を 1 頂点 1 バイトで保存する。遮蔽が得られない場合も形状は表示できる。

```sh
node --import tsx tools/characters/occlusion.ts --clean
node --import tsx tools/characters/occlusion.ts --check
npm run dev -- --port 5131 --strictPort
```

別のターミナルで、Python の Playwright と Chromium が使える環境から実行する。

```sh
python3 tests/art/capture.py --work public/art/portraits --portraits
python3 tests/art/capture.py --work /tmp/island-frames
python3 tests/art/capture.py --work /tmp/island-low --low
node --import tsx --test tests/art/rig.test.ts
node --import tsx tools/characters/contacts.ts 0 --all
```

`gallery.html` は開発用の確認画面。例として `'roll:{"action":"roll","angle":18,"tilt":17,"time":0.35}'` を capture.py の最後に渡せる。顔アイコンは透過 448 × 448。通常・軽量両版でウェイト、モーション、接地、まばたき、素材サイズ、共有と破棄を検証する。

## Blender と glTF

```sh
blender --background --factory-startup -t 2 --python-exit-code 1 \
  --python tools/characters/regenerate.py -- --out /tmp/island-heroes --render --size 384
```

Blender 4.3.2 と Node.js で確認した。各自の GLB、編集用 .blend、`--render` 指定時の透過 PNG ができる。`--only 0` でカイだけを生成できる。GLB だけなら `node --import tsx tools/characters/export.ts /tmp/island-heroes` でよい。Blender 側でアーマチュア、スキニング、シェイプキー、名前付きアクション、接地位置を再検査する。

ゲームはライブ IK を使い、書き出したアニメーションは約 30 Hz のキーフレーム。Blender ではゲーム固有のシェーダーを頂点色と材質ごとの PBR に置き換えるため、髪の光沢、布目、陰影は WebGL と異なる。Blender で手直しした形状を TypeScript に逆変換する機能はない。クラウドでの画像検証は実機のフレームレート測定には使えない。接地テストは代表時刻の平面を対象とし、装備のすべての重なりを保証するものではない。
