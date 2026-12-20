# ゲームの共通操作

「ホーム」「ポーズ」「遊び方」「音量」「その他」を同じ順番で置きます。PCでは P でも中断・再開できます。Esc で1つ前の画面に戻ります。ゲーム内の入力欄や既存ダイアログを優先します。オンライン対戦でメニューを開いても、相手と共有する試合は進行します。

## 新しい作品に組み込む

1. カタログと同じIDで、次をゲームのスクリプトより前に読み込みます。下はボウリングの例です。
2. `asobi-guides.js` に実際のタイトル、最初の3手、固有の設定・中断・記録ボタンのIDと表示名を追加します。独自の遊び方があればそのボタンIDも指定します。
3. `asobi-stage.css` でゲームの高さに `--asobi-bar` を含めます。共通バーの準備が終わった時だけ `html[data-asobi-room]` が有効になります。リソース取得に失敗しても必要な操作を残します。
4. 結果、ホームへの移動、中断、再開を既存のゲームの状態と結び付けます。物理の刻み、得点計算、保存形式、通信の期限は維持します。

```html
<link rel="stylesheet" href="/asobi-stage.css?v=room1">
<script src="/asobi-runtime.js?v=room1" data-game="bowling"></script>
<script defer src="/asobi-guides.js?v=room1"></script>
<script defer src="/asobi-controls.js?v=room1"></script>
```

`asobi-controls.css` は同じフォルダから読み込みます。認証付きプレビューでは配信時だけ `data-home`、`data-favorite-key`、`data-theme-key` をDEV用に指定します。未公開作品には `data-experimental` を付け、公開サイトの一覧に入れません。

## 時計と入力

```js
const room = globalThis.AsobiRoom
const playClock = room?.clock ?? globalThis
room?.connect({
  active: () => state === 'playing',
  online: () => !!connectedMatch,
  notice: () => ''
})
document.addEventListener('asobi:pause', cancelGesture)
document.addEventListener('asobi:resume', syncInput)
```

- 進行に使うフレーム、タイマー、`performance.now()` を `playClock` から取得します。入力時刻と比較するときは `playClock.stamp?.(event.timeStamp) ?? event.timeStamp` を使います。
- 実際の時刻、日付、APIのタイムアウト、通信対戦、ダイアログの操作には通常の時計を使います。バックグラウンドからの復帰と、メニューからの復帰は別々に確認します。
- 指の途中でメニューを開いても誤発射しないよう、ポインタキャプチャと押しっぱなしの状態を解放します。ソロ・通信の両方で必要な後始末は `asobi:menuopen` と `asobi:menuclose` に結び付けます。時計ごと止まった時だけ `asobi:pause` と `asobi:resume` が発生します。

## 音

```js
musicGain.connect(room?.output(ctx, 'music') ?? ctx.destination)
effectGain.connect(room?.output(ctx, 'effects') ?? ctx.destination)
```

- 音声は初回操作で開始します。BGMと効果音を別の経路に流し、各経路は最後に一度だけ全体音量の調整を通します。既存のコンプレッサーなどを残す場合は第3引数に固定の送り先を渡し、その先を `room.output(ctx)` に接続します。
- 消音、全体、BGM、効果音を `asobiroom.mix.v1` に保存します。個別のゲームが以前の設定でオフになっている場合、音量画面から解除できます。
- 音源の追加時は使用権、ファイル容量、ループの継ぎ目、イベントと音のタイミングを確認します。再試行時に発音や接続を重複させないでください。

## 確認

- `node ops/test-game-room.mjs` でタイマー、入力時刻、中断の繰り返し、音量、遊び方の登録を確認します。
- PC、縦持ち、横持ちで5項目の中心をタップし、文字・押下範囲、フォーカス、元の設定への移動、ゲームへの復帰、ホームの確認とキャンセルを確認します。
- 進行中の操作で中断しても時間・得点・発射数が変わらないこと、通信中は同期が続くこと、結果・再挑戦後の保存を確認します。音量は3系統、消音、ページ再読み込み後、従来の消音設定との組み合わせも確認します。
- 画像の更新には [撮影手順](thumbs/README.md) を使い、一覧・詳細でタイトルと主役が切れないことを確認します。
