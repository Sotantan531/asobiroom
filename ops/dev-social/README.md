# SNS投稿管理

認証済み DEV の /dev/control/social/ にだけ組み込む閲覧画面。DEVトップの「SNSと集客」と運営コントロールセンターから開ける。サイトの公開コード、ランキング、広告、投稿予約やキューの設定は変更しない。

## 構成

- mount.mjs の mount(worker, control) を現在稼働中の worker.js と control.mjs の文字列に適用する。前提が変わったら中断し、現行レイアウトに合わせる。更新した2モジュールと social-panel.mjs、social-client.mjs、social-data.mjs だけを差し替え・追加し、他の全モジュールとバインディングを維持する。必ずDEVの認証処理より後に置く。
- 画面を表示中に約60秒おきにGETする。タブ復帰と手動更新にも対応する。外部の5種類の読み取りを短時間キャッシュする。APIの更新遅延やエラーはありうる。外部APIの書き込み処理はない。
- 予約は先頭100件、履歴は直近20件から default の Instagram、X、YouTube を抽出する。複数媒体の予約は媒体別に表示。Upload-Post以外からの直接投稿は含まれない場合がある。残り投稿枠はアカウント単位。既定のキューの時刻は保存済み設定として扱わない。
- APIが利用できないときは取得日時付きの保存データ、未取得時は取得不可を表示。サイト流入は別集計。D1で直近7日間のSNS流入を日本時間の日付、ブラウザ、セッションごとに数える。流入後に同日の同セッションでプレイした訪問も計測。個別の投稿への帰属や個人の追跡は行わない。

## DEV設定と確認

1. Cloudflare Workers の asobiroom-dev の Variables and Secrets に UPLOAD_POST_API_KEY を Secret として保存する。キーはチャットやクライアントコード、リポジトリに貼らない。SNSの公開権限をこの画面に追加しない。
2. 任意の SOCIAL_SNAPSHOT は DEV 専用の保存データ。JSON 形式の at（ISO時刻）と raw（account, profile, queue, schedule, history）を含む。テストのサンプルを参照。メールアドレス、キー、未公開メディアのURLなどの不要な項目は除外する。実際の保存データをコミットしない。
3. Node 24 で node --test social-data.test.mjs social-panel.test.mjs を実行する。DEVの公開版改訂番号を再確認し、他の変更があれば再取得して統合する。直前の版をロールバック用に記録する。
4. DEVログイン前にHTML・JSON・JSが保護されること、ログイン後に3媒体の状態・予約・履歴・残枠・日別集計を表示することを確認。APIキー設定後は保存データ表示から自動更新中に切り替わることを確認する。
