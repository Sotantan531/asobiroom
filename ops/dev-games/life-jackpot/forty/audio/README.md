# 運命の40年の音と収録

旧版と共通基盤の音量・時計・Web Audioによる作曲方法を引き継いだ。外部の音楽、サンプル、音声認識、録音権限は使わない。ゲームに音声ファイルのダウンロードは発生しない。

- `score.js` に8小節のオリジナルBGMを24曲収録。13場面と11モードにそれぞれ旋律、和声、テンポ、音色、リズムを指定した。2巡目には一部の音へ応答を追加。子ども・青春・仕事・通常抽選の曲に短い演出曲を挟むと続きの小節へ戻る。
- `effects.js` の新しい114項目と旧版 `foley.js` の生活音60項目で合計174項目。114項目のうち1つは `bearings.js` の歯車を3軸の定位と速度で鳴らす回転音。左右中央の停止音は物理音、和音と定位を別々に設定した3項目。音の一覧は試聴・調整用の登録数であり、全項目を1プレイで使用するわけではない。
- `desk.js` で倍音、アタック、左右への初期反射、コンプレッサーを調整。音楽と効果音は共通ミキサーを通す。切り替え時は予約済みの発音を取り消し、発音中の音量を8msで下げる。描画が遅れても過去の音をまとめて再生しない。
- `index.js` はユーザー入力時に `unlock()`。続いて `music(id)` または `se(id)` で再生。`reels(mask)` に回転中の左・中・右を各1・2・4の合計で渡す。停止時は0。`scene(row)` は人生の記録から一つの生活音を選択する。`silence()` はフリーズやスキップ用。`set({bgm,se,mute})` の各音量は0〜1。共通音量も反映する。

能力リールではチャージ6段階、解放時の低音と左右のスイープ、最後の1本の吸い込み音を鳴らす。各列の機械音と、止めた順に上がる六音を重ねる。＋10以上と＋15以上で別の余韻、全停止と大成長、FEVERで別の短い効果音を鳴らす。逆回転の歯、金の連鎖、虹のロック、限界突破の六連撃を別々のタイミングで鳴らす。読み上げは使用しない。

## 検証と動画

リポジトリのルートから実行する。Node、Playwright、Chromiumを使用。録画にはFFmpegも必要。

```sh
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-forty-audio.mjs
node ops/dev-games/test-forty-audio-capture.mjs /workspace/preview.mp4
```

テストはChromiumの48kHzステレオで全曲を1周分＋0.58秒、効果音を各2.5秒ずつ書き出し、無音・音割れ・発音遅延を数値で調べる。別にリアルタイムの共通音量・一時停止、繰り返し入力、30回の瞬時切り替え後の発音残りも検査する。端末のスピーカー性能やOSの発声機能は対象外。

動画コマンドはローカルプレビューのタイトルで開始ボタン、次にオートを押す。末尾に `--classic` を付けると旧版を約6秒収録する。出力パスは上書きされる。任意の操作で収録する場合は次の形で呼ぶ。

```js
import { capture } from './test-forty-audio-capture.mjs';
import { preview, life } from './serve.mjs';

const { server, url } = await preview();
try {
  console.log(await capture({
    url: url + life,
    output: '/workspace/first-spin.mp4',
    width: 360, height: 780, dpr: 2, fps: 30,
    prepare: async page => page.locator('#begin').waitFor(),
    play: async page => {
      await page.tap('#begin');
      await page.waitForTimeout(900);
      await page.tap('#lever');
      await page.waitForTimeout(1300);
      await page.tap('#push');
      await page.waitForTimeout(2200);
    },
  }));
} finally { server.close(); }
```

`prepare` で操作準備を行い、`play` 内で収録開始から終了までの操作を指示する。収録中のページ再読み込みはできない。通信はループバックの同一生成元に限り、GETとHEADのみを許可。処理は新規ブラウザで実施する。Chromiumの描画時刻に従い、直前のフレームを保持しながら一定フレーム数の動画にする。音声はゲームの最終出力を分岐し、録音開始までの実時間分を無音で補い、終端に0.22秒のフェードを付ける。動画の設定fpsは実機の描画速度ではない。
