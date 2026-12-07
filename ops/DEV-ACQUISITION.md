# DEV 集客分析
- 既存の認証済み `/dev/control/acquisition/` に acquisition(req, env) の HTML を表示する。既存 control.mjs から import し、menus に acquisition を追加する。既存SEOチェックリストは維持。
- D1 の dev_telemetry を読み取り専用で集計する。Google の検索クリックと参照元推定セッションは別指標。7/28/90日、JSTと太平洋時間の別を表示する。
- Search Console の実データには、所有権確認済みドメインプロパティ sc-domain:asobiroom.net、Google Cloud の Search Console API 有効化、読み取り専用アクセスのあるサービスアカウントが必要。サービスアカウントのJSON鍵は Cloudflare Worker の secret GSC_SERVICE_ACCOUNT に直接設定し、GitHubやチャットへ貼らない。未設定時は未接続を表示する。
- 確定データのみを使用し、終了日は太平洋時間の3日前。Google APIの上位50行は全検索語を網羅しない。取得失敗と0件を区別する。
- 既存DEVの Cloudflare Worker で使用するモジュール。本番サイトの公開ファイルやD1スキーマは変更不要。
