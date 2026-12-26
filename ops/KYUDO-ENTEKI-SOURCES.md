# 弓道「一射の間」遠的の資料と判定

60mの遠的を、得点的で点数を競う方式と、霞的で的中数を競う方式に分ける。どちらも的紙の直径は100cm。射距離と的紙の寸法は[「弓道」競技種目・競技方法][competition]と[弓道入門「ルールと作法」][guide]で照合した。

## 的紙と得点

的面に沿って中心から測る。傾斜のある的を正面の画面に投影すると、見かけの縦幅は短くなる。

| 方式 | 中心から外へ | 境界の半径（cm） | 数え方 |
| --- | --- | --- | --- |
| 得点制 | 金（黄）・赤・青・黒・白 | 10・20・30・40・50 | 順に10・9・7・5・3点。外れは0点 |
| 的中制 | 白・黒・白・黒・白・黒 | 11・21・29・33・41・50 | 紙面のどこでも的中1本 |

- [「的（弓道）」遠的用の的][mato]にある霞的の各帯の幅は中心から11・10・8・4・8・9cm。近的の霞的とは比率も異なる。得点的の色順と点数は[遠的記録アプリの計算例][score]とも合う。
- [「遠的」][enteki]では旧国体における得点制の採用例と、細い専用矢を使う例を紹介している。[「弓道」得点制][tie]には合計が同点なら的中数で比べる例がある。通常の一回の行射は一手（2射）または二手（4射）で、四射なら得点制の満点は40点。大会によって人数や総射数が異なる。
- 本作では矢の太さを考慮し、半径4.5mmの矢軸が触れた最も内側の帯を採用する。境界の細則は未照合。この接触判定はゲーム上の取り決め。

## 射場と射形

- [的の構造・設置法][mount]に従い、射位から60m、中心は地上97cm、上端が奥に倒れるよう鉛直から15度傾ける。台に載せた円形の畳に的紙を貼る。[遠的場の説明][field]では近的のように土を盛った安土を使わない。[矢道と脇の矢取り道][lanes]、[防矢ネット][net]も参考にした。畳外径やネットの位置、周囲の植栽は場面に合わせた演出。
- [射法八節][form]の順で引分けから会に入り、[会][kai]で左右の張り合いを保つ。[残心][zanshin]では矢所に目を残して弓を倒し、物見を戻す。準備のスキップと次射への自動進行の長さはプレイ用に設定する。
- 的の後傾15度は発射角と別の量。飛距離に必要な仰角は初速、重力、空気抵抗などから求める。流派ごとの遠的の胴造りや狙いの差は未照合。

## 資料の範囲

「弓道」「的（弓道）」「遠的」「弓道場」は日本語版Wikipediaの2009年5月27日収録分を公開対訳コーパスで確認した。入門解説、公開学科資料、記録アプリも二次資料。全日本弓道連盟・国際弓道連盟のサイトは調査環境から接続できず、現行の競技規則と個別大会の要項への完全な準拠は未確認。

[competition]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00351.xml#L1970-L2124
[guide]: https://github.com/OKTYABRI06/Mygaido/blob/d9b3ba3ae0fe2abeec05884ad204031eb4024666/about.html#L227-L287
[mato]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00824.xml#L369-L450
[score]: https://github.com/kaki-m/enteki-ios/blob/7c4fde246b20d37d3276853b88d31615de5e2c4a/enteki-ios/ContentView.swift#L479-L506
[enteki]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00719.xml#L15-L55
[tie]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00351.xml#L2243-L2272
[mount]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00824.xml#L101-L143
[field]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00351.xml#L1706-L1744
[lanes]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00723.xml#L115-L144
[net]: https://github.com/venali/BilingualCorpus/blob/e5fcb65f2101efa7ab05ade551d97f6c5af6db7b/wiki_corpus_2.01/CLT/CLT00723.xml#L296-L323
[form]: https://github.com/bernardw/kyudo_shinsa/blob/1d1a3af0b1224e26224f108ce597f404748a5439/files/ja/初段/03-射法八節.md
[kai]: https://github.com/bernardw/kyudo_shinsa/blob/1d1a3af0b1224e26224f108ce597f404748a5439/files/ja/六段/03-会の要件と重要性.md
[zanshin]: https://github.com/bernardw/kyudo_shinsa/blob/1d1a3af0b1224e26224f108ce597f404748a5439/files/ja/四段/07-残心残身.md

## 本作での操作と検証

- オフラインの個人記録会。2・4・12・20射を選択する。自己ベストは的と射数を区別し、得点制では合計点、同点なら的中数の順に比較。日々の個人成績は近的と遠的の各種目を別々に記録する。オフラインの団体戦、監督、大会は近的で行う。
- [通信対戦](KYUDO-ONLINE.md)は個人と3〜6人の団体で各自2射または4射。得点的は総得点、同点なら的中数を比較し、霞的は的中数を比較する。さらに並んだときは同じ的で各自1射の競射を繰り返す。射数、交替順、競射の進行は本作の対戦用ルール。
- 開始位置は最初・取り懸け・引分けの3種類。途中でのスキップはその一射のみ。引分けからでも呼吸の環を合わせ、横・斜め下へのドラッグを行う。飛ばした打起しに速度違反や横ぶれを記録しない。離れ後は着弾接写から残心、弓倒し、振り返りを経て次の射に進む。自動進行を切るか離れを再生すると、手動で進められる。最終射と大会の区切りは操作を待つ。
- 目盛りは無風時に弓具で決まる標準仰角に対する左右・上下の偏差。横風、角見、充実、引分けの軌跡によるずれは表示に含めない。結果の図は紙面上のオフセットを用いる。図をはみ出す外れは方向を端に示し、失と地面への落下は記号を打たない。
- `node kyudo-range/test-enteki.mjs` は二種の的の境界・全弓具・風と接地、`node kyudo-range/test-enteki-field.mjs` は3D上の寸法・矢の接触・射場切替を確認する。ローカル配信で `python3 ops/test-kyudo-enteki.py 8774` を実行し、通常入力の一部をテストブラウザから固定して、弾道、採点、次射、再生、失、成績表、設定復元を確認する。`--gl` はWebGLを使用する。
