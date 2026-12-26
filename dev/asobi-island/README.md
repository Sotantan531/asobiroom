# ASOBI ISLAND

4人の冒険家が南国の島の黄金神殿を目指す、80マスのすごろくと70種のミニゲーム。開発ブランチは `dev/asobi-island`。遊ぶには[認証付きのDEV版](https://asobiroom-dev.aza106302.workers.dev/dev/asobi-island/)にアクセスする。本番のカタログ・サイトマップ・デプロイ対象外。

## 遊び方

- 「冒険すごろく」で毎ラウンドの勝負に挑む。上位ほど報酬と手番が有利。2つの関門を突破し、山頂で宝箱を開けると勝利。
- 「ミニゲーム」から全70種または「新着35」を選ぶ。説明画面で練習できる。1種目と自己ベストのローカル対戦では、表彰台の「すぐ再戦」で同じ顔ぶれともう一度遊べる。
- 中間時点で負けていた人が単独で優勝すると、ローカルの「逆転シーン」から決め手を見返せる。最終結果の「次のおすすめ」は、操作や作戦が違う競技を紹介する。
- タッチ、キーボード、ゲームパッドに対応。1人目は矢印・Space・X。上部のポーズまたは P で Asobiroom の共通メニューを開く。ローカルでは中断保存が可能。オンラインでは時計は進み続ける。

## 開発用の起動

Node.js 22.12 以上で、リポジトリのルートから実行する。

```sh
cd dev/asobi-island
npm ci
npm run dev
```

ブラウザの開発用パネルは `?debug` または Alt+D。検証用の試合は通常の記録と分離している。共通ナビゲーションはリポジトリ直下の asobi-runtime.js、asobi-controls.js と共通 CSS、効果音は darts と kyudo-range の音声素材を読み込む。移動するときは親ディレクトリの構造を保つ。

```sh
npm run preview:check
node ops/local-preview.mjs
```

上の検査は型検査、DEVビルド、専用Workerのバンドル、テストまでを実行する。リモートへのデプロイは行わない。ローカルの検証用ポータルは 127.0.0.1 のみで動作する。別の端末で同じディレクトリから以下を実行する。Chromium と Python Playwright が必要。

```sh
python3 tools/check_portal.py
python3 tools/check_settings.py
python3 tools/check_departure.py
python3 tools/check_room.py
GAME=15 python3 tools/check_room.py
python3 tools/check_all.py
```

ローカル専用の認証フィクスチャは実際のパスワードやCookieを使わない。`ops/local-preview.mjs` をネット上に公開しない。専用 Worker は DEV のポータルからサービスバインディングで呼ぶ。デバッグUIを含まないビルドの確認は `npm run build` で行える。

## 攻略図鑑とモデルの確認

`python3 tools/guide.py test-results/ASOBI-ISLAND-70.html --check` で操作・判断・逆転のコツを検索できる図鑑を出力する。テーマを選ぶと似た競技を並べて違いを比較できる。WebGL 2 で4人と左右の手を回して見られる単体HTMLの作成手順は [キャラクター](docs/CHARACTERS.md) にある。

## 仕様・検証

- [70種の画像・操作・目標](docs/MINIGAMES.md) と [ルール](docs/GAME_DESIGN.md)
- [島の設計と座標](docs/MAP_SPEC.md)、[造形・アニメーション](docs/CHARACTERS.md)、[アート方針](docs/ART_DIRECTION.md)
- [重点3種](docs/FEATURE_GAMES.md)、[ビーチ](docs/BEACH_GAMES.md)、[ジャングル](docs/JUNGLE_GAMES.md)、[火山](docs/VOLCANO_GAMES.md)
- [実装状況](docs/DEVELOPMENT_PROGRESS.md)、[検証結果](docs/TEST_REPORT.md)、[負荷と計測方法](docs/PERFORMANCE.md)、[残課題](docs/TODO.md)
