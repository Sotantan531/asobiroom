# DEV 専用のプレイ映像

このディレクトリにはホームの動画を収録して検査するためのツールだけを置く。ゲーム配信、集計、ランキング提出、公開、認証、Cloudflare の操作は一切行わない。

- 本体のプレイ、もしくはそのプレイによってゲーム内で作られたリプレイを収録する。CSS は表示領域、操作パネルの非表示、カバー用の構図に限る。
- Chromium は作品ごとに空のブラウザコンテキストを作成する。外部アクセスと WebSocket を遮断し、指定したローカルの DEV 素材だけを読み込む。演出や乱数の再現用に時計・シードを固定する作品もある。
- ゲームのフレームを元の処理で時刻ごとに進める。入力にはキーボード、ポインタ、ゲーム内のダイヤル、カメラやリプレイのスライダを使う。時計や入力のテスト用フックは当該コンテキスト内に限定する。得点、勝敗、衝突、抽選結果、モデルの姿勢を生成し直す処理は持たない。
- 最終的な無音動画は 16:9、24 fps、3〜6 秒、最低 480×270。VP9 と H.264 はそれぞれ同じ PNG 連番から作る。ループの境目は先頭と末尾の数フレームだけをクロスフェードする。録音や音声トラックは使わない。
- 出力、テスト専用の素材、スナップショットや開発環境のレスポンスをリポジトリに入れない。作品のプレイ映像を更新するときは元の連番を保持する。公開先の指定、アップロード機能はない。

## 収録の準備

使用した環境は Python 3.12、Playwright 1.62.0、NumPy 2.3.5、Chromium 156、Node.js、FFmpeg/ffprobe 7.1.5。FFmpeg は libvpx-vp9、libx264、libwebp 付き。Chromium 実行ファイルを切り替える場合は `CHROME` で指定する。コマンド例はリポジトリのルートを想定。

作業用の新規ディレクトリをリポジトリの外に作り、内部の `sources.json` で次のローカルファイルを絶対パスで指定する。配信元の DEV の認証情報、実ユーザーのデータは含めない。

| キー | 保存済みのローカル素材 |
| --- | --- |
| `receipt` | 統合ギャラリーの `pages` を含む検証記録 |
| `candidate` | 対象ビルドの `candidate.json` |
| `features`, `preview` | 対象リビジョンの共通機能と旧プラットフォームの静的素材を含む開発用スナップショット |
| `prix` | 8種目版 GP の `candidate.json` |
| `sector03`, `sector03Cover` | 03 専用の共通ファイル JSON とタイトル画面の元サムネイル |
| `sector11` | 専用ゲートウェイ用 `chapel.json` |
| `island` | 対象ビルドの `dist-dev` |
| `kanji`, `kanjiPatch` | 漢字トラベラーズの展開済み作業コピーと専用候補の `candidate.json` |
| `rail`, `railPatch` | トロッコの作業コピーと統合候補の `candidate.json` |
| `kyudo` | 弓道の独立した DEV 素材の展開先 |
| `coast` | 人生ゲームの灯台通り編の挿絵ディレクトリ |

## 収録から照合まで

```sh
export PYTHONDONTWRITEBYTECODE=1
m=ops/next/movies
out=../movies-private
python3 "$m/test_tools.py"

# 作品ごとに Chromium を起動し、入力履歴・各フレームを収録する。
# take1 は任意の未使用の識別子。再実行には別の識別子を使う。
python3 "$m/take.py" "$out" clip take1 billiards gravity-crash
python3 "$m/take.py" "$out" cover take1 grand-prix

# sheets/ の連続画像と raw/ または stills/ の元フレームを目視後に切り出す。
python3 "$m/encode.py" "$out" clip billiards-take1 --width 640 --crf 32 --join 8
python3 "$m/encode.py" "$out" clip gravity-crash-take1 --start 19 --width 640 --crf 40 --join 7
# HUDを外す場合は全フレーム共通の矩形。左端、上端、横幅を元画像上のpxで指定。
python3 "$m/take.py" "$out" clip take1 crystal-pop
python3 "$m/encode.py" "$out" clip crystal-pop-take1 --crop 56 59 912 --width 640 --crf 41 --join 5
python3 "$m/encode.py" "$out" avc billiards gravity-crash
python3 "$m/encode.py" "$out" avc crystal-pop
python3 "$m/encode.py" "$out" cover grand-prix-take1 0 --width 912 --quality 84

# 一部の作品だけを検査する場合。
python3 "$m/review.py" "$out" billiards gravity-crash
python3 "$m/review.py" "$out" --avc billiards gravity-crash
python3 "$m/assembly.py" "$out" billiards gravity-crash --current

# 全作品の両形式が揃った後、作品 ID と対応数を含めて照合する。
python3 "$m/review.py" "$out"
python3 "$m/review.py" "$out" --avc
python3 "$m/assembly.py" "$out" --current

# Firefox・WebKitGTK のローカル実行環境があるとき
python3 "$m/other.py" "$out" firefox
python3 "$m/other.py" "$out" webkit
python3 "$m/assembly.py" "$out" --current --other

# 検査用に各動画から1フレームずつ取り出し、12作品×4枚で構図を比較
python3 "$m/proof.py" "$out"
# 動画の差し替え後、比較表と元動画の SHA-256、並び順、フレーム番号を再検査
python3 "$m/proof.py" "$out" --check
```

- `take.py` は 1 作品ずつ直列で処理する。個別収録に失敗しても後続を続行し、終了コードで異常を知らせる。再生の確認、画面の見切れや内容の確認、実際のホームへの統合確認は別々に行う。
- `encode.py` の `--start` は先頭を含み `--stop` は末尾を含めない。幅は 32 の倍数。必要に応じ `--adjust` で VP9 の圧縮率を探す。H.264 は `--budget` で目標 kB を上書きできる。同じ作品の再変換は作業用フォルダ内の該当出力だけを差し替える。
- `review.py` は ffprobe のストリーム・時刻チェック、全フレームの復号と輝度変化の検査を行う。VP9 Profile 0 と H.264 High 3.1 のプロファイルに加え、MP4 では索引が本体より先に入ることも検査する。Chromium にローカルの動画を Range 対応で渡し、実再生・ループ・一時停止・解放を確認する。配信用 Worker やホーム自体の検証とは区別する。別エンジンは `lab_browser.py` 用の環境で `python3 "$m/other.py" "$out" firefox billiards` などを実行する。未搭載のコーデックは `UNSUPPORTED` として扱う。
- `assembly.py` はブラウザ検査、符号化済みファイル、元 PNG、収録記録の対応を SHA-256 で照合する。全件実行時 `checks/assembly.json` の `cut` に先頭、末尾（含む）、重ねる枚数、横幅、VP9 CRF、H.264 目標 kB が残る。`crop` は切り出し位置と横幅で、無指定の場合は `null`。`--current` はゲーム更新で変化したリソースも列挙する。該当する変更が映像に影響するかは別途判断して再収録する。
- `--other` は Firefox・WebKitGTK のコーデック申告と、各動画の実再生結果も照合する。単体試験の `python3 -B "$m/test_tools.py"` は未搭載の形式、変換前の古い検証結果、時刻・解放・範囲リクエストの不整合などが合格扱いにならないことを確認する。
- `proof.py` では `PAGES` の順で各作品の実フレームを並べる。番号は VP9 動画の 0 始まりで、ループの境目は避けている。収録区間を変更したら映像に合わせて選び直す。出力は `sheets/contact-*.png`、対応表は `checks/contact-*.json`。
