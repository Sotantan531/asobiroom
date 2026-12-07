# SEO運用手順

## 新規ゲーム公開時
1. 公開ページの head に固有 title、description、自己参照 canonical（https://asobiroom.net の正式URL）を設定。
2. 全ゲーム一覧および該当ジャンルに通常の a 要素でリンクを追加。
3. 新しい公開HTMLを git add した後、`python3 scripts/generate_sitemap.py` を実行し、sitemap.xml をコミット。
4. `python3 scripts/generate_sitemap.py --check` で更新漏れを確認。
5. 開発・非公開ページを sitemap に含めない。アクセス制御は認証で行い、robots.txt は認証の代用にしない。

生成器は追跡済みHTMLのうち、noindex ではなく、自己参照 canonical があるページだけを含める。lastmod は正確な更新日管理ができるまで省略する。公開前に実際のHTTP応答、canonical、リンクを確認する。

## Google Search Console
- https://search.google.com/search-console/ で asobiroom.net のドメインプロパティを追加（既にあればそのまま利用）。
- 未確認の場合は Google が発行した DNS TXT 値を DNS 管理画面に登録して所有権を確認。実際の値は所有者の画面から取得し、推測で追加しない。
- 本番公開後に https://asobiroom.net/sitemap.xml を送信。
- URL検査でホームと新しいジャンル・ゲームの代表URLを確認。必要に応じて登録をリクエスト。
- サイトマップ送信はインデックス登録や順位上昇を保証しない。

## DEV集客分析
Search Console API の読み取り専用権限（webmasters.readonly）を利用する。認証情報を公開リポジトリやブラウザへ置かない。所有権確認・API有効化・認可の完了後、サーバー側から Search Analytics を取得する。28日・7日・90日などでクリック、表示、CTR、平均順位を比較し、クエリ・ページ別に集計。CTR はクリック合計÷表示合計。データ遅延と取得制限を明示し、検索クリックとゲーム開始数を別指標として扱う。未接続・取得失敗と0件を区別する。

公式資料:
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap?hl=ja
- https://developers.google.com/webmaster-tools/v1/searchanalytics/query?hl=ja

## コンテンツ方針
Asobiroomは無料Webゲーム専門サイトとする。SEO目的で独立した問題集、学習コンテンツ、便利ツールを追加しない。ゲーム本体・遊び方・攻略・ジャンル別一覧を充実させる。
