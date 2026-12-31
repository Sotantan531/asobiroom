# トロッコアドベンチャー　追加問題の確認資料

2026年12月31日。初期の150問を抽選から外し、[既存の200問](../treasure-rail/quiz.mjs)に[新作1,000問](../treasure-rail/questions.mjs)を加えた。ゲームから外部の資料や画像を読み込む処理はない。

## 出題の方針

提供された10題の画面と[放送内容の記録](https://tv-watch.net/neputorokko)、[視聴者による出題の紹介](https://goodiesyep.livedoor.blog/archives/26656275.html)から、短く問う比較、紛らわしいことば、並べた絵からの直感、意外な順序を取り入れた。[制作陣への取材記事](https://news.mynavi.jp/article/20200817-nepleague/)も出題の参考にした。新作では同じ数字でも比べ方で答えが変わる問いや、二つともありそうに聞こえる言い間違いを重視した。

- 各区間に240問、うち170問ずつに写真風の画像がある。冒険ごとに同じ題材や画像が重ならないよう優先順位を付け、未出題の問題を先に選ぶ。旧版で記録した出題履歴は、遊んだことのある有効なIDのみを引き継ぐ。設問は最長20文字。解説では両方の数値や違いが分かる理由をなるべく示す。
- 通常の5問中3〜4問を写真付きにする。物や動物を比較する問題は左右に対応する絵を置き、数や名前を問う問題などでは共通の被写体を使って答えを伏せる。画像は生成したイメージで、判断の根拠は設問と確認資料に置く。
- 初めて出る比較は、札の枚数、麺の硬さ、永久歯の本数、探検の達成順、面積。ほかの参考題材も通常の抽選に含めた。見た目で迷える組み合わせを使い、正解の位置は毎回抽選する。
- 人口の比較は2020年国勢調査の島単位。宮古島市には周辺の島も含まれる。大阪府警は2026年4月1日時点でミニパトを含める。鉄塔は2024年のアンテナ込み。面積は資料の時点と丸め方に注意する。
- ソーセージは人工ケーシング使用時のJASの太さ区分。飲食店の用語やあいさつは、地域や場面で異なるので設問と解説に条件を入れる。サイコロと硬貨の確率は公平で独立な試行を前提とする。
- 計算問題は定義や考え方の参考資料を挙げた。具体的な数値や二択はゲーム用に構成した。掲載日や統計の更新で値が変わる場合は、設問と解説を同時に確認する。

## 新作の分野と参考資料

各分野の代表的な確認先。検索結果の本文抜粋や表も参照した。1,000問それぞれの出典表ではない。改訂時は対象のIDで検索し、時点、定義、地域差を含めて設問と解説を一緒に見直す。IDの末尾は分野内で001からの連番。各行の先頭の数字が出題区間、続くIDは出題履歴のキーとなる。

| IDの先頭 | 分野 | 問数 | 参考資料・確認方法 |
|---|---|---:|---|
| wild | 動物 | 60 | [ゾウ](<https://animals.sandiegozoo.org/animals/elephant>)、[パンダ](<https://www.tokyo-zoo.net/ueno/panda/history/know/index.html>)、[クロサイ](<https://rhinos.org/about-rhinos/rhino-species/black-rhino>)、[シロサイ](<https://rhinos.org/species/white-rhino>) |
| ocean | 生き物 | 60 | [タコ](<https://www.env.go.jp/water/heisa/heisa_net/setouchiNet/seto/g1/g1chapter1/ikimono/tako.html>)、[頭足類](<https://ocean.si.edu/ocean-life/invertebrates/octopuses-squids-and-relatives>)、[シロナガスクジラ](<https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/blue-whale>) |
| green | 植物 | 60 | [いちご](<https://www.maff.go.jp/j/pr/aff/1912/spe1_02.html>)、[稲](<https://www.maff.go.jp/j/kids/agri/ine/i02.html>)、[トウモロコシ](<https://www.maff.go.jp/j/syokuiku/s_edufarm/kyouzai/pdf/sai_k_06.pdf>) |
| dish | 食べ物 | 70 | [節類](<https://www.maff.go.jp/j/keikaku/syokubunka/traditional-foods/bunrui/fushirui.html>)、[きつねうどん](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/39_17_osaka.html>)、[食品表示](<https://www.caa.go.jp/policies/policy/food_labeling/information/pamphlets/assets/food_labeling_cms201_261120_01.pdf>)、[牛乳の膜](<https://nyukyou.jp/dairyqa/2107_005_475>) |
| ball | スポーツ | 70 | [バスケットボール](<https://www.japanbasketball.jp/files/referee/rule/2026_3x3rule.pdf>)、[サッカー](<http://www.jfa.jp/laws/soccer/2026_27>)、[卓球](<https://jtta.or.jp/rule>)、[バレーボール](<https://www.jva.or.jp/wp-content/uploads/2026/04/Vb_6nin_WEB-V2.pdf>) |
| custom | 文化 | 60 | [行事食](<https://www.maff.go.jp/j/syokuiku/kodomo_navi/learn/event.html>)、[正月](<https://www.ndl.go.jp/imagebank/column/mutsuki>) |
| art | 芸術 | 50 | [楽器解体全書](<https://www.yamaha.com/ja/musical_instrument_guide>)、[オーボエ](<https://www.yamaha.com/ja/musical_instrument_guide/oboe/trivia>) |
| orbit | 宇宙 | 60 | [惑星の大きさ](<https://science.nasa.gov/solar-system/planets/planet-sizes-and-locations-in-our-solar-system>)、[惑星の数値](<https://nssdc.gsfc.nasa.gov/planetary/factsheet>)、[水星の氷](<https://nssdc.gsfc.nasa.gov/planetary/ice/ice_mercury.html>) |
| local | 地理 | 60 | [面積調](<https://www.gsi.go.jp/KOKUJYOHO/MENCHO-title>)、[信濃川](<https://www.mlit.go.jp/river/toukei_chousa/kasen/jiten/nihon_kawa/0405_shinano/0405_shinano_00.html>)、[金鯱](<https://www.nagoyajo.city.nagoya.jp/guide/kinshachi>)、[琵琶湖](<https://www.pref.shiga.lg.jp/de51/2878.html>) |
| world | 世界の旅 | 60 | [エッフェル塔](<https://www.toureiffel.paris/en/news/history-and-culture/why-does-eiffel-tower-change-size>)、[山の高さ](<https://oceanservice.noaa.gov/facts/highestpoint.html>)、[自由の女神像](<https://www.nps.gov/stli/learn/historyculture/statue-statistics.htm>) |
| tech | 身近なしくみ | 55 | [硬貨のデザイン](<https://www.mint.go.jp/kids/know/know_01>)、[線路の幅](<https://www.mintetsu.or.jp/knowledge/faq/19.html>)、[銀行券と貨幣](<https://www.boj.or.jp/note_tfjgs/note/valid/issue.htm>)、[新千円札](<https://www.npb.go.jp/ja/n_banknote/design01>) |
| sky | 自然のふしぎ | 55 | [雲](<https://www.jma.go.jp/jma/kishou/know/faq/faq13.html>)、[雪](<https://www.jma.go.jp/jma/kishou/know/faq/faq1.html>)、[水の密度](<https://www.usgs.gov/special-topics/water-science-school/science/water-density>)、[虹](<https://www.usgs.gov/water-science-school/science/rainbows-water-and-light>) |
| body | からだ | 45 | [歯の発生](<https://www.jda.or.jp/park/function/teeth-grow.html>)、[耳小骨](<https://my.clevelandclinic.org/health/body/ossicles>)、[血液](<https://www.jrc.or.jp/donation/first/knowledge>) |
| time | 時代くらべ | 50 | [日本銀行](<https://www.boj.or.jp/about/outline/history/his_1850.htm>)、[鉄道](<https://www.mlit.go.jp/common/000227427.pdf>)、[郵便制度](<https://www.archives.go.jp/ayumi/kobetsu/m04_1871_01.html>)、[カップ麺](<https://www.nissin.com/jp/about/history/topics/575>)、[沖縄の本土復帰](<https://www.archives.go.jp/ayumi/kobetsu/s47_1972_02.html>) |
| phrase | ことばの勘違い | 45 | [ことば食堂](<https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/index.html>)、[国語に関する世論調査](<https://www.bunka.go.jp/koho_hodo_oshirase/hodohappyo/pdf/94441001_01.pdf>) |
| kanji | 漢字と読み | 45 | [蛸](<https://www.kanjipedia.jp/kanji/0003431700>)、[心太](<https://www.kanjipedia.jp/kotoba/0003582800>)、[率先](<https://www.kanjipedia.jp/kotoba/0004370400>) |
| names | 名前の由来 | 45 | [日本語の初出・語源](<https://ndlsearch.ndl.go.jp/rnavi/humanities/etymology-origin>)、[カステラ](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000077165&page=ref_view>)、[単位](<https://unit.aist.go.jp/nmij/library/si-units>) |
| puzzle | ひらめき | 50 | 設問に示した条件から計算。解説に途中の考え方を記載。 |

## 既存の問題の確認資料

前回追加した195問の確認先を、区間とIDで引けるようにまとめた。第3〜5問は、どちらのルートでも同じ問題群を使う。

### 第1問　洞窟

| ID | 問題文 | 正解 | 確認先 |
|---|---|---|---|
| `deck` | １組の枚数が多いのは？ | トランプ | [コトバンク](https://kotobank.jp/word/%E3%81%A8%E3%82%89%E3%82%93%E3%81%B7-1738028)、[ニンテンドーミュージアム](https://museum.nintendo.com/guide/hanafuda/index.html) |
| `ryugu` | 浦島太郎を竜宮城で迎えたのは？ | おとひめ | [政府広報](https://www.gov-online.go.jp/eng/publicity/book/hlj/html/201407/201407_09_jp.html)、[コトバンク](https://kotobank.jp/word/%E4%B9%99%E5%A7%AB-40752) |
| `patrol` | ２０２６年４月、大阪府警で多いのは？ | パトカー | [大阪府警](https://www.police.pref.osaka.lg.jp/sogo/oshirase/koho/kidscorner/guidance/question/jiten/2491.html) |
| `agari` | すし屋で「あがり」といえば？ | お茶 | [nippon.com](https://www.nippon.com/ja/articles/-/9496)、[寿司用語](https://nipponharmony.com/japanesefood/sushi-terms) |
| `arms` | ふつう、腕の数が多いのは？ | スルメイカ | [環境省](https://www.env.go.jp/water/heisa/heisa_net/setouchiNet/seto/g1/g1chapter1/ikimono/tako.html)、[コトバンク](https://kotobank.jp/word/%E3%81%84%E3%81%8B-1267418) |
| `lights` | 日本の横型３色信号、一番右は？ | 赤 | [愛媛県警](http://www.police.pref.ehime.jp/profile/qanda.htm) |
| `post` | 郵便番号、ハイフンの前は何桁？ | ３桁 | [日本郵便](https://www.post.japanpost.jp/service/search/zipcode/zipmanual/p05.html) |
| `fuji` | 富士山があるのは静岡県と何県？ | 山梨県 | [山梨県](https://www.pref.yamanashi.jp/kankou-sgn/pitchmap/03_fuji_misaka.html)、[山梨県の解説](https://www.pref.yamanashi.jp/water/megumi/minamoto/fujisan.html) |
| `panda` | ジャイアントパンダのしっぽは何色？ | 白 | [王子動物園](https://www.kobe-ojizoo.jp/animal/panda) |
| `sc-koala` | ユーカリの葉が大好物なのは？ | コアラ | [サンディエゴ動物園のコアラの食性](https://animals.sandiegozoo.org/animals/koala)、[同園のジャイアントパンダの食性](https://animals.sandiegozoo.org/animals/giant-panda) |
| `sc-popcorn` | ポップコーンに変身するのは？ | トウモロコシ | [エクスプロラトリアムのポップコーンがはじける仕組み](https://www.exploratorium.edu/food/popping-popcorn)、[農畜産業振興機構のトウモロコシの種類と用途](https://www.alic.go.jp/joho-s/joho08_000210.html) |
| `sc-pouch` | カンガルーのお母さんの袋はどこ？ | おなか | [コロンバス動物園のカンガルーの出産と子育て](https://www.columbuszoo.org/animals/eastern-grey-kangaroo) |
| `sc-sun-size` | 実際に直径が大きいのは？ | 太陽 | [ＮＡＳＡの太陽と地球の直径比](https://radiojove.gsfc.nasa.gov/citizen_science/training/TM0.0_The_Sun_Introduction.pdf) |
| `sc-magnet` | 磁石にピタッとくっつくのは？ | 鉄のくぎ | [ＢＢＣの鉄と銅の比較](https://www.bbc.co.uk/bitesize/articles/z8g996f)、[文部科学省の磁石と金属の実験](https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2012/01/12/1304649_5_1.pdf) |
| `sc-trunk` | 鼻で水を吸ったゾウ、どう飲む？ | 口に移して飲む | [アトランタ動物園のゾウの水の飲み方](https://zooatlanta.org/busting-elephant-myths) |
| `sc-chrysalis` | モンシロチョウの成虫になる直前は？ | さなぎ | [宮城県総合教育センターのモンシロチョウの成長段階](https://www.edu-c.pref.miyagi.jp/midori/science/jugyo-sien/jugyouan/pointo2011/sinpoint/pointpdf/32.pdf)、[静岡県の理科学習資料](https://gakusyu.shizuoka-c.ed.jp/science/chu_3/seimei/ikimononohuekata/huekata4/402-monnsiro1.html) |
| `sc-oil` | 水とサラダ油、上にくるのは？ | サラダ油 | [アメリカ化学会の水と植物油の密度比較](https://www.acs.org/education/resources/k-8/inquiryinaction/fifth-grade/substances-have-characteristic-properties/density-of-liquids.html) |
| `sc-rice` | 炊くとより強くねばるお米は？ | もち米 | [農林水産省の米のでんぷんの組成](https://www.maff.go.jp/j/syouan/keikaku/soukatu/okome_summary/03/health01.html)、[農林水産省のもち米とうるち米の粘りの比較](https://www.maff.go.jp/j/kids/kodomo_kasumi/2026/juku/content/kome.html) |
| `sc-moonlight` | 満月の光のもとはどっち？ | 太陽の光 | [ＮＡＳＡの月の光と満ち欠け](https://science.nasa.gov/moon/moon-phases)、[国立天文台の月と地球が反射する太陽光](https://www.nao.ac.jp/astro/basic/lunar-eclipse.html) |
| `wd-roof` | 「宝」の屋根の下にある字は？ | 玉 | [漢字データベース「宝」](https://kanji-db.com/kanji/%E5%AE%9D)、[漢字ペディア「玉」](https://www.kanjipedia.jp/kanji/0001584900) |
| `wd-ending` | ふつうのしりとり、言うと負けるのは？ | しんかんせん | [コトバンク「しりとり」](https://kotobank.jp/word/%E3%81%97%E3%82%8A%E3%81%A8%E3%82%8A-80981) |
| `wd-curtain` | 窓につるして使うのは？ | カーテン | [コトバンク「カーテン」](https://kotobank.jp/word/%E3%81%8B%E3%83%BC%E3%81%A6%E3%82%93-3148345)、[コトバンク「カーペット」](http://kotobank.jp/word/%E3%81%8B%E3%83%BC%E3%81%BA%E3%81%A4%E3%81%A8-3148372) |
| `wd-steps` | ３人で片足立ち。床に足は何本？ | ３本 | [厚生労働省「片足立ちテスト」](https://kennet.mhlw.go.jp/information/information/dictionary/exercise/ys-062.html) |
| `wd-sparks` | 夜空に上がる「はなび」は？ | 花火 | [コトバンク「花火」](https://kotobank.jp/word/%E8%8A%B1%E7%81%AB-115692)、[コトバンク「火花」](https://kotobank.jp/word/%E7%81%AB%E8%8A%B1-612158) |
| `wd-neck` | 待ち遠しいとき、長くするのは？ | 首 | [コトバンク「首を長くする」](https://kotobank.jp/word/%E9%A6%96%E3%82%92%E9%95%B7%E3%81%8F%E3%81%99%E3%82%8B-484726) |
| `wd-circles` | 「はは」に丸を１つずつ足すと？ | ぱぱ | [コトバンク「半濁点」](https://kotobank.jp/word/%E5%8D%8A%E6%BF%81%E7%82%B9-606829)、[コトバンク「半濁音」](https://kotobank.jp/word/%E5%8D%8A%E6%BF%81%E9%9F%B3-118272) |
| `wd-queue` | 乗り場で前から５番目。前に何人？ | ４人 | [文部科学省「小学校１年生算数・指導資料集」](https://www.mext.go.jp/a_menu/shotou/clarinet/002/20210817-mxt_kouhou02_1.pdf) |
| `wd-air` | 「寒い」の反対の「あつい」は？ | 暑い | [漢字ペディア「あつい」](https://www.kanjipedia.jp/sakuin/doukunigi/items/0000070700) |
| `wd-backwards` | 後ろから読んでも同じなのは？ | しんぶんし | [コトバンク「回文」](https://kotobank.jp/word/%E5%9B%9E%E6%96%87-42885) |
| `cu-send-off` | サッカーで退場を示すカードは？ | レッドカード | [日本サッカー協会の主審の合図](https://www.jfa.jp/rule) ／ [競技規則の警告と退場](http://www.jfa.jp/laws/soccer/2026_27/glossary) |
| `cu-baton` | 陸上の４００ｍリレーで渡すのは？ | バトン | [日本陸上競技連盟のトラック競技規則](https://www.jaaf.or.jp/pdf/about/rule/2026/15.pdf) ／ [日本陸上競技連盟の駅伝競走規準](https://www.jaaf.or.jp/pdf/about/rule/2026/23.pdf) |
| `cu-snowboard` | 雪の上で１枚の板に横乗りするのは？ | スノーボード | [日本オリンピック委員会の競技紹介](https://www.joc.or.jp/games/olympic/nagano/sports/snowboard/preview.html) |
| `cu-funny-face` | 目かくしで目や鼻を並べる遊びは？ | 福笑い | [政府広報のお正月の遊び](https://www.gov-online.go.jp/eng/publicity/book/hlj/html/201401/201401_08_jp.html) |
| `cu-stocking` | サンタを待つ夜、だんろにつるすのは？ | くつ下 | [在日米国大使館のクリスマス紹介](https://jp.usembassy.gov/ja/acj-holidays-christmas) |
| `cu-spooky` | １０月、おばけの仮装をする行事は？ | ハロウィン | [米国議会図書館の１０月３１日](https://www.loc.gov/item/today-in-history/october-31) ／ [米国国務省のハロウィンの由来](https://americanenglish.state.gov/content-spotlight-halloween) |
| `cu-maracas` | 振ると中の粒がシャカシャカ鳴るのは？ | マラカス | [サウンドハウスのマラカス解説](https://www.soundhouse.co.jp/contents/column/index?post=1451) ／ [コトバンクのカスタネット解説](https://kotobank.jp/word/%E3%81%8B%E3%81%99%E3%81%9F%E3%81%AD%E3%81%A4%E3%81%A8-3147313) |
| `cu-melodica` | 息を吹きこみながら鍵盤を弾くのは？ | 鍵盤ハーモニカ | [福岡教育大学の鍵盤ハーモニカの研究](https://fukuoka-edu.repo.nii.ac.jp/record/1670/files/5-02-Yamanaka-2016.pdf) |
| `cu-easel` | 絵の具を並べて色を混ぜる道具は？ | パレット | [武蔵野美術大学のパレット解説](https://zokeifile.musabi.ac.jp/%E3%83%91%E3%83%AC%E3%83%83%E3%83%88%EF%BC%88%E6%B2%B9%E5%BD%A9%E7%94%BB%E7%94%A8%EF%BC%89) ／ [武蔵野美術大学のイーゼル解説](https://zokeifile.musabi.ac.jp/%E3%82%A4%E3%83%BC%E3%82%BC%E3%83%AB) |
| `cu-first-flight` | ライト兄弟が空に飛ばした乗り物は？ | 飛行機 | [スミソニアン国立航空宇宙博物館の初飛行記録](https://airandspace.si.edu/stories/editorial/wright-brothers-kitty-hawk) |

### 第2問　洞窟

| ID | 問題文 | 正解 | 確認先 |
|---|---|---|---|
| `noodles` | 博多ラーメン、ふつう麺が硬いのは？ | はりがね | [福岡の麺の硬さ](https://marugoto-fukuoka.com/ramen-firmness)、[高松食堂の解説](https://www.takamatsushokudou.com/news/1584) |
| `greeting` | 取引先へのメール、書き出しの定番は？ | お世話になっております | [挨拶の違い](https://oggi.jp/6291487)、[日本ビジネスメール協会](https://business-mail.jp/phrase/10936) |
| `buns` | ハンバーガーのパンの呼び名は？ | バンズ | [日本マクドナルド](https://www.mcdonalds.co.jp/products/1010)、[バンズの用語](https://delaymania.com/202311/gourmet/hamburger-terms) |
| `sunrise` | ２０２６年、初日の出が早かったのは？ | 東京 | [国立天文台](https://www.nao.ac.jp/astro/sky/2026/01-topics01.html) |
| `honshu` | 本州から橋を渡って行けるのは？ | 四国 | [本州四国連絡高速道路](https://www.jb-honshi.co.jp/corp_index/company/integrated_report/pdf/integrated_report2026-a.pdf)、[JR北海道](https://www.jrhokkaido.co.jp/network/seikan/02.html) |
| `dollar` | お金の単位に「ドル」がつく国は？ | カナダ | [外務省 メキシコ](https://www.mofa.go.jp/mofaj/area/mexico/data.html)、[外務省 カナダ](https://www.mofa.go.jp/mofaj/area/canada/data.html) |
| `nozomi` | 東海道新幹線「のぞみ」が止まるのは？ | 品川駅 | [JR東海](https://saiyo.jr-central.co.jp/company/business/shinkansen.html)、[JR東海 停車駅](https://travel.jr-central.co.jp/plan/tokushu/shinkansen/station) |
| `mud-boat` | 「かちかち山」で泥舟に乗るのは？ | タヌキ | [福娘童話集](http://hukumusume.com/douwa/pc/jap/04/01.htm)、[コトバンク](https://kotobank.jp/word/%E3%81%8B%E3%81%A1%E3%81%8B%E3%81%A1%E5%B1%B1-45064) |
| `die` | ふつうのサイコロ、６の裏の目は？ | １ | [さいころの定義](https://kotobank.jp/word/%E3%81%95%E3%81%84%E3%81%93%E3%82%8D-67898)、[向かい合う面](https://inokinawa.net/dice-opposite-faces-sum-7) |
| `sc-spider` | 脚の数が多いのは？ | クモ | [スミソニアン国立自然史博物館の昆虫とクモの比較](https://naturalhistory.si.edu/education/teaching-resources/life-science/what-insect)、[宮城教育大学のアリの足の解説](http://ant.miyakyo-u.ac.jp/BJ/Gakken79/Page_18/ashi.html) |
| `sc-meringue` | メレンゲに使うのは卵のどの部分？ | 卵白 | [エクスプロラトリアムの卵白の泡の仕組み](https://www.exploratorium.edu/explore/cooking/pavlova)、[マグロウヒルのメレンゲの解説](http://glencoe.mheducation.com/sites/0078616441/student_view0/food_science_activities/demystifying_meringue.html) |
| `sc-dolphin` | イルカが呼吸に使うのは？ | 肺 | [市立しものせき水族館のイルカの呼吸](https://www.kaikyokan.com/cms/cp_sealife/230908) |
| `sc-peanuts` | ピーナッツの実が育つのは？ | 土の中 | [千葉県の落花生の実のつき方](https://www.pref.chiba.lg.jp/kouhou/kenmindayori/r8/r8-9/documents/4-5.pdf)、[落花生の子房柄とさやの発達](https://mame-no-hi.jp/peanuts-no-hi/knowledge_cultivation) |
| `sc-solar-eclipse` | 月が太陽を隠すのはどっち？ | 日食 | [国立天文台の日食の仕組み](https://www.nao.ac.jp/astro/basic/solar-eclipse.html)、[国立天文台の月食の仕組み](https://www.nao.ac.jp/astro/basic/lunar-eclipse.html) |
| `sc-tadpole` | オタマジャクシ、先に出てくる足は？ | 後ろ足 | [神奈川県立生命の星・地球博物館のカエルの成長記録](https://nh.kanagawa-museum.jp/kids/frog.html)、[オーストラリア博物館の脚が現れる順番](https://australian.museum/learn/teachers/learning/frog-life-cycle) |
| `sc-soda` | 同じサイダー、炭酸が抜けにくいのは？ | 冷えたもの | [アメリカ化学会の炭酸飲料の温度と二酸化炭素の実験](https://www.acs.org/middleschoolchemistry/lessonplans/chapter5/lesson8.html) |
| `sc-camel` | ラクダのこぶにたまっているのは？ | 脂肪 | [サンディエゴ動物園のラクダのこぶと脂肪](https://animals.sandiegozoo.org/animals/camel) |
| `sc-salt-ice` | ０℃の氷水に塩を混ぜると？ | 温度が下がる | [塩事業センターの食塩と氷の実験](https://www.shiojigyo.com/siohyakka/experiment/exp03.html)、[マギル大学の氷水と食塩の解説](https://www.mcgill.ca/oss/article/you-asked/salt-used-melt-ice-it-also-used-make-ice-cream-why) |
| `sc-yeast` | パン酵母が作る泡の中身は？ | 二酸化炭素 | [エクスプロラトリアムのパン酵母の発酵と生地の気泡](https://www.exploratorium.edu/explore/cooking/bread-science) |
| `wd-ticket` | 機械で切符を発行。「はっけん」は？ | 発券 | [コトバンク「発券」](https://kotobank.jp/word/%E7%99%BA%E5%88%B8-602497)、[コトバンク「発見」](https://kotobank.jp/word/%E7%99%BA%E8%A6%8B-114996) |
| `wd-friends` | 知り合いが多い人を何という？ | 顔が広い | [コトバンク「顔が広い」](https://kotobank.jp/word/%E9%A1%94%E3%81%8C%E5%BA%83%E3%81%84-459053) |
| `wd-pencils` | 鉛筆１ダース。１０本配ると残りは？ | ２本 | [コトバンク「ダース」](https://kotobank.jp/word/%E3%81%A0%E3%83%BC%E3%81%99-3225952) |
| `wd-hat` | 頭にかぶる「かさ」は？ | 笠 | [コトバンク「笠」](https://kotobank.jp/word/%E7%AC%A0-44046)、[コトバンク「傘」](https://kotobank.jp/word/%E5%82%98-44047) |
| `wd-flip` | 表向きの地図を３回裏返すと？ | 裏向き | [秋田県 わか杉ＣＦ解説（小学校）](https://common3.pref.akita.lg.jp/manabi/uploads/contents/news_0000004855_00/06_%E3%80%90%E5%AE%8C%E6%88%90%E7%89%88%E3%80%91R6%E3%82%8F%E3%81%8B%E6%9D%89%EF%BC%A3%EF%BC%A6%EF%BC%88%E5%B0%8F%E5%AD%A6%E6%A0%A1%E3%81%AE%E9%83%A8%EF%BC%89%E8%A7%A3%E8%AA%AC.pdf) |
| `wd-piano` | ピアノを演奏する「ひく」は？ | 弾く | [漢字ペディア「ひく」](https://www.kanjipedia.jp/sakuin/doukunigi/items/0005891200) |
| `wd-yes` | 頼みごとに「二つ返事」。近いのは？ | ぜひやるよ！ | [コトバンク「二つ返事」](https://kotobank.jp/word/%E4%BA%8C%E3%81%A4%E8%BF%94%E4%BA%8B-618794)、[国立国会図書館 レファレンス協同データベース](https://crd.ndl.go.jp/reference/entry/index.php?id=1000369492&page=ref_view) |
| `wd-spread` | 絵本の見開き１つは何ページ分？ | ２ページ | [大同印刷「見開き」](http://daidoprinting.co.jp/glossary/glossary-8125) |
| `wd-lights` | 舞台を明るくする「しょうめい」は？ | 照明 | [漢字ペディア「ショウメイ」](https://www.kanjipedia.jp/kotoba/0003429200)、[漢字ペディア「証」](https://www.kanjipedia.jp/kanji/0003420200) |
| `wd-gift` | 「みやげ」と読めるのは？ | 土産 | [漢字ペディア「みやげ」](https://www.kanjipedia.jp/kotoba/0005134100)、[コトバンク「名産」](https://kotobank.jp/word/%E5%90%8D%E7%94%A3-642974) |
| `cu-bowling` | ボウリングで１投目に全部倒すと？ | ストライク | [日本ボウリング機構の競技規則１．１．３と１．１．６](https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf) |
| `cu-home-plate` | 野球のホームベースの形は？ | 五角形 | [米大リーグの公式野球規則の本塁の規定](https://mktg.mlbstatic.com/mlb/official-information/2026-official-baseball-rules.pdf) |
| `cu-voices` | 混声四部合唱で一番高いパートは？ | ソプラノ | [クイーンズランド大学の四声部の解説](https://uq.pressbooks.pub/music-theory/chapter/four-part-vocal-style-satb) |
| `cu-triangle` | 楽器のトライアングル、３つの角は？ | １つ開いている | [ブリタニカの楽器解説](https://www.britannica.com/art/triangle-musical-instrument) ／ [フィルハーモニア管弦楽団の打楽器紹介](https://philharmonia.co.uk/resources/instruments/percussion) |
| `cu-venus` | 「ミロのビーナス」にないのは？ | 両腕 | [ルーヴル美術館の作品目録](https://collections.louvre.fr/ark:/53355/cl010277627) ／ [ルーヴル美術館の展示室解説](https://www.louvre.fr/en/explore/the-palace/ideal-greek-beauty) |
| `cu-kamakura` | 鎌倉幕府の初代将軍は？ | 源頼朝 | [ジャパンサーチの源頼朝の人物解説](https://jpsearch.go.jp/gallery/ndl-KMoVWPr1Nkz) |
| `cu-august` | 日本の祝日法で８月１１日は何の日？ | 山の日 | [内閣府の各祝日の解説](https://www8.cao.go.jp/chosei/shukujitsu/gaiyou/kaku.html) |
| `cu-votive` | 神社で願いごとを書く絵入りの板は？ | 絵馬 | [神社本庁の絵馬の解説](https://www.jinjahoncho.or.jp/omairi/ema) ／ [神奈川県立歴史博物館の小絵馬の解説](https://ch.kanagawa-museum.jp/monthly_choice/2024_01) |
| `cu-gate-pine` | 年神さまを迎える門松の役目は？ | 家の目印 | [政府広報の冬の伝統行事](https://www.gov-online.go.jp/eng/publicity/book/hlj/html/202302/202302_01_jp.html) ／ [神社本庁の正月飾りの解説](https://www.jinjahoncho.or.jp/syogatsu) |
| `cu-tap` | タップダンスの靴底で音を出すのは？ | 金属の板 | [ブリタニカのタップダンス解説](https://www.britannica.com/art/tap-dance) |

### 第3問　密林・氷山

| ID | 問題文 | 正解 | 確認先 |
|---|---|---|---|
| `teeth` | 永久歯の本数が多いのは？ | 豚 | [日生研](https://jp-nisseiken.co.jp/science_info/navac_pdf/navac_pig_045.pdf)、[日本歯科医師会](https://www.jda.or.jp/hanogakko/vol72/kamkam.html)、[酪農学園大学](https://rp.rakuno.ac.jp/archives/knowledge/1045.html) |
| `sausage` | 人工の皮のソーセージ、太い規格は？ | フランクフルト | [農林水産省 JAS 0411](https://www.maff.go.jp/j/jas/jas_standard/attach/pdf/index-400.pdf)、[農林水産省の解説](https://www.maff.go.jp/j/pr/aff/2009/spe1_01.html) |
| `area-two` | 北海道の次に広い都道府県は？ | 岩手県 | [国土地理院](https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/R8_10_sanko.pdf) |
| `stars-flag` | 国旗に描かれた星が多いのは？ | オーストラリア | [豪州首相内閣省](https://www.pmc.gov.au/resources/australian-symbols-booklet/national-symbols/australian-national-flag)、[ニュージーランド文化遺産省](https://www.mch.govt.nz/our-work/flags-anthems-and-emblems/new-zealand-flag) |
| `milk` | 紙パックの上の半円の切り欠き、何の印？ | 牛乳 | [Jミルク](https://www.j-milk.jp/knowledge/products/8d863s000007z1wa.html) |
| `one-yen` | １円玉を５０枚ぴったり並べた長さは？ | １ｍ | [造幣局](https://www.mint.go.jp/operations/production/operations_coin_presently-minted.html) |
| `hawaii` | 日本が月曜の朝８時。ハワイは？ | 日曜の午後１時 | [ハワイ州観光局](https://www.allhawaii.jp/travelinfo/faq) |
| `metro` | 日本で開業が早かったのは？ | 地下鉄 | [東京メトロ](https://www.tokyometro.jp/corporate/profile/history/index.html)、[JR東海](https://jr-central.co.jp/news/release/nws003902.html) |
| `sc-broccoli` | ブロッコリーの先のつぶつぶは？ | つぼみ | [農畜産業振興機構のブロッコリーの花蕾と開花](https://www.alic.go.jp/koho/kikaku03_001534.html) |
| `sc-polar-bear` | ホッキョクグマ、毛の下の肌は何色？ | 黒 | [ナショナルジオグラフィックのホッキョクグマの毛と皮膚](https://education.nationalgeographic.org/resource/animals-101-polar-bears)、[トロント動物園の皮膚と毛の解説](https://www.torontozoo.com/animals/Polar%20bear) |
| `sc-jelly` | ゼラチンが固まりにくいゼリーは？ | 生のパイン入り | [森永製菓のゼラチンと生果実](https://www.morinaga.co.jp/faq/faq_detail.html?id=85)、[新田ゼラチンの加熱による酵素の失活と缶詰の説明](https://www.nitta-gelatin.co.jp/ja/labo/gelatin/12.html) |
| `sc-summit` | 富士山頂で水が沸騰する温度は？ | １００℃より低い | [静岡県の富士山頂の沸点と気圧](https://www.pref.shizuoka.jp/kankosports/kanko/mtfuji/1002778/1019409.html)、[横浜市中央図書館の山頂の沸点に関する資料調査](https://crd.ndl.go.jp/reference/entry/index.php?id=1000329477&page=ref_view) |
| `sc-sound` | 同じ距離、音が先に届くのは？ | 海水の中 | [米国海洋大気庁の水中と空気中の音速比較](https://archive.oceanexplorer.noaa.gov/explorations/sound01/background/acoustics/acoustics.html)、[米国海洋大気庁の水中音響資料](https://cdn.oceanservice.noaa.gov/oceanserviceprod/about/environmental-compliance/final-fact-sheets/NOS%20Final%20PEIS_Fact%20Sheet_Basics%20of%20Underwater%20Sound.pdf) |
| `sc-digest` | 人の腸、長いのは？ | 小腸 | [東京大学健康と医学の博物館の解剖学上の長さ](https://mhm.m.u-tokyo.ac.jp/pdf/MHM_Catalog09.pdf)、[岐阜大学医学部附属病院の小腸の説明](https://www.hosp.gifu-u.ac.jp/guide/ubune/2026/11/04/post_43.html) |
| `sc-tea` | 緑茶と紅茶、原料の植物は？ | 同じ種類 | [農林水産省の茶の原料と発酵の違い](https://www.maff.go.jp/j/pr/aff/2204/spe1_03.html) |
| `sc-workers` | ミツバチの働きバチはどっち？ | メス | [カリフォルニア大学リバーサイド校のミツバチの性別](https://ciber.ucr.edu/learn-about-honey-bees)、[フロリダ大学の働きバチの役割](https://ask.ifas.ufl.edu/publication/IN1102/pdf) |
| `sc-cone` | 松ぼっくり、雨にぬれると？ | かさが閉じる | [北海道大学の松ぼっくりの開閉実験](https://costep.open-ed.hokudai.ac.jp/like_hokudai/article/11687)、[日本植物生理学会のまつかさの解説](https://jspp.org/hiroba/q_and_a/detail.html?id=1378) |
| `sc-banana` | バナナが実るのは木と草のどっち？ | 草 | [バナナ大学の多年草と仮茎の説明](https://www.banana.co.jp/basic-knowledge/botany) |
| `wd-kara` | カラオケの「カラ」を漢字で書くと？ | 空 | [コトバンク「空オケ」](https://kotobank.jp/word/%E7%A9%BA%E3%81%8A%E3%81%91-3209432) |
| `wd-childish` | 子どもっぽい「大人気ない」の読みは？ | おとなげない | [コトバンク「大人気」](https://kotobank.jp/word/%E5%A4%A7%E4%BA%BA%E6%B0%97-221113)、[コトバンク「大人気無い」](https://kotobank.jp/word/%E5%A4%A7%E4%BA%BA%E6%B0%97%E7%84%A1%E3%81%84-453479)、[コトバンク「人気」](https://kotobank.jp/word/%E4%BA%BA%E6%B0%97-110785) |
| `wd-age` | ２人で合計１２歳。２年後の合計は？ | １６歳 | [みんなの教育技術「式と計算」](https://kyoiku.sho.jp/180578) |
| `wd-hair` | 四字熟語「危機いっぱつ」は？ | 危機一髪 | [漢字ペディア「キキイッパツ」](https://www.kanjipedia.jp/kotoba/0001182600) |
| `wd-shower` | 秋の終わりに降る「時雨」の読みは？ | しぐれ | [コトバンク「時雨」](https://kotobank.jp/word/%E6%99%82%E9%9B%A8-516265)、[コトバンク「五月雨」](https://kotobank.jp/word/%E4%BA%94%E6%9C%88%E9%9B%A8-510965) |
| `wd-corner` | 三角形の２辺の中点を結んで切ると？ | 三角形と四角形 | [小２算数「三角形と四角形」指導案](http://chibashikyoken.sakura.ne.jp/sidouann/6_sannsuu/sannsuu87.pdf) |
| `wd-part` | 「カタカナ」の「カタ」はどの字？ | 片 | [コトバンク「片仮名」](https://kotobank.jp/word/%E7%89%87%E4%BB%AE%E5%90%8D-44906) |
| `wd-drum` | てんてこ舞いの「てんてこ」は何の音？ | 太鼓 | [コトバンク「天手古舞」](https://kotobank.jp/word/%E5%A4%A9%E6%89%8B%E5%8F%A4%E8%88%9E-578548) |
| `wd-mora` | 「しゅっぱつ」は全部で何拍？ | ４拍 | [東京外国語大学「拍」](http://www.coelang.tufs.ac.jp/mt/ja/pmod/practical/01-10-01.php)、[日本語の音の単位（モーラ）](https://one-taste.org/ijp/jp/sec1.html) |
| `wd-autumns` | 「一日千秋」の「千秋」は何年？ | １０００年 | [コトバンク「一日千秋」](https://kotobank.jp/word/%E4%B8%80%E6%97%A5%E5%8D%83%E7%A7%8B-433381) |
| `cu-bells` | 除夜の鐘、ふつうは何回つく？ | １０８回 | [浄土宗の除夜会の解説](https://jodo.or.jp/newspaper/news/11715) |
| `cu-bullseye` | 五輪のアーチェリー、的の中心は何色？ | 黄色 | [世界アーチェリー連盟の標的と採点](https://www.worldarchery.sport/sport/disciplines/target-archery) |
| `cu-photo-finish` | １００ｍ走でゴールの判定に使うのは？ | 胴体 | [日本陸上競技連盟のフィニッシュ判定](https://www.jaaf.or.jp/guide/rule?category=1) |
| `cu-makeup` | 歌舞伎で勇気と正義を表す隈取の色は？ | 赤色 | [日本芸術文化振興会の歌舞伎事典](https://www2.ntj.jac.go.jp/dglib/modules/kabuki_dic/entry.php?entryid=1107) |
| `cu-yosakoi` | 高知のよさこいで必ず鳴らす道具は？ | 鳴子 | [よさこい祭振興会のルール](http://www.cciweb.or.jp/kochi/yosakoiweb/yosakoi) ／ [高知市観光協会の鳴子の紹介](https://welcome-kochi.jp/yosakoi/about_naruko.html) |
| `cu-songkran` | タイの水かけ祭りは何のお祝い？ | お正月 | [タイ国政府観光庁の祭り紹介](https://www.thailandtravel.or.jp/thai-festival-01) ／ [ユネスコの無形文化遺産の解説](https://ich.unesco.org/en/RL/songkran-in-thailand-traditional-thai-new-year-festival-01719) |
| `cu-lilies` | 自宅の池で「睡蓮」を描き続けたのは？ | モネ | [国立西洋美術館の睡蓮解説](https://www.nmwa.go.jp/jp/collection/1959-0151.html) ／ [国立西洋美術館の作品目録](https://collection.nmwa.go.jp/P.1959-0151.html) |
| `cu-piano-hammer` | グランドピアノの中で弦をどう鳴らす？ | ハンマーで打つ | [ヤマハのピアノの仕組み](https://www.yamaha.com/ja/musical_instrument_guide/piano/mechanism/mechanism002.html) ／ [ヤマハのチェンバロの解説](https://www.yamaha.com/ja/musical_instrument_guide/piano/structure) |
| `cu-banknote` | 日本で最初の一万円札の顔は？ | 聖徳太子 | [日本銀行の一万円券の肖像と発行開始日](https://www.boj.or.jp/note_tfjgs/note/valid/past_issue/pbn_10000.htm) |
| `cu-tug` | かつて五輪の正式種目だったのは？ | 綱引き | [国際オリンピック委員会の綱引き実施大会](https://www.olympics.com/en/news/antwerp-1920-tug-of-war-and-a-72-year-old-medallist) ／ [オリンピック公式の綱引きの歴史](https://www.olympics.com/ja/news/20%E4%B8%96%E7%B4%80%E5%88%9D%E9%A0%AD-%E6%97%A5%E6%9C%AC%E3%81%A6%E3%81%AF%E9%81%8B%E5%8B%95%E4%BC%9A%E3%81%A6%E3%81%8A%E3%81%AA%E3%81%97%E3%81%BF%E3%81%AE%E7%B6%B1%E5%BC%95%E3%81%8D%E3%81%8B%E3%82%AA%E3%83%AA%E3%83%B3%E3%83%92%E3%83%83%E3%82%AF%E3%82%92%E7%9B%9B%E3%82%8A%E7%AB%8B%E3%81%A6%E3%81%9F-%E6%B6%88%E3%81%88%E3%81%9F%E4%BA%94%E8%BC%AA%E7%AB%B6%E6%8A%80?uxreference=seealso) |

### 第4問　密林・氷山

| ID | 問題文 | 正解 | 確認先 |
|---|---|---|---|
| `expedition` | 人類が先に達成したのは？ | 南極点到達 | [国立国会図書館](http://www.ndl.go.jp/kaleido/entry/19/chronology.html)、[ギネス世界記録](https://www.guinnessworldrecords.com/world-records/first-ascent-of-mount-everest) |
| `north-city` | 北にある都市は？ | ニューヨーク | [NASA GMAOの都市座標](https://gmao.gsfc.nasa.gov/gmaoftp/lott/temp/world_cities_short.csv)、[都市別の緯度](https://glosly.com/tools/city-coordinates-reference) |
| `tower` | ２０２４年、アンテナ込みで高いのは？ | 東京タワー | [東京タワー](https://www.tokyotower.co.jp/plan/towerpedia)、[エッフェル塔](https://www.toureiffel.paris/en/news/history-and-culture/300-330-meters-story-towers-height) |
| `volume` | 水の量が多いのは？ | ２リットル | [国立国会図書館](https://crd.ndl.go.jp/reference/entry/index.php?id=1000321833&page=ref_view)、[コトバンク](https://kotobank.jp/word/%E5%8D%87-78784) |
| `two-dice` | サイコロ２個、出やすい合計は？ | ６ | [さいころの定義](https://kotobank.jp/word/%E3%81%95%E3%81%84%E3%81%93%E3%82%8D-67898) |
| `coin-weight` | 今の日本の硬貨、１枚が重いのは？ | ５０円玉 | [造幣局](https://www.mint.go.jp/operations/production/operations_coin_presently-minted.html) |
| `udon` | 東京のたぬきうどん、定番の具は？ | 揚げ玉 | [コトバンク](https://kotobank.jp/word/%E7%8B%B8%E9%A5%82%E9%A3%A9-562009)、[地域差](https://pintotimes.jp/trivia/0013) |
| `emergency` | 東京の緊急通報、番号が先に決まったのは？ | １１９番 | [東京消防庁](https://tfd-saiyo.jp/about/history)、[警視庁](https://www.keishicho.metro.tokyo.lg.jp/jiken_jiko/110/110kj.html) |
| `equator` | 赤道に近い都市は？ | シンガポール | [都市別の緯度](https://glosly.com/tools/city-coordinates-reference)、[NASA GMAOの都市座標](https://gmao.gsfc.nasa.gov/gmaoftp/lott/temp/world_cities_short.csv) |
| `seven-days` | 昭和で７日間しかなかった年は何回？ | ２回 | [昭和館](https://showakan.jp/about/showa-chronology) |
| `sc-sugar` | ２０℃の水１００ｇに多く溶けるのは？ | 砂糖 | [農畜産業振興機構の２０℃の水１００ｇに対する溶解度](https://www.alic.go.jp/koho/kikaku03_001547.html) |
| `sc-rhino` | 人の爪と主成分が同じなのは？ | サイの角 | [南アフリカ国立公園のサイの角とゾウの牙の比較](https://www.sanparks.org/conservation/parks/kruger/letaba-elephant-hall/learn-more/tusks-ivory) |
| `sc-drop` | 直径３ｍｍの雨粒、落下中に平らなのは？ | 下側 | [ＮＡＳＡの落下中の雨粒の大きさと形](https://gpm.nasa.gov/science/anatomy-of-a-raindrop) |
| `sc-jupiter` | 自転１回にかかる時間が短いのは？ | 木星 | [ＮＡＳＡジェット推進研究所の惑星の半径と恒星自転周期](https://ssd.jpl.nasa.gov/planets/phys_par.html) |
| `sc-pepper` | 実の皮をむいて作るこしょうは？ | 白こしょう | [エスビー食品の黒こしょうと白こしょうの製法](https://www.sbfoods.co.jp/spice-herb/trivia/002.html) |
| `sc-lunar-drift` | 月と地球の平均距離は年々どうなる？ | 長くなる | [国立天文台の月レーザー測距と潮汐摩擦](https://eco.mtk.nao.ac.jp/koyomi/wiki/C4ACBCAE2FC4ACBCAECBE0BBA4.html)、[ＮＡＳＡジェット推進研究所の月までの距離の長期変化](https://www.jpl.nasa.gov/news/the-apollo-experiment-that-keeps-on-giving) |
| `sc-egg-spin` | 回る卵を一瞬止めた後、また回るのは？ | 生卵 | [サイエンスワールドの卵の回転実験](https://www.scienceworld.ca/resource/egg-spinning)、[英国物理学会の殻と中身の回転の解説](http://spark.iop.org/spinning-eggs) |
| `sc-stars` | 表面温度が高い恒星は？ | 青い星 | [ＮＡＳＡの恒星の表面温度と色](https://science.nasa.gov/exoplanets/stars) |
| `sc-sweet` | 砂糖の甘みを感じ取れるのは？ | イヌ | [イヌとネコの味覚受容体の比較論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC13370246)、[食肉目の甘味受容体の研究論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC3307064) |
| `sc-white-chocolate` | ホワイトチョコにカカオ豆の成分は？ | 入っている | [明治のホワイトチョコレートの原料と色](https://www.meiji.co.jp/hello-chocolate/column/39)、[日本チョコレート・ココア協会のホワイトチョコレートの原料](http://www.chocolate-cocoa.com/dictionary/word/chocorate.html) |
| `wd-shirt` | ワイシャツの「ワイ」の由来は？ | 白を表す英語 | [コトバンク「ワイシャツ」](https://kotobank.jp/word/%E3%82%8F%E3%81%84%E3%81%97%E3%82%84%E3%81%A4-3176701) |
| `wd-role` | 「役不足」の本来の意味は？ | 役が軽すぎる | [文化庁「慣用句等の認知・使用と理解」](https://www.bunka.go.jp/tokei_hakusho_shuppan/tokeichosa/kokugo_yoronchosa/h14/sanko5.html)、[文化庁「役不足」](https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_1.pdf) |
| `wd-times` | 九九の答えに出てこないのは？ | ５２ | [千葉県「九九の表とかけ算」](http://www.pref.chiba.lg.jp/kyouiku/shidou/gakuryoku/cc100/sannsuu/documents/s3-ikkatu.pdf) |
| `wd-book` | 本を開くと「のど」はどちら側？ | とじ目の側 | [大阪府立図書館「本の部分の名称」](https://www.library.pref.osaka.jp/site/osaka/book-parts.html)、[吉田印刷所「小口・のど・天・地・背」](https://www.ddc.co.jp/words/archives/20050810220823.html) |
| `wd-spring` | 「小春日和」はいつごろの陽気？ | 晩秋から初冬 | [文化庁「小春日和」](https://www.bunka.go.jp/prmagazine/rensai/kotoba/kotoba_013.html)、[コトバンク「小春日和」](https://kotobank.jp/word/%E5%B0%8F%E6%98%A5%E6%97%A5%E5%92%8C-65821) |
| `wd-folds` | 左へ半分に３回折る。開くと折り目は？ | ７本 | [math channel「折り目の数は」](https://mathchannel.jp/wp-content/uploads/2021/01/mq112_%E6%8A%98%E3%82%8A%E7%9B%AE%E3%81%AE%E6%95%B0%E3%81%AF.pdf) |
| `wd-easy` | 本来の「気が置けない」相手は？ | 遠慮がいらない | [文化庁「慣用句等の認知・使用と理解」](https://www.bunka.go.jp/tokei_hakusho_shuppan/tokeichosa/kokugo_yoronchosa/h14/sanko5.html)、[文化庁「気が置けない」](https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_5.pdf)、[コトバンク「気を置く」](https://kotobank.jp/word/%E6%B0%97%E3%82%92%E7%BD%AE%E3%81%8F-2026644) |
| `wd-scope` | 「万華鏡」を英語で言うと？ | カレイドスコープ | [コトバンク「カレイドスコープ」](https://kotobank.jp/word/%E3%81%8B%E3%82%8C%E3%81%84%E3%81%A9%E3%81%99%E3%81%93%E3%83%BC%E3%81%B7-3148072)、[コトバンク「ホロスコープ」](https://kotobank.jp/word/%E3%81%BB%E3%82%8D%E3%81%99%E3%81%93%E3%83%BC%E3%81%B7-3170103)、[コトバンク「万華鏡」](https://kotobank.jp/word/%E4%B8%87%E8%8F%AF%E9%8F%A1-137908) |
| `wd-laugh` | 「失笑した」とは、本来どっち？ | 思わず笑った | [文化庁「失笑する」](https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_18.pdf) |
| `wd-white` | 「白寿」を祝うのは何歳？ | ９９歳 | [コトバンク「白寿」](https://kotobank.jp/word/%E7%99%BD%E5%AF%BF-600231) |
| `cu-corner` | サッカーで直接得点できるのは？ | コーナーキック | [イングランドサッカー協会の競技規則第１７条](http://www.thefa.com/-/media/files/thefaportal/governance-docs/laws-of-the-game/2026-27/law-17---the-corner-kick.ashx) ／ [国際サッカー評議会の競技規則第１５条](https://downloads.theifab.com/downloads/laws-of-the-game-202627-japanese?l=en) |
| `cu-sumo-roof` | 両国国技館の土俵の屋根、支え方は？ | 天井からつる | [日本相撲協会の沿革](https://www.sumo.or.jp/IrohaKyokai/history) ／ [読売新聞のつり屋根の解説](https://www.yomiuri.co.jp/sports/sumo/20230525-OYT1T50028) |
| `cu-puppets` | 文楽で主役の人形１体を操るのは？ | ３人 | [日本芸術文化振興会の三人遣いの解説](https://www2.ntj.jac.go.jp/dglib/contents/learn/edc26/ningyo/shikumi1.html) |
| `cu-poplar` | 「モナ・リザ」が描かれたのは？ | 木の板 | [ルーヴル美術館のモナ・リザの解説](https://www.louvre.fr/en/explore/the-palace/from-the-mona-lisa-to-the-wedding-feast-at-cana) |
| `cu-sun-tower` | 「太陽の塔」の背中の太陽は何色？ | 黒色 | [太陽の塔公式の外観と４つの顔](https://taiyounotou-expo70.jp/about) |
| `cu-tuning` | オーケストラで音合わせの基準になるのは？ | オーボエ | [ヤマハのオーボエによる音合わせ](https://www.yamaha.com/ja/musical_instrument_guide/oboe/trivia) ／ [ＮＨＫ交響楽団のチューニング解説](https://www.nhkso.or.jp/whatsonOrchestra.pdf) |
| `cu-composers` | 先に生まれた作曲家は？ | モーツァルト | [ウィスコンシン大学グリーンベイ校の古典派年表](https://blog.uwgb.edu/western-music/chapter-5) |
| `cu-basket` | バスケ誕生当時、シュートが入ると？ | かごに残る | [スプリングフィールド大学のバスケットボール誕生史](https://springfield.edu/about/birthplace-of-basketball) |
| `cu-finale` | ベートーヴェン「第九」の合唱は？ | 第４楽章 | [読売日本交響楽団の第九解説](http://yomikyo.or.jp/pdf/book/orchestra202612_01.pdf) ／ [ＬＦコンサートの楽章別解説](https://music.lflc.jp/blog/q0_fivx6f57) |
| `cu-monuments` | 完成を祝う式典が先に開かれたのは？ | 自由の女神 | [米国立公園局の自由の女神の記録](https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm) ／ [米国立公園局の像の骨組みの解説](https://www.nps.gov/stli/learn/historyculture/places_creating_statue.htm) ／ [エッフェル塔公式の完成式の記録](https://www.toureiffel.paris/en/news/history-and-culture/133-years-and-1083-feet) |

### 第5問　神殿・氷の城

| ID | 問題文 | 正解 | 確認先 |
|---|---|---|---|
| `lake-size` | 面積が広いのは？ | 琵琶湖 | [国土地理院](https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20261001.pdf)、[東京都](https://www.metro.tokyo.lg.jp/tosei/tokyoto/profile/gaiyo/kushichoson) |
| `island-count` | ２０２０年、島の人口が多かったのは？ | 宮古島 | [沖縄県の指定離島一覧](https://www.pref.okinawa.lg.jp/_res/projects/default_project/_page_/001/033/624/01_chapter1_r7.pdf)、[有人島一覧](https://uub.jp/prf/island1.html) |
| `austria` | 面積の差は１％未満。広いのは？ | オーストリア | [北海道庁](https://www.pref.hokkaido.lg.jp/ss/tkk/databook/223724.html)、[オーストリア統計局](https://www.statistik.at/fileadmin/publications/OZDF-EN-25-26.pdf) |
| `east` | 地図で見ると、より東にあるのは？ | 東京都庁 | [県庁の座標](https://uub.jp/pdr/s/cap_4a.html)、[国土地理院](https://www.gsi.go.jp/CHIRIKYOUIKU/todofuken.html) |
| `bills` | 新しい一万円札で１００万円。厚さは約？ | １ｃｍ | [日本銀行](https://www.boj.or.jp/about/education/oshiete/money/c15.htm) |
| `roe` | おせちの数の子、親はどっち？ | ニシン | [農林水産省](https://www.maff.go.jp/j/pr/aff/2003/spe2_02.html)、[水産庁](https://www.jfa.maff.go.jp/j/koho/aff/pdf/201901.pdf) |
| `cleopatra` | クレオパトラ７世の時代に近いのは？ | 初の月面着陸 | [ブリタニカ](https://www.britannica.com/one-good-fact/how-was-ancient-egypt-ancient-even-to-cleopatra)、[NASA](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo11info.html)、[オックスフォード大学出版局](https://academic.oup.com/edited-volume/61673/chapter/548065820)、[エジプト観光考古省](https://egymonuments.gov.eg/monuments/the-great-pyramid) |
| `billion` | 生まれて１０億秒。何歳？ | ３１歳 | [国立天文台](https://eco.mtk.nao.ac.jp/koyomi/wiki/B5A8C0E12FB5A8C0E1A4CEA4E1A4B0A4EAA4CEBCFEB4FC.html) |
| `friday` | １３日の金曜日、１年に最大何回？ | ３回 | [Time and Date](http://www.timeanddate.com/news/calendar/friday-13-pair-2026)、[ニッセイ基礎研究所](https://www.nli-research.co.jp/report/detail/id=71481?site=nli) |
| `sc-hand-foot` | 大人の手と足、骨が多いのは？ | 片手 | [獨協医科大学の手根骨・足根骨と手足の骨数の内訳](https://dept.dokkyomed.ac.jp/dep-m/macro/etc/locomo/loco_b1.htm)、[ＮＣＢＩ掲載の手根骨と手の骨の内訳](https://www.ncbi.nlm.nih.gov/books/NBK279362/)、[英国の公的医療機関の足の骨の内訳](https://www.nhsaaa.net/musculoskeletal-msk-service-patient-portal/foot-and-ankle-msk-patient-portal/foot-and-ankle-anatomy-msk-patient-portal) |
| `sc-fungi` | 進化の上でシイタケに近いのは？ | ヒト | [北海道立総合研究機構のキノコの進化](https://www.hro.or.jp/forest/research/fpri/koho/kids/seikatu/kinoko/kinoko-3.html)、[札幌市博物館活動センターのキノコの分類](https://www.city.sapporo.jp/museum/ouchimuseum/0821.html)、[オープンスタックスの菌類と動物の系統関係](https://openstax.org/books/biology-2e/pages/24-1-characteristics-of-fungi) |
| `sc-humidity` | 同じ気温と気圧で、密度が高いのは？ | 乾いた空気 | [米国海洋大気庁の気温と気圧をそろえた空気の比較](https://www.noaa.gov/jetstream/ll-heavyair) |
| `sc-mars-dusk` | 火星の夕日の周りに出やすい色は？ | 青 | [ＮＡＳＡが示す火星の典型的な夕暮れ](https://science.nasa.gov/solar-system/planets/mars/what-does-a-sunrise-sunset-look-like-on-mars)、[ＮＡＳＡジェット推進研究所の探査車が記録した空の色](https://www.jpl.nasa.gov/news/nasas-curiosity-rover-views-serene-sundown-on-mars) |
| `sc-vitamin` | 生のまま１００ｇ、ビタミンＣが多いのは？ | 赤ピーマン | [文部科学省の食品成分データベース「赤ピーマン・果実・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=6_06247_7)、[同「レモン・全果・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=7_07155_7) |
| `sc-flamingo` | フラミンゴの脚、後ろに出た関節は？ | 足首 | [スミソニアン国立動物園のフラミンゴの足首とひざの解説](https://nationalzoo.si.edu/animals/news/why-are-flamingos-pink-and-other-flamingo-facts) |
| `sc-cricket` | エンマコオロギの耳はどこ？ | 前足 | [浜松科学館のコオロギの前脚にある鼓膜の解説](https://hamamatsu-sci-museum.note.jp/n/neb3381c0fb8c) |
| `sc-lightning` | 太陽の表面より高温になるのは？ | 雷の通り道 | [米国海洋大気庁の落雷時の空気の最高温度](https://www.nesdis.noaa.gov/about/k-12-education/severe-weather/what-causes-lightning-and-thunder)、[ＮＡＳＡの太陽の光球の代表温度](https://science.nasa.gov/solar-system/temperatures-across-our-solar-system)、[米国地質調査所の噴出直後の玄武岩質溶岩の温度](https://www.usgs.gov/observatories/hvo/news/volcano-watch-taking-kilaueas-temperature) |
| `sc-water` | 同じ気圧で水１Ｌ、重いのは？ | ４℃の水 | [米国地質調査所の０℃と４℃における液体の水の密度表](https://www.usgs.gov/water-science-school/science/water-density) |
| `sc-yolk` | 生卵、たんぱく質の割合が高いのは？ | 黄身 | [文部科学省の食品成分データベース「鶏卵・卵黄・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=12_12010_7)、[同「鶏卵・卵白・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=12_12014_7) |
| `wd-return` | 「閑話休題」のあとに続くのは？ | 本題 | [コトバンク「閑話休題」](https://kotobank.jp/word/%E9%96%91%E8%A9%B1%E4%BC%91%E9%A1%8C-471811)、[文化庁「慣用句等の認知・使用と理解」](https://www.bunka.go.jp/tokei_hakusho_shuppan/tokeichosa/kokugo_yoronchosa/h14/sanko5.html)、[コトバンク「閑話」](https://kotobank.jp/word/%E9%96%91%E8%A9%B1-471806) |
| `wd-bag` | オランダ語から来たかばんの名は？ | ランドセル | [コトバンク「ランドセル」](https://kotobank.jp/word/%E3%82%89%E3%82%93%E3%81%A9%E3%81%9B%E3%82%8B-3174890)、[ランドセル工業会「ランドセルの歴史」](https://www.randoseru.gr.jp/history/rekishi.html)、[コトバンク「リュックサック」](https://kotobank.jp/word/%E3%82%8A%E3%82%86%E3%81%A4%E3%81%8F%E3%81%95%E3%81%A4%E3%81%8F-3175352) |
| `wd-near` | 計算すると１だけ大きいのは？ | ５０×５０ | [基礎数学「乗法の公式」](https://www.wasegaku.ac.jp/img/others/forstudents/kisosugaku_2024.pdf) |
| `wd-reading` | 「重箱読み」はどっちの順？ | 音読み→訓読み | [コトバンク「重箱読み」](https://kotobank.jp/word/%E9%87%8D%E7%AE%B1%E8%AA%AD%E3%81%BF-77339)、[コトバンク「湯桶読み」](https://kotobank.jp/word/%E6%B9%AF%E6%A1%B6%E8%AA%AD%E3%81%BF-145212) |
| `wd-pierce` | 「うがった見方」の本来の意味は？ | 本質を見抜く | [文化庁「うがった見方」](https://www.bunka.go.jp/prmagazine/rensai/kotoba/kotoba_002.html) |
| `wd-plug` | 英語の「ＣＯＮＳＥＮＴ」の意味は？ | 同意 | [Cambridge英和 consent](https://dictionary.cambridge.org/dictionary/english-japanese/consent)、[コトバンク「コンセント」](https://kotobank.jp/word/%E3%81%93%E3%82%93%E3%81%9B%E3%82%93%E3%81%A8-3152275)、[Cambridge英和 outlet](https://dictionary.cambridge.org/dictionary/english-japanese/outlet) |
| `wd-pass` | 日本で作られた漢字はどっち？ | 峠 | [漢字ペディア「峠」](https://www.kanjipedia.jp/kanji/0005290100)、[漢字ペディア「峰」](https://www.kanjipedia.jp/kanji/0006373900)、[コトバンク「国字」](https://kotobank.jp/word/%E5%9B%BD%E5%AD%97-64029) |
| `wd-sewing` | 「ミシン」と同じ英語から来たのは？ | マシン | [コトバンク「ミシン」](https://kotobank.jp/word/%E3%81%BF%E3%81%97%E3%82%93-3172091)、[コトバンク「machine」](https://kotobank.jp/ejword/machine)、[三省堂「ミッション」](https://dictionary.sanseido-publ.co.jp/column/%E7%AC%AC33%E5%9B%9E-%E3%83%9F%E3%83%83%E3%82%B7%E3%83%A7%E3%83%B3) |
| `wd-pole` | 「流れにさおさす」の本来の意味は？ | 勢いをつける | [文化庁「慣用句等の認知・使用と理解」](https://www.bunka.go.jp/tokei_hakusho_shuppan/tokeichosa/kokugo_yoronchosa/h14/sanko5.html)、[コトバンク「流に棹さす」](https://kotobank.jp/word/%E6%B5%81%E3%81%AB%E6%A3%B9%E3%81%95%E3%81%99-2069228)、[国立国語研究所「流れに棹さす」](https://kotoba.ninjal.ac.jp/qa/yokuaru/qa-130) |
| `wd-chips` | 「こけら落とし」の「こけら」は？ | 木の削りくず | [コトバンク「杮落し」](https://kotobank.jp/word/%E6%9D%AE%E8%90%BD%E3%81%97-500221)、[Bunkamura「こけら落とし」](https://www.bunkamura.co.jp/magazine/contents/207.html)、[国立国会図書館 レファレンス協同データベース](https://crd.ndl.go.jp/reference/entry/index.php?id=1000136583&page=ref_view) |
| `cu-mask` | 仮面「モレッタ」の昔のつけ方は？ | 口でくわえる | [ベネチアのカーニバル公式の仮面解説](https://carnevale.venezia.it/en/the-venice-carnival/masks-and-costumes) |
| `cu-go-stones` | 標準的な碁石、直径が大きいのは？ | 黒石 | [日本棋院の碁石の標準寸法と理由](https://www.nihonkiin.or.jp/teach/lesson/school/knowledge.html) |
| `cu-silver` | 第１回近代五輪の優勝メダルは？ | 銀メダル | [アテネ大会公式報告書](https://stillmed.olympic.org/Documents/Reports/Official%20Past%20Games%20Reports/Summer/1896/ENG/1896-RO-S-Athens_II.pdf) ／ [オリンピック研究センターのメダル史](https://library.olympics.com/digitalCollection/DigitalCollectionAttachmentDownloadHandler.ashx?documentId=208676&parentDocumentId=161820&skipCopyright=true&skipWatermark=true) |
| `cu-hotline` | 初代ウォークマンのマイクは何用？ | 会話用 | [ソニーの初代ウォークマンの会話機能](https://www.sony.jp/feature/mysony/number/walkman_2606/) ／ [ソニーの発売２０周年資料](https://www.sony.com/ja/SonyInfo/News/Press/199907/99-059/) |
| `cu-penny` | 世界初の郵便切手になかった表示は？ | 国名 | [郵政博物館の世界最初の郵便切手の解説](https://www.postalmuseum.jp/column/collection/first-stamp.html) |
| `cu-thinker` | ロダンの「考える人」、右ひじはどこ？ | 左ひざ | [クリーブランド美術館の考える人の姿勢の解説](https://www.clevelandart.org/print/art/1979.138) |
| `cu-red-white` | 第１回ＮＨＫ紅白歌合戦の放送日は？ | １月３日 | [ＮＨＫ放送１００年史の紅白の放送日](https://www.nhk.or.jp/archives/history/year/1973) ／ [ＮＨＫアーカイブスの第１回の記録](https://www2.nhk.or.jp/archives/kaisou/detail?category=program&das_id=D0009060095_00000&state=programs&year=1950) |
| `cu-lowest` | ８８鍵のピアノで一番低い音は？ | ラ | [朝日小学生新聞のピアノの音域解説](https://www.asahi.com/asagakuplus/article/asasho/16621799) |
| `cu-pavilion` | 今の建物がより古いのはどっち？ | 銀閣 | [文化遺産オンラインの銀閣](https://online.bunka.go.jp/heritages/detail/189483) ／ [京都市の鹿苑寺の解説](https://www.city.kyoto.lg.jp/bunshi/page/0000005633.html) ／ [文化庁の金閣再建記録](https://kunishitei.bunka.go.jp/bsys/maindetails/911/16) |
| `cu-court-games` | 先に生まれた球技は？ | バスケットボール | [スプリングフィールド大学のバスケットボール誕生史](https://springfield.edu/about/birthplace-of-basketball) ／ [国際バレーボール連盟の競技史](https://www.fivb.com/volleyball/the-game/history) |
