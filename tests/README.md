# ローカル品質テスト
Node 22.13+（node:sqlite対応）、Python 3、npm、Playwrightブラウザが必要。ルートで:
```sh
node crystal-pop/test-engine.cjs
node ops/test-community.mjs
npm --prefix tests install --no-audit --no-fund
npm --prefix tests exec -- playwright install chromium webkit
npm --prefix tests test
```
テストはカタログの全作品をデスクトップChromium、モバイル相当WebKitで起動し、HTTP、可視の開始ボタン（固定配置4作品）またはbody、ページ例外、ローカル資産の404をチェック。外部通信はGET/HEADの必要な固定CDN資産以外遮断し、WebSocketとService Workerも禁止。本番の統計などを送信しない。外部フォント等の遮断による見た目の差は別途報告。オンライン対戦、音声、全ゲームの完走、FPS、実機iPhoneは未検証。起動テストはそれらを保証しない。必要な操作テストをゲーム別に追加する。失敗を無視しない。CIは開発基盤専用ブランチへのpushと手動実行のみ。標準Linuxランナー、15分上限、成果物1日保持。公開・デプロイなし。ほかのブランチでの自動実行は追加承認が必要。テスト出力は公開配信に含めない。
