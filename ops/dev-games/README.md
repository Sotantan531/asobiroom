# DEV ゲームの試遊と再検証

## 人生スロット

[認証付きの試遊版](https://asobiroom-dev.aza106302.workers.dev/dev/refresh/labs/life-jackpot/)　[演出一覧](https://asobiroom-dev.aza106302.workers.dev/dev/refresh/labs/life-jackpot/?effects=1)

このディレクトリには、公開 Git ブランチ `dev/life-jackpot` の試作（`6265847`）をもとにしたゲームのソースとローカル検証用のファイルを収録しています。通常版の一覧、サイトマップ、公開用のルーティングには登録していません。DEV の認証や配信を行うコードは含みません。

- `index.html` と `life.js` が画面と状態遷移を管理します。時計と音量はサイトの共通部品を使用します。
- `catalog.js` が能力、進路、学校、大会、職業の定義です。`rules.js` と `spins.js` が抽選を担当し、`perform.js` と `reels.js` は選ばれた出目を表示します。ブレーキ、停止、演出速度では出目を変えません。
- `store.js` は職業図鑑、目標、速度、途中の人生と直近24回の記録をこのブラウザに保存します。回転前に抽選結果を保存するため、再読み込みで引き直しはできません。`?effects=1` は本編の保存を行いません。
- `marquee.js`、`harbor.js`、`stars.js`、`cinema.js`、`effects.js` がゲーム内の描画、`music.js` が Web Audio による伴奏と効果音を担当します。`collection.js` から図鑑や抽選確率を確認し、`card.js` と `replay.js` で同じ記録を画像やリプレイにできます。
- `postcard.js` は100職を21の舞台に描き分けます。`foil.js` は画面上で触れたときの傾きと光を担当します。保存するPNGには操作用の表示や光の反射は入りません。
- `song.js` は12回分の成長値を旋律に変換します。カード下部の12色は各回で最大の伸びを見せた能力。入試や大会などは2拍長くなり、回想画面と同じ時間で再生されます。音量やポーズは共通の上部メニューから変更できます。
- `milestones.js` はゲーム内限定の12個のメダルと自己ベストを集計します。お気に入りの人生カードは8枚まで登録できます。自己ベストとお気に入りは直近24回を過ぎても残ります。初回は既存の図鑑とアルバムに残っている記録から計算します。消えた過去の履歴は復元できません。

### なぞってストップ

作業ブランチでは、赤い「回す」から指を離さずにリールへ滑らせると、そのまま星をつなげます。縦持ちなら下段左から右へ、続いて右上から左へ折り返してみてください。横持ちでは右下から左へ向かうのが近道です。レバーを引く途中と同じように絵柄が少し沈んでから回転します。ボタンの上でのわずかな指ぶれはタップとして扱います。回り始めた時点で抽選と保存を行い、指の軌跡は保存しません。

ランクが上がると、リールの下に「F ↗ E」のように変化を表示します。細いバーは次のランクまでの成長を示し、昇格時には一度満タンになって余った分を次のバーに引き継ぎます。Sに届くと満タンのままです。累計と抽選結果は停止した瞬間に表示します。

- `test-life-launch.mjs` は指を置いたまま結果を待つ場合、回転前のキャンセル、ポーズ、途中で縦横を切り替える場合も検査します。
- `test-life-meter.mjs` は数値の境界、ゲージの満了と繰り越し、回転方向と残像の範囲を検査します。

レバーを引いて、上段を左から右へ、右端から下へ、そのまま下段を左へ。タップ、ドラッグ、PCの数字キー1〜6（上段1・2・3、下段4・5・6）でも自由な順で止められます。6つを自分でつなぐと短い和音が鳴り、いちばん伸びた能力の色でその年のランプが点灯します。回した時点で出目は決まります。自動停止、「止める」、Sキーでの一括停止も従来通りです。

- `sweep.js` が通ったマスを線分から検出し、`perform.js` が停止順を管理します。1回の移動で中央のリールを飛び越しても拾い、重複は無視します。途中で指を離すと残りは自動で止まります。
- `constellation.js` がリールと同じ座標を使い、既存の演出用キャンバスに光を重ねます。最も伸びた能力の音は、`song.js` が決めるその年の最初の音と同じです。端末の動きを減らす設定を尊重します。
- `test-life-sweep.mjs` は6つの順列720通りと自動・手動の組み合わせ、`test-life-touch.mjs` は端末相当のタッチ、ドラッグ、キー、ポーズと中断復帰を検査します。`test-life-layout.mjs` は実際に1周しながら21種類の画面と縦持ちへの復帰を試します。ボタン自体が5px沈む演出と、操作領域の意図しない移動は別々に判定します。

### 星の成長と、未来からの手紙

年齢の横にいる星は、選んだ活動や試験、大会に合わせて衣装と表情が変わります。`traveler.js` は見出しと速度ボタンの間に入る時だけ描画します。絵日記の小窓は縦横比に応じて構図を調整します。

最後の手紙を横になぞるかタップすると就職先を抽選します。通常の「運命を決める」ボタン、レバー、キーボードも使えます。封を少し動かして元へ戻すか、ポーズ・回転で取り消せます。抽選確定後の再読み込みは最初に決まった就職先を引き継ぎます。

- `invitation.js` が封を開く動きと指の取り消しを扱います。`career.js` は同時に見える3枚を使い回して職業名と紋章を表示します。
- `prospects.js` と図鑑は同じ抽選区間を使います。開封前には未発見の職業を引く確率を、結果には決まった職業の確率と判定対象の能力を表示します。演出一覧の指定再生には確率を出しません。
- `test-life-career.mjs` は実際のプレイから再開データを作り、タッチとマウス、キーボード、途中のポーズ、画面回転、再読み込みを検査します。`test-life-traveler.mjs` は衣装の対応と、演出で抽選が進まないことを検査します。

### 星あかりの港

職業図鑑の「星あかりの港」か、就職後の「港に灯す」（発見済みの職業は「港の灯り」）から開けます。21か所の建物に100職分の灯りがあります。島をタップして仕事を選ぶと、目標の設定や変更ができます。画面をドラッグ、ピンチするか、拡大ボタンと矢印で移動できます。[40職を集めた例](screens/life-harbor-print.webp)のような記念画像を1680×1770のPNGで端末内に保存できます。

- `town.js` が操作と職業一覧、`districts.js` が場所と職業の対応、`seaside.js` と `waterfront.js`、`landmarks.js`、`foundry.js` が夜景と建物を描画します。発見済みの職業は既存の図鑑から読み、港専用のセーブデータは作りません。灯りが増えると専用曲の楽器が加わります。
- `test-life-harbor.mjs` は0・40・100職の図鑑で、全21か所と100職のタップ、拡大、ポーズ、職業の詳細、画像出力、復帰、元の図鑑が変わらないことを確認します。

### 動く絵日記

スピン後の小さな絵から、任意の年齢までの記録を見返せます。就職前は実際に遊んだ範囲だけを表示します。就職後の人生カードかアルバムから「人生リプレイ」を開くと、右上から[絵日記](screens/life-diary.png)をPNGで保存できます。

- `picture.js` は保存済みの年齢、結果、合否から全60場面と100職の最終場面を描画します。旧形式の出来事が5段階の名称に一致しない場合は、その年齢の最初の絵に元の文章を添えます。
- `projector.js` は小窓と回想で描画処理と1枚分の背景を共用します。年齢を変えた時だけ背景を作り直し、ポーズや視差効果を減らす設定ではコマ送りを止めます。`diary.js` は完成した記録に限り1440×2200のPNGを端末内で作ります。
- `test-life-song.mjs` は進行中の各年齢までの旋律が回想の冒頭から一致することも照合します。`test-story.mjs` は0歳の小窓からの復帰、最後のリプレイとPNG寸法を検査します。

### 24秒の人生

就職後に人生カードをタップするか、アルバムで1枚を開いて「人生リプレイ」を選びます。上の「動画」で、あなたのスピンと進路に合わせた演奏付きの縦動画を試聴できます。シークバーで好きな場面へ移動し、「曲を付ける」で音の有無を決めてから「動画を作る」を押します。

[![実際の書き出しから抜き出したタイトル、幼少期、入試、最終選考と就職](screens/life-film.jpg)](screens/life-film.jpg)

- `short.js` がタイトル、12の出来事、就職を720×1280で描きます。1小節1.6秒で、最後の就職は2小節です。`overture.js` が同じ記録の旋律を15小節に編曲します。マイクやカメラ、画面収録は使用しません。
- `movie.js` がプレビューと保存、`encode.js` が端末の機能判定と出力を担当します。WebCodecsでは25fpsの600コマを順に書き出します。H.264とAACが使えればMP4、VP8とOpusならWebMです。無音を選んだ場合は映像だけを出力します。
- 従来の録画機能を使う端末ではコマ数や長さに多少の差が出ます。作成中は画面を開いたままにしてください。書き出し非対応でも再生や絵日記の保存ができます。共有ボタンはファイルを共有できる環境だけに表示します。外部サーバーへの自動送信や図鑑・履歴の書き換えはありません。

### もしもの人生

就職後の「もしもの人生」か、アルバムの各カードから開きます。何歳の選択を変えるかを決めると、同じ運で違う道を進んだ場合の職業、6つの能力、合否や大会の勝敗を比較できます。下の金色の印は違いが出た場面です。何度試してもカード、職業図鑑、メダル、自己ベストには書き込みません。

- 本編の1回ごとの6個の抽選値とFEVER・フリーズの有無を固定し、変わった進路や成功報酬で重みが変わる場合だけ成長値が変化します。就職の抽選値も固定です。進学などで次の分岐が増えると追加の選択肢が出ます。
- 本編で未経験の試験・大会は就職先の抽選後に一度だけ抽選値を用意します。比較画面では再抽選しません。途中からの再開にも対応します。
- `routes.js` が本編と共通の進路条件と成長表、`alternate.js` が選択に応じた再計算、`theatre.js` と `twins.js` が2つの未来を映す画面と演出を担当します。元の進路で成長、試験、大会、就職を再現できるカードだけ比較ボタンを表示します。抽選値を持たない以前のカードは従来の図鑑・履歴・回想に残ります。

### 起動

リポジトリのルートから実行します。Node.js 22 以降で確認できます。

```sh
node ops/dev-games/serve.mjs
```

[ローカルの人生スロット](http://127.0.0.1:4177/dev/refresh/labs/life-jackpot/) を開きます。サーバーはループバックだけで待ち受けます。ホームはテスト用の戻り先で、アカウント、集計、ランキング、広告の接続はありません。

### 回帰テスト

```sh
node ops/dev-games/test-lifeodds.mjs
node ops/dev-games/test-life-motion.mjs
node ops/dev-games/test-life-sweep.mjs
node ops/dev-games/test-life-meter.mjs
node ops/dev-games/test-life-traveler.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-career.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-launch.mjs
node ops/dev-games/test-life-song.mjs
node ops/dev-games/test-life-journal.mjs
node ops/dev-games/test-life-alternate.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-touch.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-layout.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-harbor.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-story.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-movie.mjs
# ffmpeg と ffprobe がある場合は動画を復号し、15小節の音声も検査
CHECK_MOVIE=1 CHROMIUM=/usr/bin/chromium node ops/dev-games/test-life-movie.mjs
```

最初の6本は Node.js だけで動作します。7本目以降は検証用の Playwright と Chromium を使い、一時ポートを開いて終了時に閉じます。Playwright 同梱のブラウザを使う場合は `CHROMIUM` の指定を省けます。ゲームの配信に追加ライブラリは必要ありません。

### 記録の扱い

旧版の `/dev/life-jackpot/` は別の配信元で動きます。図鑑のキー `asobiroom.life-jackpot.jobs.v1` は共通ですが、ブラウザは配信元ごとに保存内容を分離します。旧版の記録の転送や削除は行いません。共有 DEV で始めた途中の人生は、同じ端末・同じブラウザから再開できます。

## BASEBALL JACKPOT

公開試作 `dev/baseball-jackpot` の `fe22315` をもとに、共有DEVの `/dev/refresh/labs/baseball-jackpot/` で動かす構成にしました。旧版の保存先や専用Workerは変更していません。

- `league.js` は練習、16シーズン、勝負の9打席、ドラフトと海外挑戦を扱います。 `preview.js` は練習別の予想勝率を、通常・FEVER・フリーズ・相手の目標・最後の一打の分布から求めます。予想は実際の抽選や結果に影響しません。
- `batter.js` と `stadium.js` は球場、スイング、打球、捕球、選手カードの描画を担当します。 `organ.js` で球場のオルガン、打音、歓声を組み立てます。
- 共通の `jackpot/` で進行、音量、入力、保存を管理し、 `life-jackpot/` のリールと抽選を利用します。画面を閉じる前に出目と成績が決まり、スロー再生は抽選も再集計もしません。
- 予想値や勝敗の検査は `node ops/dev-games/test-baseball.mjs`、PCと縦横のプレイは `CHROMIUM=/usr/bin/chromium node ops/dev-games/test-cabinets.mjs baseball-jackpot` で再現できます。

## ダンジョン・ジャックポット

公開試作 `dev/dungeon-jackpot` の `a34babb` が基です。共有DEV用の入口は `/dev/refresh/labs/dungeon-jackpot/` です。

- `adventure.js` で12階の分岐、装備、回復、戦闘を決定します。HPを上げたときの回復、守護者討伐後の35%回復、防御後の攻撃強化などは以前と同じです。
- `vault.js`、`sprites.js`、`combat.js` で迷宮、騎士、敵、攻撃、冒険結果のカードを描画。`minstrel.js` は探索曲・戦闘曲と行動ごとの効果音です。共通の `jackpot/` と `life-jackpot/` の部品を利用します。
- 行動と反撃は最初にまとめて判定します。途中でページを閉じても出目や戦利品は再抽選されません。装備、各手の効果と敵の反撃は「冒険の記録」で確認できます。
- 進行テストは `node ops/dev-games/test-adventure.mjs` と `CHROMIUM=/usr/bin/chromium node ops/dev-games/test-cabinets.mjs dungeon-jackpot` です。

## SKY STACK

公開試作 `dev/sky-stack` の `6838cd9` をもとにした縦積みゲーム。入口は `/dev/refresh/labs/sky-stack/` です。記録は元のキー `sky-stack-v1` と同じ形式で直近50件を保持します。ブラウザの保存先は配信元ごとに別です。

- `floors.js` は前のブロックの中心と移動時刻から位置・誤差・切断片の大きさを計算します。角速度やカメラの移動は判定と独立。最後の一手では画面下のスライダーで押した時刻と成功の中心を見比べられます。
- `horizon.js` と `tower.js` は空、建物、気球、塔、発光と切断片の描画を担当します。`stratus.js` の楽曲と効果音を、共通の `arcade/hall.js`、`jackpot/band.js` から再生します。
- `node ops/dev-games/test-sky.mjs` で判定と速度、`CHROMIUM=/usr/bin/chromium node ops/dev-games/test-arcade.mjs sky-stack` で旧記録、一時停止、プレイ、リザルト、巻き戻しと再挑戦を検証できます。

## MEDAL PUSHER

公開試作 `dev/medal-pusher` の `3e585da` が基です。共有DEVの入口は `/dev/refresh/labs/medal-pusher/`。無料で何度でも手持ちを300枚に戻せます。成績から元の台へ戻ると、抽選・保留・払い出しも続きます。最高回収枚数はこの端末だけに保存します。

- `layout.js` を描画と衝突判定で共有します。`physics.js` は上段と一緒に動く3つの穴を通過した時点を補間し、手前への落下と左右への落下を区別します。金は5枚、銀は1枚。スロットとボール抽選の当選分は盤面に追加し、回収分だけを得点に加えます。
- `engine.js` と `transport.js` は1/90秒刻みで各物体の位置と姿勢を計算し、バッファを交互に再利用します。Workerの起動に失敗したら同じ物理モデルを描画側で動かします。WebGL 2 非対応のときは再読み込みの案内を出します。
- `mint.js` は刻印、縁、側面を持つメダルと接地影をまとめて描画。`studio.js` は処理が重いときに描画解像度を調整し、接触判定は同じまま保ちます。`cascade.js` が回収口からの軌跡と連続数、`groove.js` が台の周期に合わせた伴奏と金属音を担当します。
- 左右の角度はスライダーと台のレール先端で調整できます。投入はボタンか A・D キー、長押しで連射です。視点は正面、斜め、真上の3つです。

### 3Dの検証

`node ops/dev-games/test-medal.mjs` で軌道・穴・抽選を調べられます。詳細試験は従来と同じ固定バージョンの配布ファイルをローカルに用意して実行します。キャッシュには `three@0.170.0/build/three.module.js` と `cannon-es@0.20.0/dist/cannon-es.js` をそのまま置きます。検査中に外部配信は行いません。

```sh
ASOBI_CDN=/path/to/cache node ops/dev-games/test-medal.mjs
ASOBI_CDN=/path/to/cache CHROMIUM=/usr/bin/chromium node ops/dev-games/test-arcade.mjs medal-pusher
```

## HANGER TOSS 練習スタジオ

[練習する部屋を選ぶ](https://asobiroom-dev.aza106302.workers.dev/dev/refresh/labs/trick-shot-room/)

[旧試作](https://github.com/Sotantan531/asobiroom/tree/2650a46) と同じ10面です。各部屋で練習とタイムアタックを選べます。飛ばす向きや強さ、1/480秒刻みの物理処理、バーに掛ける条件はサイトの HANGER TOSS と共通です。練習は記録を登録しません。DEVでのタイムアタックの結果はそのブラウザの同じ配信元に保存します。別の配信元の旧試作で保存した履歴とランキングは独立しています。

- 投げ終わったら左上の「軌道を見る」。指で回転し、時間を前後に動かせます。「真横」でフックの開きとバーの位置を確認できます。最短距離はフックの中心から有限長のバーの中心線までの距離です。成功には掛かり方と静止または2往復が必要です。
- 「前と比較」は同じラックの前の投球をピンクの破線で重ねます。「調整して投げる」で選んだ投球を復元した後、強さや角度を変えて再挑戦できます。PCでは矢印で調整、スペースで投げます。
- 記録は直近6投を画面内だけに保持します。各投とも最初の6秒間を毎秒120回記録し、最接近時と最後の姿勢は物理ステップから直接読み出します。タイムアタックはクリア後に確認できます。

```sh
node hanger-toss/test-course.mjs
node ops/dev-games/test-throw.mjs
ASOBI_CDN=/path/to/cache CHROMIUM=/usr/bin/chromium node ops/dev-games/test-arcade.mjs trick-shot-room
```

上のメダルゲームと同じ2ファイルをキャッシュに置きます。ブラウザ試験には練習での失敗、成功、軌道比較、調整、ポーズ、タイムアタックでの記録保存、再挑戦が含まれます。

## 隔離区画 04　消灯区画

元の試作 `dev/sector-04`（`e417690`）と同じ全長・安全室・出口・視点・スタミナ・3つの難易度を使う一人称の脱出ゲームです。通路に出る前に水色の矢印を押して視点を整え、明るいうちに次の部屋へ進みます。暗い間は近い安全室の方を示します。指示は進む向きだけで、移動や回避は自分で行います。右手でスティックを操作する設定、上下反転、揺れと視点感度、「点滅・驚かせる演出を弱める」があります。

- `route.js` が配置・照明・追跡・体力、`move.js` がドラッグ・スティック・キー入力を担当します。移動は1/120秒刻みです。PCではWASD、左右キー、Qで操作できます。
- `ward.js` が安全室と廊下、`shadows.js` が追手、`render.js` がカメラ・照明・描画を担当します。既存の同一オリジンのThree.jsを使い、WebGLを失ったときも同じ立体モデルを使って描画を継続します。
- `sound.js` が合成した足音、呼吸、照明のノイズ、左右から迫る追手の音楽を鳴らします。消灯直前の0.48秒以内に安全室に入るか、消灯中に3.2m未満まで迫った追手をかわせば「間一髪」が発生します。表示と音の演出であり、移動速度や捕獲条件は変わりません。
- 操作設定は従来の `sector04-blackout`、難易度別の最短時間などは `asobiroom.sector04.escapes.v1` に保存します。公開ランキングへの投稿はありません。試験では本番の接続先を使いません。

```sh
node ops/dev-games/test-ward.mjs
CHROMIUM=/usr/bin/chromium node ops/dev-games/test-arcade.mjs sector-04
```
