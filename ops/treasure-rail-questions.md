# 2択ラッシュ・3択ラッシュ　問題と確認資料

[二択の問題データ](../treasure-rail/questions.mjs)は各区間300問、合計1,500問。前の1,325問のうち1,207問を引き継ぎ、身近な常識を問う293問を新しく加えた。同じ題材の問いは区間を動かしてもIDを引き継ぎ、遊んだ履歴を照合する。

[三択の問題データ](../treasure-rail/triples.mjs)は各区間85問、合計425問。二択と合わせて1,925問。三択には別のIDを割り当て、写真付きの298問のうち138問で３枚の異なる写真を使う。残りの160問には共通の写真を載せ、127問は文字のみ。

## 難易度の目安

| 区間 | 選び方 | 出題例 |
|---|---|---|
| 1 | 生活の中で見たり聞いたりする常識。学校、食卓、街角など、場面を思い浮かべてすぐ答えられる。 | ポップコーン、何の粒をはじく？ |
| 2 | 少しの知識や雑学で答えられるものと、思わず笑ってしまう話。 | ウォンバットのうんち、どんな形？ |
| 3 | よく知るものの、意外と思い出しにくい点を問う。選択肢を見て知識をもう一歩たどる。 | トランプと花札、１組の札が多いのは？ |
| 4 | 具体的な仕組みや由来、普段は比べないものの大きさなど、どの答えももっともらしく感じられるもの。 | シロナガスクジラの赤ちゃんと大人のキリンの長さ比べ |
| 5 | 差がごく小さい比較、登場の順、作品や記録の細部。答えに理由や数値を添えて違いがわかるようにする。 | 野球とボウリング、距離が長いのは？ |

難しさは編集時の目安。長い条件を覚えたり暗算したりする必要はなく、後半でも問いの意味はひと目で取れるようにする。[出題の紹介](https://goodiesyep.livedoor.blog/archives/26656275.html)、[放送内容の記録](https://tv-watch.net/neputorokko)、[制作陣のインタビュー](https://news.mynavi.jp/article/20200817-nepleague/)を、短い比較やうろ覚えの言葉を二択にする際の参考にした。

- 二択では写真風の画像を使う問題が各211問、全体で1,055問。うち229問は左右に異なる写真を使う。ほかに図版12問、文字のみ433問。生成した画像は大きさや縮尺、正確な外観の根拠には使わない。
- [抽選処理](../treasure-rail/quiz.mjs)は５問のうち３〜４問に写真を割り当てる。図版は写真に含めない。選択肢の順と画像は連動する。画像を読み込めない場合も文字だけで選べるようにする。
- 未出題の問題を優先し、同じ冒険で選択肢、写真、話題の重複を避ける。履歴に残すのは実際に出した分だけ。途中で失敗しても、その先の問題は未出題のまま。前の版や練習で履歴が偏り、曲の回数だけが未出題の区間や写真が足りない区間では、古い履歴からほかの題材を補う。
- 設問は20文字以内。解説では答えを見分ける手がかりや意外な点を伝える。統計は調査時点、スポーツは種目や計測区間をそろえ、世界記録や店舗数などは更新時に再確認する。
- 確認資料は編集用。ゲーム内で外部サイトから写真、音源、回答を取得する処理はない。

## 三択を初めて遊ぶとき

区間ごとに初回候補を持ち、正解・誤答の並びは６通りから選ぶ。途中で失敗しても未到達の区間の初回候補は残る。練習の履歴も同じモードの通常出題に反映する。

| 区間 | 初回の例 | 選択肢（順番はランダム） | 写真付きの問題数 |
|---|---|---|---|
| 1 | おなかの袋で子育てするのは？ | カンガルー ／ キリン ／ ゾウ | 60問 |
| 2 | わんこそば、もう入らない！合図は？ | お椀にふた ／ 手拍子３回 ／ 立っておじぎ | 59問 |
| 3 | ハロウィーンのランタン、カボチャの前は？ | カブ ／ トマト ／ リンゴ | 60問 |
| 4 | ２２日がショートケーキの日の理由は？ | 上に１５日 ／ 下に２９日 ／ ２が２つ | 60問 |
| 5 | ３つの競技で一番長い距離は？ | 投手板〜本塁 ／ 反則線〜１番ピン ／ ６人制バレーの縦 | 59問 |

区間別の曲の回数問題は０・２・３・４・５問、計14問。二択と共通の12曲は下の二択の選曲資料を参照。両モードを合わせて19曲。三択で新しく取り上げる２曲も[国内のカラオケランキング](https://www.dkkaraoke.co.jp/ranking/24050107_f.html)に入った曲を選んだ。歌の出題は１回の冒険に最大１問で、初回に必ず出るわけではない。

| ID | 題材 | 確認資料 |
|---|---|---|
| `tri-encore-show` | Ado『唱』の掛け声の連続数 | [ボイストレーニング解説](https://moavl.net/voice_training/11120.html) ・ [楽曲の解説](https://spitz-diving.com/ado-show-meaning-translation) |
| `tri-encore-aonatsu` | Mrs. GREEN APPLE『青と夏』で映画であることを否定する回数 | [ロッキング・オン](https://rockinon.com/news/detail/194151) |
| `tri-love-dance` | 恋ダンス | [TBS](https://www.tbs.co.jp/NIGEHAJI_tbs/report/d20161014.html) |
| `tri-ice-lottery` | 当たりの確率を公表しているか | [赤城乳業](https://helpfeel.com/akagi-nyugyo-faq/%E3%82%AC%E3%83%AA%E3%82%AC%E3%83%AA%E5%90%9B%E3%81%AE%E5%BD%93%E3%81%9F%E3%82%8A%E3%81%AE%E7%A2%BA%E7%8E%87-65a4cbfdfb42e100250b5bb0) |
| `tri-coin-mass`、`tri-coin` | 貨幣の重さと図柄 | [造幣局](https://www.mint.go.jp/operations/production/operations_coin_presently-minted.html) |
| `tri-birdtrain` | 500系の設計とカワセミ | [ジャパン・フォー・サステナビリティ](https://www.japanfs.org/ja/projects/biomimicry/biomimicry_id033299.html) |
| `tri-memory` | うろ覚え | [国立国会図書館レファレンス協同データベース](https://crd.ndl.go.jp/reference/entry/index.php?id=1000194878&page=ref_view) |
| `tri-whale-heart` | 博物館のシロナガスクジラの心臓 | [NOAA](https://www.fisheries.noaa.gov/feature-story/big-hearted-blue-whale) ・ [Journal of Plastination](https://journal.plastination.org/articles/the-challenges-of-plastinating-a-blue-whale-balaenoptera-musculus-heart) |
| `tri-tazukuri` | 田作り | [農林水産省](https://www.maff.go.jp/j/keikaku/syokubunka/culture/wagohan/articles/2212/spe12_03.html) |

同じ題材を別の切り口で出すときの[資料の対応表](#三択の題材から確認資料を探す)は末尾に掲載した。

## 二択を初めて遊ぶとき

その区間の候補がすべて未出題なら、下の候補から１問を選ぶ。２問目には動物や身近な道具の雑学も入る。候補のどれかを実際に出したあとは、その区間で通常の抽選に移り、残りの候補もそこで出題できる。

| 区間 | 問題文 | 選択肢（順番はランダム） | ID |
|---|---|---|---|
| 1 | ポップコーン、何の粒をはじく？ | とうもろこし ／ お米 | `day-popcorn` |
| 1 | 『ウサギとカメ』途中で昼寝したのは？ | ウサギ ／ カメ | `day-race` |
| 1 | ふつう、腕の数が多いのは？ | スルメイカ ／ マダコ | `arms` |
| 2 | ウォンバットのうんち、どんな形？ | サイコロみたい ／ ドーナツみたい | `pet-018` |
| 2 | 飛び立つセミからピュッ！あの液体は？ | おしっこ ／ 唾液 | `bio-048` |
| 2 | 折るカッターの刃、ヒントになったのは？ | 板チョコ ／ クッキー | `desk-015` |
| 2 | 『ドライフラワー』１番「きっと」何連発？ | ４連発 ／ ３連発 | `encore-dry` |
| 2 | 『うっせぇわ』サビの「うっせぇ」何連発？ | ３連発 ／ ４連発 | `encore-usse` |
| 3 | １組の札が多いのは？ | トランプ ／ 花札 | `deck` |
| 3 | 日本のセブン１号店で最初に売れた物は？ | サングラス ／ おにぎり | `shop-001` |
| 4 | シロナガスクジラ誕生！長いのは？ | 赤ちゃんの全長 ／ 大人のキリンの背 | `bio-016` |
| 5 | 野球とボウリング、距離が長いのは？ | 投手板〜ホーム ／ ライン〜１番ピン | `close-001` |

## 歌詞や曲中の回数を問う二択

日本で広く歌われ、JOYSOUNDやDAMの国内カラオケランキングに載った日本の曲から17問に絞った。年間上位の曲と、世代を超えて歌われてきた定番曲を扱う。童謡や海外の曲、ファンの間の知名度だけで選んだ曲は含めない。歌手名や楽器など、歌詞の知識を使わずに答えられる問題は別に扱う。

第１区間は０問、第２区間は２問、第３区間は６問、第４区間は５問、第５区間は４問。１回の冒険で最大１問にとどめ、実際に表示した問題の履歴に応じて間隔をあける。最初のサビでの連続数と、１曲を通しての回数を区別する。曲名が一度も出ない場合だけでなく、実際に歌われる場合にも「０回」を選択肢に入れている。

表の「カラオケ」は選曲の根拠。「確認資料」は曲の中の数え方や背景をたどるために使う。通常の録音版とライブや短縮版で繰り返しが異なることがある。出題には対象の言葉や回数だけを使い、歌詞の続きを補わせたり、音源を流したりしない。

| ID | 曲・アーティスト | 数えたもの | カラオケ | 確認資料 |
|---|---|---|---|---|
| `encore-dry` | ドライフラワー ／ 優里 | きっと（最初のサビでの連続数） | [JOYSOUND 2025年](https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2025) | [hmsosaka.com](<https://hmsosaka.com/blog/song1>)、[note.com](<https://note.com/music_anatomy/n/n71b30da72607>) |
| `encore-usse` | うっせぇわ ／ Ado | うっせぇ（サビ冒頭の連続回数） | [DAM 2021年](https://www.dkkaraoke.co.jp/ranking/211231_f.html) | [kozuehinatsu.com](<https://kozuehinatsu.com/ado-usseewa-review>) |
| `encore-kaiju` | 怪獣の花唄 ／ Vaundy | 花唄（曲全体） | [JOYSOUND 2025年](https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2025) | [newsdig.tbs.co.jp](<https://newsdig.tbs.co.jp/articles/-/2359005?display=1>)、[sponichi.co.jp](<https://www.sponichi.co.jp/entertainment/news/2025/12/15/articles/20251215s00041000057000c.html>)、[note.com](<https://note.com/music_turu/n/n7ac15b66edb6>) |
| `encore-kawaii` | かわいいだけじゃだめですか？ ／ CUTIE STREET | タイトルと同じセリフの回数 | [JOYSOUND 2025年](https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2025) | [strmweb.jp](<https://strmweb.jp/archives/14857/2>)、[note.com](<https://note.com/music_anatomy/n/n56edf0c015ac>) |
| `encore-march` | 3月9日 ／ レミオロメン | 卒業（全曲での「卒業」の登場回数） | [JOYSOUND 30周年](https://www.joysound.com/web/s/30th/ranking) | [nayutas.net](<https://nayutas.net/school/tokorozawa/blog/75353>)、[worklife-carrer.hatenablog.com](<https://worklife-carrer.hatenablog.com/entry/2024/09/29/171944>)、[encount.press](<https://encount.press/archives/427315>) |
| `encore-sunflower` | ひまわりの約束 ／ 秦基博 | ２つの名詞の回数を比較 | [DAM 2024年](https://www.dkkaraoke.co.jp/ranking/24050107_f.html) | [seeek.world](<https://seeek.world/artists/hatamotohiro/meanings/himawarinoyakusoku>)、[cinra.net](<https://www.cinra.net/article/interview-201509-hatamotohiro>) |
| `song-005` | ロビンソン ／ スピッツ | 曲名の登場回数 | [JOYSOUND 30周年](https://www.joysound.com/web/s/30th/ranking) | [tapthepop.net](<https://www.tapthepop.net/era/69513>) |
| `song-015` | 未来予想図Ⅱ ／ DREAMS COME TRUE | ブレーキランプの合図の回数 | [JOYSOUND 平成](https://www.joysound.com/web/s/karaoke/feature/heisei/ranking) | [dailyportalz.jp](<http://dailyportalz.jp/b/2007/10/25/a>) |
| `encore-bansan` | 晩餐歌 ／ tuki. | 何万回（曲全体） | [JOYSOUND 2024年](https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2024) | [onrange-insights.com](<https://onrange-insights.com/bansanka32>)、[zigzag-music.jp](<https://zigzag-music.jp/column/13189>)、[media.kyoto-seika.ac.jp](<https://media.kyoto-seika.ac.jp/yoikurage/2024/09/21/%E3%80%8C%E6%99%A9%E9%A4%90%E6%AD%8C%E3%80%8Dby-tuki-2>) |
| `encore-hakujitsu` | 白日 ／ King Gnu | 曲名（曲全体） | [JOYSOUND 2020年](https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2020) | [rockinon.com](<https://rockinon.com/news/detail/184656>) |
| `encore-iris` | IRIS OUT ／ 米津玄師 | アイリスアウト（曲全体） | [DAM 2026年上半期](https://www.dkkaraoke.co.jp/news/260630_1.html) | [musubikik.com](<https://musubikik.com/entry/2025/12/27/200918>)、[note.com](<https://note.com/basilisk_konami/n/n7611bfefe4af>) |
| `encore-kabuto` | カブトムシ ／ aiko | かぶとむし（曲名の言葉を歌う回数。表記違いを含む） | [DAM 2024年](https://www.dkkaraoke.co.jp/ranking/24050107_f.html) | [seeek.world](<https://seeek.world/artists/aiko/meanings/kabutomushi>)、[idol.jonnymusic.net](<https://idol.jonnymusic.net/2019/01/02/132521>)、[note.com](<https://note.com/3syuume/n/naf9cc14e9d77>) |
| `encore-xmas` | クリスマスソング ／ back number | クリスマス（曲中で「クリスマス」を歌う回数） | [DAM 2024年](https://www.dkkaraoke.co.jp/ranking/24050107_f.html) | [ongakunojouhou.com](<https://www.ongakunojouhou.com/entry/2022/02/21/223842>)、[natalie.mu](<https://natalie.mu/music/pp/backnumber06>) |
| `encore-benji` | 丸ノ内サディスティック ／ 椎名林檎 | ベンジー（全曲での「ベンジー」の登場回数） | [DAM 2024年](https://www.dkkaraoke.co.jp/ranking/24050107_f.html) | [prtimes.jp](<https://prtimes.jp/main/html/rd/p/000000221.000033607.html>)、[gakumado.mynavi.jp](<https://gakumado.mynavi.jp/gmd/articles/80295>) |
| `encore-gunjo` | 群青 ／ YOASOBI | 好きな（曲全体） | [DAM 2021年](https://www.dkkaraoke.co.jp/ranking/211231_f.html) | [note.com](<https://note.com/shiba710/n/n7bd26898ae9e>) |
| `encore-sakura` | 桜坂 ／ 福山雅治 | 桜坂（全曲での「桜坂」の登場回数） | [JOYSOUND 平成](https://xing.co.jp/archives/14821) | [dkkaraoke.co.jp](<https://www.dkkaraoke.co.jp/singing/songpower/topics12.html>) |
| `song-003` | I LOVE... ／ Official髭男dism | 曲中のアイラブの回数 | [JOYSOUND 2020年](https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2020) | [lazuda.com](<https://www.lazuda.com/news/archives/2202.html>) |

## 第１区間の身近な常識を確認するには

新しい293問は日常の動作や物の名前、学校や家庭の習慣を中心に選んだ。下表はその分野を調べる入口。個別の典拠を載せたもの以外では、手元の実物や辞書、一般的な遊び方で確かめられる問いも含む。解説には見分ける手がかりを添えた。

| ID | 題材 | 確認先 |
|---|---|---|
| `day-popcorn` | 熱でとうもろこしの粒がはじける仕組み | [ジャパンフリトレー](https://www.fritolay.co.jp/news/topics/06/jfl_topics_popcornday_2409_2/index.php) |
| `day-race` | 『ウサギとカメ』の昼寝 | [岩崎書店](https://www.iwasakishoten.co.jp/book/b191907.html) |
| `day-emergency` | 救急車を呼ぶ番号 | [総務省消防庁・119番緊急通報](https://www.fdma.go.jp/mission/enrichment/kyukyumusen_kinkyutuhou/119.html) |
| `day-pouch`、`day-bamboo`、`day-stripes`、`day-safari`、`day-desert`、`day-giraffe`、`day-night`、`day-eucalyptus`、`day-pocket`、`day-fleece`、`day-pole`、`day-ostrich`、`day-spider`、`day-tadpole`、`day-glow`、`day-honey`、`day-chorus`、`day-thread`、`day-shed`、`day-jumping-rabbit`、`day-cat`、`day-paws`、`day-horse`、`day-living`、`day-slow`、`day-call`、`day-snail` | 動物の食べ物や体の特徴、身近な虫の行動 | [東京ズーネット](https://www.tokyo-zoo.net/animals/index.html)、[動物の食生活](https://www.tokyo-zoo.net/file/ueno/events/animal-guide/selfguide_01_syokuseikatsu.pdf)、[科学なぜなぜ110番](https://kids.gakken.co.jp/kagaku/kagaku110) |
| `day-shell`、`day-fish`、`day-tide`、`day-beak`、`day-jaws`、`day-reef`、`day-crab` | 海の生き物の姿や暮らし | [沖縄美ら海水族館](https://churaumi.okinawa/kids/mystery)、[東京ズーネット](https://www.tokyo-zoo.net/animals/index.html) |
| `day-omelet`、`day-chips`、`day-ketchup`、`day-stuffed`、`day-miso`、`day-beans`、`day-grapes`、`day-sour`、`day-water`、`day-straw`、`day-fruit`、`day-jacket`、`day-peel`、`day-tuna`、`day-roe`、`day-wasa`、`day-fluffy`、`day-cocoa`、`day-silken`、`day-butter`、`day-radish`、`day-kombu`、`day-french-toast`、`day-noodle`、`day-sanuki`、`day-pizza`、`day-tako`、`day-bun`、`day-roll`、`day-soda`、`day-tea`、`day-syrup`、`day-snow`、`day-soak`、`day-double-yolk`、`day-mayo`、`day-donut`、`day-stew`、`day-manual`、`day-mikan`、`day-shaved`、`day-griddle`、`day-natto`、`day-sauce`、`day-lunch` | 身近な食材と加工法。定番メニューでは、一般的な材料や食べ方を問う | [農林水産省・こどもそうだん](https://www.maff.go.jp/j/heya/kodomo_sodan/index.html)、[食べ物のふしぎ](https://kids.gakken.co.jp/kagaku/kagaku110) |
| `day-goal`、`day-base`、`day-pitch`、`day-safe`、`day-spin`、`day-oval`、`day-strike`、`day-stone`、`day-rink`、`day-bat`、`day-golf`、`day-swimmer`、`day-ring`、`day-hurdles`、`day-gold`、`day-spike`、`day-boxing`、`day-doubles`、`day-judo`、`day-club` | 競技で使う道具と基本のルール。運動会や体育の種目では、学校で一般的な遊び方も扱う | [日本オリンピック委員会・競技一覧](https://www.joc.or.jp/games/olympic/tokyo/sports)、[日本サッカー協会](http://www.jfa.jp/laws/soccer/2026_27)、[日本野球機構](https://npb.jp/m/news/detail/20191220_02.html) |
| `day-relay`、`day-tug`、`day-anchor`、`day-jump`、`day-bars`、`day-pencil`、`day-clip`、`day-bag`、`day-desk`、`day-melodica`、`day-swim`、`day-palette`、`day-scissors`、`day-paint`、`day-clock`、`day-globe`、`day-books`、`day-math`、`day-ruler`、`day-duty`、`day-lunchbell`、`day-entrance`、`day-indoors`、`day-evacuate`、`day-write`、`day-timer` | 教室や通学で見かけるものの呼び名や使い方、授業で扱う内容 | [文房具のまめちしき](https://www.tombow.com/mamechishiki/p23)、[ヤマハ・ピアノ](https://www.yamaha.com/ja/musical_instrument_guide/piano)、[地理教材](https://www.gsi.go.jp/CHIRIKYOUIKU/shien.html) |
| `day-zodiac`、`day-discount`、`day-horn`、`day-flight`、`day-wing`、`day-lens`、`day-remote`、`day-video`、`day-mail`、`day-text`、`day-mouse`、`day-cells`、`day-router`、`day-door`、`day-mirror`、`day-price`、`day-register`、`day-zip`、`day-cap`、`day-pj`、`day-boot`、`day-line`、`day-dryer`、`day-toast`、`day-dentist`、`day-band`、`day-carpet`、`day-shade`、`day-soap`、`day-short`、`day-cash`、`day-walk`、`day-movie`、`day-vacancy`、`day-relative`、`day-tent`、`day-ride`、`day-eating-out` | 買い物や衣食住、日用品の使い方。スイッチや表示は実物でも答え合わせができる | [科学なぜなぜ110番](https://kids.gakken.co.jp/kagaku/kagaku110)、[郵便の豆知識](https://www.schoolpost.jp/lesson/knowledge/knowledge01)、[小学校の家庭科](https://erid.nier.go.jp/files/COFS/s31eh/chap2-2.htm) |
| `day-seat`、`day-wheel`、`day-traffic`、`day-taxi`、`day-stop`、`day-fast`、`day-gate`、`day-station`、`day-train`、`day-captain`、`day-under`、`day-redlight`、`day-dash`、`day-pump` | 日本の道路の交通ルール、公共交通の案内や乗り方 | [警視庁・日本の基本的な交通ルール](https://www.keishicho.metro.tokyo.lg.jp/multilingual/japanese/finding_services/living_guide/living_guide_3.html)、[警察庁・交通の方法に関する教則](https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf) |
| `day-north`、`day-isle`、`day-tall`、`day-mountain`、`day-kyoto`、`day-lake`、`day-capitol`、`day-tower`、`day-liberty`、`day-river`、`day-high`、`day-sand`、`day-capital`、`day-shrine`、`day-south` | 都道府県と地名、観光名所、国名や首都。地図でも位置を確認できる | [国土地理院・地理教材](https://www.gsi.go.jp/CHIRIKYOUIKU/shien.html)、[キッズ外務省・世界の国々](https://www.mofa.go.jp/mofaj/kids/ichiran/basic.html)、[滋賀県・琵琶湖](https://www.pref.shiga.lg.jp/de51/2878.html) |
| `day-compass`、`day-rainbow`、`day-sunset`、`day-storm`、`day-mist`、`day-forecast`、`day-snowman`、`day-flowers`、`day-yellow`、`day-seed`、`day-leaf`、`day-root`、`day-leafcolor`、`day-heart`、`day-leap`、`day-holidays`、`day-winter`、`day-woods` | 季節の移り変わり、植物や空の観察、天気の言葉 | [気象庁・氷、霜、霧、雷、日照時間](https://www.jma.go.jp/jma/kishou/know/yougo_hp/kori.html)、[降水](https://www.jma.go.jp/jma/kishou/know/yougo_hp/kousui.html)、[科学なぜなぜ110番](https://kids.gakken.co.jp/kagaku/kagaku110) |
| `day-cake`、`day-greeting`、`day-year`、`day-fortune`、`day-coin`、`day-setsu`、`day-hina`、`day-kite`、`day-stars`、`day-wish`、`day-nightshow`、`day-autumn`、`day-ghost`、`day-halloween`、`day-santa`、`day-eve`、`day-end`、`day-evefood`、`day-treat`、`day-holiday`、`day-grad`、`day-greet`、`day-drum` | 暦や行事食、よく知られた季節の飾りと風習。地域や家庭での違いがある | [内閣府・国民の祝日](https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv)、[農林水産省・行事食](https://www.maff.go.jp/j/syokuiku/kodomo_navi/learn/event.html)、[人生儀礼](https://www.maff.go.jp/j/keikaku/syokubunka/oishiiwashoku/article/94/index.html) |
| `day-scale`、`day-piano`、`day-silent`、`day-flute`、`day-rhythm`、`day-baton`、`day-duo`、`day-sing` | 楽器の姿や演奏法、人数や役割を表す用語 | [ヤマハ・楽器解体全書](https://www.yamaha.com/ja/musical_instrument_guide) |
| `day-hands`、`day-cards`、`day-board`、`day-marble`、`day-craft`、`day-pause`、`day-kaleidoscope`、`day-hide`、`day-words`、`day-dice`、`day-cranes`、`day-soapbox`、`day-block`、`day-propeller` | 遊び方や道具の特徴。身近な遊びでは一般的なルールを扱う | [だるまさんがころんだの遊び方](https://hoiku-is.jp/article/detail/1092)、[伝承遊び](http://dongdongpark.com/ja/for/traditional-games) |
| `day-dumplings`、`day-princess`、`day-grandma`、`day-three`、`day-duck`、`day-pinocchio`、`day-cinderella`、`day-white`、`day-fishing`、`day-mousehole`、`day-crane`、`day-candyhouse`、`day-emperor`、`day-moonstory` | 昔話や童話の登場人物・道具。異なる版があるときは問題文や解説で版を示す | [国立国会図書館・児童書の調べ方](https://ndlsearch.ndl.go.jp/rnavi/children)、[青空文庫](https://www.aozora.gr.jp/cards/001091/files/59748_74065.html) |
| `day-dictionary`、`day-sunny`、`day-busy`、`day-ears`、`day-scales`、`day-stick`、`day-ape`、`day-laugh`、`day-rich`、`day-little`、`day-eager`、`day-mom`、`day-introduce`、`day-thanks` | あいさつ、慣用句やことわざ。辞書の見出し語と一般的な用例で確かめる | [漢字ペディア・猫に小判](https://www.kanjipedia.jp/kotoba/0005962700)、[猿も木から落ちる](https://www.kanjipedia.jp/kotoba/0000468700)、[犬も歩けば棒に当たる](https://www.kanjipedia.jp/kotoba/0001893400) |
| `day-sour-plum`、`day-face`、`day-handsign`、`day-eyes`、`day-taste`、`day-breath`、`day-sneeze` | 体の部位や働き、しぐさの呼び名 | [科学なぜなぜ110番](https://kids.gakken.co.jp/kagaku/kagaku110) |

## 身近な比較、音楽、遊び、学校、暮らしの確認先

各行は同じ題材に関係する主な確認先をまとめたもの。元記事や集計、各社の沿革のほか、発言を紹介した記事や解説も含む。複数の問いがある行では、問題データのIDで検索する。

| ID | 題材 | 参考資料 |
|---|---|---|
| `close-001` | 投手板と先頭ピンの規定距離 | [npb.jp](<https://npb.jp/m/news/detail/20191220_02.html>) ・ [mlb.com](<https://www.mlb.com/official-information/basics/field>) ・ [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) |
| `song-014` | 『だんご３兄弟』の曲調 | [dic.nicovideo.jp](<https://dic.nicovideo.jp/a/%E3%81%A0%E3%82%93%E3%81%943%E5%85%84%E5%BC%9F>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%A0%E3%82%93%E3%81%943%E5%85%84%E5%BC%9F-2878197>) |
| `song-016` | 歌手と曲名 | [avex.jp](<https://avex.jp/ai/discography/detail.php?id=20>) ・ [ponycanyon.co.jp](<https://www.ponycanyon.co.jp/music/PCCA000001391>) |
| `song-021` | チャイムの由来 | [music-switch.com](<https://music-switch.com/journal/school-chime-westminster>) |
| `game-001`、`game-002` | ファミコンの初期仕様 | [nintendo.com](<https://www.nintendo.com/jp/famicom/history/index.html>) ・ [4gamer.net](<https://www.4gamer.net/games/999/G999905/20230714055>) |
| `game-003`、`game-004` | 創業と電池 | [nintendo.co.jp](<https://www.nintendo.co.jp/corporate/history/index.html>) ・ [nintendo.co.jp](<https://www.nintendo.co.jp/n02/dmg/hardware/gb/index.html>) ・ [nintendo.co.jp](<https://www.nintendo.co.jp/n02/dmg/hardware/gbtaihi/index.html>) |
| `game-005` | 日本での発売日 | [sega.jp](<https://www.sega.jp/history/hard/segasaturn>) ・ [playstation.com](<https://www.playstation.com/ja-jp/playstation-history/1994-ps-one>) |
| `game-006` | 同じ年に発売 | [pokemon.co.jp](<https://www.pokemon.co.jp/game/other/gb-rg>) ・ [tamagotchi-official.com](<https://tamagotchi-official.com/jp/history>) |
| `game-007`、`game-008` | 人生ゲーム | [takaratomy.co.jp](<https://www.takaratomy.co.jp/products/jinsei/whats/index.html>) ・ [takaratomy.co.jp](<https://www.takaratomy.co.jp/products/jinsei/history/1968.html>) |
| `game-009`、`game-010`、`game-011` | オセロの生い立ち | [megahouse.co.jp](<https://www.megahouse.co.jp/othello_gp2012/kowledge/index.html>) ・ [othello.gr.jp](<https://www.othello.gr.jp/r_info/history>) |
| `game-012`、`game-013`、`game-014` | ＵＮＯ基本ルール | [mattel.co.jp](<https://mattel.co.jp/wp-content/uploads/2022/06/B7696-ZZ70-G2_JJ2_IS.pdf>) ・ [mattel.co.jp](<https://mattel.co.jp/toys/mattel_games/campaign>) |
| `game-015`、`game-017` | 英米式絵札 | [nlab.itmedia.co.jp](<https://nlab.itmedia.co.jp/cont/articles/3269516>) |
| `game-019`、`game-020`、`memory-008` | 花札 | [nintendo.com](<https://www.nintendo.com/jp/others/hanafuda_kabufuda/howtoplay/index.html>) |
| `toys-001` | 人形のプロフィール | [licca.takaratomy.co.jp](<https://licca.takaratomy.co.jp/official/whoislicca>) |
| `toys-002` | シャボン玉の膜 | [digitalkodomo.jp](<https://digitalkodomo.jp/kids-study/tanoshii/butsuri/c/shabondama.html>) |
| `toys-003` | 勝敗ルールの変遷 | [takaratomy.co.jp](<https://www.takaratomy.co.jp/release/product/2025/15110.html>) |
| `toys-004`、`toys-005` | レゴの由来 | [lego.com](<https://www.lego.com/en-us/aboutus/news/2026/february/90-year-history-of-the-lego-name>) ・ [lego.com](<https://www.lego.com/en-us/history/articles/b-the-beginning-of-the-lego-group>) |
| `toys-006` | 発売順 | [takaratomy.co.jp](<https://www.takaratomy.co.jp/products/plarail/about/index2.htm>) ・ [takaratomy.co.jp](<https://www.takaratomy.co.jp/product_release/pdf/p211220.pdf>) |
| `toys-007` | 初期の企画書 | [toy.bandai.co.jp](<https://toy.bandai.co.jp/ja/topics/01_16989>) |
| `toys-008` | 発明者 | [invention.si.edu](<https://invention.si.edu/invention-stories/twist-fate-invention-rubiks-cube>) ・ [guinnessworldrecords.com](<https://www.guinnessworldrecords.com/world-records/463090-first-rubiks-cube>) |
| `toys-009` | ガシャポンの値段 | [bandai.co.jp](<https://www.bandai.co.jp/corporate/column/column29.php>) |
| `toys-010` | ラムネ玉の役割 | [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000192260&page=ref_view>) |
| `shop-001` | 豊洲店の最初の客 | [sej.co.jp](<https://www.sej.co.jp/50th/archive/reimeiki/index.html>) |
| `shop-002`、`shop-003` | ロゴの表記・店名 | [news.line.me](<https://news.line.me/detail/oa-allabout/34f4be06e4ab>) ・ [7andi.com](<https://www.7andi.com/library/dbps_data/_template_/_res/company/news/pdf/2007/0712_01.pdf>) |
| `shop-004`、`shop-005` | ローソンの由来・日本１号店 | [lawson.co.jp](<https://www.lawson.co.jp/company/corporate/data/history/detail>) ・ [lawson.co.jp](<https://www.lawson.co.jp/campaign/50th/history/index.html>) |
| `shop-006`、`shop-007` | スターバックスのロゴ・１号店 | [stories.starbucks.co.jp](<https://stories.starbucks.co.jp/stories/2021/abc>) ・ [stories.starbucks.co.jp](<https://stories.starbucks.co.jp/stories/2021/15658868>) |
| `shop-008`、`shop-009` | ハンバーガー店の起源 | [mcdonalds.co.jp](<https://www.mcdonalds.co.jp/campaign/thankyou50th/history/happy/02>) ・ [mos.jp](<https://www.mos.jp/faq/company/history>) |
| `shop-010` | ドンキ創業者の最初の店 | [ppih.co.jp](<https://ppih.co.jp/corp/history>) |
| `shop-011`、`shop-012` | 小売店の歴史 | [ryohin-keikaku.jp](<https://www.ryohin-keikaku.jp/corporate/history>) ・ [nitorihd.co.jp](<https://www.nitorihd.co.jp/about_us/history.html>) |
| `shop-013`、`shop-014` | ユニクロの表記と沿革 | [uniqlo.com](<https://www.uniqlo.com/jp/ja/contents/corp/press-release/2005/07/simple_questions12005.html>) ・ [fastretailing.com](<https://www.fastretailing.com/jp/about/history/2003.html>) |
| `shop-015`、`shop-016`、`shop-017` | 宅急便とマーク | [yamato-hd.co.jp](<https://www.yamato-hd.co.jp/company/newsletter/pdf/newsletter_19.pdf>) ・ [yamato-hd.co.jp](<https://www.yamato-hd.co.jp/100th-anniversary/commemorative/40-46.html>) ・ [j-naming-award.jp](<https://j-naming-award.jp/award2020/%E5%AE%85%E6%80%A5%E4%BE%BF>) |
| `logo-001`、`logo-002`、`logo-005` | 企業名の表記 | [japanknowledge.com](<https://japanknowledge.com/articles/blognihongo/entry.html?entryid=472>) ・ [global.canon](<https://global.canon/ja/corporate/logo>) ・ [ure.pia.co.jp](<https://ure.pia.co.jp/articles/-/38220>) |
| `memory-001`、`memory-002`、`memory-003` | チェスとオセロ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%A1%E3%81%88%E3%81%99-3158801>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%8A%E3%81%9B%E3%82%8D-1513759>) |
| `memory-006` | 形のヒント | [dreamnews.jp](<https://www.dreamnews.jp/press/0000148733>) |
| `memory-007` | 将棋の連勝 | [shogi.or.jp](<https://www.shogi.or.jp/game/record/successive.html>) |
| `then-001`、`then-002` | 開園日・ファミコン発売日 | [tokyodisneyresort.jp](<https://www.tokyodisneyresort.jp/tdrblog/detail/pr220226>) ・ [nintendo.com](<https://www.nintendo.com/jp/famicom/history/index.html>) ・ [usj.co.jp](<https://www.usj.co.jp/company/company_e/news/2025/1021>) |
| `then-003` | ウォークマンとCD | [sony.com](<https://www.sony.com/ja/SonyInfo/CorporateInfo/History/sonyhistory-e.html>) |
| `then-004` | 初代ｉＰｏｄとＳｕｉｃａ | [apple.com](<https://www.apple.com/jp/newsroom/2001/10/23Apple-Presents-iPod>) ・ [jreast.co.jp](<https://www.jreast.co.jp/press/2001_1/20010904>) |
| `then-005` | 携帯電話の桁数 | [recruit.japanpost.jp](<https://recruit.japanpost.jp/about/history>) ・ [soumu.go.jp](<https://www.soumu.go.jp/johotsusintokei/whitepaper/ja/r01/html/nd111110.html>) |
| `then-006` | 通販の歴史 | [aboutamazon.jp](<https://www.aboutamazon.jp/news/activities-of-amazon-japan/amazon-japans-past-20-years-and-the-spirit-of-day-one-that-will-never-change>) ・ [corp.rakuten.co.jp](<https://corp.rakuten.co.jp/investors/assets/doc/documents/ar_2024_all_jp.pdf>) |
| `then-007` | 日本上陸 | [misterdonut.jp](<https://www.misterdonut.jp/businessinfo/founder>) ・ [mcdonalds.co.jp](<https://www.mcdonalds.co.jp/campaign/thankyou50th/history/happy/02>) |
| `then-008` | テレビ放送 | [nhk.or.jp](<https://www.nhk.or.jp/bunken/book/nenkan/2023/pdf/23_016-033.pdf>) |
| `then-009` | 発売順 | [licca.takaratomy.co.jp](<https://licca.takaratomy.co.jp/55th/history.html>) ・ [takaratomy.co.jp](<https://www.takaratomy.co.jp/products/jinsei/whats/index.html>) |
| `then-010`、`then-012` | ゲーム機とネット配信 | [nintendo.co.jp](<https://www.nintendo.co.jp/corporate/history/index.html>) ・ [apple.com](<https://www.apple.com/jp/newsroom/2008/06/09Softbank-and-Apple-to-Bring-iPhone-3G-to-Japan-on-July-11>) |
| `then-011` | 学校給食 | [mext.go.jp](<https://www.mext.go.jp/content/20230920-mxt_kenshoku-000008678_1.pdf>) ・ [city.yamagata-yamagata.lg.jp](<https://www.city.yamagata-yamagata.lg.jp/kosodatekyoiku/school/1006636/1002291.html>) |
| `then-013` | 動画プラットフォーム | [theverge.com](<https://www.theverge.com/news/653899/youtube-video-20-year-anniversary-first-three-videos>) |
| `screen-001` | ＬＩＮＥ | [lycorp.co.jp](<https://www.lycorp.co.jp/ja/company/history/line>) |
| `screen-002` | メール | [postalmuseum.jp](<https://www.postalmuseum.jp/column/transition/post_10.html>) |
| `screen-003` | 初代携帯電話 | [ngt.idc.nttdocomo.co.jp](<http://ngt.idc.nttdocomo.co.jp//20190320_01>) |
| `screen-004` | 初代スマホ | [ntt-east.co.jp](<https://www.ntt-east.co.jp/databook/history-public-phone-1971-1976.html>) |
| `screen-005` | ｉＴｕｎｅｓ | [apple.com](<https://www.apple.com/jp/newsroom/2008/06/09Softbank-and-Apple-to-Bring-iPhone-3G-to-Japan-on-July-11>) |
| `screen-006` | 初期検索サービス | [www2.nhk.or.jp](<https://www2.nhk.or.jp/archives/articles?id=C0010507>) |
| `screen-007` | 携帯型プレーヤー | [apple.com](<https://www.apple.com/jp/newsroom/2001/10/23Apple-Presents-iPod>) |
| `screen-008` | ＣＤ | [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/reference/show?asc=desc&dtltbs=1&id=1000167519&ldtl=1&mcmd=25&ndc1=42&ndc_lk=1&page=ref_view&pg=0&st=update>) |
| `screen-009`、`screen-010` | イヤホン | [edu.jaxa.jp](<https://edu.jaxa.jp/materialDB/contents/material/pdf/78710.pdf>) ・ [tsuki-cafe.com](<https://tsuki-cafe.com/2017.html>) |
| `screen-011`、`screen-012`、`screen-013` | キー配列 | [www2.nict.go.jp](<https://www2.nict.go.jp/barrierfree/103/topic/service/20080714/page2.html>) ・ [sanosemi.com](<http://www.sanosemi.com/biztech/document/numerical-key2011-ver1.pdf>) ・ [sony.jp](<https://www.sony.jp/support/vaio/products/manual/svt1121/contents/TP0000220173.html>) |
| `screen-014` | 絵文字 | [gov-online.go.jp](<https://www.gov-online.go.jp/eng/publicity/book/hlj/html/201808/201808_12_jp.html>) |
| `desk-001` | 文房具 | [tombow.com](<https://www.tombow.com/mamechishiki/e83>) |
| `desk-002`、`desk-003`、`desk-004` | 鉛筆 | [tombow.com](<https://www.tombow.com/brands/mono>) ・ [tombow.com](<https://www.tombow.com/cp/mono50th/history>) ・ [tombow.com](<http://www.tombow.com/blog/archives/2018/02/post-308.html>) |
| `desk-005`、`desk-006` | 消しゴム | [pilot.co.jp](<https://www.pilot.co.jp/media/knowledge/002.html>) |
| `desk-007` | 筆記具 | [pilot.co.jp](<https://www.pilot.co.jp/media/knowledge/011.html>) |
| `desk-008` | 文房具 | [mpuni.co.jp](<https://www.mpuni.co.jp/company/history.html>) |
| `desk-009` | 文房具 | [craypas.co.jp](<https://www.craypas.co.jp/press/feature/009/sa_pre_0015.html>) |
| `desk-010` | 文房具 | [post-it.jp](<https://www.post-it.jp/3M/ja_JP/post-it-jp/contact-us/about-us>) |
| `desk-012` | はさみ | [rikagaku.co.jp](<https://rikagaku.co.jp/pages/dusless_chalk>) |
| `desk-013` | クリップ | [kokuyo.com](<https://www.kokuyo.com/stationery/series/campus/campus-notebook/basic>) |
| `desk-015` | カッター | [olfa.co.jp](<https://www.olfa.co.jp/birth_of_olfa_cutter.html>) |
| `desk-016` | 文房具 | [global.brother](<https://global.brother/ja/digest/history>) |
| `desk-017` | 画びょう | [jp.yamaha.com](<https://jp.yamaha.com/products/contents/keyboards/pipeorgan/index.html>) |
| `desk-018` | 文房具 | [tombow.com](<https://www.tombow.com/sp/kids/pencil/tips.html>) |
| `closet-001` | シャツ | [beans-fun-facts.com](<https://beans-fun-facts.com/button-trivia>) |
| `closet-002` | ジーンズ | [levi.jp](<https://levi.jp/pages/2023aw_fromethearchive>) |
| `closet-003`、`closet-004` | ファスナー | [ykk.com](<https://www.ykk.com/ykk/mame/fas_01.html>) ・ [ykk.com](<https://www.ykk.com/ykk/mame/ykk_01.html>) |
| `closet-005` | スニーカー | [globe.asahi.com](<https://globe.asahi.com/article/14623407>) |
| `closet-006` | ランドセル | [gov-online.go.jp](<https://www.gov-online.go.jp/hlj/ja/december_2025/december_2025-08.html>) |
| `closet-007` | ティッシュ | [kleenex.crecia.jp](<https://kleenex.crecia.jp/himitsu>) |
| `closet-008` | ビニール傘 | [whiterose.jp](<https://whiterose.jp/history.html>) |
| `closet-009`、`closet-010`、`closet-011` | 日用品の歴史 | [kao.com](<https://www.kao.com/jp/corporate/purpose/logo-symbol/logo_mark>) ・ [note.kao.co.jp](<https://note.kao.co.jp/n/n5f1248e8420b>) ・ [corp.shiseido.com](<https://corp.shiseido.com/jp/company/history/5min.html>) |
| `closet-012` | テディベア | [jteddy.net](<https://www.jteddy.net/2025/10/25/october-27th-every-year-is-teddy-bear-day>) |
| `closet-013` | 時計 | [museum.seiko.co.jp](<https://museum.seiko.co.jp/knowledge/trivia01>) |
| `closet-014` | 温水洗浄便座 | [jp.toto.com](<https://jp.toto.com/company/press/2020_12_02_010933>) |
| `closet-015` | お札の寿命 | [boj.or.jp](<http://www.boj.or.jp/about/education/oshiete/money/c10.htm>) |
| `closet-016`、`closet-017` | 二千円札 | [boj.or.jp](<https://www.boj.or.jp/note_tfjgs/note/valid/issue.htm>) |
| `closet-018` | 初の肖像 | [npb.go.jp](<https://www.npb.go.jp/museum/collection/gallery/osatu/jingu.html>) |
| `closet-019` | 触ってわかるボトル | [kao.com](<https://www.kao.com/jp/qa/detail/16511>) |
| `closet-020` | 自動販売機 | [postalmuseum.jp](<https://www.postalmuseum.jp/column/collection/post.html>) |
| `closet-021` | スティックのり | [henkel.co.jp](<https://www.henkel.co.jp/press-media/facts-and-figures/150-years-of-henkel>) |
| `tale-001` | さるかに合戦 | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000329/files/18334_11947.html>) |
| `tale-003`、`tale-004` | 竹取物語 | [jpsearch.go.jp](<https://jpsearch.go.jp/gallery/ndl-rEG4P3boPx8>) ・ [mtfuji-whc.jp](<https://mtfuji-whc.jp/%E5%AF%8C%E5%A3%AB%E5%B1%B1%E4%B8%96%E7%95%8C%E9%81%BA%E7%94%A3%E3%82%B3%E3%83%A9%E3%83%A0%EF%BC%8826%E5%8F%B7%EF%BC%89>) |
| `tale-006` | 古事記 | [izumooyashiro.or.jp](<https://izumooyashiro.or.jp/about/inaba>) ・ [kokugakuin.ac.jp](<https://www.kokugakuin.ac.jp/article/150943>) |
| `tale-007` | 一寸法師 | [kotobank.jp](<https://kotobank.jp/word/%E4%B8%80%E5%AF%B8%E6%B3%95%E5%B8%AB-31489>) |
| `tale-008` | 花咲かじいさん | [kotobank.jp](<https://kotobank.jp/word/%E8%8A%B1%E5%92%B2%E7%88%BA-115629>) |
| `tale-009`、`tale-010` | 舌切りすずめ・こぶとり | [kotobank.jp](<https://kotobank.jp/word/%E8%88%8C%E5%88%87%E9%9B%80-73737>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000329/files/43461_23937.html>) |
| `fable-001` | シンデレラ | [colorado.edu](<https://www.colorado.edu/projects/fairy-tales/grimms-household-fairy-tales/cinderella>) ・ [toyo.ac.jp](<https://www.toyo.ac.jp/link-toyo/culture/alien-world>) |
| `fable-002`、`fable-004` | 赤ずきん・白雪姫 | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/001091/files/59835_72466.html>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/001091/files/42308_17916.html>) |
| `fable-005`、`fable-006`、`fable-007`、`fable-008` | いばら姫ほか | [kotobank.jp](<https://kotobank.jp/word/%E3%81%84%E3%81%B0%E3%82%89%E5%A7%AB-32000>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000019/files/58848_67709.html>) ・ [kotobank.jp](<https://kotobank.jp/word/%E8%A6%AA%E6%8C%87%E5%A7%AB-222736>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000019/files/194_23024.html>) |
| `fable-009`、`fable-010`、`fable-011` | ブレーメン・ヘンゼルとグレーテル | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/001091/files/59847_72672.html>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/001091/files/59748_74065.html>) |
| `books-001`、`books-002` | 不思議の国のアリス | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/001393/files/57320_57183.html>) |
| `books-003`、`books-004` | 新美南吉 | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000121/files/637_13341.html>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000121/files/628_14895.html>) |
| `books-005` | 太宰治・宮沢賢治 | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000035/files/1567_14913.html>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000081/files/1927_17906.html>) |
| `books-007`、`books-008` | 夏目漱石 | [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000148/files/752_14964.html>) ・ [aozora.gr.jp](<https://www.aozora.gr.jp/cards/000148/files/789_14547.html>) |
| `tube-001` | ＮＨＫ紅白歌合戦 | [nhk.or.jp](<https://www.nhk.or.jp/kouhaku/history/history.html?count=1>) ・ [www2.nhk.or.jp](<https://www2.nhk.or.jp/archives/articles?id=C0010423>) |
| `tube-003` | Ｍ－１グランプリ | [m-1gp.com](<https://www.m-1gp.com/archive/2001/final.htm>) ・ [asahi.co.jp](<https://www.asahi.co.jp/m1gp/history.html>) |
| `tube-004` | ２４時間テレビ | [ntv.co.jp](<https://www.ntv.co.jp/24h/history>) ・ [toyokeizai.net](<https://toyokeizai.net/articles/-/955789?display=b>) |
| `tube-005` | ミュージックステーション | [uniquerui.com](<https://uniquerui.com/tblog/music-station-40-years-why-continues>) |
| `tube-006`、`tube-007` | 徹子の部屋・笑っていいとも！ | [tv-asahi.co.jp](<https://www.tv-asahi.co.jp/tetsuko/history>) ・ [webronza.asahi.com](<https://webronza.asahi.com/culture/articles/2022030200001.html>) ・ [nikkansports.com](<https://www.nikkansports.com/entertainment/news/f-et-tp0-20131022-1207702.html>) |
| `tube-008` | 笑点とずうとるび | [ntv.co.jp](<https://www.ntv.co.jp/sho-ten/static/yamada.html>) ・ [universal-music.co.jp](<https://www.universal-music.co.jp/zu-torubi/biography>) |
| `tube-009`、`tube-010` | テレビの長寿番組 | [re-geinou.com](<https://re-geinou.com/archives/12732>) ・ [fujitv.co.jp](<https://www.fujitv.co.jp/sazaesan/intro.html>) ・ [info.ntv.co.jp](<https://info.ntv.co.jp/company/history>) |
| `tube-011` | 日曜のテレビアニメ | [anpanman.jp](<https://www.anpanman.jp/30th/history>) ・ [fujitv.co.jp](<https://www.fujitv.co.jp/movie/01movie/20150000_10_M00.html>) |
| `tube-012` | のど自慢と紅白歌合戦 | [www2.nhk.or.jp](<https://www2.nhk.or.jp/archives/articles?id=C0010610>) ・ [nhk.or.jp](<https://www.nhk.or.jp/kouhaku/history/history.html?count=1>) |
| `tube-013` | 最初のテレビＣＭ | [japaneserecords.org](<https://japaneserecords.org/japanese-records/6521>) ・ [seikowatches.com](<https://www.seikowatches.com/jp-ja/special/heritage>) |
| `tube-014` | 国民栄誉賞 | [cao.go.jp](<https://www.cao.go.jp/press/new_wave/20230320.html>) ・ [cao.go.jp](<https://www.cao.go.jp/others/jinji/kokumineiyosho/kokumineiyosho_ichiran.pdf>) |
| `cinema-001`、`cinema-002`、`cinema-003` | スタジオジブリ作品の公開日 | [ghibli.jp](<https://www.ghibli.jp/chronology>) ・ [ghibli.jp](<https://www.ghibli.jp/history>) |
| `cinema-004` | １９９７年の映画 | [ghibli.jp](<https://www.ghibli.jp/works/mononoke>) ・ [20thcenturystudios.jp](<https://www.20thcenturystudios.jp/movies/titanic>) |
| `cinema-005` | 映画の効果音 | [akira-ifukube.jp](<https://www.akira-ifukube.jp/%E4%BC%8A%E7%A6%8F%E9%83%A8%E6%98%AD%E3%82%92%E8%AA%AD%E3%82%80/%E7%89%B9%E6%92%AE%E6%98%A0%E7%94%BB%E3%81%AE%E9%9F%B3%E6%A5%BD>) |
| `cinema-006` | １９５４年の映画 | [db.eiren.org](<http://db.eiren.org/contents/02019540022.html>) ・ [toho.co.jp](<https://www.toho.co.jp/our-moments/2023/11/godzilla-movie2023-2301103.html>) |
| `era-001` | ピラミッドと同時代の出来事 | [britannica.com](<https://www.britannica.com/one-good-fact/how-was-ancient-egypt-ancient-even-to-cleopatra>) ・ [natgeo.nikkeibp.co.jp](<https://natgeo.nikkeibp.co.jp/atcl/news/24/072300395>) |
| `era-004` | 駅と球場 | [tokyostationcity.com](<http://www.tokyostationcity.com/learning>) ・ [hanshin.co.jp](<https://www.hanshin.co.jp/company/history/history-story>) |
| `era-005` | 任天堂の創業 | [nintendo.co.jp](<https://www.nintendo.co.jp/corporate/history/index.html>) |
| `era-006` | 昇降機 | [mitsubishielectric.co.jp](<https://www.mitsubishielectric.co.jp/elevator/inquiry/faq>) |
| `era-007` | 昭和の改元 | [archives.go.jp](<https://www.archives.go.jp/ayumi/kobetsu/t15_1926_01.html>) |
| `era-008` | 鉄道と電話 | [hct.rd.ntt](<https://hct.rd.ntt/area/history_01.html>) ・ [fepc.or.jp](<https://www.fepc.or.jp/enterprise/rekishi/meiji>) |
| `era-009` | 東京駅と日本銀行 | [boj.or.jp](<https://www.boj.or.jp/about/education/oshiete/history/j04.htm>) ・ [npb.go.jp](<https://www.npb.go.jp/product_service/intro/kihon.html>) |
| `era-010` | 北斎の転居 | [ndl.go.jp](<https://www.ndl.go.jp/landmarks/artists/katsushika-hokusai>) |
| `era-011` | 上野公園の銅像 | [kensetsu.metro.tokyo.lg.jp](<https://www.kensetsu.metro.tokyo.lg.jp/jimusho/toubuk/ueno/midokoro>) |
| `era-012` | ジョン万次郎 | [keio.ac.jp](<https://www.keio.ac.jp/ja/about/public-relations/mita-hyoron/around-yukichi-fukuzawa/20260312-1>) |
| `era-014` | 坂本龍馬 | [ryoma-kinenkan.jp](<https://ryoma-kinenkan.jp/feat/faq>) ・ [city-kirishima.jp](<https://www.city-kirishima.jp/kirikan/kanko/bunka/shinkonryokochi.html>) |
| `era-016` | 信長と金平糖 | [alic.go.jp](<https://www.alic.go.jp/joho-s/joho07_000291.html>) |
| `era-017` | 最後の将軍 | [shizuoka-cyclecity.jp](<https://www.shizuoka-cyclecity.jp/history>) ・ [serai.jp](<https://serai.jp/hobby/1268428>) |
| `era-018` | 江戸の湯船 | [nikkei.com](<https://www.nikkei.com/article/DGXNASDB27001_X20C13A9000000>) |
| `recall-001` | 誘導灯 | [tfd.metro.tokyo.lg.jp](<https://www.tfd.metro.tokyo.lg.jp/learning/contents/evacuation/contents04_2.html>) |
| `recall-002` | 郵便ポストの投函口 | [news.mynavi.jp](<https://news.mynavi.jp/article/20240820-2927868>) |
| `recall-004`、`recall-005` | 学校と交番の地図記号 | [gsi.go.jp](<https://www.gsi.go.jp/KIDS/map-sign-tizukigou-2022shouchuugakkou.htm>) ・ [gsi.go.jp](<https://www.gsi.go.jp/KIDS/map-sign-tizukigou-2022-kouban.htm>) |
| `recall-006` | ト音記号 | [kotobank.jp](<https://kotobank.jp/word/%E3%81%A8%E9%9F%B3%E8%A8%98%E5%8F%B7-3160793>) |
| `recall-007`、`recall-008`、`recall-009` | 旅券・キーボード・温泉 | [mofa.go.jp](<https://www.mofa.go.jp/mofaj/annai/honsho/shiryo/qa/sonota_01.html>) ・ [e-words.jp](<https://e-words.jp/w/JIS%E9%85%8D%E5%88%97.html>) ・ [spa.or.jp](<https://www.spa.or.jp/news/general/2137>) |
| `recall-010`、`recall-011` | 米国旗とフランス国旗 | [jp.usembassy.gov](<https://jp.usembassy.gov/ja/acj-holidays-flag-day>) ・ [jp.diplomatie.gouv.fr](<https://jp.diplomatie.gouv.fr/ja/le-drapeau-francais>) |
| `recall-012` | 救急車の鏡文字 | [city.nagoya.jp](<https://www.city.nagoya.jp/bousai/shoubou/1012732/1034504/1034505/1013316.html>) |
| `recall-013`、`recall-014`、`recall-015` | 用紙・はがき・紙幣・カードの寸法 | [fujifilm.com](<https://www.fujifilm.com/fb/ja/support/colorprint/howto/paper/size>) ・ [wave-inc.co.jp](<https://www.wave-inc.co.jp/data/size>) ・ [npb.go.jp](<https://www.npb.go.jp/product_service/intro/kihon.html>) ・ [joelin.cc](<https://joelin.cc/ja/p/200014>) ・ [joelin.cc](<https://joelin.cc/ja/p/9887>) |
| `refrain-003` | 紅白での選曲 | [oricon.co.jp](<https://www.oricon.co.jp/news/2064189/full>) |
| `namecall-001` | 略語のカラオケ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%8B%E3%82%89%E3%81%8A%E3%81%91-3147774>) |
| `namecall-002`、`namecall-003` | 蚤の市・バイキング | [kotobank.jp](<https://kotobank.jp/word/%E3%81%B5%E3%82%8A%E3%83%BC%E3%81%BE%E3%83%BC%E3%81%91%E3%81%A4%E3%81%A8-3167461>) ・ [imperialhotel.co.jp](<https://www.imperialhotel.co.jp/tokyo/restaurant/sal/history>) |
| `namecall-004`、`namecall-005` | ＡＴＭと花札 | [kotobank.jp](<https://kotobank.jp/word/atm-3145849>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%97%E3%81%8B%E3%81%A8-517330>) |
| `namecall-006`、`namecall-007`、`namecall-008`、`namecall-009` | 試合終了と歌舞伎用語 | [kotobank.jp](<https://kotobank.jp/word/%E3%81%AE%E3%83%BC%E3%81%95%E3%81%84%E3%81%A9-3192192>) ・ [lib.kunitachi.ac.jp](<https://www.lib.kunitachi.ac.jp/wp-content/uploads/2023/12/tenji0707.pdf>) |
| `namecall-011` | メリケン粉 | [kotobank.jp](<https://kotobank.jp/word/%E3%82%81%E3%82%8A%E3%81%91%E3%82%93%E7%B2%89-3173031>) |
| `ear-002` | 取り付く島 | [kotobank.jp](<https://kotobank.jp/word/%E5%8F%96%E3%82%8A%E4%BB%98%E3%81%8F%E5%B3%B6-585894>) |
| `ear-003` | 一姫二太郎 | [kotobank.jp](<https://kotobank.jp/word/%E4%B8%80%E5%A7%AB%E4%BA%8C%E5%A4%AA%E9%83%8E-433162>) |
| `ear-005`、`ear-006`、`ear-007`、`ear-008`、`ear-009` | 慣用表現と本来の意味 | [bunka.go.jp](<https://www.bunka.go.jp/prmagazine/rensai/kotoba/kotoba_014.html>) ・ [bunka.go.jp](<https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/index.html>) ・ [bunka.go.jp](<https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_9.pdf>) ・ [bunka.go.jp](<https://www.bunka.go.jp/prmagazine/rensai/kotoba/kotoba_002.html>) |
| `ear-010`、`ear-011` | 絶体絶命・すべからく | [nhk.or.jp](<https://www.nhk.or.jp/bunken/summary/kotoba/gimon/195.html>) ・ [bunka.go.jp](<https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/index.html>) |
| `ear-012`、`ear-013` | 動物の表記 | [kanjipedia.jp](<http://www.kanjipedia.jp/kotoba/0000664000>) ・ [kanjipedia.jp](<https://www.kanjipedia.jp/kotoba/0000721900>) |
| `station-001` | 利き手とはさみ | [kokuyo-st.co.jp](<https://www.kokuyo-st.co.jp/mag/live/2015/06/000107.html>) |
| `station-003`、`station-004` | サインペンとホチキス | [walkerplus.com](<https://www.walkerplus.com/article/1127888>) ・ [pentel.co.jp](<https://www.pentel.co.jp/corporate/history>) ・ [mainichi.jp](<https://mainichi.jp/premier/business/articles/20200622/biz/00m/020/005000c>) |
| `station-005`、`station-006` | 色名とパレット | [mpuni.co.jp](<https://www.mpuni.co.jp/customer/ans_165.html>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%B1%E3%82%8C%E3%81%A4%E3%81%A8-3165038>) |
| `station-007`、`station-008` | 油絵の具と顔料 | [smithsonianmag.com](<https://www.smithsonianmag.com/arts-culture/never-underestimate-the-power-of-a-paint-tube-36637764?no-ist>) ・ [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000360593&page=ref_view>) ・ [mauritshuis.nl](<https://www.mauritshuis.nl/en/our-collection/restoration-and-research/closer-to-vermeer-and-the-girl/girl-with-a-blog/blue-pigment-girl-with-a-pearl-earring-vermeer>) |
| `listen-001`、`listen-002` | レコードの規格と針 | [kotobank.jp](<http://kotobank.jp/word/%E3%82%8C%E3%81%93%E3%83%BC%E3%81%A9-1608697>) ・ [jico.online](<https://jico.online/2019/06/12/howstylusworks>) |
| `listen-003`、`listen-004` | カセットテープ | [withnews.jp](<https://withnews.jp/article/f0190411001qq000000000000000W09j10101qq000018735A>) ・ [news.1242.com](<https://news.1242.com/article/297433>) |
| `listen-005`、`listen-006`、`listen-007` | オーケストラと弦楽器 | [music.lflc.jp](<https://music.lflc.jp/blog/900iqzvkc>) ・ [yamaha.com](<https://www.yamaha.com/ja/musical_instrument_guide/violin/trivia/trivia004.html>) ・ [newsgawakaru.com](<https://www.newsgawakaru.com/knowledge/32988>) |
| `listen-008`、`listen-009` | 木管楽器 | [yamaha.com](<https://www.yamaha.com/ja/musical_instrument_guide/saxophone/structure/structure003.html>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%B4%E3%81%A4%E3%81%93%E3%82%8D-3166251>) |
| `found-001`、`found-002` | 長靴とパナマ帽 | [hicbc.com](<https://hicbc.com/magazine/article?id=news-ronsetsu-post-2610>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%B1%E3%81%AA%E3%81%BE%E5%B8%BD-3164844>) ・ [world-diary.jica.go.jp](<https://world-diary.jica.go.jp/JICA_Ecuador/culture/no13.php>) |
| `found-003` | 最初の月面の時計 | [omegawatches.jp](<https://www.omegawatches.jp/chronicle/1969-the-first-journey-to-the-moon>) |
| `found-004`、`found-005` | 婚礼衣装と薬指 | [fashionhistory.fitnyc.edu](<https://fashionhistory.fitnyc.edu/1840-queen-victorias-wedding-dress>) ・ [kotobank.jp](<https://kotobank.jp/word/%E8%96%AC%E6%8C%87-483652>) |
| `found-006`、`found-007`、`found-008` | お札と切手 | [bep.gov](<https://www.bep.gov/currency/how-money-is-made>) ・ [npb.go.jp](<https://www.npb.go.jp/product_service/intro/tokutyou.html>) ・ [postalmuseum.jp](<https://www.postalmuseum.jp/column/collection/first-stamp.html>) |
| `season-001`、`season-002`、`season-003` | 鏡餅とおせち | [kagamimochi.jp](<https://www.kagamimochi.jp/offer>) ・ [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/culture/wagohan/articles/2212/spe12_03.html>) ・ [maff.go.jp](<https://www.maff.go.jp/chushi/syokuiku/katudou/attach/pdf/26_jireishuu-26.pdf>) |
| `season-005`、`season-006` | 初夢と羽根つき | [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000198191&page=ref_view>) ・ [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000289216&page=ref_view>) |
| `season-007`、`season-008` | 節分とひし餅 | [maff.go.jp](<https://www.maff.go.jp/j/heya/sodan/2001/01.html>) ・ [ndl.go.jp](<https://www.ndl.go.jp/kaleido/entry/21/1.html>) ・ [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/culture/wagohan/articles/2302/spe14_03.html>) |
| `season-009` | 菖蒲湯 | [ch.kanagawa-museum.jp](<https://ch.kanagawa-museum.jp/monthly_choice/2021_05>) |
| `season-010`、`season-011` | 織姫と彦星 | [nao.ac.jp](<https://www.nao.ac.jp/faq/a0309.html>) |
| `season-012`、`season-013` | 七五三と除夜の鐘 | [jinjahoncho.or.jp](<https://www.jinjahoncho.or.jp/omairi/shichigosan>) ・ [chion-in.or.jp](<https://www.chion-in.or.jp/special/joya>) |
| `season-014`、`season-015` | 伝承のクリスマスとハロウィン | [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000377008&page=ref_view>) ・ [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000247128&page=ref_view>) |
| `mall-001` | ダイソーの均一価格 | [daiso-sangyo.co.jp](<https://www.daiso-sangyo.co.jp/history>) |
| `mall-002`、`mall-003` | コンビニのルーツ | [family.co.jp](<https://www.family.co.jp/company/familymart/corporate_history.html>) ・ [inq.family.co.jp](<https://www.inq.family.co.jp/familymart/QA_Customer/web/knowledge112.html>) |
| `mall-004` | マクドナルドのアーチと価格 | [corporate.mcdonalds.com](<https://corporate.mcdonalds.com/corpmcd/our-stories/article/Packaging-History.html>) ・ [online.ucpress.edu](<https://online.ucpress.edu/jsah/article/45/1/60/57660/The-Origins-of-McDonald-s-Golden-Arches>) ・ [news.mynavi.jp](<https://news.mynavi.jp/article/20100216-macchronicle>) |
| `mall-006` | 店頭の人形 | [note-kfc.kfc.co.jp](<https://note-kfc.kfc.co.jp/n/n4bb1f70a25a7>) |
| `mall-008`、`mall-009` | ドンペンと似鳥家具店 | [qa.ppih.co.jp](<https://qa.ppih.co.jp/faq/show/2441?site_domain=donki>) ・ [nitorihd.co.jp](<https://www.nitorihd.co.jp/about_us/history.html>) |
| `pop-001`、`pop-002` | ＹＯＡＳＯＢＩの曲と原作 | [xtrend.nikkei.com](<https://xtrend.nikkei.com/atcl/contents/18/00581/00056>) ・ [billboard-japan.com](<https://www.billboard-japan.com/special/detail/4552>) |
| `pop-003`、`pop-004` | ドラマの主題歌とジャケット | [tbs.co.jp](<https://www.tbs.co.jp/MIU404_TBS/music>) ・ [tbs.co.jp](<https://www.tbs.co.jp/unnatural2018/music>) |
| `pop-005`、`pop-006` | 恋ダンス | [tbs.co.jp](<https://www.tbs.co.jp/NIGEHAJI_tbs/interview/interview03.html>) ・ [j-wave.co.jp](<https://www.j-wave.co.jp/original/tokyounited/archives/the-hidden-story/2016/12/16-105052.html>) |
| `pop-007`、`pop-008` | Ａｄｏのデビュー前後 | [studio.persol-group.co.jp](<https://studio.persol-group.co.jp/theater/260325-1>) ・ [universal-music.co.jp](<https://www.universal-music.co.jp/ado/news/2020-10-15>) |
| `pop-009` | 映画版の主題歌 | [billboard-japan.com](<https://www.billboard-japan.com/d_news/detail/107042/2>) |
| `pop-010`、`pop-011` | ＤＡＭとＪＯＹＳＯＵＮＤの集計 | [clubdam.com](<https://www.clubdam.com/ranking/2023>) ・ [joysound.com](<https://www.joysound.com/web/s/karaoke/contents/annual_ranking/2024>) |
| `pop-012` | 『君の名は。』の音楽 | [billboard.com](<https://www.billboard.com/music/music-news/radwimps-interview-makoto-shinkai-suzume-1235179677>) |
| `pop-014`、`pop-015` | レコード大賞と主題歌 | [jacompa.or.jp](<https://www.jacompa.or.jp/record/66.php>) ・ [jacompa.or.jp](<https://www.jacompa.or.jp/record/65.php>) ・ [oricon.co.jp](<https://www.oricon.co.jp/news/2362008/full>) |
| `versus-001` | 神社と寺院 | [bunka.go.jp](<https://www.bunka.go.jp/tokei_hakusho_shuppan/hakusho_nenjihokokusho/shukyo_nenkan>) ・ [e-stat.go.jp](<https://www.e-stat.go.jp/stat-search/file-download?fileKind=0&statInfId=000040387905>) |
| `versus-002` | 信号機と美容所 | [mhlw.go.jp](<https://www.mhlw.go.jp/toukei/saikin/hw/eisei_houkoku/24/dl/kekka3.pdf>) ・ [ranking.monomoney-living.com](<https://ranking.monomoney-living.com/traffic-signal-pref>) |
| `versus-003` | 歯科診療所数とコンビニ店舗数 | [mhlw.go.jp](<https://www.mhlw.go.jp/toukei/saikin/hw/iryosd/24/dl/11gaikyou06.pdf>) ・ [jfa-fc.or.jp](<https://www.jfa-fc.or.jp/particle/320.html?o=JP0131/purpose/purpose/>) ・ [english.kyodonews.net](<https://english.kyodonews.net/news/2025/01/6bc36e1a4862-japan-2024-convenience-stores-sales-at-record-high-on-inbound-tourism.html>) |
| `versus-004` | 郵便局と小学校 | [soumu.go.jp](<https://www.soumu.go.jp/johotsusintokei/whitepaper/ja/r07/html/nd21c120.html>) ・ [mext.go.jp](<https://www.mext.go.jp/content/20250515-mxt_chousa01-000042476_01.pdf>) |
| `versus-005`、`versus-006` | 名字の推計人数 | [news.mynavi.jp](<https://news.mynavi.jp/article/20250922-3465591>) ・ [mnk-news.net](<https://mnk-news.net/detail.htm?articleId=46110>) |
| `versus-007`、`versus-008` | 都道府県別の面積 | [gsi.go.jp](<https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/R8_07_sanko.pdf>) |
| `versus-009`、`versus-010` | 卵の消費量 | [kewpie.com](<https://www.kewpie.com/newsrelease/2025/3884>) |
| `versus-012` | 短い国道 | [kkr.mlit.go.jp](<https://www.kkr.mlit.go.jp/hyogo/madoguchi/faq/index.html>) |
| `versus-013` | グラウンドとピッチの寸法 | [toyokawa-fa.jp](<https://www.toyokawa-fa.jp/about/document/JFA/tools_guidelines.pdf>) ・ [tokyo-dome.co.jp](<https://www.tokyo-dome.co.jp/dome/about>) |
| `versus-014` | ボルトとゾウの速度 | [nature.com](<https://www.nature.com/articles/422493a>) ・ [olympics.com](<https://www.olympics.com/ja/athletes/usain-bolt>) |
| `rival-002` | 東海道新幹線の長さとベンチ | [chanto.jp.net](<https://chanto.jp.net/articles/-/79276?display=b>) ・ [nagai-bench.com](<https://nagai-bench.com/>) |
| `rival-003` | キリンと２階建てバス | [busmagazine.bestcarweb.jp](<https://busmagazine.bestcarweb.jp/feature/column/170209>) ・ [britannica.com](<https://www.britannica.com/science/How-Tall-Are-Giraffes>) |
| `rival-005` | 史上最も背の高い人 | [guinnessworldrecords.com](<https://www.guinnessworldrecords.com/world-records/tallest-man-ever>) ・ [jva.or.jp](<https://www.jva.or.jp/for_begginers>) |
| `rival-006`、`rival-007` | タイタニック号と陸上競技 | [bbc.co.uk](<https://www.bbc.co.uk/bitesize/articles/zng8jty>) ・ [olympics.com](<https://www.olympics.com/ja/athletes/usain-bolt>) |
| `arts-001`、`arts-003` | ムンク・ダヴィンチ・ゴッホ | [koara.lib.keio.ac.jp](<https://koara.lib.keio.ac.jp/xoonips/modules/xoonips/download.php/AA11236660-00000026-0161.pdf?file_id=152586>) ・ [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000336113&page=ref_view>) ・ [vam.ac.uk](<https://www.vam.ac.uk/articles/leonardo-da-vincis-notebooks>) ・ [artexhibition.jp](<https://artexhibition.jp/london2020/highlight>) |
| `arts-004`、`arts-005` | 作曲家と作品 | [mozartportal.com](<https://www.mozartportal.com/ja/timeline>) ・ [kotobank.jp](<https://kotobank.jp/word/%E7%AC%AC9%E4%BA%A4%E9%9F%BF%E6%9B%B2-91030>) |
| `schooldays-001`、`schooldays-002`、`schooldays-003` | 黒板消しとリコーダー | [osumi.or.jp](<https://www.osumi.or.jp/sakata/hougen/raful.htm>) ・ [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/reference/show?asc=desc&fi=4_%E9%83%B7%E5%9C%9F%E3%80%80%E8%A8%80%E8%91%89&id=1000364489&lsmp=1&mcmd=25&page=ref_view&rnk=1&st=update>) ・ [member.jp.yamaha.com](<https://member.jp.yamaha.com/topics/myujin/2023/wm-63926>) ・ [yamaha.com](<https://www.yamaha.com/ja/musical_instrument_guide/recorder/play/play002.html>) |
| `hits-001` | 嵐の会見 | [news.ntv.co.jp](<https://news.ntv.co.jp/category/culture/71f829fe968a40a9ab9c6d696c27172f>) |
| `hits-002` | 松田聖子のシングル | [oricon.co.jp](<https://www.oricon.co.jp/news/2388234/full>) |
| `hits-003` | ＳＭＡＰのデビュー | [nikkansports.com](<https://www.nikkansports.com/entertainment/news/1591411.html>) ・ [imidas.jp](<https://imidas.jp/topic/detail/P-00-504-16-08-G221.html>) |
| `hits-004` | 硝子の少年の制作陣 | [elov-label.jp](<https://www.elov-label.jp/s/el/discography/JECN-0154>) ・ [yutopia.or.jp](<http://www.yutopia.or.jp/~oouchi/ty/02produce/1997.html>) |
| `hits-005` | Ｕ．Ｓ．Ａ．の原曲 | [nikkei.com](<https://www.nikkei.com/article/DGXMZO35206680R10C18A9000000>) ・ [moto-neta.com](<https://moto-neta.com/japanese-music/usa-da-pump>) |
| `hits-006` | パプリカの作者と受賞 | [jacompa.or.jp](<https://www.jacompa.or.jp/record>) ・ [nhk.or.jp](<https://www.nhk.or.jp/minna/songs/MIN201808_02>) |
| `hits-007` | 映画での歌い分け | [news.mynavi.jp](<https://news.mynavi.jp/article/20140703-a127>) |
| `hits-008` | 日本のシングル売上記録 | [japaneserecords.org](<https://japaneserecords.org/japanese-records/18592>) ・ [cdjournal.com](<https://www.cdjournal.com/research/-/8405>) |
| `hits-009` | ポルノグラフィティのプロフィール | [sonymusic.co.jp](<http://www.sonymusic.co.jp/porno>) |
| `hits-010` | いきものがかりの由来 | [news.j-wave.co.jp](<https://news.j-wave.co.jp/2019/12/1223-8.html>) |
| `hits-011` | あいみょんの芸名 | [daily.co.jp](<https://www.daily.co.jp/gossip/2024/09/07/0018094808.shtml>) |
| `item-001`、`item-002` | 銭湯の桶 | [kerorin.com](<https://www.kerorin.com/100th>) ・ [nikkei.com](<https://www.nikkei.com/article/DGXMZO80094670V21C14A1000000>) |
| `item-003` | 渦巻き型の由来 | [金鳥](https://www.kincho.co.jp/yayoi) ・ [pref.wakayama.lg.jp](<https://www.pref.wakayama.lg.jp/prefg/000200/nagomi/w60/24/index.html>) ・ [weathernews.jp](<https://weathernews.jp/s/topics/202107/160215/rakuraku_index.html>) |
| `item-004` | しょうゆの容器 | [kikkoman.co.jp](<https://www.kikkoman.co.jp/enjoys/soysaucemuseum/history.html>) |
| `item-005` | ゼムの由来 | [fumihiro1192.com](<https://www.fumihiro1192.com/entry/gem-clips-fine>) |
| `item-006` | クリアファイルの構造 | [totsuya-echo.jp](<https://www.totsuya-echo.jp/blog/category02/a130>) ・ [ppfactory.jp](<https://www.ppfactory.jp/blog/cf_mystery>) |
| `item-007` | ラップの名前 | [faq.asahi-kasei.co.jp](<https://faq.asahi-kasei.co.jp/faq/detail?category=6&id=108&site=6M0LWAV2>) |
| `item-008` | 面ファスナー発明のきっかけ | [morito.co.jp](<https://www.morito.co.jp/magic/about_mg/history.html>) |
| `item-009` | カイロとお菓子のつながり | [jocr.jp](<https://jocr.jp/raditopi/2024/03/11/560702>) |
| `item-010` | ヤクルトのデザイン | [yakult.co.jp](<https://www.yakult.co.jp/news/article.php?num=333>) |
| `item-011` | 銭湯の絵と富士山 | [nikkei.com](<https://www.nikkei.com/article/DGXMZO83345640Y5A210C1000000>) ・ [www2.nhk.or.jp](<https://www2.nhk.or.jp/archives/movies?id=D0004500403_00000>) |
| `item-012` | 自動販売機の歴史 | [jvma.or.jp](<https://www.jvma.or.jp/information/information_5.html>) |
| `item-013` | マクドナルドのドライブスルー | [atlasobscura.com](<https://www.atlasobscura.com/places/worlds-first-mcdonalds-drive-thru>) ・ [britannica.com](<https://www.britannica.com/one-good-fact/how-did-the-us-military-influence-fast-food-drive-throughs>) |
| `item-014` | マヨネーズの容器 | [kobe-np.co.jp](<https://www.kobe-np.co.jp/rentoku/omoshiro/202303/0016174625.shtml>) ・ [kewpie.co.jp](<https://www.kewpie.co.jp/mayonnaise/mayo-story/episode05.html>) |
| `match-001` | 競泳と陸上の記録 | [api.worldaquatics.com](<https://api.worldaquatics.com/fina/records/report?countryId=&eventTypeId=&gender=M&pool=LCM&recordCode=WR&region=>) ・ [worldathletics.org](<https://worldathletics.org/news/report/rio-2016-olympic-games-men-400m-final>) |
| `match-002` | 東京駅の幅と東京タワー | [jreast.co.jp](<https://www.jreast.co.jp/press/2001_2/20020208/data.html>) ・ [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/towerpedia>) |
| `match-003` | 横浜と大阪の超高層ビル | [yokohama-landmark.jp](<https://yokohama-landmark.jp/about>) ・ [n-elekyo.or.jp](<https://www.n-elekyo.or.jp/about/elevatorjournal/pdf/journal_201404_all.pdf>) |
| `match-004` | １９７１年の価格 | [nissin.com](<https://www.nissin.com/jp/company/chronicle>) ・ [gendai.media](<https://gendai.media/articles/-/42795>) |
| `match-005` | パリの凱旋門と東寺の五重塔 | [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000079899&page=ref_view>) ・ [toji.or.jp](<https://toji.or.jp/smp/guide/gojunoto>) |
| `match-006` | シロナガスクジラとパンダ | [kahaku.go.jp](<https://www.kahaku.go.jp/news/nid00001027.html>) ・ [natgeo.nikkeibp.co.jp](<https://natgeo.nikkeibp.co.jp/atcl/news/16/a/021600010>) |
| `match-007` | 仁徳天皇陵と国立競技場 | [city.sakai.lg.jp](<https://www.city.sakai.lg.jp/kanko/hakubutsukan/collection/mozukofungun/kofun.html>) ・ [jpnsport.go.jp](<http://www.jpnsport.go.jp/nationalstadium/about/facility/index.html>) |
| `match-008` | 缶入り飲料 | [asahigroup-holdings.com](<https://www.asahigroup-holdings.com/newsroom/detail/20210308-0301.html>) ・ [japaneserecords.org](<https://japaneserecords.org/japanese-records/6678>) |
| `match-009` | １９５８年の新商品 | [nissin.com](<https://www.nissin.com/jp/about/history/topics/187>) ・ [japaneserecords.org](<https://japaneserecords.org/japanese-records/19406>) |
| `match-010` | 改札と新幹線 | [saiyo.jr-central.co.jp](<https://saiyo.jr-central.co.jp/company/business/shinkansen.html>) ・ [jsme.or.jp](<https://www.jsme.or.jp/kikaiisan/heritage_043_jp.html>) |
| `match-011` | 太陽の塔と東京ドーム | [tokyo-dome.co.jp](<https://www.tokyo-dome.co.jp/dome/about>) ・ [bunka.go.jp](<https://www.bunka.go.jp/kindai/showa100th/10/index.html>) |
| `match-012` | テニスコートの長さ | [kotobank.jp](<http://kotobank.jp/word/%E3%81%A6%E3%81%AB%E3%81%99-3159893>) |
| `match-013` | 卵の向き | [zennoh.or.jp](<https://www.zennoh.or.jp/factbook/egg/pdf/factbook_egg.pdf>) |
| `match-014` | 任天堂のゲーム機 | [nintendo.co.jp](<https://www.nintendo.co.jp/corporate/history/index.html>) ・ [nintendo.co.jp](<https://www.nintendo.co.jp/ds/series/ds/index.html>) ・ [nintendo.co.jp](<http://www.nintendo.co.jp/wii/console/index.html>) |
| `blink-001` | コメダの名前 | [cocotame.jp](<https://cocotame.jp/series/008930>) |
| `blink-002` | まゆげコアラ | [walkerplus.com](<https://www.walkerplus.com/article/1178605>) |
| `blink-003` | プリウスとフィット | [toyota.co.jp](<https://www.toyota.co.jp/jpn/company/history/75years/vehicle_lineage/car/id60012360/index.html>) ・ [global.honda](<https://global.honda/jp/news/2007/4071018-fit.html>) |
| `blink-004` | テレビアニメの初回 | [nippon-animation.co.jp](<https://www.nippon-animation.co.jp/work/1578>) ・ [shinchan-app.jp](<https://www.shinchan-app.jp/about>) |
| `blink-005` | 動物の速さ | [global.canon](<https://global.canon/ja/environment/bird-branch/bird-column/kids3>) ・ [natgeo.nikkeibp.co.jp](<https://natgeo.nikkeibp.co.jp/nng/article/20141218/428824>) |
| `desk-014` | 鉛筆の芯 | [tombow.com](<https://www.tombow.com/sp/kids/pencil/factory.html>) |
| `game-016` | 切り札の英語 | [kotobank.jp](<https://kotobank.jp/word/%E3%81%A8%E3%82%89%E3%82%93%E3%81%B7-1738028>) |
| `game-018` | ポーカーの役の強さ | [worldpokerfederation.org](<https://worldpokerfederation.org/ja/poker/how-to-play-poker/poker-hand-rankings>) |
| `memory-004`、`memory-005` | 将棋の駒の動き | [shogi.or.jp](<https://www.shogi.or.jp/knowledge/shogi/03.php>) |

## スポーツ・旅、食べ物・植物、生き物・自然の確認先

競技のルールや計測位置、製品の仕様、動物の種類など、設問を見直すときに使う資料。複数の数値を比べる問いでは各対象の資料を併記した。動物の体長や重さは代表的な値で、個体差がある。

### スポーツとお出かけ

| ID | 問題文 | 参考資料 |
|---|---|---|
| `ball-002` | サッカーのＰＫ、試合中にパスは？ | [jfa.jp](<http://www.jfa.jp/laws/soccer/2026_27>) ・ [inside.fifa.com](<https://inside.fifa.com/news/belgians-invent-the-two-man-penalty-1644041>) |
| `ball-005` | キックオフ一発で相手ゴールに入ったら？ | [downloads.theifab.com](<https://downloads.theifab.com/downloads/laws-of-the-game-202627-single-pages?l=en>) |
| `ball-009` | サッカーのＰＫ戦、最初は各チーム何本？ | [jfa.jp](<http://www.jfa.jp/laws/soccer/2026_27>) |
| `ball-014` | フットサル、横の線を出た球の戻し方は？ | [jfa.jp](<https://www.jfa.jp/documents/pdf/futsal/law_futsal_202526.pdf>) |
| `ball-017` | ラグビーでトライ、最後に球をどうする？ | [passport.world.rugby](<https://passport.world.rugby/ja/%E7%AB%B6%E6%8A%80%E8%A6%8F%E5%89%87/%E6%9D%A1%E9%A0%85%E3%81%94%E3%81%A8%E3%81%AB%E8%A6%8B%E3%82%8B/8-%E5%BE%97%E7%82%B9>) |
| `ball-018` | ラグビーのＮＺ代表、試合前の踊りは？ | [yomiuri.co.jp](<https://www.yomiuri.co.jp/sports/rugby/2019/201909302038>) ・ [abc.net.au](<https://www.abc.net.au/news/2019-09-01/rugby-world-cup-haka-pacific-war-dances-dwayne-the-rock-johnson/11456828>) |
| `ball-019` | 前後半の合計、一般の試合で長いのは？ | [jfa.jp](<http://www.jfa.jp/laws/soccer/2026_27>) ・ [passport.world.rugby](<https://passport.world.rugby/ja/%E7%AB%B6%E6%8A%80%E8%A6%8F%E5%89%87/%E6%9D%A1%E9%A0%85%E3%81%94%E3%81%A8%E3%81%AB%E8%A6%8B%E3%82%8B/5-%E8%A9%A6%E5%90%88%E6%99%82%E9%96%93>) |
| `ball-022` | プロ野球のボール、赤い縫い目の数は？ | [npb.jp](<https://npb.jp/npb/20150203release.html>) |
| `ball-037` | バスケ、３点ラインを踏んで決めたら？ | [japanbasketball.jp](<https://www.japanbasketball.jp/files/referee/rule/2026rule.pdf>) |
| `ball-039` | バレーの試合、足でレシーブしたら？ | [jva.or.jp](<https://www.jva.or.jp/wp-content/uploads/2026/04/Vb_6nin_WEB-V2.pdf>) |
| `ball-040` | ６人制バレー、ローテーションの向きは？ | [fivb.com](<https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN-v05.pdf>) |
| `ball-044` | 五輪のビーチバレー、何人で１チーム？ | [jva.or.jp](<https://www.jva.or.jp/play_bv>) |
| `ball-047` | 卓球台の真ん中の白い縦線、いつ使う？ | [db.ittf.com](<https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf>) ・ [jtta.or.jp](<https://jtta.or.jp/news/faq/628>) |
| `ball-051` | ボウリングで満点、ストライクは何連続？ | [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) |
| `ball-052` | ボウリングのターキー、ストライク何連続？ | [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) |
| `ball-055` | カーリングのストーン、どんな石？ | [curling.or.jp](<https://www.curling.or.jp/aboutcurling/equipment>) ・ [chuden.co.jp](<https://www.chuden.co.jp/corporate/katsudo/sports/curling/cur_about>) |
| `ball-056` | カーリング、氷をこすると石はどうなる？ | [chuden.co.jp](<https://www.chuden.co.jp/corporate/katsudo/sports/curling/cur_about>) ・ [sapporo-curling.org](<https://www.sapporo-curling.org/about>) |
| `ball-061` | 競走中、足でうっかりハードルを倒すと？ | [jaaf.or.jp](<https://www.jaaf.or.jp/pdf/about/rule/2026/15.pdf>) |
| `ball-064` | 競泳１００ｍ自由形、背泳ぎで泳ぎ切ると？ | [masters-swim.or.jp](<https://www.masters-swim.or.jp/pdf/about/%E7%AB%B6%E6%B3%B3%E7%AB%B6%E6%8A%80%E8%A6%8F%E5%89%87_%E7%AB%B6%E6%8A%80%E5%BD%B9%E5%93%A1%E3%81%AE%E6%89%8B%E5%BC%95_2026.pdf>) |
| `local-017` | 日本の最東端の島。住所はどっち？ | [vill.ogasawara.tokyo.jp](<https://www.vill.ogasawara.tokyo.jp/minamitori_index>) |
| `local-021` | 沖縄の伊良部大橋、どの島から渡る？ | [pref.okinawa.jp](<https://www.pref.okinawa.jp/machizukuri/dorokotsu/1012558/1012560/1012561/1012562.html>) |
| `local-025` | 桜島が九州本土とつながったきっかけは？ | [city.kagoshima.lg.jp](<https://www.city.kagoshima.lg.jp/kikikanri/kazan/taisho_eruption.html>) |
| `local-030` | 野口英世の千円札、逆さ富士が浮かぶ湖は？ | [pref.yamanashi.jp](<https://www.pref.yamanashi.jp/documents/78290/cpmp_maindocument.pdf>) |
| `local-031` | 富士山が登録された世界遺産の種類は？ | [pref.shizuoka.jp](<https://www.pref.shizuoka.jp/kankosports/kanko/mtfuji/1002809/1002802/1020132.html>) |
| `local-032` | 東京発の新幹線、新富士駅で富士山は？ | [travel.jr-central.co.jp](<https://travel.jr-central.co.jp/plan/tokushu/shinkansen/seat>) ・ [recommend.jr-central.co.jp](<https://recommend.jr-central.co.jp/shizuoka-tabi/articles/01>) |
| `local-036` | 新幹線で本州から九州へ、海峡をどう渡る？ | [tabi.jtb.or.jp](<https://tabi.jtb.or.jp/res/350035->) |
| `local-044` | 金閣と銀閣、３階建てなのは？ | [shokoku-ji.jp](<https://www.shokoku-ji.jp/kinkakuji/guide>) ・ [shokoku-ji.jp](<https://www.shokoku-ji.jp/wp-content/themes/shokokuji/assets/img/shokokuji/about/shokokuji_story.pdf>) |
| `local-045` | 名古屋城の金のしゃちほこ、大きいのは？ | [nagoyajo.city.nagoya.jp](<https://www.nagoyajo.city.nagoya.jp/guide/kinshachi>) |
| `local-050` | 東京で先に開業したのは？ | [tokyo-zoo.net](<https://www.tokyo-zoo.net/zoo/ueno/history.html>) ・ [tokyostationcity.com](<http://www.tokyostationcity.com/learning>) |
| `play-001` | わずか１ｃｍ差。規定の高さで上は？ | [downloads.theifab.com](<https://downloads.theifab.com/downloads/laws-of-the-game-2025-26-single-pages?l=en>) ・ [jva.or.jp](<https://www.jva.or.jp/wp-content/uploads/2026/04/Vb_6nin_WEB-V2.pdf>) |
| `play-002` | バスケと野球、６０ｃｍほど長いのは？ | [japanbasketball.jp](<https://www.japanbasketball.jp/files/referee/rule/2026rule.pdf>) ・ [npb.jp](<https://npb.jp/news/detail/20191220_02.html>) |
| `play-003` | ゴールの柱と柱の間、広いのは？ | [downloads.theifab.com](<https://downloads.theifab.com/downloads/laws-of-the-game-2025-26-single-pages?l=en>) ・ [passport.world.rugby](<https://passport.world.rugby/media/jxrnmptk/2026en-laws-of-the-game-compressed.pdf>) |
| `play-004` | 公式球の最大サイズ、大きいのは？ | [theifab.com](<https://theifab.com/laws/latest/the-ball>) ・ [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) |
| `play-005` | サッカーの赤と黄色のカード、ヒントは？ | [theifab.com](<http://www.theifab.com/history/milestones/red-and-yellow-cards>) |
| `play-006` | 定番の白黒サッカーボール、黒い面は？ | [nli-research.co.jp](<https://www.nli-research.co.jp/report/detail/id=58826?site=nli>) |
| `play-007` | Ｗ杯で白黒のボールが登場した狙いは？ | [inside.fifa.com](<https://inside.fifa.com/tournaments/mens/worldcup/1970mexico/news/telstar-story-fifa-world-cup-ball-3073424>) |
| `play-008` | 盗まれたＷ杯のトロフィーを見つけたのは？ | [inside.fifa.com](<https://inside.fifa.com/news/pickles-and-the-stolen-world-cup-2771152>) |
| `play-009` | サッカー、得点後にシャツを脱ぐと？ | [jfa.jp](<http://www.jfa.jp/laws/soccer/2026_27>) ・ [downloads.theifab.com](<https://downloads.theifab.com/downloads/laws-of-the-game-202627-single-pages?l=en>) |
| `play-010` | 「三笘の１ミリ」のパスで決めたのは？ | [jleague.jp](<https://www.jleague.jp/sp/news/article/24008>) ・ [jfa.jp](<https://www.jfa.jp/samuraiblue/worldcup_history/2022>) |
| `play-011` | 男子Ｗ杯で日本初ゴールを決めた選手は？ | [jfa.jp](<http://www.jfa.jp/special/news/00017804>) |
| `play-013` | 地面からの高さ、どちらが上？ | [passport.world.rugby](<https://passport.world.rugby/media/jxrnmptk/2026en-laws-of-the-game-compressed.pdf>) ・ [assets.fiba.basketball](<https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-equipment-v1-0.pdf>) |
| `play-014` | 硬式野球のボールの芯、何を巻いてある？ | [scienceportal.jst.go.jp](<https://scienceportal.jst.go.jp/sciencechannel/b010601090>) |
| `play-015` | 野球のマウンド、本塁よりどれだけ高い？ | [mlb.com](<https://www.mlb.com/glossary/rules/field-dimensions>) |
| `play-016` | 長嶋茂雄の本塁打が幻に。何を忘れた？ | [yomiuri.co.jp](<https://www.yomiuri.co.jp/serial/jidai/20211102-OYT8T50041>) |
| `play-017` | 甲子園の土、黒土を多めに混ぜるのは？ | [koshien.hanshin.co.jp](<https://koshien.hanshin.co.jp/qa/answer06.html>) |
| `play-020` | 東京ドーム、屋根を膨らませているのは？ | [tokyo-dome.co.jp](<https://www.tokyo-dome.co.jp/dome/about>) |
| `play-021` | ２３年ＷＢＣ、大谷が最後に抑えたのは？ | [mlb.com](<https://www.mlb.com/news/shohei-ohtani-strikes-out-mike-trout-world-baseball-classic>) ・ [japan-baseball.jp](<https://www.japan-baseball.jp/jp/news/press/20230322_1.html>) |
| `play-023` | ２００９年ＷＢＣ決勝、日本の相手は？ | [yomiuri.co.jp](<https://www.yomiuri.co.jp/sports/wbc/20221021-OYT8T50036>) ・ [npb.jp](<https://npb.jp/wbc/2009/score_jpn9.html>) |
| `play-024` | 世界初のバスケ、使ったボールは？ | [springfield.edu](<https://springfield.edu/about/birthplace-of-basketball>) |
| `play-026` | 大人の男子が使う球、重いほうは？ | [theifab.com](<https://theifab.com/laws/latest/the-ball>) ・ [assets.fiba.basketball](<https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-equipment-v1-0.pdf>) |
| `play-027` | バレーで１人だけ違う色の服、専門は？ | [jva.or.jp](<https://www.jva.or.jp/wp-content/uploads/2026/04/Vb_6nin_WEB-V2.pdf>) ・ [jva.or.jp](<https://www.jva.or.jp/for_begginers>) |
| `play-028` | バレーのコート、狭いのは？ | [jva.or.jp](<https://www.jva.or.jp/play_bv>) |
| `play-030` | テニスボールが黄色くなったきっかけは？ | [itftennis.com](<https://www.itftennis.com/media/2280/balls-history-of-tennis-balls.pdf>) |
| `play-031` | 昔のウィンブルドン、ボールは何色？ | [itftennis.com](<https://www.itftennis.com/media/2280/balls-history-of-tennis-balls.pdf>) |
| `play-032` | ウィンブルドン、大会が指定する服の色は？ | [content.wimbledon.com](<https://content.wimbledon.com/is/content/AELTC/aeltc/wimbledon/live-site/player/PDFs/Grand_Slam_Rulebook_2026.pdf>) |
| `play-033` | バドミントンのシャトル、天然羽根は何枚？ | [badminton.or.jp](<https://www.badminton.or.jp/asset/pdf/corporate/concerned/referee/baj_rulebook_2026_rules.pdf>) ・ [system.bwfbadminton.com](<https://system.bwfbadminton.com/documents/folder_1_81/Regulations/Laws/Part%20II%20Section%201A%20-%20Laws%20of%20Badminton%20-%20June%202016%20Revised%202.pdf>) |
| `play-034` | 卓球とバドミントン、軽いのは？ | [badminton.or.jp](<https://www.badminton.or.jp/asset/pdf/corporate/concerned/referee/baj_rulebook_2026_rules.pdf>) ・ [db.ittf.com](<https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf>) |
| `play-035` | 中央で測ると１ｍｍ長いのは？ | [badminton.or.jp](<https://www.badminton.or.jp/asset/pdf/corporate/concerned/referee/baj_rulebook_2026_rules.pdf>) ・ [nt-kyo.main.jp](<https://nt-kyo.main.jp/information/2025/2025rulebook.pdf>) |
| `play-036` | 直径が大きいのはどっちの球？ | [db.ittf.com](<https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf>) ・ [jga.or.jp](<http://www.jga.or.jp/image/rules/pdf/equipment_rules_2024_v1_3_jp_clean.pdf>) |
| `play-037` | 卓球の公式戦、白のほかに使える球の色は？ | [db.ittf.com](<https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf>) |
| `play-039` | ゴルフボール、より遠くへ飛ぶのは？ | [bridgestone.co.jp](<https://www.bridgestone.co.jp/blog/2019040801.html>) |
| `play-040` | ゴルフのカップ、普通のＣＤを重ねると？ | [honda.co.jp](<https://www.honda.co.jp/golf/column/20110131>) |
| `play-043` | カーリング、石を投げるときの靴底は？ | [curling.or.jp](<https://www.curling.or.jp/aboutcurling/equipment>) |
| `play-044` | カーリングの氷、表面をよく見ると？ | [chuden.co.jp](<https://www.chuden.co.jp/corporate/katsudo/sports/curling/cur_about>) ・ [sapporo-curling.org](<https://www.sapporo-curling.org/about>) |
| `play-045` | プールと氷、競技場の縦が長いのは？ | [sapporo-curling.org](<https://www.sapporo-curling.org/about>) ・ [worldaquatics.com](<https://www.worldaquatics.com/news/1979540/facilities-rules>) |
| `play-046` | 重たいのは石とボール、どっち？ | [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) ・ [sapporo-curling.org](<https://www.sapporo-curling.org/about>) |
| `play-047` | 大相撲の本場所、１日にまく塩は？ | [sumo.or.jp](<https://www.sumo.or.jp/Entertainment/quiz/1045>) |
| `play-048` | 大相撲の土俵の真ん中に埋めるものは？ | [sumo.or.jp](<https://www.sumo.or.jp/IrohaKyokaiInformation/detail?id=751>) |
| `play-049` | 関取が本場所で締めるまわしの生地は？ | [sumo.or.jp](<https://www.sumo.or.jp/IrohaKnowledge/glossary_rikishi_shimekomi>) |
| `play-052` | 競泳の個人メドレー、最初の泳ぎは？ | [aquatics.or.jp](<https://aquatics.or.jp/swim>) |
| `play-053` | トライアスロン、泳いだ次は？ | [joc.or.jp](<https://joc.or.jp/sports/triathlon>) ・ [triathlon.org](<https://triathlon.org/agegroup>) |
| `play-054` | プールの上の三角旗、特に助かる泳ぎは？ | [resources.fina.org](<https://resources.fina.org/fina/document/2026/11/26/a63658dd-6078-4ef8-ab2a-2da081347f6b/_2026-11-26_World-Aquatics_CR.pdf>) |
| `play-055` | バタフライはどの泳ぎから生まれた？ | [olympics.com](<https://www.olympics.com/ja/news/%E7%AB%B6%E6%B3%B3-%E6%B0%B4%E6%B3%B3-%E3%81%AE%E8%B5%B7%E6%BA%90%E3%81%A8%E6%AD%B4%E5%8F%B2-%E3%82%AA%E3%83%AA%E3%83%B3%E3%83%92%E3%83%83%E3%82%AF%E7%AB%B6%E6%8A%80%E3%81%AE%E8%B5%B7%E6%BA%90?uxreference=seealso>) |
| `play-056` | 北島康介の「チョー気持ちいい」は何泳ぎ？ | [joc.or.jp](<https://www.joc.or.jp/news/001163.html>) |
| `play-057` | 日本男子１００ｍ、最初の９秒台は？ | [jaaf.or.jp](<https://www.jaaf.or.jp/news/article/10895>) |
| `play-058` | ボルトがベルリンで出した１００ｍ記録は？ | [worldathletics.org](<https://worldathletics.org/download/downloadnsa?filename=31514203-6724-455e-906c-ef931384c656.pdf&urlslug=biomechanical-analysis-of-the-sprint-and-hurd>) |
| `play-060` | 箱根駅伝、距離が長いのは？ | [hakone-ekiden.jp](<https://www.hakone-ekiden.jp/about>) |
| `play-061` | 高橋尚子が五輪でスパート前に投げたのは？ | [joc.or.jp](<https://www.joc.or.jp/games/asia/2014/stats/history0202.html>) |
| `play-063` | 昔のスキージャンプ、両腕をどうした？ | [olympics.com](<https://www.olympics.com/ja/news/ski-jumping-technique-suit-evolution-in-pictures>) |
| `play-064` | 長野五輪の団体ジャンプ、日本の大トリは？ | [joc.or.jp](<https://www.joc.or.jp/games/olympic/nagano/toretate/0217.html>) |
| `play-065` | 長野五輪のマスコット、何の仲間？ | [olympics.com](<https://www.olympics.com/ja/olympic-games/nagano-1998/mascot>) ・ [joc.or.jp](<https://www.joc.or.jp/games/olympic/nagano/snowlets.html>) |
| `play-066` | 夏の五輪、初めての公式マスコットは？ | [olympics.com](<https://www.olympics.com/en/olympic-games/munich-1972/mascot>) |
| `play-068` | 東京２０２０のメダル作りに集めた物は？ | [olympics.com](<https://olympics.com/en/olympic-games/tokyo-2020/medal-design>) |
| `play-069` | パリ２０２４のメダル、どの名所の鉄？ | [olympics.com](<https://www.olympics.com/ioc/news/paris-2024-olympic-paralympic-medals-reveal-eiffel-tower>) |
| `play-071` | 東京２０２０の選手村、ベッドの枠は？ | [gov-online.go.jp](<https://www.gov-online.go.jp/eng/publicity/book/hlj/html/202003/202003_05_jp.html>) |
| `play-072` | 東京五輪、１３歳の西矢椛が金。競技は？ | [joc.or.jp](<https://www.joc.or.jp/news/013650.html>) |
| `play-073` | 五輪マーク、上の段の真ん中は何色？ | [olympics.com](<https://olympics.com/ioc/news/in-1913-pierre-de-coubertin-designed-one-of-the-world-s-most-famous-symbols>) |
| `play-074` | 五輪の聖火、ギリシャで何を集めて点火？ | [stillmed.olympics.com](<https://stillmed.olympics.com/media/Document%20Library/OlympicOrg/Documents/Document-Set-Teachers-The-Main-Olympic-Topics/The-Olympic-Flame-and-Torch-Relay.pdf>) |
| `play-075` | 東京２０２０の聖火、飛行機の中では？ | [olympics.com](<https://olympics.com/tokyo-2020/en/torch/news/olympic-torch-relay-in-iwate-flame-visits-area-devastated-by-2011-disaster>) |
| `play-078` | フィギュアスケート、五輪デビューは？ | [olympics.com](<https://www.olympics.com/ioc/news/figure-skating>) |
| `play-079` | 硬式野球の球の糸、ほどくとどのくらい？ | [encyclopedia.com](<https://www.encyclopedia.com/manufacturing/news-wires-white-papers-and-books/baseball>) ・ [batdigest.com](<https://batdigest.com/one-shot/inside-a-baseball>) ・ [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/towerpedia>) |
| `play-080` | 大谷翔平、プロ初出場で守ったのは？ | [baseballking.jp](<https://baseballking.jp/ns/406761>) ・ [nikkei.com](<https://www.nikkei.com/article/DGXNSSXKF1026_Z20C13A3000000>) |
| `play-082` | 走り高跳びとサッカー、高いのは？ | [jfa.jp](<http://www.jfa.jp/laws/soccer/2026_27>) ・ [worldathletics.org](<https://worldathletics.org/disciplines/jumps/high-jump>) |
| `play-083` | ボルトの９秒５８、１００ｍを何歩で？ | [worldathletics.org](<https://worldathletics.org/download/downloadnsa?filename=31514203-6724-455e-906c-ef931384c656.pdf&urlslug=biomechanical-analysis-of-the-sprint-and-hurd>) ・ [japan.hani.co.kr](<https://japan.hani.co.kr/arti/culture/2808.html>) |
| `play-084` | 時速５００ｋｍを超えた記録があるのは？ | [guinnessworldrecords.com](<https://www.guinnessworldrecords.com/world-records/92507-fastest-badminton-hit-male>) ・ [guinnessworldrecords.com](<https://www.guinnessworldrecords.com/world-records/fastest-serve-of-a-tennis-ball-(male)>) |
| `play-085` | ボウリングの指を入れる穴、最大いくつ？ | [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) |
| `play-087` | スケート場の車、仕上げに氷にまくのは？ | [hamaspo.com](<https://www.hamaspo.com/monthly/20201225>) ・ [news.ntv.co.jp](<https://news.ntv.co.jp/n/fbc/category/society/fb0b3ecf86252740879d1193b905090a31>) |
| `play-088` | １９６４年の「東洋の魔女」、競技は？ | [joc.or.jp](<https://www.joc.or.jp/past_games/tokyo1964/tokyo40/20041021_tokyo.html>) ・ [joc.or.jp](<https://www.joc.or.jp/past_games/tokyo1964/tokyo40/2004102102_tokyo.html>) |
| `ride-002` | 新幹線「のぞみ」が走り始めたのは？ | [company.jr-central.co.jp](<https://company.jr-central.co.jp/company/business-history>) ・ [museum.jr-central.co.jp](<https://museum.jr-central.co.jp/_pdf/120313.pdf>) |
| `ride-003` | 新幹線５００系の鼻、参考にした動物は？ | [japanfs.org](<https://www.japanfs.org/ja/projects/biomimicry/biomimicry_id033307.html>) ・ [japanfs.org](<https://www.japanfs.org/ja/projects/biomimicry/biomimicry_id033299.html>) |
| `ride-004` | 東海道新幹線、線路の雪に水をまく狙いは？ | [jr-central.co.jp](<https://jr-central.co.jp/news/release/_pdf/000040869.pdf>) |
| `ride-005` | ドクターイエローが走りながら調べるのは？ | [jr-central.co.jp](<https://jr-central.co.jp/news/release/_pdf/000043624.pdf>) ・ [company.jr-central.co.jp](<https://company.jr-central.co.jp/ir/annualreport/_pdf/annualreport2025-17.pdf>) |
| `ride-006` | 全長５３ｋｍを超えるのは？ | [jrtt.go.jp](<https://www.jrtt.go.jp/construction/outline/seikan-tunnel.html>) ・ [worldathletics.org](<https://www.worldathletics.org/en/disciplines/road-running/marathon>) |
| `ride-007` | 開業当時の「横浜駅」、今の何駅の場所？ | [city.minato.tokyo.jp](<https://www.city.minato.tokyo.jp/kouhou/kuse/koho/columu/tetsudo>) ・ [archives.go.jp](<https://www.archives.go.jp/learning/archive_collection_3/collection_5>) |
| `ride-009` | 東京駅のドーム、十二支は何種類いる？ | [takeo-kk.net](<https://www.takeo-kk.net/sightseeing/001373.php>) ・ [tokyostationcity.com](<http://www.tokyostationcity.com/learning/station_building>) |
| `ride-010` | 日本初の地下鉄で浅草と結ばれた駅は？ | [tokyometro.jp](<https://www.tokyometro.jp/corporate/csr/report/pdf/env2015_06.pdf>) |
| `ride-011` | 日本初の地下鉄、改札機に入れたのは？ | [tokyometro.jp](<https://www.tokyometro.jp/corporate/csr/report/pdf/env2015_06.pdf>) |
| `ride-012` | 地下鉄銀座線の渋谷駅、ホームは？ | [tokyometro.jp](<https://www.tokyometro.jp/safety/customer/service/pdf/ginza_line_panph_2015.pdf>) |
| `ride-013` | 群馬の「モグラ駅」、ホームへ下る階段は？ | [gunma-kanko.jp](<https://gunma-kanko.jp/features/334>) ・ [gunma-kanko.jp](<https://gunma-kanko.jp/spots/128>) |
| `ride-014` | 和歌山の貴志駅、名物駅長たまの正体は？ | [wakayama-dentetsu.co.jp](<https://wakayama-dentetsu.co.jp/cat-stationmaster>) |
| `ride-016` | 日本初の鉄道、高輪付近で走ったのは？ | [city.minato.tokyo.jp](<https://www.city.minato.tokyo.jp/kouhou/kuse/koho/columu/tetsudo>) |
| `ride-018` | 高田馬場駅の発車メロディーで有名なのは？ | [shopping.jreast.co.jp](<https://shopping.jreast.co.jp/products/detail/s380/s380-007>) |
| `ride-019` | 観光列車「指宿のたまて箱」、扉が開くと？ | [jrkyushu.co.jp](<https://www.jrkyushu.co.jp/train/kagonmarvelous/train/index.php>) |
| `ride-020` | 渋谷のハチ公、初代の像ができたのは？ | [lib.city.shibuya.tokyo.jp](<https://www.lib.city.shibuya.tokyo.jp/shibuya/about-shibuya/hachiko>) ・ [files.city.shibuya.tokyo.jp](<https://files.city.shibuya.tokyo.jp/assets/12995aba8b194961be709ba879857f70/741eefa56da14f8c8a4161222040e721/231101_SE_web_bara_1025.pdf>) |
| `ride-021` | 二階建ての瀬戸大橋、上を通るのは？ | [jb-honshi.co.jp](<https://www.jb-honshi.co.jp/seto-ohashi/topics?p=5536>) |
| `ride-022` | 旅客機の操縦席、普通は機長がどちら？ | [atpflightschool.com](<https://atpflightschool.com/become-a-pilot/airline-career/airline-captain-first-officer-explained.html>) ・ [simpleflying.com](<https://simpleflying.com/captain-first-officer-difference>) |
| `ride-023` | 旅客機、離陸に有利な風は？ | [faa.gov](<https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/07_afh_ch6.pdf>) |
| `ride-024` | 旅客機が搭乗口から下がるとき、普通は？ | [jgsgroup.co.jp](<https://www.jgsgroup.co.jp/business-works02>) |
| `ride-025` | 飛行機のブラックボックス、実物の色は？ | [atsb.gov.au](<https://www.atsb.gov.au/media/news-items/2014/black-box-flight-recorders>) |
| `ride-026` | 旅客機の窓、角が丸い大きな理由は？ | [howthingsfly.si.edu](<https://howthingsfly.si.edu/ask-an-explainer/why-are-pressurized-windows-rounded-corners>) |
| `ride-027` | 飛行機のトイレの「ゴーッ」、何の力？ | [howthingsfly.si.edu](<https://howthingsfly.si.edu/ask-an-explainer/how-do-toilets-work-airplane>) |
| `ride-029` | 大型旅客機のタイヤ、主に入れる気体は？ | [law.cornell.edu](<https://www.law.cornell.edu/cfr/text/14/25.733>) ・ [drs.faa.gov](<https://drs.faa.gov/browse/excelExternalWindow/55850E6389EFBA3C8625695B006723A3.0001?modalOpened=true%3FmodalOpened%3Dtrue>) |
| `ride-030` | 飛行機雲の白い筋、正体は？ | [isee.nagoya-u.ac.jp](<https://www.isee.nagoya-u.ac.jp/50naze/meteorology/5.html>) |
| `ride-031` | 総２階建て機Ａ３８０、長いのは？ | [tsubasa.ana.co.jp](<https://tsubasa.ana.co.jp/ana-report/ryugi/ryugi_2024-08>) ・ [airbus.com](<http://www.airbus.com/sites/default/files/2022-01/EN-Airbus-A380-Facts-and-Figures-January-2022.pdf>) |
| `ride-032` | 滑走路の端にある大きな数字、何の印？ | [faa.gov](<https://www.faa.gov/air_traffic/publications/media/AIM_Basic_dtd_12-24-26_Final.pdf>) |
| `ride-033` | 夜の飛行機、左の翼の先で光るのは？ | [faa.gov](<https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/12_afh_ch11.pdf>) ・ [faa.gov](<https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/20_afh_glossary.pdf>) |
| `ride-034` | 荷物のタグに「ＨＮＤ」、行き先は？ | [jal.co.jp](<https://www.jal.co.jp/jalcargo/inter/search/code.html>) |
| `ride-035` | 関西空港の建物、地盤が傾いたらどうする？ | [kansai-airport.or.jp](<https://www.kansai-airport.or.jp/sdgs/2>) |
| `ride-036` | 東京とホノルル、飛行時間が長いのは？ | [allhawaii.jp](<https://www.allhawaii.jp/travelinfo/faq>) |
| `ride-037` | 車の燃料計、給油機の横の三角は何の印？ | [toyota.jp](<https://toyota.jp/faq/show/5192.html>) |
| `ride-038` | 本土復帰直後の沖縄で車が走ったのは？ | [archives.pref.okinawa.jp](<https://www.archives.pref.okinawa.jp/news/that_day/4780>) ・ [archives.pref.okinawa.jp](<https://www.archives.pref.okinawa.jp/event_information/past_exhibitions/934>) |
| `ride-039` | 消防車の赤、決まりに書かれた色名は？ | [city.higashihiroshima.lg.jp](<https://www.city.higashihiroshima.lg.jp/soshiki/shobo/1/3/3625.html>) ・ [city.yachiyo.lg.jp](<https://www.city.yachiyo.lg.jp/site/yachiyo-fire-dept/5017.html>) |
| `ride-040` | 宅配の軽バンの黒ナンバー、文字の色は？ | [wwwtb.mlit.go.jp](<https://wwwtb.mlit.go.jp/tohoku/at/number.htm>) |
| `ride-041` | 高速道路、行き先を示す看板の地色は？ | [jaf.or.jp](<https://jaf.or.jp/common/kuruma-qa/category-drive/subcategory-sign/faq-c016>) |
| `ride-042` | 日本の赤い「止まれ」の標識、形は？ | [hrr.mlit.go.jp](<https://www.hrr.mlit.go.jp/road/hyosiki/qa.html>) |
| `ride-044` | 雪国で縦型の信号機が多いのはなぜ？ | [police.pref.hokkaido.lg.jp](<https://www.police.pref.hokkaido.lg.jp/kids/kansei.html>) ・ [city.tokamachi.lg.jp](<https://www.city.tokamachi.lg.jp/yukiguni/yukiguninokurashi/kotsunokufu/1454496071048.html>) |
| `ride-045` | 日本の青信号、最初の法令での呼び名は？ | [police.pref.osaka.lg.jp](<https://www.police.pref.osaka.lg.jp/sodan/faq/kotsu/hyoshiki/3196.html>) |
| `ride-046` | 車のハイビーム、メーターに光るのは何色？ | [jaf.or.jp](<https://jaf.or.jp/common/kuruma-qa/category-trouble/subcategory-accident/faq187>) |
| `ride-047` | トヨタのマーク、楕円を何個組み合わせた？ | [global.toyota](<https://global.toyota/jp/mobility/toyota-brand/features/emblem>) |
| `ride-048` | トヨダをトヨタにした理由の一つは？ | [toyota.co.jp](<https://www.toyota.co.jp/jpn/company/history/75years/data/automotive_business/products_technology/vehicle_lineage_chart/trademarks_and_emblems/index.html>) |
| `ride-049` | スバルの車のマーク、星はいくつ？ | [subaru.co.jp](<https://www.subaru.co.jp/news/archives/01_4_6/01_05_22_5.htm>) |
| `ride-050` | ３点式シートベルトの特許、ボルボは？ | [volvocars.com](<https://www.volvocars.com/jp/our-heritage>) |
| `ride-051` | タクシー、名前の由来は？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%9F%E3%81%8F%E3%81%97%E3%83%BC-3157999>) |
| `ride-056` | 徳島発のバス、１５秒で変身するのは？ | [pref.tokushima.lg.jp](<https://www.pref.tokushima.lg.jp/ippannokata/kyoiku/kanko/7203950>) ・ [asatetu.com](<https://asatetu.com/dmv/wp-content/uploads/2021/11/DMVpamphlet-2.pdf>) |
| `ride-058` | １８１７年の木の自転車、進み方は？ | [bikemuse.jp](<https://www.bikemuse.jp/event/classic>) |
| `ride-060` | 赤い船底塗料、何を防ぐため？ | [jcda.or.jp](<https://www.jcda.or.jp/publication/magazine/images/doshi182/d182_03.pdf>) ・ [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000240685&page=ref_view>) |
| `ride-061` | 横浜の氷川丸で旅した喜劇俳優は？ | [hikawamaru.nyk.com](<https://hikawamaru.nyk.com/history.html>) |
| `ride-062` | タイタニックの煙突、石炭の煙を出すのは？ | [titanicconnections.com](<https://titanicconnections.com/titanic-tours-the-funnels>) ・ [shipsarchive.com](<https://shipsarchive.com/2026/10/11/rms-titanic>) |
| `ride-063` | ライト兄弟の初飛行より長いのは？ | [airbus.com](<http://www.airbus.com/sites/default/files/2022-01/EN-Airbus-A380-Facts-and-Figures-January-2022.pdf>) ・ [nps.gov](<https://www.nps.gov/articles/wrightflyer.htm>) ・ [itftennis.com](<https://www.itftennis.com/en/about-us/organisation/tennis-glossary?sck=direto>) |
| `ride-064` | 青森の国道３３９号、歩くしかない区間は？ | [aomori-tourism.com](<https://aomori-tourism.com/photos/detail_61.html>) |
| `ride-065` | 西表島の道路の下にある細いトンネルは？ | [kyushu.env.go.jp](<http://kyushu.env.go.jp/okinawa/press_00055.html>) |
| `tech-001` | 東海道線と東海道新幹線、線路幅は？ | [westjr.co.jp](<https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_16.pdf>) ・ [japanknowledge.com](<https://japanknowledge.com/contents/nipponica/sample_koumoku.html?entryid=81>) |
| `tech-003` | 東海道新幹線、普通車の窓側の席は？ | [travel.jr-central.co.jp](<https://travel.jr-central.co.jp/plan/tokushu/shinkansen/seat>) |
| `tech-007` | 銀座線の電車、電気をもらうのは？ | [tokyometro.jp](<https://www.tokyometro.jp/corporate/newsletter/metroNews20200601_l78.pdf>) |
| `tech-009` | 蒸気機関車「ＳＬ」のＳ、何の略？ | [kotobank.jp](<http://kotobank.jp/word/%E8%92%B8%E6%B0%97%E6%A9%9F%E9%96%A2%E8%BB%8A-78986>) |
| `tech-011` | 点字ブロック、立ち止まる目印は？ | [gov-online.go.jp](<https://www.gov-online.go.jp/article/201211/entry-10791.html>) |
| `tech-015` | パトカーの白と黒、ドアの下半分は？ | [keishicho.metro.tokyo.lg.jp](<https://www.keishicho.metro.tokyo.lg.jp/about_mpd/shokai/pipo/webpb/koban_qa.html>) ・ [police.pref.osaka.lg.jp](<https://www.police.pref.osaka.lg.jp/sogo/oshirase/koho/kidscorner/guidance/question/norimono/2532.html>) |
| `time-002` | 日本初の鉄道、横浜と結んだ東京の駅は？ | [city.minato.tokyo.jp](<https://www.city.minato.tokyo.jp/kouhou/kuse/koho/columu/tetsudo>) |
| `time-004` | 東京駅と大阪駅、先に開業したのは？ | [westjr.co.jp](<https://www.westjr.co.jp/company/info/issue/bsignal/05_vol_101/history.html>) ・ [tokyostationcity.com](<http://www.tokyostationcity.com/learning>) |
| `time-017` | １９６４年１０月、始まったのが先なのは？ | [archives.go.jp](<https://www.archives.go.jp/ayumi/kobetsu/s39_1964_03.html>) ・ [joc.or.jp](<https://www.joc.or.jp/past_games/tokyo1964/story/vol01_01.html>) |
| `time-022` | 「甲子園」の「甲子」は何から取った？ | [koshien.hanshin.co.jp](<https://koshien.hanshin.co.jp/history/trivia.html>) |
| `time-023` | 先に始まったのはどっち？ | [koshien.hanshin.co.jp](<https://koshien.hanshin.co.jp/history/trivia.html>) ・ [jhbf.or.jp](<https://www.jhbf.or.jp/sensyuken/history>) |
| `tour-001` | 東京タワーの塗装、白と何色？ | [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/towerpedia>) |
| `tour-002` | 東京タワーのてっぺんで見つかったのは？ | [nikkei.com](<https://www.nikkei.com/article/DGXNASDG2200V_S2A221C1000000>) ・ [nikkei.com](<https://www.nikkei.com/article/DGXNASDG04027_U2A800C1CC1000>) |
| `tour-003` | 東京タワーの定番ライト、白く光るのは？ | [tokyotower.co.jp](<https://www.tokyotower.co.jp/lightup>) |
| `tour-004` | スカイツリー、東京タワーを超す展望台は？ | [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/towerpedia>) ・ [tokyo-skytree.jp](<https://www.tokyo-skytree.jp/about/outline>) |
| `tour-005` | ６３４ｍのスカイツリー、由来は？ | [tokyo-skytree.jp](<https://www.tokyo-skytree.jp/about/spec>) |
| `tour-006` | スカイツリーの足元、上から見た形は？ | [tokyo-skytree.jp](<https://www.tokyo-skytree.jp/about/design>) |
| `tour-009` | 上野に初めて来たパンダ、ランランと誰？ | [tokyo-zoo.net](<https://www.tokyo-zoo.net/ueno/panda/history/index.html>) |
| `tour-010` | 浅草の雷門、大提灯の底に彫られたのは？ | [senso-ji.jp](<https://www.senso-ji.jp/guide/guide01.html>) |
| `tour-011` | 浅草の雷門、雷神と並んで門を守るのは？ | [senso-ji.jp](<https://www.senso-ji.jp/guide/guide01.html>) |
| `tour-012` | 浅草の雷門とバスケ、高さはどっちが上？ | [senso-ji.jp](<https://www.senso-ji.jp/guide/guide01.html>) ・ [assets.fiba.basketball](<https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-equipment-v1-0.pdf>) |
| `tour-013` | 夏の富士山頂、実際に開くのはどっち？ | [fujisan-climb.jp](<https://fujisan-climb.jp/trails/course1.html>) |
| `tour-014` | 姫路城の大天守、外から５重。地上何階？ | [city.himeji.lg.jp](<https://www.city.himeji.lg.jp/castle/0000007738.html>) |
| `tour-015` | 金閣寺、屋根の上で輝く鳥は？ | [shokoku-ji.jp](<https://www.shokoku-ji.jp/kinkakuji/guide>) |
| `tour-016` | 清水の舞台、柱を組むのに使った釘は？ | [kiyomizudera.or.jp](<https://www.kiyomizudera.or.jp/history.php>) ・ [kiyomizudera.or.jp](<https://www.kiyomizudera.or.jp/read/%E6%B8%85%E6%B0%B4%E5%AF%BA%E3%81%AE%E8%88%9E%E5%8F%B0%E8%A3%8F>) |
| `tour-017` | 清水の舞台と鎌倉の大仏、高いのは？ | [kiyomizudera.or.jp](<https://www.kiyomizudera.or.jp/history.php>) ・ [kotoku-in.jp](<http://www.kotoku-in.jp/characteristic.html>) |
| `tour-018` | 奈良と鎌倉、座った大仏が大きいのは？ | [kotoku-in.jp](<http://www.kotoku-in.jp/characteristic.html>) ・ [narashikanko.or.jp](<https://narashikanko.or.jp/feature/daibutsu>) |
| `tour-019` | 奈良の大仏、横幅が１ｍを超えるのは？ | [narashikanko.or.jp](<https://narashikanko.or.jp/feature/daibutsu>) |
| `tour-020` | 伏見稲荷に鳥居がずらりと並ぶ理由は？ | [inari.jp](<https://inari.jp/about/faq>) |
| `tour-021` | １９７０年万博、太陽の塔の第４の顔は？ | [expo70-park.jp](<https://www.expo70-park.jp/cause/expo/tower-of-sun>) ・ [expo70-park.jp](<https://www.expo70-park.jp/sys/wp-content/uploads/fd22cb901980078e07b21a5032b76a0d1.pdf>) |
| `tour-022` | ビリケンさん、ご利益を願ってなでる所は？ | [osaka-info.jp](<https://osaka-info.jp/experience/ja/osaka/spot/332>) |
| `tour-023` | 美ら海水族館、巨大水槽の窓の厚さは？ | [churaumi.okinawa](<https://churaumi.okinawa/blog/1503542931>) |
| `tour-024` | 自由の女神、高さが上なのは？ | [nps.gov](<https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm>) |
| `tour-025` | 自由の女神の骨組み、誰が設計に参加？ | [nps.gov](<https://www.nps.gov/stli/learn/historyculture/alexandre-gustave-eiffel.htm>) ・ [nps.gov](<http://www.nps.gov/stli/learn/historyculture/liberty-island-a-chronology.htm>) |
| `tour-026` | タイムズスクエア、名前のもとは？ | [timessquarenyc.org](<https://www.timessquarenyc.org/times-square-alliance/history>) |
| `tour-027` | ＮＹの年越し、カウントダウンで球は？ | [timessquarenyc.org](<https://www.timessquarenyc.org/nye/nye-live>) |
| `tour-028` | サンフランシスコの金門橋、何色？ | [goldengate.org](<https://www.goldengate.org/faq>) |
| `tour-029` | エッフェル塔に刻まれた７２人の名前は？ | [toureiffel.paris](<https://www.toureiffel.paris/en/news/130-years/whose-are-72-names-inscribed-eiffel-tower-and-why-are-they-there>) |
| `tour-030` | エッフェル塔の頂上の私室、あったのは？ | [toureiffel.paris](<https://www.toureiffel.paris/en/news/130-years/did-gustave-eiffel-live-tower>) |
| `tour-031` | パリのルーブル美術館、最初は何だった？ | [presse.louvre.fr](<https://presse.louvre.fr/le-musee-du-louvre-en-bref-1063000220316?lang=en>) |
| `tour-032` | 英国の大時計、時刻の微調整に使うのは？ | [parliament.uk](<https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures>) ・ [parliament.uk](<https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/great-clock-facts>) |
| `tour-033` | ビッグベン、おもり込みで重い時計の針は？ | [parliament.uk](<https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/great-clock-facts>) |
| `tour-034` | 横幅が大きいのはどっち？ | [parliament.uk](<https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/great-clock-facts>) ・ [jfa.jp](<http://www.jfa.jp/laws/soccer/2026_27>) |
| `tour-035` | ロンドン塔、王国を守る伝説の鳥は？ | [hrp.org.uk](<https://www.hrp.org.uk/media/1171/tolhistory_v1.pdf>) |
| `tour-037` | ロンドン名物のタクシー、難関試験は？ | [tfl.gov.uk](<https://tfl.gov.uk/info-for/taxis-and-private-hire/licensing/learn-the-knowledge-of-london>) |
| `tour-038` | サグラダ・ファミリアの柱のモデルは？ | [sagradafamilia.org](<https://sagradafamilia.org/documents/20142/1693659/SF_Booklet_09_20260227_digital_AF.pdf/96d648e4-1172-58bd-fa7b-886ebb516b36>) |
| `tour-039` | ピサの斜塔、いつから傾いていた？ | [britannica.com](<https://www.britannica.com/topic/Leaning-Tower-of-Pisa>) ・ [opapisa.it](<https://www.opapisa.it/square-of-miracles/tower>) |
| `tour-040` | ベネチアのゴンドラ、上から見ると？ | [visit.venice.it](<https://visit.venice.it/things-to-do/venice-gondola-history>) ・ [britannica.com](<https://www.britannica.com/technology/gondola-boat>) |
| `tour-041` | ローマのトレビの泉にコイン１枚、願いは？ | [turismoroma.it](<https://www.turismoroma.it/en/places/trevi-fountain>) |
| `tour-042` | 古代のコロッセオ、客席を覆ったのは？ | [turismoroma.it](<https://www.turismoroma.it/en/places/flavian-amphitheatre-colosseum>) |
| `tour-043` | 古代パルテノン神殿の彫刻、もとの姿は？ | [britishmuseum.org](<https://www.britishmuseum.org/blog/paint-and-parthenon-conservation-ancient-greek-sculpture>) |
| `tour-044` | 初のさっぽろ雪まつり、雪像を作ったのは？ | [snowfes.com](<https://www.snowfes.com/about/history>) |
| `tour-045` | 札幌時計台の時計、今も動かす力は？ | [sapporoshi-tokeidai.jp](<https://sapporoshi-tokeidai.jp/blog?p=22614>) |
| `tour-046` | 川崎の５段エスカレーター、高低差は？ | [guinnessworldrecords.com](<https://www.guinnessworldrecords.com/world-records/69201-shortest-escalators>) ・ [city.kawasaki.jp](<https://www.city.kawasaki.jp/kawasaki/page/0000074614.html>) |
| `tour-047` | 京都タワーの白い姿、デザインのもとは？ | [kyoto-tower.jp](<https://www.kyoto-tower.jp/img/common/pamphlet_jp.pdf>) |
| `tour-048` | １９７０年の大阪万博「夢の電話」とは？ | [expo70-park.jp](<https://www.expo70-park.jp/cause/expo/telecommunication>) |
| `tour-049` | 鳥取砂丘、景色を守るためにするのは？ | [pref.tottori.lg.jp](<https://www.pref.tottori.lg.jp/secure/310571/sakyu%20use%20guideline%201.pdf>) ・ [pref.tottori.lg.jp](<https://www.pref.tottori.lg.jp/secure/765655/tanken_map_2018_10.pdf>) |
| `tour-050` | 厳島神社の大鳥居、上の横木の中には？ | [miyajima.or.jp](<https://www.miyajima.or.jp/sightseeing/ss_ootorii.html>) |
| `tour-052` | 別府の鬼山地獄、温泉の熱で育てるのは？ | [beppu-jigoku.com](<https://www.beppu-jigoku.com/oniyama>) |
| `tour-053` | 鹿児島市が配る専用の袋、何を入れる？ | [city.kagoshima.lg.jp](<https://www.city.kagoshima.lg.jp/soumu/shichoshitu/kokusai/ja/garbage/ash.html>) ・ [city.kagoshima.lg.jp](<https://www.city.kagoshima.lg.jp/kikakuzaisei/kikaku/seisaku-k/kagotips/plain/kurashi/kokuhaibukuro.html>) |
| `tour-054` | 海にかかる橋、どちらが長い？ | [pref.okinawa.jp](<https://www.pref.okinawa.jp/machizukuri/dorokotsu/1012558/1012560/1012561/1012562.html>) ・ [jb-honshi.co.jp](<https://www.jb-honshi.co.jp/bridgeworld/bridge.html>) |
| `tour-055` | 東京タワーの展望台と古代遺跡、高いのは？ | [britannica.com](<https://www.britannica.com/place/Great-Pyramid-of-Giza>) ・ [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/open_air_stair>) |
| `tour-056` | スフィンクス、人の顔に何の体？ | [egymonuments.gov.eg](<https://egymonuments.gov.eg/en/monuments/the-great-sphinx>) |
| `tour-057` | ドバイのブルジュ・ハリファ、高さは何ｍ？ | [guinnessworldrecords.com](<https://www.guinnessworldrecords.com/records/hall-of-fame/burj-khalifa-tallest-building-in-the-world>) ・ [tokyo-skytree.jp](<https://www.tokyo-skytree.jp/about/spec>) |
| `tour-059` | モアイ像、地中に隠れていたのは？ | [eisp.org](<https://www.eisp.org/4230>) |
| `tour-062` | カナダ国旗のカエデの葉、とがった先は？ | [canada.ca](<https://www.canada.ca/en/canadian-heritage/services/flag-canada-description.html>) ・ [canada.ca](<https://www.canada.ca/en/canadian-heritage/services/flag-canada-history.html>) |
| `tour-064` | 正方形が標準の国旗はどちら？ | [aboutswitzerland.eda.admin.ch](<https://www.aboutswitzerland.eda.admin.ch/en/swiss-flag>) |
| `tour-065` | フィリピン国旗、戦時に横向きに掲げると？ | [officialgazette.gov.ph](<https://officialgazette.gov.ph/1941/12/18/executive-order-no-386-s-1941>) |
| `tour-066` | ウィーンの歩行者信号、どんな人がいる？ | [wien.info](<https://www.wien.info/en/travel-info/ivie-app/eurovision-song-contest-discover-vienna-in-a-fun-way-with-the-es-1119210>) ・ [wien.info](<https://www.wien.info/resource/blob/380466/a13e73c6b00e553328cc0faa98265f00/lgbt-guide-fr-data.pdf>) |
| `tour-067` | 世界最古の現役動物園、もとはどこに？ | [zoovienna.at](<https://www.zoovienna.at/en/zoo-and-visitors/trip-schonbrunn-zoo>) |
| `tour-068` | アムステルダム中央駅の巨大駐輪場はどこ？ | [iamsterdam.com](<http://www.iamsterdam.com/en/business/key-sectors-for-business/mobility/how-amsterdam-redefined-urban-mobility>) |
| `tour-070` | メキシコの「死者の日」、帰り道の目印は？ | [ich.unesco.org](<https://ich.unesco.org/doc/src/00010-EN.pdf>) |
| `tour-071` | 金閣寺の金箔、全部の重さに近いのは？ | [crd.ndl.go.jp](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000004492&page=ref_view>) ・ [sapporo-curling.org](<https://www.sapporo-curling.org/about>) ・ [japanbowling.org](<https://japanbowling.org/wp-content/uploads/2026/06/JBOrule260514.pdf>) |
| `tour-072` | 台座も入れて背が高いのは？ | [nps.gov](<https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm>) ・ [parliament.uk](<https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures>) |
| `world-018` | メキシコ国旗のワシ、何の上にいる？ | [embamex.sre.gob.mx](<https://embamex.sre.gob.mx/reinounido/images/stories/PDF/Meet_Mexico/2_meetmexico-symbolsofmexico.pdf>) ・ [embamex.sre.gob.mx](<https://embamex.sre.gob.mx/sudafrica/index.php/english/information-about-mexico>) |
| `world-022` | ニューヨークのマンハッタンはどっち？ | [britannica.com](<https://www.britannica.com/place/New-York-City/The-boroughs>) |
| `world-023` | 自由の女神、緑の表面は何の金属？ | [nps.gov](<https://www.nps.gov/stli/faqs.htm>) |
| `world-024` | 自由の女神、たいまつを掲げているのは？ | [nps.gov](<https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm>) |
| `world-025` | 自由の女神の足元、実は何がある？ | [nps.gov](<https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm>) ・ [nps.gov](<https://www.nps.gov/stli/learn/historyculture/statue-statistics.htm>) |
| `world-026` | 自由の女神の冠、長い突起は何本？ | [nps.gov](<https://www.nps.gov/stli/learn/historyculture/statue-statistics.htm>) |
| `world-027` | エッフェル塔、少し背が伸びるのは？ | [toureiffel.paris](<https://www.toureiffel.paris/en/news/history-and-culture/why-does-eiffel-tower-change-size>) |
| `world-029` | エッフェル塔、当初は何年で解体の予定？ | [toureiffel.paris](<https://www.toureiffel.paris/en/news/130-years/why-was-eiffel-tower-kept>) |
| `world-030` | ロンドンのビッグ・ベン、元々どれの愛称？ | [virtualtours-assets.parliament.uk](<https://virtualtours-assets.parliament.uk/elizabeth-tower/index.html>) |
| `world-052` | シドニーのオペラハウス、屋根の元の形は？ | [sydneyoperahouse.com](<https://www.sydneyoperahouse.com/our-story/the-spherical-solution>) |
| `world-054` | シンガポールのマーライオン、下半身は？ | [nlb.gov.sg](<https://www.nlb.gov.sg/main/article-detail?cmsuuid=f9c0fd6c-acfa-4eb0-8585-2aa155c1d74d>) ・ [roots.gov.sg](<https://www.roots.gov.sg/stories-landing/stories/celebrating-50-years-of-the-merlion-stories-behind-the-national-icon/story>) |
| `world-057` | 三角の旗を２枚重ねたような国旗は？ | [britannica.com](<https://www.britannica.com/question/What-does-the-flag-of-Nepal-look-like>) ・ [britannica.com](<https://www.britannica.com/topic/Flags-and-Anthems-of-the-World-1694666>) |

### 食べ物と植物

| ID | 問題文 | 参考資料 |
|---|---|---|
| `dish-006` | 台湾ラーメン、実はどこで誕生？ | [yabamisen.jp](<https://yabamisen.jp/history>) |
| `dish-009` | 讃岐うどんの「ひやあつ」、熱いのは？ | [art-takamatsu.com](<https://www.art-takamatsu.com/jp/travel/sightseeing/entry-606.html>) |
| `dish-010` | 機械で作る乾麺、太いのはどっち？ | [nikkei.com](<https://www.nikkei.com/article/DGXNASDB18002_Y4A710C1000000>) ・ [maff.go.jp](<https://www.maff.go.jp/j/jas/kaigi/pdf/081202_sokai_j.pdf>) |
| `dish-016` | 昔のかまぼこ、今の何にそっくり？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/traditional-foods/bunrui/nerimono.html>) ・ [kamaboko.com](<https://www.kamaboko.com/column/12740>) |
| `dish-019` | すじことイクラ、粒をほぐした方は？ | [web.hh-online.jp](<https://web.hh-online.jp/hankyu-food/blog/lifestyle/detail/002134.html>) |
| `dish-022` | 寿司の「シャリ」、語源とされるのは？ | [chefkuru.jp](<https://chefkuru.jp/media/useful/learn-food/1124>) |
| `dish-023` | 寿司屋の「なみだ」、何のこと？ | [chefkuru.jp](<https://chefkuru.jp/media/useful/learn-food/1124>) |
| `dish-029` | 秋はおはぎ、春の呼び名は？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/culture/wagohan/articles/2302/spe14_04.html>) |
| `dish-036` | 高野豆腐、乾かす前に何をする？ | [maff.go.jp](<https://www.maff.go.jp/j/syouan/nouan/kome/k_daizu_qa/index.html>) |
| `dish-037` | 湯葉は温めた豆乳のどこにできる？ | [maff.go.jp](<https://www.maff.go.jp/j/syouan/nouan/kome/k_daizu_qa/index.html>) ・ [nyukyou.jp](<https://nyukyou.jp/dairyqa/2107_005_475>) |
| `dish-039` | 醤油、ふつう塩分が高いのはどっち？ | [kikkoman.co.jp](<https://www.kikkoman.co.jp/enjoys/soysaucemuseum/various.html>) |
| `dish-042` | きな粉、大豆を粉にする前にどうする？ | [maff.go.jp](<https://www.maff.go.jp/j/syouan/nouan/kome/k_daizu_qa/index.html>) |
| `dish-043` | 昔ながらの納豆、大豆を包むのは？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/traditional-foods/menu/natto_ibaraki.html>) |
| `dish-045` | キユーピーマヨネーズ、使うのは？ | [kewpie.co.jp](<https://www.kewpie.co.jp/mayonnaise/product/ingredients.html>) |
| `dish-047` | 温泉卵、よりしっかり固まるのは？ | [kewpie.com](<https://www.kewpie.com/education/information/egg/knowledge>) |
| `dish-054` | 食パン、型にふたをして焼くのは？ | [faq.pasconet.co.jp](<https://faq.pasconet.co.jp/faq/show/963?category_id=18&return_path=%2Fcategory%2Fshow%2F18%3Fpage%3D1&site_domain=default&site_domain=default&sort=sort_access&sort_order=desc>) |
| `dish-057` | 缶詰と缶切り、先に登場したのは？ | [smithsonianmag.com](<https://www.smithsonianmag.com/smart-news/why-can-opener-wasnt-invented-until-almost-50-years-after-can-180964590>) ・ [abc.net.au](<https://www.abc.net.au/listen/programs/bydesign/design-files-the-can-opener/5582340>) |
| `dish-070` | 濃縮還元ジュース、最後に戻すのは？ | [caa.go.jp](<https://www.caa.go.jp/policies/policy/food_labeling/meeting_materials/assets/food_labeling_cms201_250121_04.pdf>) |
| `green-005` | とうもろこし、ひげ１本がつながるのは？ | [jacom.or.jp](<https://www.jacom.or.jp/articles/190904-39020>) |
| `green-007` | とうもろこし、縦の列の数はふつう？ | [jacom.or.jp](<https://www.jacom.or.jp/articles/190904-39020>) |
| `green-010` | ジャガイモの花のあと、実が似ているのは？ | [maff.go.jp](<https://www.maff.go.jp/j/kids/agri/zyaga/z02.html>) |
| `green-012` | アサガオにそっくりな花が咲くのは？ | [maff.go.jp](<https://www.maff.go.jp/j/syokuiku/s_edufarm/kyouzai/pdf/sai_k_10.pdf>) ・ [maff.go.jp](<https://www.maff.go.jp/j/kids/agri/satuma/s02.html>) |
| `green-014` | 緑のきゅうり、完熟すると何色？ | [life.ja-group.jp](<https://life.ja-group.jp/food/shun/detail?id=2>) |
| `green-017` | ピーマン、完熟すると味はどうなる？ | [life.ja-group.jp](<https://life.ja-group.jp/food/shun/detail?id=12>) |
| `green-020` | キャベツの親戚はどっち？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2301/spe1_01.html>) |
| `green-024` | 枝豆、収穫せずに熟させると？ | [maff.go.jp](<https://www.maff.go.jp/j/heya/kodomo_sodan/0008/05.html>) |
| `green-029` | バナナの実、育つにつれ先はどっちへ？ | [banana.co.jp](<https://www.banana.co.jp/basic-knowledge/botany>) |
| `green-030` | バナナの輪切り、真ん中の黒い点は？ | [banana.co.jp](<https://www.banana.co.jp/basic-knowledge/botany>) |
| `green-031` | パイナップル１個、もとになったのは？ | [nagopine.com](<https://www.nagopine.com/project/pineapplesodatekata>) |
| `green-038` | 気象庁の桜の開花発表、目安は？ | [data.jma.go.jp](<https://www.data.jma.go.jp/tokyo/shosai/kanyoho/sakura/sakura.html>) |
| `green-040` | 太陽を追いかけるヒマワリ、主にいつ？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%B2%E3%81%BE%E3%82%8F%E3%82%8A-169018>) |
| `green-044` | アサガオ、花が開く合図になるのは？ | [sc.niigata-u.ac.jp](<https://www.sc.niigata-u.ac.jp/biologyindex/wada/p21/p21-1-1.html>) ・ [weathernews.jp](<https://weathernews.jp/news/202507/030126>) |
| `green-053` | 切り口に木の年輪がないのは？ | [rinya.maff.go.jp](<https://www.rinya.maff.go.jp/j/tokuyou/take/seisitu.html>) |
| `tab-001` | きのことたけのこ、発売が早いのは？ | [qa.meiji.co.jp](<https://qa.meiji.co.jp/faq/show/2034?category_id=653&site_domain=default>) |
| `tab-002` | 定番のチョコ菓子、軸がクラッカーなのは？ | [meiji.co.jp](<https://www.meiji.co.jp/products/brand/global/choco/ja/kinotake>) |
| `tab-003` | きのこの山、どのお菓子の設備で試作？ | [meiji.co.jp](<https://www.meiji.co.jp/products/brand/kinotake/history>) ・ [meiji.com](<https://www.meiji.com/100th/kinotake.html>) |
| `tab-004` | チョコが棒の中に入っているのは？ | [lotte.co.jp](<https://www.lotte.co.jp/entertainment/shallwelotte/product/sozai/pretzel>) ・ [glico.com](<https://www.glico.com/jp/product/chocolate/pocky>) |
| `tab-005` | ポッキーの名前のもとになった音は？ | [glico.com](<https://www.glico.com/jp/customer/qa/2785>) |
| `tab-008` | 初代のグリコキャラメル、形は？ | [glico.com](<https://www.glico.com/jp/health/contents/bokujoshibori18>) |
| `tab-009` | コアラのマーチ、箱の底は何角形？ | [lotte.co.jp](<https://www.lotte.co.jp/entertainment/shallwelotte/product/development/koara>) |
| `tab-010` | コアラのマーチ、幸運の印と噂されたのは？ | [lotte.co.jp](<https://www.lotte.co.jp/entertainment/shallwelotte/product/development/koara>) ・ [lotte.co.jp](<https://www.lotte.co.jp/products/brand/koala/products/chronology.html>) |
| `tab-012` | パイの実、生地は何層？ | [lotte.co.jp](<https://www.lotte.co.jp/entertainment/shallwelotte/product/sozai/pie>) |
| `tab-013` | パイの実の上に開いた穴、いくつ？ | [lotte.co.jp](<https://www.lotte.co.jp/entertainment/factory/tour/painomi.html>) |
| `tab-014` | 雪見だいふくの前身、アイスを何で包んだ？ | [lotte.co.jp](<https://www.lotte.co.jp/entertainment/shallwelotte/product/sozai/mochi>) |
| `tab-015` | アイスのピノ、名前のヒントは？ | [pinoice.com](<https://www.pinoice.com/history>) |
| `tab-016` | チョコボール、銀のエンゼルは何枚集める？ | [morinaga.co.jp](<https://www.morinaga.co.jp/faq/faq_detail.html?id=4665>) |
| `tab-017` | チョコボール、キョロちゃんの前任は？ | [morinaga.co.jp](<https://www.morinaga.co.jp/kyorochan/history>) |
| `tab-018` | じゃがりこの由来になった人の名前は？ | [faq.calbee.co.jp](<https://faq.calbee.co.jp/faq_detail.html?id=31>) |
| `tab-019` | じゃがりこのカップにいる動物は？ | [faq.calbee.co.jp](<https://faq.calbee.co.jp/faq_detail.html?id=39>) |
| `tab-020` | カルビーの「ビー」は何のビー？ | [faq.calbee.co.jp](<https://faq.calbee.co.jp/faq_detail.html?id=19>) |
| `tab-021` | かっぱえびせん、どうやってサクサクに？ | [calbee.co.jp](<https://www.calbee.co.jp/products/detail?p=20230410102049>) |
| `tab-022` | かっぱえびせんの「かっぱ」の由来は？ | [faq.calbee.co.jp](<https://faq.calbee.co.jp/faq_detail.html?id=13>) |
| `tab-024` | ハッピーターン、名前に込めた願いは？ | [kamedaseika.co.jp](<https://www.kamedaseika.co.jp/customer/faq>) |
| `tab-025` | ポン・デ・リング、丸は何個つながる？ | [misterdonut.jp](<https://www.misterdonut.jp/torikumi/wbcfd/donut.html>) |
| `tab-026` | ポン・デ・リングのお手本は？ | [misterdonut.jp](<https://www.misterdonut.jp/enjoy/trivia>) |
| `tab-027` | 不二家のペコちゃん、永遠の何歳？ | [fujiya-peko.co.jp](<https://www.fujiya-peko.co.jp/pekoroom/profile>) |
| `tab-028` | 店頭のペコちゃん人形、舌はどっち側？ | [fujiya-peko.co.jp](<https://www.fujiya-peko.co.jp/pekoroom/profile>) |
| `tab-030` | ピノの定番バニラ、小箱に何粒？ | [pinoice.com](<https://pinoice.com/history>) |
| `tab-031` | かき氷のサクレ、定番の一枚は？ | [futabafoods.co.jp](<https://www.futabafoods.co.jp/catalog/8444>) |
| `tab-032` | ガリガリ君、何を片手で食べる発想？ | [newswitch.jp](<https://newswitch.jp/p/20247>) |
| `tab-033` | カルピスの水玉模様、モチーフは？ | [asahiinryo.co.jp](<https://www.asahiinryo.co.jp/entertainment/asahiinryohistory/pdf/brand/calpis/%E3%82%AB%E3%83%AB%E3%83%94%E3%82%B901_220915.pdf>) |
| `tab-034` | 炭酸水ウィルキンソン、誕生したのは？ | [asahiinryo.co.jp](<https://www.asahiinryo.co.jp/wilkinson/sp/history>) |
| `tab-035` | 「お～いお茶」に変わる直前の商品名は？ | [itoen.jp](<https://www.itoen.jp/customer/faq/38811>) |
| `tab-036` | お茶の伊右衛門、誰の名前？ | [suntory.co.jp](<https://www.suntory.co.jp/customer/faq/001884.html>) |
| `tab-037` | アクエリアス、何座の名前？ | [coca-cola.com](<https://www.coca-cola.com/jp/ja/brands/aquarius-test>) |
| `tab-038` | ポカリスエット、開発のヒントは？ | [otsuka.co.jp](<https://www.otsuka.co.jp/business/nutraceutical/rehydration/ionsupply/pocarisweat>) |
| `tab-039` | 日本での発売、スポーツ飲料で先は？ | [coca-cola.com](<https://www.coca-cola.com/jp/ja/brands/aquarius-test>) ・ [otsuka.co.jp](<https://www.otsuka.co.jp/business/nutraceutical/rehydration/ionsupply/pocarisweat>) |
| `tab-040` | 「ヤクルト」の語源は何を表す言葉？ | [yakult.co.jp](<https://www.yakult.co.jp/maintenance/company/ir/faq>) |
| `tab-041` | てりやきマックバーガー、何の肉？ | [mcdonalds.co.jp](<https://www.mcdonalds.co.jp/products/1070>) |
| `tab-042` | ビッグマック、ふつう肉は何枚？ | [mcdonalds.co.jp](<https://www.mcdonalds.co.jp/campaign/thankyou50th/history/funburger/bigmac>) |
| `tab-043` | チキンマックナゲット、形は何種類？ | [mcdonalds.co.jp](<https://www.mcdonalds.co.jp/campaign/thankyou50th/history/funburger/chickenmacnuggets>) |
| `tab-044` | マックの細いポテト、どうやって作る？ | [mcdonalds.co.jp](<https://www.mcdonalds.co.jp/campaign/thankyou50th/history/happy/04>) |
| `tab-045` | モスライスバーガー、最初の案でお米は？ | [mos.co.jp](<https://www.mos.co.jp/company/social_activity/pdf/mos_csr12_all.pdf>) |
| `tab-046` | モスのテリヤキ、醤油と合わせたのは？ | [mos.co.jp](<https://www.mos.co.jp/company/social_activity/pdf/mos_csr_10_07.pdf>) |
| `tab-047` | ケンタッキー、ハーブとスパイスは何種類？ | [kfc.co.jp](<https://www.kfc.co.jp/about_kfc/commitment/secretrecipe>) |
| `tab-048` | 吉野家、初めはどこで働く人向け？ | [yoshinoya.com](<https://www.yoshinoya.com/history/history-01>) |
| `tab-049` | 定番カップヌードルの謎肉、何の肉？ | [nissin.com](<https://www.nissin.com/jp/product/items/13462>) ・ [nissin.com](<https://www.nissin.com/jp/company/news/12404>) |
| `tab-051` | チキンラーメンの卵用のくぼみ、何段？ | [chickenramen.jp](<https://www.chickenramen.jp/about>) |
| `tab-052` | バーモントカレー、はちみつと何？ | [housefoods.jp](<https://housefoods.jp/products/special/vmt/story.html>) |
| `tab-053` | カレーの「バーモント」、もとは？ | [housefoods.jp](<https://housefoods.jp/products/special/vmt/story.html>) |
| `tab-054` | インスタント対決、先に出たのは？ | [nissin.com](<https://www.nissin.com/jp/company/chronicle>) ・ [boncurry.jp](<https://boncurry.jp/all/history>) |
| `tab-055` | ココイチの「ＣｏＣｏ」表記のヒントは？ | [biz.chunichi.co.jp](<https://biz.chunichi.co.jp/kiji/article/68/53>) |
| `tab-056` | 「白い恋人」の名前のヒントは？ | [j-naming-award.jp](<https://j-naming-award.jp/award2021/%E7%99%BD%E3%81%84%E6%81%8B%E4%BA%BA>) |
| `tab-057` | マルセイバターサンドに入った果物は？ | [president.jp](<https://president.jp/articles/-/99374?page=1>) |
| `tab-058` | 東京ばな奈の定番、バナナ味の中身は？ | [tokyobanana.jp](<https://www.tokyobanana.jp/products/banana.html>) |
| `tab-059` | 東京土産の「ひよ子」、生まれたのは？ | [hiyoko.co.jp](<https://www.hiyoko.co.jp/hiyoko>) |
| `tab-060` | 赤福餅、あんこに入った筋は何本？ | [akafuku.co.jp](<https://www.akafuku.co.jp/product/oribako>) |
| `tab-061` | 桔梗信玄餅、１包みに餅は何切れ？ | [honkan.kikyouya.co.jp](<https://honkan.kikyouya.co.jp/products/%E6%A1%94%E6%A2%97%E4%BF%A1%E7%8E%84%E9%A4%85>) |
| `tab-062` | うなぎパイ、なぜ「夜のお菓子」？ | [shunkado.co.jp](<https://www.shunkado.co.jp/sweets/unagipai/kobanasi.php>) |
| `tab-063` | 「あまおう」の「あ」、実は何？ | [maff.go.jp](<https://www.maff.go.jp/kyusyu/keiei/zigyo/attach/pdf/gfpk-R6-34.pdf>) |
| `tab-064` | 水分の割合、どっちが多い？ | [fooddb.mext.go.jp](<https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=7_07077_7>) ・ [fooddb.mext.go.jp](<https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=6_06065_7&MODE=7>) |
| `tab-065` | スイカ、甘みが強いのはどっち？ | [life.ja-group.jp](<https://life.ja-group.jp/food/shun/detail?id=28>) |
| `tab-066` | 四角スイカ、どうやって四角くする？ | [city.zentsuji.kagawa.jp](<https://www.city.zentsuji.kagawa.jp/site/kouhouzentuuji/shikakusuika202006.html>) |
| `tab-067` | メロンの網目、何の跡？ | [melox-shizuoka.or.jp](<http://www.melox-shizuoka.or.jp/about.html>) |
| `tab-068` | マスクメロンの「マスク」、由来は？ | [pref.chiba.lg.jp](<https://www.pref.chiba.lg.jp/ryuhan/pbmgm/zukan/kajitsu/melon.html>) |
| `tab-069` | みかん、ヘタの裏の点でわかるのは？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/1701/spe1_05.html>) |
| `tab-070` | りんごが熟すと皮がベタつく。正体は？ | [zennoh.or.jp](<https://www.zennoh.or.jp/am/info/contact/question>) |
| `tab-071` | キウイをりんごと一緒に袋に入れると？ | [zespri.com](<https://www.zespri.com/ja-JP/blogdetail/choosing>) |
| `tab-072` | 果物のキウイ、名前の由来は？ | [zespri.com](<https://www.zespri.com/ja-JP/blogdetail/kiwi_basic_product>) |
| `tab-073` | アボカド、食べ頃に熟すのはいつ？ | [globalfruit.co.jp](<https://globalfruit.co.jp/blogs/knowledge/avocado-mexico>) |
| `tab-074` | 収穫後もどんどん甘くなるのは？ | [banana.co.jp](<https://www.banana.co.jp/basic-knowledge/import-process>) ・ [ja-owari-chuoh.or.jp](<https://ja-owari-chuoh.or.jp/saibai/%E3%83%91%E3%82%A4%E3%83%8A%E3%83%83%E3%83%97%E3%83%AB%E3%81%AE%E6%A0%BD%E5%9F%B9>) |
| `tab-075` | 輸入バナナ、日本に着いた時の色は？ | [banana.co.jp](<https://www.banana.co.jp/database/faq>) |
| `tab-076` | 畑のパイナップル、どう実る？ | [nagopine.com](<https://www.nagopine.com/project/pineapplesodatekata>) |
| `tab-077` | 大根おろし、辛いのはどっち側？ | [maff.go.jp](<https://www.maff.go.jp/j/heya/sodan/2106/01.html>) |
| `tab-078` | 根っこではなく茎が太ったのは？ | [maff.go.jp](<https://www.maff.go.jp/j/syokuiku/s_edufarm/kyouzai/pdf/sai_k_10.pdf>) |
| `tab-079` | ズッキーニはどっちの仲間？ | [life.ja-group.jp](<https://life.ja-group.jp/food/shun/detail?id=46>) |
| `tab-081` | 芽キャベツ、畑での姿は？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2301/spe1_01.html>) |
| `tab-082` | 玉ねぎ、むいてもむいても出てくるのは？ | [hyponex.co.jp](<https://www.hyponex.co.jp/yasai_daijiten/column/column-4223>) |
| `tab-083` | 「無花果」と書くイチジク。花はどこ？ | [brh.co.jp](<https://www.brh.co.jp/publication/journal/107/rp/research02>) |
| `tab-084` | 土の中に豆ができるのは？ | [pref.chiba.lg.jp](<https://www.pref.chiba.lg.jp/kouhou/kenmindayori/r8/r8-9/documents/4-5.pdf>) ・ [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/traditional-foods/menu/peanut_miso.html>) |
| `tab-085` | カシューナッツ、果肉のどこに付く？ | [jna-nut.org](<http://www.jna-nut.org/?p=173>) |
| `tab-086` | アーモンドに近い仲間は？ | [kotobank.jp](<http://kotobank.jp/word/%E3%81%82%E3%83%BC%E3%82%82%E3%82%93%E3%81%A9-3142666>) ・ [lab.toho-u.ac.jp](<https://www.lab.toho-u.ac.jp/med/omori/oriental_med/column2/food/20211203-1.html>) |
| `tab-087` | 杏仁豆腐の香り、もとは何の種？ | [kotobank.jp](<http://kotobank.jp/word/%E3%81%82%E3%82%93%E3%81%9A-1730201>) |
| `tab-088` | ずんだ餅、緑のあんの定番は？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/zunda_mochi_miyagi.html>) |
| `tab-090` | ヤングコーン、どうやって作る？ | [news.tv-asahi.co.jp](<https://news.tv-asahi.co.jp/news_economy/articles/900005699.html>) ・ [maff.go.jp](<https://www.maff.go.jp/j/council/sizai/nouyaku/attach/pdf/mitubati_22-5.pdf>) |
| `tab-091` | マダケが１日で伸びた記録は？ | [rinya.maff.go.jp](<https://www.rinya.maff.go.jp/j/tokuyou/take/seisitu.html>) ・ [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2103/spe1_01.html>) |
| `tab-092` | バニラビーンズ、何の仲間？ | [online.santarosa.jp](<https://online.santarosa.jp/blog/srblog135>) |
| `tab-093` | カカオの実、木のどこからぶら下がる？ | [meiji.co.jp](<https://www.meiji.co.jp/hello-chocolate/column/101>) ・ [meiji.co.jp](<https://www.meiji.co.jp/hello-chocolate/column/59>) |
| `tab-094` | コーヒーの実、熟すと多くは何色？ | [ucc.co.jp](<https://www.ucc.co.jp/enjoy/encyclopedia/plant.html>) |
| `tab-096` | チョコモナカジャンボ、山の数は？ | [morinaga.co.jp](<https://www.morinaga.co.jp/faq/faq_detail.html?id=4472>) |
| `tab-098` | 湖池屋ポテトチップス、最初の味は？ | [potatochips.koikeya.co.jp](<https://potatochips.koikeya.co.jp/history.html>) |
| `tab-099` | 定番のキャラメルコーン、袋の底には？ | [tohato.jp](<https://www.tohato.jp/faq>) |
| `tab-100` | 筒入りチップスター、赤は何味？ | [yamazaki-biscuits.co.jp](<https://www.yamazaki-biscuits.co.jp/brand_nb/chipstar>) |
| `tab-101` | ペヤング、名前に込めた願いは？ | [peyoung.co.jp](<https://www.peyoung.co.jp/peyoung/trivia>) |
| `tab-102` | どん兵衛、つゆの色が濃いのは？ | [donbei.jp](<https://www.donbei.jp/tozaidashi>) |
| `tab-103` | 崎陽軒のシウマイ弁当、シウマイは何個？ | [kiyoken.com](<https://kiyoken.com/products/obento/shiben.html>) |
| `tab-106` | 明石焼き、つけて食べる定番は？ | [nikkei.com](<https://www.nikkei.com/article/DGXDZO69507660X00C14A4EL1P01>) ・ [tabi.jtb.or.jp](<https://tabi.jtb.or.jp/res/270038->) |
| `tab-107` | 沖縄そば、麺の粉はどっち？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/47_20_okinawa.html>) |
| `tab-108` | 山口名物の瓦そば、麺の下の瓦は？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/43_30_yamaguchi.html>) |
| `tab-109` | 盛岡のわんこそば、もう満腹の合図は？ | [morioka-hachimantai.jp](<https://www.morioka-hachimantai.jp/spot/898>) |
| `tab-110` | 刻みのりをのせるのは一般にどっち？ | [uchi.tokyo-gas.co.jp](<https://uchi.tokyo-gas.co.jp/topics/4599>) |
| `tab-111` | 伊勢うどん、あの太い麺の食感は？ | [maff.go.jp](<https://www.maff.go.jp/j/syokuiku/kodomo_navi/cuisine/cuisine4_1.html>) |
| `tab-112` | 名古屋の味噌煮込み、ふたの使い道は？ | [yamamotoya.co.jp](<https://yamamotoya.co.jp/about>) |
| `tab-113` | 北海道の甘いお赤飯、入っているのは？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/traditional-foods/menu/sekihan.html>) |
| `tab-114` | きりたんぽ、棒に巻きつけるのは？ | [maff.go.jp](<https://www.maff.go.jp/j/syokuiku/kodomo_navi/cuisine/cuisine1_5.html>) |
| `tab-116` | うなぎのかば焼き、伝統的な背開きは？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/34_24_tokyo.html>) |
| `tab-117` | 名古屋名物の天むす、生まれたのは？ | [tsukanko.jp](<https://tsukanko.jp/spot/s262>) |
| `tab-118` | 関西で牛肉を卵でとじた丼といえば？ | [news.allabout.co.jp](<https://news.allabout.co.jp/articles/o/47399>) |
| `tab-119` | チキン南蛮、タルタルの前に何に浸す？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/chikin_nanban_miyazaki.html>) |
| `tab-120` | 横浜のサンマーメン、定番の具は？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/35_16_kanagawa.html>) |
| `tab-121` | かんぴょう巻き、細長くむく実は？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/34_13_tokyo.html>) |
| `tab-122` | 寿司のえんがわ、魚のどこ？ | [umito.umios.com](<https://umito.umios.com/article173>) |
| `tab-123` | サケ、魚の分類ではどっち？ | [maff.go.jp](<https://www.maff.go.jp/j/heya/sodan/1203/03.html>) |
| `tab-124` | 海ぶどうのプチプチ、正体は？ | [pride-fish.jp](<https://www.pride-fish.jp/JPF/pref/detail.php?pk=1522751118>) |
| `tab-125` | しらすとちりめん、よく干す方は？ | [nippon.com](<https://www.nippon.com/ja/articles/-/3546>) |
| `tab-126` | ツナ缶、マグロ以外の定番の魚は？ | [column.inaba-foods.jp](<https://column.inaba-foods.jp/what-fish-is-tuna/>) |
| `tab-127` | ファミチキの定番、鶏のどこの肉？ | [family.co.jp](<https://www.family.co.jp/company/news_releases/2006/20061016_01.html>) |
| `tab-128` | 羊肉のラムとマトン、若いのは？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/traditional-foods/menu/zingiskan.html>) |
| `tab-129` | 焼き鳥のぼんじり、どこの肉？ | [vesta-yt.com](<https://www.vesta-yt.com/column/yakitori-parts>) |
| `tab-130` | 焼き鳥の砂肝、鶏のどの部分？ | [vesta-yt.com](<https://www.vesta-yt.com/column/yakitori-parts>) |
| `tab-131` | 焼き肉のハラミ、実はどこ？ | [magazine.lopia.co.jp](<https://magazine.lopia.co.jp/articles/yakiniku-cuts>) |
| `tab-132` | 豚トロ、どのあたりの肉？ | [rdish.reload.co.jp](<https://rdish.reload.co.jp/articles/yakiniku-cuts>) |
| `tab-133` | マルゲリータの緑の葉、定番は？ | [dominos.jp](<https://www.dominos.jp/menu-pizza/1604>) |
| `tab-135` | アメリカのピザのペパロニって何？ | [media.pizzahut.jp](<https://media.pizzahut.jp/pepperoni-pizza>) |
| `tab-137` | ペペロンチーノ、イタリア語で何？ | [tomato-and-basil.com](<https://tomato-and-basil.com/columns/knowledge_of_pasta/name_of_pasta_dish>) |
| `tab-138` | 基本の作り方、生米を炒めるのは？ | [uchi.tokyo-gas.co.jp](<https://uchi.tokyo-gas.co.jp/topics/4491>) |
| `tab-139` | ドリア誕生のきっかけはどんなお客さん？ | [hotel-newgrand.co.jp](<https://www.hotel-newgrand.co.jp/origin>) |
| `tab-140` | 「赤いきつね」、発売前の名前の案は？ | [maruchan.co.jp](<http://www.maruchan.co.jp/customer/faq.html>) |
| `tab-141` | 中国北部の旧正月、定番の餃子は？ | [nagoya.repo.nii.ac.jp](<https://nagoya.repo.nii.ac.jp/record/2002368/files/jouhunu_5_319.pdf>) |
| `tab-142` | ゆで卵、殻がむきやすいのは？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2404/spe1_01.html>) |
| `tab-145` | ゆで卵のくぼみ、できやすいのは？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2404/spe1_01.html>) ・ [kewpie.co.jp](<https://www.kewpie.co.jp/recipes/basictamago/tamago01>) |
| `tab-146` | 塩「少々」と「ひとつまみ」、多いのは？ | [park.ajinomoto.co.jp](<https://park.ajinomoto.co.jp/recipe/basic/chomiryo>) |
| `tab-147` | カレーの黄色、和名でいうと何の色？ | [sbfoods.co.jp](<https://www.sbfoods.co.jp/recipe/pickup/detail/044.html>) |
| `tab-148` | 桜餅、クレープみたいに巻くのは？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2604/event06.html>) |
| `tab-149` | 柏餅の柏、古い葉が残るのはいつまで？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/2001/spe2_01.html>) |
| `tab-150` | 定番の三色団子、串の先は何色？ | [omatsurijapan.com](<https://omatsurijapan.com/blog/sanshokudango>) ・ [maff.go.jp](<https://www.maff.go.jp/tokai/keiei/shokuhin/bunka/attach/pdf/kaihou-66.pdf>) |
| `tab-151` | たい焼き屋でいう「天然もの」の焼き方は？ | [anko.love](<https://anko.love/columns_anko/taiyakitennenyoushoku>) |
| `tab-152` | みたらし団子の甘辛いたれ、砂糖と何？ | [kiyasu.jp](<http://www.kiyasu.jp/contents/syouhin/01.html>) |
| `tab-153` | 京都のみたらし団子、何に見立てた？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%BF%E3%81%9F%E3%82%89%E3%81%97%E3%81%A0%E3%82%93%E3%81%94-1597554>) |
| `tab-154` | ようかんの「羊」、もとはどんな料理？ | [toraya-group.co.jp](<https://www.toraya-group.co.jp/wagashi/yokan>) |
| `tab-155` | もなか、もともとはどっちだけ？ | [wagashi.or.jp](<https://www.wagashi.or.jp/monogatari/shiru/yurai>) |
| `tab-156` | きんつば、もともとの形は？ | [wagashi.or.jp](<https://www.wagashi.or.jp/monogatari/shiru/yurai>) |
| `tab-157` | 金平糖のツノ、どうやって作る？ | [konpeito.co.jp](<http://www.konpeito.co.jp/konpeito.html>) ・ [ebisudo-seika.co.jp](<https://www.ebisudo-seika.co.jp/hpgen/HPB/entries/11.html>) |
| `tab-158` | 福井の水ようかん、定番の季節は？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/decchi_youkan_fukui.html>) |
| `tab-159` | かき氷の「白熊」、どこから見ると熊？ | [maff.go.jp](<https://www.maff.go.jp/j/keikaku/syokubunka/k_ryouri/search_menu/menu/shirokuma_kagoshima.html>) |
| `tab-160` | 初代クリームパンのお手本は？ | [nakamuraya.co.jp](<https://www.nakamuraya.co.jp/pavilion/products/pro_005.html>) |
| `tab-161` | 日本で先に生まれた菓子パンは？ | [nakamuraya.co.jp](<https://www.nakamuraya.co.jp/pavilion/products/pro_005.html>) |
| `tab-162` | ヤマザキの「チョコの山」、何を再利用？ | [yamazakipan.co.jp](<https://www.yamazakipan.co.jp/entertainment/pankiji/report/index32.html>) |
| `tab-163` | クロワッサン、フランス語でどんな形？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%8F%E3%82%8D%E3%82%8F%E3%81%A4%E3%81%95%E3%82%93-3150442>) |
| `tab-164` | シュークリームの「シュー」、何の野菜？ | [aichi-kyosai.or.jp](<https://www.aichi-kyosai.or.jp/service/culture/internet/cook/cooking/cooking_16/63.html>) |
| `tab-165` | エクレアの名前、空に現れる何？ | [aichi-kyosai.or.jp](<https://www.aichi-kyosai.or.jp/service/culture/internet/cook/cooking/cooking_16/63.html>) |
| `tab-166` | ティラミス、イタリア語でどんなお願い？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%A6%E3%81%84%E3%82%89%E3%81%BF%E3%81%99-3214460>) |
| `tab-167` | モンブラン、フランス語での意味は？ | [kotobank.jp](<https://kotobank.jp/word/%E3%82%82%E3%82%93%E3%81%B6%E3%82%89%E3%82%93-3173530>) |
| `tab-168` | 「木のケーキ」を意味するお菓子は？ | [web.hh-online.jp](<https://web.hh-online.jp/hankyu-food/blog/sweets/detail/002441.html>) |
| `tab-169` | マカロンの生地、卵白と砂糖と何の粉？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%BE%E3%81%8B%E3%82%8D%E3%82%93-3171018>) |
| `tab-170` | 工場で板チョコの溝が役立つのは？ | [news.tv-asahi.co.jp](<https://news.tv-asahi.co.jp/news_society/articles/000344546.html>) |
| `tab-171` | チョコレート、もともとはどっち？ | [meiji.co.jp](<https://www.meiji.co.jp/learned/choco-drink>) |
| `tab-173` | ハチが花の蜜を濃くする技は？ | [bee-lab.jp](<https://www.bee-lab.jp/megumi/honey/generation.html>) |
| `tab-174` | はちみつの瓶で白く固まるものは？ | [zuishun.net](<https://zuishun.net/wp-content/uploads/2025/02/88f3fa801d31821696ca186c2ae1c7bc.pdf>) |
| `tab-175` | 一般にエスプレッソで作るのは？ | [ucc.co.jp](<https://www.ucc.co.jp/customer/faq/faq013.html>) |
| `tab-176` | カフェラテの「ラテ」、どんな意味？ | [ucc.co.jp](<https://www.ucc.co.jp/customer/faq/faq013.html>) |
| `tab-177` | カプチーノのふわふわの泡、何の泡？ | [ucc.co.jp](<https://www.ucc.co.jp/customer/faq/faq013.html>) |
| `tab-178` | ウインナーコーヒー、上に浮かべるのは？ | [ucc.co.jp](<https://www.ucc.co.jp/enjoy/recipe/arrange_hot/ar25.html>) |
| `tab-182` | 抹茶の緑を濃くするため、茶畑では？ | [itoen.jp](<https://www.itoen.jp/customer/faq/38996>) |
| `tab-183` | 伝統のジャスミン茶、香りづけは？ | [itoen.jp](<https://www.itoen.jp/customer/faq/38818>) |
| `tab-184` | 紅茶のアールグレイ、何の香り？ | [nittoh-tea.com](<https://www.nittoh-tea.com/qa/index02.html>) |
| `tab-185` | 瓶入りラムネ、名前のもとは？ | [j-sda.or.jp](<https://www.j-sda.or.jp/learning/qa/qa07/qa06.php>) |
| `tab-186` | 炭酸のペットボトル、底が花形なのは？ | [j-sda.or.jp](<https://www.j-sda.or.jp/learning/qa/qa05/qa10.php>) |
| `tab-187` | スプライト、レモンと何の風味？ | [coca-cola.com](<https://www.coca-cola.com/jp/ja/media-center/news-20230419-11>) |
| `tab-188` | 絵本でおなじみのチーズ。穴は何の跡？ | [meg-snow.com](<https://www.meg-snow.com/cheeseclub/knowledge/jiten/emmental>) |
| `tab-191` | パルテノのヨーグルト、濃厚なのはなぜ？ | [morinagamilk.co.jp](<https://www.morinagamilk.co.jp/products/yoghurt/partheno/1015.html>) |
| `tab-193` | 「お～いお茶」のラベルに載るのは？ | [itoen.co.jp](<https://www.itoen.co.jp/news/article/94406>) ・ [itoen.co.jp](<https://www.itoen.co.jp/files/user/news/190131Oiocha30th000.pdf>) |
| `tab-194` | ナタデココ、元になるのは？ | [fujicco.co.jp](<https://www.fujicco.co.jp/customer/faq/detail/343.html>) |
| `tab-195` | タピオカのつぶ、何のでんぷん？ | [alic.go.jp](<https://www.alic.go.jp/term/starch.html>) |
| `tab-196` | 本場のナポリピザ、窯で焼く時間は？ | [japan.pizzanapoletana.org](<https://japan.pizzanapoletana.org/file/disciplinare_2025.pdf>) |
| `tab-197` | カップヌードル、米国で見た何がヒント？ | [nissin.com](<https://www.nissin.com/jp/company/chronicle>) |
| `tab-199` | からあげクン、通常１箱いくつ入り？ | [lawson.co.jp](<https://www.lawson.co.jp/sp/recommend/original/detail/1390563_2168.html>) |
| `tab-201` | ローソンのからあげクン、実は何者？ | [lawson.co.jp](<https://www.lawson.co.jp/recommend/safety/deliciousness/karaagekun.html>) ・ [mainichi.jp](<https://mainichi.jp/articles/20170316/gnw/00m/040/005000c>) |
| `tab-202` | サーティワンのロゴ、数字の色は？ | [31ice.co.jp](<https://www.31ice.co.jp/contents/about>) |
| `tab-203` | サーティワンの「３１」、何を表す？ | [31ice.co.jp](<https://www.31ice.co.jp/contents/about>) |
| `tab-204` | コメダのシロノワール、白と何色？ | [cocotame.jp](<https://cocotame.jp/series/008933>) |
| `tab-207` | ヤマザキ春のパンまつり、白いお皿は？ | [yamazakipan.co.jp](<https://www.yamazakipan.co.jp/campaign/spring/history/index.html>) |
| `tab-208` | 春のパンまつり、北海道で始まるのは？ | [yamazakipan.co.jp](<https://www.yamazakipan.co.jp/news/pdf/20260116.pdf>) |
| `tab-209` | バニラのカントリーマアム、隠し味は？ | [fujiya-peko.co.jp](<https://www.fujiya-peko.co.jp/sweets/item/27963.html>) |
| `tab-210` | カントリーマアム、外と中の生地は？ | [fujiya-peko.co.jp](<https://www.fujiya-peko.co.jp/countrymaam/about>) |
| `tab-212` | ガリガリ君、実在したパスタ味は？ | [akagi.com](<https://www.akagi.com/news/2016/161027.html>) |
| `tab-213` | コカ・コーラの瓶、くびれのヒントは？ | [j.cocacola.co.jp](<https://j.cocacola.co.jp/info/faq/detail.htm?faq=17976>) ・ [coca-cola.com](<https://www.coca-cola.com/us/en/about-us/faq/how-did-the-coca-cola-bottle-get-its-contour-shape>) |
| `tab-215` | 毎月「ショートケーキの日」は何日？ | [news.nissyoku.co.jp](<https://news.nissyoku.co.jp/today/638542>) |
| `tab-217` | ハーゲンダッツのずっしり感の秘密は？ | [haagen-dazs.co.jp](<https://www.haagen-dazs.co.jp/brand/special/why-haagen-dazs>) |
| `tab-218` | 焼き芋、甘みを引き出す焼き方は？ | [kurashi-idea.tepco.co.jp](<https://kurashi-idea.tepco.co.jp/entry/20240118/fuyuhonban-01>) |
| `tab-220` | コンビニのチロルチョコ、大きくした訳は？ | [dailyportalz.jp](<https://dailyportalz.jp/kiji/170802200306>) ・ [sasatto.jp](<https://sasatto.jp/adv/entry-5170.html>) |
| `tab-221` | お弁当の緑のギザギザ、名前は？ | [packstyle.jp](<https://www.packstyle.jp/blog/section/tableware/entry-480.html>) |
| `tab-222` | 崎陽軒のシウマイ、グリーンピースは？ | [amanofoods.jp](<https://www.amanofoods.jp/season/5711>) |
| `tab-223` | ロイズのポテチ、チョコがかかるのは？ | [royce.com](<https://www.royce.com/contents/potatochip19vd>) ・ [precious.jp](<https://precious.jp/articles/-/21019>) |
| `tab-225` | うまい棒の袋にいるキャラの名前は？ | [hicbc.com](<https://hicbc.com/magazine/article?id=chant00929_20081803>) ・ [creators-station.jp](<https://www.creators-station.jp/interview/curiousity/234884>) |
| `tab-226` | 真ん中の穴を小さくしたうまい棒は？ | [yaokin.com](<https://www.yaokin.com/products_search/umaibo/item_M27031>) |
| `tab-227` | 森永の天使マーク、ヒントのお菓子は？ | [morinaga.co.jp](<https://www.morinaga.co.jp/faq/faq_detail.html?id=101>) |
| `tab-228` | お菓子のロッテ、会社名の由来は？ | [lotte.co.jp](<https://www.lotte.co.jp/corporate/about/>) |
| `tab-229` | マルちゃんのカップ麺、先に出たのは？ | [maruchan.co.jp](<https://www.maruchan.co.jp/news_topics/entry/2018/07/post_1566.html>) ・ [maruchan.co.jp](<https://www.maruchan.co.jp/news_topics/entry/2020/09/post_1938.html>) |
| `tab-231` | 花瓶のチューリップ、暖かい部屋では？ | [tba.or.jp](<https://www.tba.or.jp/staffblog/1768>) |
| `tab-232` | ミスドのフレンチクルーラー、表面の味は？ | [misterdonut.jp](<https://www.misterdonut.jp/m_menu/donut/dfr12001.html>) |

### 動物と身のまわりの不思議

| ID | 問題文 | 参考資料 |
|---|---|---|
| `bio-001` | タコの脳の形に似ているのは？ | [montereybayaquarium.org](<https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/cephalopods>) |
| `bio-002` | ヒメイカが敵をだます墨の使い方は？ | [link.springer.com](<https://link.springer.com/article/10.1007/s10164-020-00640-8>) |
| `bio-003` | ダイオウイカの目、大きさはどっちに近い？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/invertebrates/largest-eye-world-giant-squid>) ・ [ocean.si.edu](<https://ocean.si.edu/ocean-life/invertebrates/giant-squid>) |
| `bio-004` | ベニクラゲの仲間、驚きの若返り方は？ | [kyoto-u.ac.jp](<https://www.kyoto-u.ac.jp/sites/default/files/inline-files/20110115-3f0e8349a8d83cd517d75ec7ee28aa57.pdf>) ・ [nhm.ac.uk](<https://www.nhm.ac.uk/discover/immortal-jellyfish-secret-to-cheating-death.html>) |
| `bio-006` | ヒトデの目がある場所は？ | [whoi.edu](<https://www.whoi.edu/science/b/people/kamaral/SeaStar.html>) |
| `bio-007` | ホタテがヒトデから逃げるときは？ | [museum.zoo.cam.ac.uk](<https://www.museum.zoo.cam.ac.uk/ddf-bivalve-mollusc-project/lifestyle-bivalve-mollusc/free-swimming-bivalves>) |
| `bio-008` | 海の中でフグが膨らむときに飲むのは？ | [nhm.ac.uk](<http://www.nhm.ac.uk/discover/pufferfish-underwater-balloon-of-death.html>) |
| `bio-009` | カクレクマノミの群れ、一番大きいのは？ | [britannica.com](<https://www.britannica.com/animal/common-clown-fish>) |
| `bio-010` | タツノオトシゴ、出産するのは？ | [projectseahorse.org](<https://projectseahorse.org/saving-seahorses/about-seahorses/reproduction>) |
| `bio-013` | サメの歯が抜けたらどうなる？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/sharks-rays/sharks>) ・ [nhm.ac.uk](<https://www.nhm.ac.uk/discover/what-can-shark-teeth-tell-us.html>) |
| `bio-014` | 推定２５０歳を超えた魚はどっちの仲間？ | [oceanservice.noaa.gov](<https://oceanservice.noaa.gov/facts/greenland-shark.html>) |
| `bio-015` | イルカの赤ちゃん、先に出てくるのは？ | [uk.whales.org](<https://uk.whales.org/whales-dolphins/how-do-dolphins-give-birth>) |
| `bio-016` | シロナガスクジラ誕生！長いのは？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/giraffe>) ・ [kahaku.go.jp](<https://www.kahaku.go.jp/research/db/zoology/marmam/pictorial_book/b_musculus.html>) |
| `bio-020` | ラッコが取った貝をしまうポケットは？ | [fws.gov](<https://www.fws.gov/species/southern-sea-otter-enhydra-lutris-nereis>) |
| `bio-021` | お昼寝するラッコ、流されない工夫は？ | [fws.gov](<https://www.fws.gov/species/southern-sea-otter-enhydra-lutris-nereis>) ・ [aquariumofpacific.org](<https://www.aquariumofpacific.org/onlinelearningcenter/species/southern_sea_otter>) |
| `bio-022` | 生まれたてのラッコ、海ではどうなる？ | [marinemammalcenter.org](<https://www.marinemammalcenter.org/animal-care/learn-about-marine-mammals/sea-otters>) |
| `bio-023` | 毛の本数が多いのは？ | [whc.vetmed.ucdavis.edu](<https://whc.vetmed.ucdavis.edu/programs-projects/ca-conservation/sea-otter/facts>) |
| `bio-024` | 産卵するウミガメの涙、何を出してる？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/reptiles/sea-turtles>) |
| `bio-025` | 頭を甲羅の中に引っ込められるのは？ | [seaworld.org](<https://seaworld.org/animals/all-about/sea-turtles/characteristics>) ・ [oneearth.org](<https://www.oneearth.org/species-of-the-week-galapagos-giant-tortoise>) |
| `bio-026` | 東京タワーの高さより深く潜ったのは？ | [antarctica.gov.au](<https://www.antarctica.gov.au/about-antarctica/animals/penguins/emperor-penguin>) ・ [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/towerpedia>) ・ [fws.gov](<https://www.fws.gov/sites/default/files/documents/SEA%20OTTER%20REINTRO%20REPORT%202022%20508%20compliant%20-%20FINAL%2007082022%20with%20cover.pdf>) |
| `bio-028` | ダチョウの卵１個、鶏卵何個分の重さ？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/ostrich>) ・ [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/how-fast-ostrich-and-more-fun-facts>) |
| `bio-029` | ダチョウ、大きいのはどっち？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/ostrich?qt-learn_more_about_the_animal=0>) |
| `bio-030` | ダチョウ、片足の指は何本？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/ostrich>) |
| `bio-032` | フクロウの首、片側にどこまで回る？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/owl>) |
| `bio-033` | フクロウの羽のギザギザ、何のため？ | [netapp.audubon.org](<http://netapp.audubon.org/AudubonAdventures/owl_essay.htm>) |
| `bio-035` | フクロウが丸のみした獲物の骨や毛は？ | [barnowltrust.org.uk](<https://www.barnowltrust.org.uk/owl-facts-for-kids/owl-pellets>) |
| `bio-036` | ノドアカハチドリ、巣をまとめる糸は？ | [allaboutbirds.org](<https://www.allaboutbirds.org/guide/Ruby-throated_Hummingbird/lifehistory>) |
| `bio-037` | ハトのひな、親からもらう最初の食事は？ | [audubon.org](<https://www.audubon.org/news/pigeon-milk-nutritious-treat-chicks>) |
| `bio-038` | 実験でカラスが針金を曲げて作ったのは？ | [users.ox.ac.uk](<https://users.ox.ac.uk/~kgroup/tools/tool_manufacture.shtml>) |
| `bio-039` | 進化の上で鳥に近いのはどっち？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/crocodilian>) |
| `bio-040` | 母ワニが赤ちゃんを水辺へ運ぶ方法は？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/crocodilian>) |
| `bio-041` | ヘビが舌をチロチロ。何を調べる？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/do-snakes-have-ears-and-other-sensational-serpent-questions>) |
| `bio-042` | ヘビが寝るときの目は？ | [nhm.ac.uk](<https://www.nhm.ac.uk/discover/snakes-senses-stretchy-jaws-deadly-venom.html>) |
| `bio-043` | ヤモリがガラスを登れる足裏の秘密は？ | [britannica.com](<https://www.britannica.com/animal/gecko>) |
| `bio-044` | カエル、水を取り込む主な場所は？ | [burkemuseum.org](<https://www.burkemuseum.org/collections-and-research/biology/herpetology/all-about-amphibians/all-about-frogs>) |
| `bio-045` | カエルが目玉を引っ込める意外な場面は？ | [burkemuseum.org](<https://www.burkemuseum.org/collections-and-research/biology/herpetology/all-about-amphibians/all-about-frogs>) |
| `bio-046` | 夏にセミが大合唱！鳴くのはどっち？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%9B%E3%81%BF-2055392>) ・ [fng.or.jp](<https://fng.or.jp/shinjuku/wp-content/uploads/2026/08/20260814y13.pdf>) |
| `bio-047` | セミが鳴くとき震わせるのは？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%9B%E3%81%BF-2055392>) ・ [fng.or.jp](<https://fng.or.jp/shinjuku/wp-content/uploads/2026/08/20260814y13.pdf>) |
| `bio-048` | 飛び立つセミからピュッ！あの液体は？ | [fng.or.jp](<https://fng.or.jp/shinjuku/wp-content/uploads/2026/08/20260814y13.pdf>) |
| `bio-049` | 同じ種のコオロギ、鳴くテンポが速いのは？ | [entomology.unl.edu](<https://entomology.unl.edu/sites/unl.edu.ianr.casnr.entomology/files/media/file/Crickets%20and%20Temperature.pdf>) ・ [noaa.gov](<https://www.noaa.gov/education/explainers/can-crickets-tell-temperature-answer-is-in-their-chirp>) |
| `bio-050` | ゲンジボタル、点滅が速いのはどちら？ | [nhk.or.jp](<https://www.nhk.or.jp/citizenlab/hotaru/kiji_20240513_3.html>) ・ [nacsj.or.jp](<https://www.nacsj.or.jp/magazine/25586>) |
| `bio-052` | オニヤンマの幼虫、急発進の秘密は？ | [tokyo-zoo.net](<https://www.tokyo-zoo.net/topics/news/tama/4986_22062_2014-01-31.html>) |
| `bio-054` | カイコの繭１個、糸の長さの目安は？ | [tokyotower.co.jp](<https://www.tokyotower.co.jp/plan/towerpedia>) ・ [britannica.com](<https://www.britannica.com/animal/silkworm-moth>) |
| `bio-057` | ミツバチが花の模様を見るのに使える光は？ | [biokids.umich.edu](<https://www.biokids.umich.edu/critters/Apis_mellifera>) |
| `bio-059` | ハキリアリ、切った葉で何をする？ | [britannica.com](<http://www.britannica.com/animal/leafcutter-ant>) ・ [striresearch.si.edu](<https://striresearch.si.edu/rainforest/how_animals_adapt>) |
| `bio-060` | グンタイアリの橋、材料は？ | [princeton.edu](<https://www.princeton.edu/news/2015/11/30/ants-build-living-bridges-their-bodies-speak-volumes-about-group-intelligence>) |
| `bio-061` | シロアリは実はどっちの仲間？ | [shigei.or.jp](<https://www.shigei.or.jp/ento_museum/sekai12.htm>) |
| `bio-062` | 子グモが空を旅するときに使うのは？ | [nhm.ac.uk](<https://www.nhm.ac.uk/discover/what-are-spider-webs-made-of.html>) |
| `bio-063` | 人の血を吸う蚊はどっち？ | [cdc.gov](<https://www.cdc.gov/mosquitoes/about/index.html>) ・ [bradfordcountyfl.gov](<https://bradfordcountyfl.gov/public-works/mosquito-control>) |
| `bio-064` | 蚊が刺す針、実は何本セット？ | [pmc.ncbi.nlm.nih.gov](<https://pmc.ncbi.nlm.nih.gov/articles/PMC12352024>) ・ [pmc.ncbi.nlm.nih.gov](<https://pmc.ncbi.nlm.nih.gov/articles/PMC9267633/>) |
| `bio-066` | カタツムリの目があるのは？ | [mdc.mo.gov](<https://mdc.mo.gov/discover-nature/field-guide/land-snails-slugs>) |
| `bio-067` | カタツムリの歯、どちらに近い？ | [mdc.mo.gov](<https://mdc.mo.gov/discover-nature/field-guide/land-snails-slugs>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%8B%E3%81%9F%E3%81%A4%E3%82%80%E3%82%8A-701463>) |
| `bio-068` | 大人のダンゴムシ、脚は全部で？ | [fieldofmar-e.schools.nsw.gov.au](<https://fieldofmar-e.schools.nsw.gov.au/fact-sheets/invertebrates/pill-bugs-fact-sheet>) ・ [ipm.ucanr.edu](<https://ipm.ucanr.edu/home-and-landscape/pillbugs-and-sowbugs>) |
| `bio-069` | 身長が少し高くなりがちなのは？ | [pmc.ncbi.nlm.nih.gov](<https://pmc.ncbi.nlm.nih.gov/articles/PMC4296262>) |
| `bio-070` | 靴がきつくなりやすいのは？ | [pubmed.ncbi.nlm.nih.gov](<https://pubmed.ncbi.nlm.nih.gov/11686451>) ・ [bmcmusculoskeletdisord.biomedcentral.com](<https://bmcmusculoskeletdisord.biomedcentral.com/articles/10.1186/s12891-024-07971-4>) |
| `bio-071` | 爪が速く伸びるのはどっち？ | [onlinelibrary.wiley.com](<https://onlinelibrary.wiley.com/doi/full/10.1111/j.1468-3083.2009.03426.x>) |
| `bio-072` | １か月で長く伸びるのは？ | [onlinelibrary.wiley.com](<https://onlinelibrary.wiley.com/doi/full/10.1111/j.1468-3083.2009.03426.x>) ・ [atsdr.cdc.gov](<https://www.atsdr.cdc.gov/hac/hair_analysis/2.4.html>) |
| `bio-073` | 骨の数が多いのはどっち？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/25176-bones>) |
| `bio-075` | 一卵性の双子、指紋はどうなる？ | [medlineplus.gov](<https://medlineplus.gov/genetics/understanding/traits/fingerprints>) |
| `bio-078` | 自分でくすぐると平気なことが多いのは？ | [science.org](<https://www.science.org/doi/full/10.1126/sciadv.adt0350?doi=10.1126%2Fsciadv.adt0350>) |
| `bio-080` | 録音した自分の声、普段よりどう聞こえる？ | [scientificamerican.com](<https://www.scientificamerican.com/article/why-does-my-voice-sound-different>) |
| `bio-081` | 貝殻を耳に当てたときの波の音、正体は？ | [livescience.com](<https://www.livescience.com/33041-why-do-seashells-sound-like-the-ocean.html>) ・ [abc.net.au](<https://www.abc.net.au/science/archive/articles/2012/05/15/3500938.htm>) |
| `bio-083` | 目の奥に映る景色、上下はどうなる？ | [faculty.washington.edu](<http://faculty.washington.edu/chudler/eyetr.html>) |
| `bio-084` | まばたきが少なくなりがちなのは？ | [pmc.ncbi.nlm.nih.gov](<https://pmc.ncbi.nlm.nih.gov/articles/PMC9927758>) |
| `bio-085` | 急にまぶしくなると出る人がいるのは？ | [health.clevelandclinic.org](<https://health.clevelandclinic.org/why-does-the-sun-cause-me-to-sneeze>) |
| `bio-086` | 大人の心臓、大きさの目安は？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/21704-heart>) ・ [health.clevelandclinic.org](<https://health.clevelandclinic.org/fun-facts-about-your-heart>) |
| `bio-088` | アイスで頭がキーン！きっかけは？ | [hopkinsmedicine.org](<https://www.hopkinsmedicine.org/health/conditions-and-diseases/how-to-ease-brain-freeze>) |
| `bio-089` | 甘さが分かるのは舌のどこ？ | [ncbi.nlm.nih.gov](<https://www.ncbi.nlm.nih.gov/books/NBK279408>) |
| `bio-091` | 野生で赤道近くにも暮らすのは？ | [worldwildlife.org](<https://www.worldwildlife.org/species/polar-bear>) ・ [britannica.com](<https://www.britannica.com/animal/Galapagos-penguin>) |
| `bio-092` | １つの卵と赤ちゃん、重いのは？ | [tokyo-zoo.net](<https://www.tokyo-zoo.net/ueno/panda/history/know/index.html>) ・ [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/ostrich>) |
| `body-002` | 乳歯が全部生えそろうと何本？ | [bbc.co.uk](<https://www.bbc.co.uk/bitesize/articles/z9yv6rd>) ・ [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/24655-teeth>) |
| `body-005` | 人の体でいちばん硬いのは？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/24655-teeth>) ・ [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/24798-tooth-enamel>) |
| `body-009` | 甘味や苦味と同じ「基本の味」は？ | [health.nih.gov](<https://health.nih.gov/health-topics-a-z/smell-and-taste-disorders>) ・ [ncbi.nlm.nih.gov](<https://www.ncbi.nlm.nih.gov/books/NBK279408>) |
| `body-018` | 大人の内臓、重いのはどっち？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/21481-liver>) ・ [openstax.org](<https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy>) |
| `body-021` | 左右の肺、大きいのはどっち？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/21704-heart>) |
| `body-023` | しゃっくりの「ヒクッ」、急に縮むのは？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/diseases/17672-hiccups>) |
| `body-032` | 人の体でいちばん小さな骨はどこ？ | [health.clevelandclinic.org](<https://health.clevelandclinic.org/13-strange-interesting-facts-bones-infographic>) |
| `body-036` | 手の指で骨が１個少ないのは？ | [kidshealth.org](<https://kidshealth.org/en/kids/bones.html?scrlybrkr=ed5b7b82>) |
| `body-042` | 涙が鼻へ流れる入口は目のどっち側？ | [my.clevelandclinic.org](<https://my.clevelandclinic.org/health/body/24415-lacrimal-apparatus>) |
| `ocean-001` | タコの心臓、全部でいくつ？ | [montereybayaquarium.org](<https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/day-octopus>) |
| `ocean-002` | 酸素を運ぶタコの血、何色？ | [nhm.ac.uk](<https://www.nhm.ac.uk/discover/octopuses-keep-surprising-us-here-are-eight-examples-how.html>) |
| `ocean-003` | タコが吸盤で感じ取れるのは？ | [nhm.ac.uk](<https://www.nhm.ac.uk/discover/octopuses-keep-surprising-us-here-are-eight-examples-how.html>) ・ [montereybayaquarium.org](<https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/cephalopods>) |
| `ocean-004` | タコの本当の口はどこ？ | [knsk-osaka.jp](<https://www.knsk-osaka.jp/zukan/zukan_database/osakawanikimono/385c4e95fd0b200/775c4e979420c79.html>) |
| `ocean-005` | タコの丸い「頭」、実はどこ？ | [montereybayaquarium.org](<https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/cephalopods>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%9F%E3%81%93-93147>) |
| `ocean-007` | イカが急発進！何を噴き出す？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/invertebrates/octopuses-squids-and-relatives>) |
| `ocean-010` | ミズクラゲの体、水分は何％くらい？ | [aquariumofpacific.org](<http://www.aquariumofpacific.org/onlinelearningcenter/species/moon_jelly>) ・ [repun-app.fish.hokudai.ac.jp](<https://repun-app.fish.hokudai.ac.jp/course/view.php?id=430>) |
| `ocean-011` | ミズクラゲに透けて見える四つ葉は？ | [enosui.com](<https://www.enosui.com/diaryentry.php?eid=07418>) |
| `ocean-013` | 海の花みたいなサンゴ、正体は？ | [cdhc.noaa.gov](<https://cdhc.noaa.gov/coral-biology/coral-biology>) ・ [aims.gov.au](<https://www.aims.gov.au/research-topics/marine-life/corals>) |
| `ocean-016` | 貝を食べるヒトデ、何をする？ | [ssec.si.edu](<https://ssec.si.edu/stemvisions-blog/all-about-starfish>) |
| `ocean-017` | ウニに近い仲間は？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/invertebrates/octopuses-squids-and-relatives>) ・ [oceanservice.noaa.gov](<https://oceanservice.noaa.gov/facts/starfish.html>) |
| `ocean-019` | サメ肌のザラザラ、何にそっくり？ | [dlnr.hawaii.gov](<https://dlnr.hawaii.gov/sharks/about-sharks/anatomy>) ・ [ocean.si.edu](<https://ocean.si.edu/ocean-life/sharks-rays/sharks>) |
| `ocean-021` | サメが鼻先で感じ取れるのは？ | [fisheries.noaa.gov](<https://www.fisheries.noaa.gov/feature-story/12-shark-facts-may-surprise-you>) |
| `ocean-022` | 泳ぐときに尾びれを上下に振るのは？ | [evolution.berkeley.edu](<https://evolution.berkeley.edu/what-are-evograms/the-evolution-of-whales>) |
| `ocean-023` | 眠るイルカ、脳の休ませ方は？ | [uk.whales.org](<https://uk.whales.org/whales-dolphins/how-do-dolphins-sleep>) |
| `ocean-024` | バンドウイルカ、名前代わりの音は？ | [pnas.org](<https://www.pnas.org/doi/full/10.1073/pnas.1304459110>) ・ [pnas.org](<http://www.pnas.org/content/103/21/8293.full>) |
| `ocean-027` | クジラの「潮吹き」、吹き出すのは？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/marine-mammals/whales>) |
| `ocean-028` | クジラに近い親戚はどっち？ | [evolution.berkeley.edu](<https://evolution.berkeley.edu/what-are-evograms/the-evolution-of-whales>) |
| `ocean-029` | アザラシのひげ、泳ぐ魚の何を感じる？ | [science.org](<https://www.science.org/doi/10.1126/science.1060514>) ・ [journals.biologists.com](<https://journals.biologists.com/jeb/article/210/5/781/17300/Tracking-of-biogenic-hydrodynamic-trails-in>) |
| `ocean-030` | 外から耳たぶのようなものが見えるのは？ | [fisheries.noaa.gov](<https://www.fisheries.noaa.gov/seals-sea-lions>) ・ [fisheries.noaa.gov](<https://www.fisheries.noaa.gov/feature-story/it-seal-or-sea-lion>) |
| `ocean-032` | アオウミガメ、卵が温かいと増えるのは？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/reptiles/sea-turtles>) ・ [oceanservice.noaa.gov](<https://oceanservice.noaa.gov/facts/temperature-dependent.html>) |
| `ocean-033` | カメの甲羅の一部になっているのは？ | [ocean.si.edu](<https://ocean.si.edu/ocean-life/reptiles/sea-turtles>) |
| `ocean-035` | ペンギンが水中で前に進む力の源は？ | [antarctica.gov.au](<https://www.antarctica.gov.au/about-antarctica/animals/penguins>) |
| `ocean-036` | 皇帝ペンギン、卵を温めるのは？ | [antarctica.gov.au](<https://www.antarctica.gov.au/about-antarctica/animals/penguins/emperor-penguin/breeding-cycle>) |
| `ocean-039` | ペンギンの舌のトゲ、どっち向き？ | [seaworld.org](<https://seaworld.org/animals/all-about/penguin/physical-characteristics>) |
| `ocean-040` | フラミンゴのピンク色、どこから？ | [britannica.com](<https://www.britannica.com/animal/flamingo-bird>) ・ [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/flamingo>) |
| `ocean-041` | フラミンゴのミルク、出せるのは？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/why-are-flamingos-pink-and-other-flamingo-facts>) |
| `ocean-042` | フラミンゴ、食事中の頭の向きは？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/flamingo>) |
| `ocean-043` | ハチドリが空中で静止。翼の動きは？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/hummingbird>) ・ [britannica.com](<https://www.britannica.com/animal/hummingbird>) |
| `ocean-045` | ツバメが巣作りで草に混ぜるのは？ | [wbsj.org](<https://www.wbsj.org/nature/research/tsubame/img/swallow-guide-japanese.pdf>) |
| `ocean-046` | 日本のツバメ、多くは冬をどこで？ | [wbsj.org](<https://www.wbsj.org/nature/research/tsubame/img/swallow-guide-japanese.pdf>) ・ [yamashina.or.jp](<http://www.yamashina.or.jp/ashiwa/ashiwa_index.html>) |
| `ocean-047` | チョウが葉を味見できる意外な場所は？ | [amnh.org](<https://www.amnh.org/exhibitions/butterflies/anatomy>) ・ [ias.ac.in](<https://www.ias.ac.in/article/fulltext/reso/005/08/0004-0012>) |
| `ocean-048` | チョウの羽の粉の正体は？ | [amnh.org](<https://www.amnh.org/exhibitions/butterflies/anatomy>) ・ [loc.gov](<https://www.loc.gov/everyday-mysteries/browse-all-questions/item/how-can-you-tell-the-difference-between-a-butterfly-and-a-moth>) |
| `ocean-050` | ミツバチ、仲間に遠くの花畑を教えるには？ | [content.ces.ncsu.edu](<https://content.ces.ncsu.edu/honey-bee-dance-language>) |
| `ocean-051` | 女王バチになるミツバチの幼虫、食事は？ | [genent.cals.ncsu.edu](<https://genent.cals.ncsu.edu/bug-bytes/social-insects/social-bees>) |
| `ocean-052` | アリに近い親戚はどっち？ | [ant.miyakyo-u.ac.jp](<http://ant.miyakyo-u.ac.jp/QJ/index.html>) |
| `ocean-053` | アリの行列、道しるべは？ | [cdn.environment.sa.gov.au](<https://cdn.environment.sa.gov.au/greenadelaide/images/Ants-teacher-information-pack.pdf>) |
| `ocean-056` | 丸いクモの巣、ベタベタする糸は？ | [nhm.ac.uk](<https://www.nhm.ac.uk/discover/spider-webs.html>) |
| `ocean-057` | ゲンジボタル、幼虫時代のすみかは？ | [city.kurashiki.okayama.jp](<https://www.city.kurashiki.okayama.jp/kurashi/kankyo/1003374/1003417/1012554/1010531.html>) |
| `ocean-058` | ゲンジボタル、いつから光れる？ | [town.tatsuno.lg.jp](<https://www.town.tatsuno.lg.jp/gyosei/soshiki/sangyoshinkoka/kankosite/1/1208.html>) |
| `ocean-059` | コオロギ、何をこすって鳴らす？ | [entomology.unl.edu](<https://entomology.unl.edu/sites/unl.edu.ianr.casnr.entomology/files/media/file/Crickets%20and%20Temperature.pdf>) |
| `ocean-060` | カエルになるとき、しっぽはどうなる？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/frog-and-toad>) |
| `pet-001` | 遠くのゾウの声、耳以外でも感じるのは？ | [zooatlanta.org](<https://zooatlanta.org/animal/african-elephant>) |
| `pet-002` | キリンが出産するときの姿勢は？ | [marwell.org.uk](<https://www.marwell.org.uk/animals/giraffe>) ・ [columbuszoo.org](<http://www.columbuszoo.org/animals/giraffe>) |
| `pet-003` | 生まれたてのキリンの背丈は？ | [marwell.org.uk](<https://www.marwell.org.uk/animals/giraffe>) |
| `pet-004` | キリンの首の骨の数、人と比べて？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/giraffe>) |
| `pet-005` | キリンの舌先、何色に近い？ | [columbuszoo.org](<http://www.columbuszoo.org/animals/giraffe>) |
| `pet-007` | カバの赤い「汗」、その正体は？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/hippo>) ・ [sdzwildlifeexplorers.org](<https://sdzwildlifeexplorers.org/animals/river-hippo>) |
| `pet-008` | 川の中を進むカバ、どうやって？ | [sdzwildlifeexplorers.org](<https://sdzwildlifeexplorers.org/animals/river-hippo>) |
| `pet-010` | シマウマ、しま模様の毛の下の肌は？ | [nationalzoo.si.edu](<https://www.nationalzoo.si.edu/animals/news/7-facts-celebrate-international-zebra-day>) |
| `pet-011` | シマウマの赤ちゃん、しまは何色？ | [londonzoo.org](<https://www.londonzoo.org/zoo-stories/blog/10-things-you-didnt-know-about-zebras>) |
| `pet-012` | 実験で牛にしま模様。寄ってくる虫は？ | [pref.aichi.jp](<https://www.pref.aichi.jp/soshiki/nososi/zebralikestripingcow.html>) ・ [journals.plos.org](<https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0223447>) |
| `pet-013` | 和牛の登録で指紋代わりに使うのは？ | [maff.go.jp](<https://www.maff.go.jp/j/pr/aff/1608/spe1_04.html>) |
| `pet-014` | 生まれたばかりのラクダのこぶは？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/camel>) |
| `pet-016` | コアラの前足、片方に親指役は何本？ | [taronga.org.au](<https://www.taronga.org.au/wildlife-and-conservation/animals/detail/koala>) |
| `pet-017` | コアラ、１日にどれくらい寝る？ | [zoo.org.au](<https://www.zoo.org.au/melbourne/animals-and-habitats/australian-bush/koala>) |
| `pet-018` | ウォンバットのうんち、どんな形？ | [australiangeographic.com.au](<https://www.australiangeographic.com.au/fact-file/fact-file-bare-nosed-wombat-vombatus-ursinus>) |
| `pet-019` | ウォンバットのおなかの袋、開くのは？ | [australiangeographic.com.au](<https://www.australiangeographic.com.au/fact-file/fact-file-bare-nosed-wombat-vombatus-ursinus>) ・ [nre.tas.gov.au](<https://nre.tas.gov.au/wildlife-management/fauna-of-tasmania/mammals/possums-kangaroos-and-wombats/wombat>) |
| `pet-020` | ミユビナマケモノ、うんちの場所は？ | [nationalgeographic.com](<https://www.nationalgeographic.com/animals/article/sloth-poop-moth-relationship>) |
| `pet-021` | ナマケモノの毛が緑に見えるワケは？ | [link.springer.com](<https://link.springer.com/article/10.1186/1471-2148-10-86>) |
| `pet-023` | ライオンの群れで狩りの主役は？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/lion?tab=1>) ・ [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/lion>) |
| `pet-025` | トラの写真、１頭ずつ見分ける決め手は？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/tiger>) |
| `pet-026` | タヌキのトイレの使い方は？ | [city.kochi.kochi.jp](<https://www.city.kochi.kochi.jp/deeps/17/1712/animal/news/news104_s.pdf>) |
| `pet-027` | より高い音まで聞こえるのは？ | [lsu.edu](<https://www.lsu.edu/vetmed/deafness/hearingrange.php>) |
| `pet-028` | 犬が汗をかく意外な場所は？ | [akc.org](<https://www.akc.org/expert-advice/health/do-dogs-sweat>) |
| `pet-029` | 犬が水を飲むとき、舌先はどう曲がる？ | [news.vt.edu](<https://news.vt.edu/articles/2015/12/121515-engineering-dogresearch.html>) |
| `pet-031` | 忠犬ハチ公、何犬だった？ | [city.odate.lg.jp](<https://www.city.odate.lg.jp/city/kankou/highlight/animal/p4808>) |
| `pet-032` | ダックスフンドの名前に隠れた動物は？ | [akc.org](<https://www.akc.org/expert-advice/lifestyle/fun-facts-dachshund/>) |
| `pet-033` | プードルのもともとの仕事は？ | [akc.org](<https://www.akc.org/expert-advice/dog-breeds/fun-facts-standard-poodle>) |
| `pet-034` | 猫の指、前足と後ろ足で多いのは？ | [vcahospitals.com](<https://vcahospitals.com/resources/lifestyle-cat/facts-about-your-feline-friend>) |
| `pet-035` | 猫がマタタビをこすりつけると何よけに？ | [science.org](<https://www.science.org/doi/10.1126/sciadv.abd9135>) |
| `pet-036` | 実験で猫が近づきやすかった人の表情は？ | [nature.com](<https://www.nature.com/articles/s41598-020-73426-0>) |
| `pet-038` | ウサギが空中でひねりジャンプ！気分は？ | [rspca.org.uk](<https://www.rspca.org.uk/adviceandwelfare/pets/rabbits/behaviour>) |
| `pet-039` | ウサギの「足ダン」、踏み鳴らすのは？ | [rspca.org.uk](<https://www.rspca.org.uk/adviceandwelfare/pets/rabbits/behaviour>) |
| `pet-041` | ハムスターのほお袋、どこまで伸びる？ | [merckvetmanual.com](<https://www.merckvetmanual.com/exotic-and-laboratory-animals/rodents/hamsters>) |
| `pet-043` | 妊娠期間が短いのは？ | [merckvetmanual.com](<https://www.merckvetmanual.com/all-other-pets/hamsters/breeding-and-reproduction-of-hamsters>) ・ [novascotia.ca](<https://novascotia.ca/thinkfarm/documents/Manual-Rabbit.pdf>) |
| `pet-044` | 生まれたてのキリンの角は？ | [marwell.org.uk](<https://www.marwell.org.uk/animals/giraffe>) ・ [assets.speakcdn.com](<https://assets.speakcdn.com/assets/2332/aza_giraffe_care_manual.pdf>) |
| `pet-045` | 伊豆のカピバラ風呂、誕生のきっかけは？ | [izushaboten.com](<https://izushaboten.com/animal/kapibara/kapiroten>) |
| `pet-046` | 南極で生き抜いた犬、タロとジロの関係は？ | [nipr-blog.nipr.ac.jp](<https://nipr-blog.nipr.ac.jp/science-museum/cat-4/1959114-2d10.html>) |
| `rain-001` | 夜に虹が出た！光のもとは？ | [weather.metoffice.gov.uk](<https://weather.metoffice.gov.uk/learn-about/weather/optical-effects/rainbows>) |
| `rain-002` | 空の８割が雲。天気の判定は？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/faq/faq13.html>) |
| `rain-003` | 「富士山が笠をかぶると」何の前触れ？ | [cbr.mlit.go.jp](<https://www.cbr.mlit.go.jp/fujisabo/bosai/fuji_info/chisiki/b05>) |
| `rain-004` | 晴れているのに雨。「何の嫁入り」？ | [weathernews.jp](<https://weathernews.jp/s/topics/202107/120285>) |
| `rain-005` | 降り始めの雨のにおい、主にどこから？ | [metoffice.gov.uk](<https://www.metoffice.gov.uk/weather/learn-about/weather/types-of-weather/rain/petrichor>) ・ [weather.metoffice.gov.uk](<https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/rain>) |
| `rain-006` | 天気予報、雨が何度も降ったりやんだりは？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/kurashi/yoho.html>) |
| `rain-007` | 気象庁の「夕方」、何時から？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/kurashi/yoho.html>) |
| `rain-008` | 予報で雨脚が強いのはどっち？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/yougo_hp/amehyo.html>) |
| `rain-009` | 発達した入道雲、てっぺんの高さは？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/tenki_chuui/tenki_chuui_p2.html>) |
| `rain-010` | スカイツリーで観測した雷の方向は？ | [criepi.denken.or.jp](<https://criepi.denken.or.jp/hokokusho/pb/reportDetail?reportNoUkCode=H14015>) |
| `rain-011` | 砂浜に落雷！砂が変身するのは？ | [geology.utah.gov](<https://geology.utah.gov/map-pub/survey-notes/glad-you-asked/what-are-fulgurites-and-where-can-they-be-found>) ・ [britannica.com](<https://www.britannica.com/science/fulgurite>) |
| `rain-012` | 「春一番」はどっちから吹く？ | [jma.go.jp](<https://www.jma.go.jp/jma/kids/kids/faq/a3_05.html>) |
| `rain-014` | 台風が熱帯低気圧を経て復活。番号は？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/typhoon/1-5.html>) |
| `rain-017` | 最高気温４０度以上。気象庁の呼び名は？ | [jma.go.jp](<https://www.jma.go.jp/jma/press/2604/17a/40degree_name.html>) |
| `rain-018` | 熱帯夜、夜の最低気温が何度以上？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/yougo_hp/kion.html>) |
| `rain-020` | 雪が積もると静か。音を吸いやすいのは？ | [nsidc.org](<https://nsidc.org/learn/parts-cryosphere/snow/quick-facts-about-snow>) |
| `rain-021` | 氷山の体積、水面の上は何割ほど？ | [ocean.si.edu](<https://ocean.si.edu/ecosystems/poles/arctic-and-antarctic>) |
| `rain-022` | 北海道に来る流氷、何が凍ったもの？ | [giza-ryuhyo.com](<https://giza-ryuhyo.com/seaice>) ・ [okhotsk.pref.hokkaido.lg.jp](<https://www.okhotsk.pref.hokkaido.lg.jp/fs/1/0/9/7/3/4/6/9/_/%E6%B5%81%E6%B0%B7%E3%81%8C%E3%81%A7%E3%81%8D%E3%82%8B%E3%81%BE%E3%81%A7%E3%83%BB%E5%BD%B9%E5%89%B2%E3%81%A8%E3%82%81%E3%81%90%E3%81%BF.pdf>) |
| `rain-023` | 高さと深さ、距離が大きいのは？ | [gsi.go.jp](<https://www.gsi.go.jp/WNEW/PRESS-RELEASE/keikaku61003.html>) ・ [oceanservice.noaa.gov](<https://oceanservice.noaa.gov/facts/oceandepth.html>) |
| `rain-025` | 南の島の白い砂、意外な材料は？ | [manoa.hawaii.edu](<https://manoa.hawaii.edu/exploringourfluidearth/physical/coastal-interactions/beaches-and-sand/weird-science-parrotfish-and-sand>) ・ [oceanservice.noaa.gov](<https://oceanservice.noaa.gov/facts/sand.html>) |
| `rain-027` | 落差３ｋｍを超す巨大な滝、あるのは？ | [oceanservice.noaa.gov](<https://oceanservice.noaa.gov/facts/largest-waterfall.html>) |
| `rain-028` | ルビーと同じ種類の鉱物は？ | [gia.edu](<https://www.gia.edu/sapphire>) ・ [gia.edu](<https://www.gia.edu/gems-gemology/winter-2019-geology-of-corundum-and-emerald-gem-deposits>) |
| `rain-030` | 実際に台風についた名前は？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/typhoon/1-5.html>) ・ [jma.go.jp](<https://www.jma.go.jp/jma/press/2312/22b/20231222_tcmatome.pdf>) |
| `sky-002` | 二重の虹、外側の色の順番は？ | [weather.metoffice.gov.uk](<https://weather.metoffice.gov.uk/learn-about/weather/optical-effects/rainbows>) |
| `sky-004` | 飛行機から虹が丸ごと見えたら、形は？ | [weather.metoffice.gov.uk](<https://weather.metoffice.gov.uk/learn-about/weather/optical-effects/rainbows>) |
| `sky-009` | 「霧」と「もや」、見通しが悪いのは？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/yougo_hp/kori.html>) |
| `sky-020` | 天気予報で「北の風」、どっちが北？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/amedas/kaisetsu.html>) |
| `sky-022` | 雪の結晶、基本の形はどっち？ | [weather.metoffice.gov.uk](<https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/snow/snowflake>) |
| `sky-023` | 暖かい日陰、長持ちする雪だるまは？ | [niusteam.niu.edu](<https://niusteam.niu.edu/snowman-science-investigations>) ・ [assets.ctfassets.net](<https://assets.ctfassets.net/pc40tpn1u6ef/file-74892/f77ebd8279b489a4a2c0df1e69a45ca2/Teachers__notes>) |
| `sky-024` | 「ひょう」と「あられ」、大粒なのは？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/yougo_hp/kousui.html>) |
| `sky-033` | 気象庁の「真夏日」、最高気温は何度以上？ | [jma.go.jp](<https://www.jma.go.jp/jma/kishou/know/yougo_hp/kion.html>) |
| `sky-044` | 同じ大きさの塊、重いのは？ | [tanaka.co.jp](<https://www.tanaka.co.jp/company/assets/pdf/group_guide.pdf>) |
| `wild-001` | 妊娠期間が長いのは？ | [tokyo-zoo.net](<https://www.tokyo-zoo.net/tama/encyclopedia/african-bush-elephant/index.html>) ・ [tokyo-zoo.net](<https://www.tokyo-zoo.net/tama/encyclopedia/giraffe/index.html>) |
| `wild-002` | キリンが水を飲むとき、前脚は？ | [britannica.com](<https://www.britannica.com/animal/giraffe>) ・ [kotobank.jp](<https://kotobank.jp/word/%E3%81%8D%E3%82%8A%E3%82%93-705027>) |
| `wild-003` | ゾウの牙、もともとは？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/elephant>) ・ [zooatlanta.org](<https://zooatlanta.org/animal/african-elephant>) |
| `wild-005` | ゾウが耳をパタパタ。暑い日の効果は？ | [sanparks.org](<https://www.sanparks.org/conservation/parks/kruger/letaba-elephant-hall/about-elephants/african-elephant-biology>) |
| `wild-006` | アフリカゾウの奥歯、生え替わる向きは？ | [sanparks.org](<https://www.sanparks.org/conservation/parks/kruger/letaba-elephant-hall/about-elephants/african-elephant-biology>) |
| `wild-014` | ヒツジの瞳、明るい所ではどんな形？ | [science.org](<https://www.science.org/doi/10.1126/sciadv.1500391>) ・ [news.berkeley.edu](<https://news.berkeley.edu/2015/08/07/pupil-shape-and-ecological-niche>) |
| `wild-016` | 牛の胃、いくつの部屋に分かれる？ | [extension.umn.edu](<https://extension.umn.edu/agriculture/animals-and-livestock/dairy/the-ruminant-digestive-system>) |
| `wild-019` | 砂嵐でラクダが閉じられるのは？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/camel>) ・ [nhm.ac.uk](<https://www.nhm.ac.uk/discover/how-do-camels-survive-in-deserts.html>) |
| `wild-022` | パンダの赤ちゃん、生まれた瞬間は？ | [tokyo-zoo.net](<https://www.tokyo-zoo.net/ueno/panda/history/know/index.html>) |
| `wild-023` | パンダの「第６の指」の正体は？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/50-panda-facts-celebrate-50-years-giant-pandas-smithsonians-national-zoo>) |
| `wild-025` | 「パンダ」の名前、先にもらったのは？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/red-panda-bear-and-more-red-panda-facts>) |
| `wild-026` | クマ科に入るパンダはどっち？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/red-panda-bear-and-more-red-panda-facts>) |
| `wild-029` | コアラの離乳食「パップ」って？ | [australiangeographic.com.au](<https://www.australiangeographic.com.au/news/2022/07/pap-not-poop-the-gift-a-mother-koala-gives-her-joey>) |
| `wild-030` | コアラと人、指のどこがよく似ている？ | [savethekoala.com](<https://www.savethekoala.com/about-koalas/physical-characteristics-koala>) |
| `wild-032` | 生まれたてのアカカンガルー、重さは？ | [brainmuseum.org](<http://brainmuseum.org/Specimens/diprotodontia/redkangaroo/index.html>) ・ [mof.go.jp](<https://www.mof.go.jp/policy/currency/coin/general_coin/list.htm>) |
| `wild-033` | ゴリラが胸をたたくときの手は？ | [animals.sandiegozoo.org](<https://animals.sandiegozoo.org/animals/gorilla>) ・ [zoo.city.kyoto.lg.jp](<https://zoo.city.kyoto.lg.jp/zoo/enjoy/blog/breeder-blog/20201017-42363.html>) |
| `wild-034` | ゴリラの「シルバーバック」って？ | [zooatlanta.org](<https://zooatlanta.org/animal/western-lowland-gorilla>) |
| `wild-035` | ゴリラの寝床、作り替えるのは？ | [nationalzoo.si.edu](<https://nationalzoo.si.edu/animals/news/gorillastory-nest-building>) |
| `wild-042` | 猫の舌のザラザラ、どっち向き？ | [pnas.org](<https://www.pnas.org/doi/10.1073/pnas.1809544115>) |
| `wild-043` | 猫のひげ、顔以外のどこにある？ | [vcahospitals.com](<https://vcahospitals.com/know-your-pet/why-do-cats-have-whiskers>) ・ [livescience.com](<https://www.livescience.com/animals/cats/why-do-cats-have-leg-whiskers>) |
| `wild-044` | 三毛猫、圧倒的に多いのは？ | [kyushu-u.ac.jp](<https://www.kyushu-u.ac.jp/ja/researches/view/1261>) |
| `wild-046` | 犬が見分けやすい色のペアは？ | [akc.org](<https://www.akc.org/expert-advice/health/can-dogs-see-color>) ・ [npsa.gov.uk](<https://www.npsa.gov.uk/resources/introduction-how-dogs-see>) |
| `wild-047` | 永久歯が全部そろうと多いのは？ | [vcahospitals.com](<https://vcahospitals.com/resources/preventive-dog/dental/fun-facts-about-your-pets-teeth>) |
| `wild-049` | ウサギの上の前歯、全部で何本？ | [kb.rspca.org.au](<https://kb.rspca.org.au/knowledge-base/what-dental-problems-do-rabbits-get>) |
| `wild-050` | 奥歯まで一生伸び続けるのは？ | [kb.rspca.org.au](<https://kb.rspca.org.au/knowledge-base/what-dental-problems-do-rabbits-get>) |
| `wild-051` | タヌキ、どっちの仲間？ | [biodiversity.pref.fukuoka.lg.jp](<https://biodiversity.pref.fukuoka.lg.jp/futsushu/picturebook/tanuki.html>) |
| `wild-052` | 「たぬき寝入り」のもとになった行動は？ | [kotobank.jp](<https://kotobank.jp/word/%E3%81%9F%E3%81%AC%E3%81%8D-720364>) |
| `wild-053` | 泳ぐホッキョクグマ、水をかくのは？ | [polarbearsinternational.org](<https://polarbearsinternational.org/news-media/articles/surprising-facts-about-polar-bears>) |
| `wild-057` | イタチの仲間なのは？ | [doi.gov](<http://www.doi.gov/blog/12-facts-about-otters-sea-otter-awareness-week>) |
| `wild-058` | ラッコが毛づくろいで毛の間にためるのは？ | [aquariumofpacific.org](<https://www.aquariumofpacific.org/exhibits/otters/southern_sea_otter>) |

## 従来からの設問の確認先

滋賀県内の面積は県全体と湖を区別する。人口は同じ時点、同じ地域の単位で比較する。ソーセージは人工ケーシングの場合の太さで比較する。

| ID | 問題文 | 正解 | 参考資料 |
|---|---|---|---|
| `agari` | すし屋で「あがり」といえば？ | お茶 | [nippon.com](https://www.nippon.com/ja/articles/-/9496)、[寿司用語](https://nipponharmony.com/japanesefood/sushi-terms) |
| `arms` | ふつう、腕の数が多いのは？ | スルメイカ | [環境省](https://www.env.go.jp/water/heisa/heisa_net/setouchiNet/seto/g1/g1chapter1/ikimono/tako.html)、[コトバンク](https://kotobank.jp/word/%E3%81%84%E3%81%8B-1267418) |
| `austria` | ほぼ同じ面積。少し広いのは？ | オーストリア | [北海道庁](https://www.pref.hokkaido.lg.jp/ss/tkk/databook/223724.html)、[オーストリア統計局](https://www.statistik.at/fileadmin/publications/OZDF-EN-25-26.pdf) |
| `biwa` | 滋賀県の中で広いのは？ | 陸地 | [滋賀県](https://www.pref.shiga.lg.jp/de51/2878.html) |
| `buns` | ハンバーガーのパンの呼び名は？ | バンズ | [日本マクドナルド](https://www.mcdonalds.co.jp/products/1010)、[バンズの用語](https://delaymania.com/202311/gourmet/hamburger-terms) |
| `coin-weight` | 片手に１枚ずつ。重い硬貨は？ | ５０円玉 | [造幣局](https://www.mint.go.jp/operations/production/operations_coin_presently-minted.html) |
| `cu-banknote` | 日本で最初の一万円札の顔は？ | 聖徳太子 | [日本銀行の一万円券の肖像と発行開始日](https://www.boj.or.jp/note_tfjgs/note/valid/past_issue/pbn_10000.htm) |
| `cu-basket` | バスケ誕生当時、シュートが入ると？ | かごに残る | [スプリングフィールド大学のバスケットボール誕生史](https://springfield.edu/about/birthplace-of-basketball) |
| `cu-bullseye` | 五輪のアーチェリー、的の中心は何色？ | 黄色 | [世界アーチェリー連盟の標的と採点](https://www.worldarchery.sport/sport/disciplines/target-archery) |
| `cu-corner` | サッカーで直接得点できるのは？ | コーナーキック | [イングランドサッカー協会の競技規則第１７条](http://www.thefa.com/-/media/files/thefaportal/governance-docs/laws-of-the-game/2026-27/law-17---the-corner-kick.ashx) ／ [国際サッカー評議会の競技規則第１５条](https://downloads.theifab.com/downloads/laws-of-the-game-202627-japanese?l=en) |
| `cu-court-games` | 先に考案されたスポーツは？ | バスケットボール | [スプリングフィールド大学のバスケットボール誕生史](https://springfield.edu/about/birthplace-of-basketball) ／ [国際バレーボール連盟の競技史](https://www.fivb.com/volleyball/the-game/history) |
| `cu-go-stones` | 碁石、わずかに大きいのは？ | 黒石 | [日本棋院の碁石の標準寸法と理由](https://www.nihonkiin.or.jp/teach/lesson/school/knowledge.html) |
| `cu-home-plate` | 野球のホームベース、何角形？ | 五角形 | [米大リーグの公式野球規則の本塁の規定](https://mktg.mlbstatic.com/mlb/official-information/2026-official-baseball-rules.pdf) |
| `cu-hotline` | 初代ウォークマンのマイクは何用？ | 会話用 | [ソニーの初代ウォークマンの会話機能](https://www.sony.jp/feature/mysony/number/walkman_2606/) ／ [ソニーの発売２０周年資料](https://www.sony.com/ja/SonyInfo/News/Press/199907/99-059/) |
| `cu-lowest` | ８８鍵ピアノ、一番左の音は？ | ラ | [朝日小学生新聞のピアノの音域解説](https://www.asahi.com/asagakuplus/article/asasho/16621799) |
| `cu-monuments` | 完成を祝う式典が先に開かれたのは？ | 自由の女神 | [米国立公園局の自由の女神の記録](https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm) ／ [米国立公園局の像の骨組みの解説](https://www.nps.gov/stli/learn/historyculture/places_creating_statue.htm) ／ [エッフェル塔公式の完成式の記録](https://www.toureiffel.paris/en/news/history-and-culture/133-years-and-1083-feet) |
| `cu-pavilion` | 今の建物がより古いのはどっち？ | 銀閣 | [文化遺産オンラインの銀閣](https://online.bunka.go.jp/heritages/detail/189483) ／ [京都市の鹿苑寺の解説](https://www.city.kyoto.lg.jp/bunshi/page/0000005633.html) ／ [文化庁の金閣再建記録](https://kunishitei.bunka.go.jp/bsys/maindetails/911/16) |
| `cu-penny` | 世界初の郵便切手になかった表示は？ | 国名 | [郵政博物館の世界最初の郵便切手の解説](https://www.postalmuseum.jp/column/collection/first-stamp.html) |
| `cu-photo-finish` | １００ｍ走のゴール、先着を決めるのは？ | 胴体 | [日本陸上競技連盟のフィニッシュ判定](https://www.jaaf.or.jp/guide/rule?category=1) |
| `cu-piano-hammer` | グランドピアノの中で弦をどう鳴らす？ | ハンマーで打つ | [ヤマハのピアノの仕組み](https://www.yamaha.com/ja/musical_instrument_guide/piano/mechanism/mechanism002.html) ／ [ヤマハのチェンバロの解説](https://www.yamaha.com/ja/musical_instrument_guide/piano/structure) |
| `cu-poplar` | 『モナ・リザ』が描かれたのは？ | 木の板 | [ルーヴル美術館のモナ・リザの解説](https://www.louvre.fr/en/explore/the-palace/from-the-mona-lisa-to-the-wedding-feast-at-cana) |
| `cu-silver` | 第１回近代五輪の優勝メダルは？ | 銀メダル | [アテネ大会公式報告書](https://stillmed.olympic.org/Documents/Reports/Official%20Past%20Games%20Reports/Summer/1896/ENG/1896-RO-S-Athens_II.pdf) ／ [オリンピック研究センターのメダル史](https://library.olympics.com/digitalCollection/DigitalCollectionAttachmentDownloadHandler.ashx?documentId=208676&parentDocumentId=161820&skipCopyright=true&skipWatermark=true) |
| `cu-songkran` | タイの水かけ祭りは何のお祝い？ | お正月 | [タイ国政府観光庁の祭り紹介](https://www.thailandtravel.or.jp/thai-festival-01) ／ [ユネスコの無形文化遺産の解説](https://ich.unesco.org/en/RL/songkran-in-thailand-traditional-thai-new-year-festival-01719) |
| `cu-sumo-roof` | 両国国技館の土俵の屋根、支え方は？ | 天井からつる | [日本相撲協会の沿革](https://www.sumo.or.jp/IrohaKyokai/history) ／ [読売新聞のつり屋根の解説](https://www.yomiuri.co.jp/sports/sumo/20230525-OYT1T50028) |
| `cu-sun-tower` | 「太陽の塔」の背中の太陽は何色？ | 黒色 | [太陽の塔公式の外観と４つの顔](https://taiyounotou-expo70.jp/about) |
| `cu-tap` | タップダンスの靴底で音を出すのは？ | 金属の板 | [ブリタニカのタップダンス解説](https://www.britannica.com/art/tap-dance) |
| `cu-thinker` | ロダンの「考える人」、右ひじはどこ？ | 左ひざ | [クリーブランド美術館の考える人の姿勢の解説](https://www.clevelandart.org/print/art/1979.138) |
| `cu-triangle` | 楽器のトライアングル、角は？ | １つ開いている | [ブリタニカの楽器解説](https://www.britannica.com/art/triangle-musical-instrument) ／ [フィルハーモニア管弦楽団の打楽器紹介](https://philharmonia.co.uk/resources/instruments/percussion) |
| `cu-tug` | 昔、五輪の正式種目だったのは？ | 綱引き | [国際オリンピック委員会の綱引き実施大会](https://www.olympics.com/en/news/antwerp-1920-tug-of-war-and-a-72-year-old-medallist) ／ [オリンピック公式の綱引きの歴史](https://www.olympics.com/ja/news/20%E4%B8%96%E7%B4%80%E5%88%9D%E9%A0%AD-%E6%97%A5%E6%9C%AC%E3%81%A6%E3%81%AF%E9%81%8B%E5%8B%95%E4%BC%9A%E3%81%A6%E3%81%8A%E3%81%AA%E3%81%97%E3%81%BF%E3%81%AE%E7%B6%B1%E5%BC%95%E3%81%8D%E3%81%8B%E3%82%AA%E3%83%AA%E3%83%B3%E3%83%92%E3%83%83%E3%82%AF%E3%82%92%E7%9B%9B%E3%82%8A%E7%AB%8B%E3%81%A6%E3%81%9F-%E6%B6%88%E3%81%88%E3%81%9F%E4%BA%94%E8%BC%AA%E7%AB%B6%E6%8A%80?uxreference=seealso) |
| `deck` | １組の札が多いのは？ | トランプ | [コトバンク](https://kotobank.jp/word/%E3%81%A8%E3%82%89%E3%82%93%E3%81%B7-1738028)、[ニンテンドーミュージアム](https://museum.nintendo.com/guide/hanafuda/index.html) |
| `die` | ふつうのサイコロ、６の裏の目は？ | １ | [さいころの定義](https://kotobank.jp/word/%E3%81%95%E3%81%84%E3%81%93%E3%82%8D-67898)、[向かい合う面](https://inokinawa.net/dice-opposite-faces-sum-7) |
| `emergency` | 東京で先に使われた通報番号は？ | １１９番 | [東京消防庁](https://tfd-saiyo.jp/about/history)、[警視庁](https://www.keishicho.metro.tokyo.lg.jp/jiken_jiko/110/110kj.html) |
| `expedition` | 人類が先に達成したのは？ | 南極点到達 | [国立国会図書館](http://www.ndl.go.jp/kaleido/entry/19/chronology.html)、[ギネス世界記録](https://www.guinnessworldrecords.com/world-records/first-ascent-of-mount-everest) |
| `greeting` | 取引先へのメール、書き出しの定番は？ | お世話になっております | [挨拶の違い](https://oggi.jp/6291487)、[日本ビジネスメール協会](https://business-mail.jp/phrase/10936) |
| `island-count` | ２０２０年、人口が多い島は？ | 宮古島 | [沖縄県の指定離島一覧](https://www.pref.okinawa.lg.jp/_res/projects/default_project/_page_/001/033/624/01_chapter1_r7.pdf)、[有人島一覧](https://uub.jp/prf/island1.html) |
| `lake-size` | 面積が広いのは？ | 琵琶湖 | [国土地理院](https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20261001.pdf)、[東京都](https://www.metro.tokyo.lg.jp/tosei/tokyoto/profile/gaiyo/kushichoson) |
| `lights` | 日本の横型３色信号、一番右は？ | 赤 | [愛媛県警](http://www.police.pref.ehime.jp/profile/qanda.htm) |
| `milk` | 紙パックの上に半円のくぼみ。中身は？ | 牛乳 | [Jミルク](https://www.j-milk.jp/knowledge/products/8d863s000007z1wa.html) |
| `mud-boat` | 「かちかち山」で泥舟に乗るのは？ | タヌキ | [福娘童話集](http://hukumusume.com/douwa/pc/jap/04/01.htm)、[コトバンク](https://kotobank.jp/word/%E3%81%8B%E3%81%A1%E3%81%8B%E3%81%A1%E5%B1%B1-45064) |
| `noodles` | 博多ラーメン、麺が硬いのは？ | はりがね | [福岡の麺の硬さ](https://marugoto-fukuoka.com/ramen-firmness)、[高松食堂の解説](https://www.takamatsushokudou.com/news/1584) |
| `nozomi` | 「のぞみ」が停まる駅は？ | 品川駅 | [JR東海](https://saiyo.jr-central.co.jp/company/business/shinkansen.html)、[JR東海 停車駅](https://travel.jr-central.co.jp/plan/tokushu/shinkansen/station) |
| `panda` | パンダのしっぽ、何色だっけ？ | 白 | [王子動物園](https://www.kobe-ojizoo.jp/animal/panda) |
| `patrol` | ２０２６年４月、大阪府警で多いのは？ | パトカー | [大阪府警](https://www.police.pref.osaka.lg.jp/sogo/oshirase/koho/kidscorner/guidance/question/jiten/2491.html) |
| `post` | 日本の郵便番号、ハイフンの前は何桁？ | ３桁 | [日本郵便](https://www.post.japanpost.jp/service/search/zipcode/zipmanual/p05.html) |
| `roe` | おせちの数の子、何の卵？ | ニシン | [農林水産省](https://www.maff.go.jp/j/pr/aff/2003/spe2_02.html)、[水産庁](https://www.jfa.maff.go.jp/j/koho/aff/pdf/201901.pdf) |
| `ryugu` | 浦島太郎を竜宮城で迎えたのは？ | おとひめ | [政府広報](https://www.gov-online.go.jp/eng/publicity/book/hlj/html/201407/201407_09_jp.html)、[コトバンク](https://kotobank.jp/word/%E4%B9%99%E5%A7%AB-40752) |
| `sausage` | 人工の皮の場合、太いソーセージは？ | フランクフルト | [農林水産省 JAS 0411](https://www.maff.go.jp/j/jas/jas_standard/attach/pdf/index-400.pdf)、[農林水産省の解説](https://www.maff.go.jp/j/pr/aff/2009/spe1_01.html) |
| `sc-banana` | バナナが実るのは、木と草どっち？ | 草 | [バナナ大学の多年草と仮茎の説明](https://www.banana.co.jp/basic-knowledge/botany) |
| `sc-broccoli` | ブロッコリーの先のつぶつぶは？ | つぼみ | [農畜産業振興機構のブロッコリーの花蕾と開花](https://www.alic.go.jp/koho/kikaku03_001534.html) |
| `sc-camel` | ラクダのこぶにたまっているのは？ | 脂肪 | [サンディエゴ動物園のラクダのこぶと脂肪](https://animals.sandiegozoo.org/animals/camel) |
| `sc-cone` | 松ぼっくり、雨にぬれると？ | かさが閉じる | [北海道大学の松ぼっくりの開閉実験](https://costep.open-ed.hokudai.ac.jp/like_hokudai/article/11687)、[日本植物生理学会のまつかさの解説](https://jspp.org/hiroba/q_and_a/detail.html?id=1378) |
| `sc-cricket` | エンマコオロギの耳はどこ？ | 前足 | [浜松科学館のコオロギの前脚にある鼓膜の解説](https://hamamatsu-sci-museum.note.jp/n/neb3381c0fb8c) |
| `sc-digest` | 人の腸、長いのは？ | 小腸 | [東京大学健康と医学の博物館の解剖学上の長さ](https://mhm.m.u-tokyo.ac.jp/pdf/MHM_Catalog09.pdf)、[岐阜大学医学部附属病院の小腸の説明](https://www.hosp.gifu-u.ac.jp/guide/ubune/2026/11/04/post_43.html) |
| `sc-flamingo` | フラミンゴの脚、曲がって見えるのは？ | 足首 | [スミソニアン国立動物園のフラミンゴの足首とひざの解説](https://nationalzoo.si.edu/animals/news/why-are-flamingos-pink-and-other-flamingo-facts) |
| `sc-hand-foot` | ふつう、骨が１個だけ多いのは？ | 片手 | [獨協医科大学の手根骨・足根骨と手足の骨数の内訳](https://dept.dokkyomed.ac.jp/dep-m/macro/etc/locomo/loco_b1.htm)、[ＮＣＢＩ掲載の手根骨と手の骨の内訳](https://www.ncbi.nlm.nih.gov/books/NBK279362/)、[英国の公的医療機関の足の骨の内訳](https://www.nhsaaa.net/musculoskeletal-msk-service-patient-portal/foot-and-ankle-msk-patient-portal/foot-and-ankle-anatomy-msk-patient-portal) |
| `sc-jelly` | ゼラチンが固まりにくいゼリーは？ | 生のパイン入り | [森永製菓のゼラチンと生果実](https://www.morinaga.co.jp/faq/faq_detail.html?id=85)、[新田ゼラチンの加熱による酵素の失活と缶詰の説明](https://www.nitta-gelatin.co.jp/ja/labo/gelatin/12.html) |
| `sc-pepper` | 実の皮をむいて作るこしょうは？ | 白こしょう | [エスビー食品の黒こしょうと白こしょうの製法](https://www.sbfoods.co.jp/spice-herb/trivia/002.html) |
| `sc-polar-bear` | ホッキョクグマ、毛の下の肌は何色？ | 黒 | [ナショナルジオグラフィックのホッキョクグマの毛と皮膚](https://education.nationalgeographic.org/resource/animals-101-polar-bears)、[トロント動物園の皮膚と毛の解説](https://www.torontozoo.com/animals/Polar%20bear) |
| `sc-rhino` | 人の爪と主成分が同じなのは？ | サイの角 | [南アフリカ国立公園のサイの角とゾウの牙の比較](https://www.sanparks.org/conservation/parks/kruger/letaba-elephant-hall/learn-more/tusks-ivory) |
| `sc-soda` | サイダーの炭酸が抜けにくいのは？ | 冷えたもの | [アメリカ化学会の炭酸飲料の温度と二酸化炭素の実験](https://www.acs.org/middleschoolchemistry/lessonplans/chapter5/lesson8.html) |
| `sc-sweet` | 砂糖の甘みを感じ取れるのは？ | イヌ | [イヌとネコの味覚受容体の比較論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC13370246)、[食肉目の甘味受容体の研究論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC3307064) |
| `sc-tadpole` | オタマジャクシ、先に出てくる足は？ | 後ろ足 | [神奈川県立生命の星・地球博物館のカエルの成長記録](https://nh.kanagawa-museum.jp/kids/frog.html)、[オーストラリア博物館の脚が現れる順番](https://australian.museum/learn/teachers/learning/frog-life-cycle) |
| `sc-tea` | 緑茶と紅茶、原料の植物は？ | 同じ種類 | [農林水産省の茶の原料と発酵の違い](https://www.maff.go.jp/j/pr/aff/2204/spe1_03.html) |
| `sc-trunk` | 鼻で水を吸ったゾウ、どう飲む？ | 口に移して飲む | [アトランタ動物園のゾウの水の飲み方](https://zooatlanta.org/busting-elephant-myths) |
| `sc-vitamin` | 同じ重さでビタミンＣが多いのは？ | 赤ピーマン | [文部科学省の食品成分データベース「赤ピーマン・果実・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=6_06247_7)、[同「レモン・全果・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=7_07155_7) |
| `sc-white-chocolate` | ホワイトチョコにカカオ豆の成分は？ | 入っている | [明治のホワイトチョコレートの原料と色](https://www.meiji.co.jp/hello-chocolate/column/39)、[日本チョコレート・ココア協会のホワイトチョコレートの原料](http://www.chocolate-cocoa.com/dictionary/word/chocorate.html) |
| `sc-workers` | ミツバチの働きバチはどっち？ | メス | [カリフォルニア大学リバーサイド校のミツバチの性別](https://ciber.ucr.edu/learn-about-honey-bees)、[フロリダ大学の働きバチの役割](https://ask.ifas.ufl.edu/publication/IN1102/pdf) |
| `sc-yolk` | 生卵、たんぱく質の割合が高いのは？ | 黄身 | [文部科学省の食品成分データベース「鶏卵・卵黄・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=12_12010_7)、[同「鶏卵・卵白・生」](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=12_12014_7) |
| `stars-flag` | 国旗に星が多いのはどっち？ | オーストラリア | [豪州首相内閣省](https://www.pmc.gov.au/resources/australian-symbols-booklet/national-symbols/australian-national-flag)、[ニュージーランド文化遺産省](https://www.mch.govt.nz/our-work/flags-anthems-and-emblems/new-zealand-flag) |
| `teeth` | 大人の歯が多いのは？ | 豚 | [日生研](https://jp-nisseiken.co.jp/science_info/navac_pdf/navac_pig_045.pdf)、[日本歯科医師会](https://www.jda.or.jp/hanogakko/vol72/kamkam.html)、[酪農学園大学](https://rp.rakuno.ac.jp/archives/knowledge/1045.html) |
| `tower` | アンテナの先まで、高いのは？ | 東京タワー | [東京タワー](https://www.tokyotower.co.jp/plan/towerpedia)、[エッフェル塔](https://www.toureiffel.paris/en/news/history-and-culture/300-330-meters-story-towers-height) |
| `udon` | 東京のたぬきうどん、定番の具は？ | 揚げ玉 | [コトバンク](https://kotobank.jp/word/%E7%8B%B8%E9%A5%82%E9%A3%A9-562009)、[地域差](https://pintotimes.jp/trivia/0013) |
| `wd-bag` | オランダ語から来たかばんの名は？ | ランドセル | [コトバンク「ランドセル」](https://kotobank.jp/word/%E3%82%89%E3%82%93%E3%81%A9%E3%81%9B%E3%82%8B-3174890)、[ランドセル工業会「ランドセルの歴史」](https://www.randoseru.gr.jp/history/rekishi.html)、[コトバンク「リュックサック」](https://kotobank.jp/word/%E3%82%8A%E3%82%86%E3%81%A4%E3%81%8F%E3%81%95%E3%81%A4%E3%81%8F-3175352) |
| `wd-chips` | 「こけら落とし」の「こけら」は？ | 木の削りくず | [コトバンク「杮落し」](https://kotobank.jp/word/%E6%9D%AE%E8%90%BD%E3%81%97-500221)、[Bunkamura「こけら落とし」](https://www.bunkamura.co.jp/magazine/contents/207.html)、[国立国会図書館 レファレンス協同データベース](https://crd.ndl.go.jp/reference/entry/index.php?id=1000136583&page=ref_view) |
| `wd-drum` | てんてこ舞いの「てんてこ」は何の音？ | 太鼓 | [コトバンク「天手古舞」](https://kotobank.jp/word/%E5%A4%A9%E6%89%8B%E5%8F%A4%E8%88%9E-578548) |
| `wd-easy` | 本来の「気が置けない」相手は？ | 遠慮がいらない | [文化庁「慣用句等の認知・使用と理解」](https://www.bunka.go.jp/tokei_hakusho_shuppan/tokeichosa/kokugo_yoronchosa/h14/sanko5.html)、[文化庁「気が置けない」](https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_5.pdf)、[コトバンク「気を置く」](https://kotobank.jp/word/%E6%B0%97%E3%82%92%E7%BD%AE%E3%81%8F-2026644) |
| `wd-hair` | 四字熟語「危機いっぱつ」は？ | 危機一髪 | [漢字ペディア「キキイッパツ」](https://www.kanjipedia.jp/kotoba/0001182600) |
| `wd-laugh` | 「失笑した」とは、本来どっち？ | 思わず笑った | [文化庁「失笑する」](https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_18.pdf) |
| `wd-plug` | 英語の「ｃｏｎｓｅｎｔ」の意味は？ | 同意 | [Cambridge英和 consent](https://dictionary.cambridge.org/dictionary/english-japanese/consent)、[コトバンク「コンセント」](https://kotobank.jp/word/%E3%81%93%E3%82%93%E3%81%9B%E3%82%93%E3%81%A8-3152275)、[Cambridge英和 outlet](https://dictionary.cambridge.org/dictionary/english-japanese/outlet) |
| `wd-role` | 「役不足」の本来の意味は？ | 役が軽すぎる | [文化庁「慣用句等の認知・使用と理解」](https://www.bunka.go.jp/tokei_hakusho_shuppan/tokeichosa/kokugo_yoronchosa/h14/sanko5.html)、[文化庁「役不足」](https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/pdf/kotoba_1.pdf) |
| `wd-sewing` | 「ミシン」と同じ英語から来たのは？ | マシン | [コトバンク「ミシン」](https://kotobank.jp/word/%E3%81%BF%E3%81%97%E3%82%93-3172091)、[コトバンク「machine」](https://kotobank.jp/ejword/machine)、[三省堂「ミッション」](https://dictionary.sanseido-publ.co.jp/column/%E7%AC%AC33%E5%9B%9E-%E3%83%9F%E3%83%83%E3%82%B7%E3%83%A7%E3%83%B3) |
| `wd-shirt` | ワイシャツの「ワイ」の由来は？ | 白を表す英語 | [コトバンク「ワイシャツ」](https://kotobank.jp/word/%E3%82%8F%E3%81%84%E3%81%97%E3%82%84%E3%81%A4-3176701) |
| `wd-spring` | 「小春日和」はいつごろの陽気？ | 晩秋から初冬 | [文化庁「小春日和」](https://www.bunka.go.jp/prmagazine/rensai/kotoba/kotoba_013.html)、[コトバンク「小春日和」](https://kotobank.jp/word/%E5%B0%8F%E6%98%A5%E6%97%A5%E5%92%8C-65821) |
| `wd-yes` | 頼みごとに「二つ返事」。近いのは？ | ぜひやるよ！ | [コトバンク「二つ返事」](https://kotobank.jp/word/%E4%BA%8C%E3%81%A4%E8%BF%94%E4%BA%8B-618794)、[国立国会図書館 レファレンス協同データベース](https://crd.ndl.go.jp/reference/entry/index.php?id=1000369492&page=ref_view) |

### 分野ごとの参考資料

以下の設問は前版の分野別資料を引き継いだ。IDに対応する問いと答えは問題データにある。

| ID | 主な確認先 |
|---|---|
| `custom-003`、`custom-004`、`custom-005`、`custom-010`、`custom-011`、`custom-012`、`custom-014`、`custom-018`、`custom-020`、`custom-026`、`custom-029`、`custom-033`、`custom-038`、`custom-040`、`custom-047`、`custom-049`、`custom-053`、`custom-056`、`custom-057` | [行事食](<https://www.maff.go.jp/j/syokuiku/kodomo_navi/learn/event.html>)、[正月](<https://www.ndl.go.jp/imagebank/column/mutsuki>) |
| `art-001`、`art-003`、`art-006`、`art-007`、`art-009`、`art-019`、`art-021`、`art-024`、`art-037`、`art-039`、`art-042` | [楽器解体全書](<https://www.yamaha.com/ja/musical_instrument_guide>)、[オーボエ](<https://www.yamaha.com/ja/musical_instrument_guide/oboe/trivia>) |
| `tech-033` | [トンボ鉛筆・色鉛筆の丸軸](https://www.tombow.com/mamechishiki/p23) |
| `tech-034` | [オルガン針・糸穴と針先](https://organ.ne.jp/nuimate/collection/1256) |
| `tech-038` | [ニチバン・セロテープの原料](https://www.nichiban.co.jp/qa/stationery/cellotape) |
| `tech-044` | [郵便の豆知識・〒マークの由来](https://www.schoolpost.jp/lesson/knowledge/knowledge01) |
| `tech-046`、`tech-047`、`tech-048`、`tech-049`、`tech-050`、`tech-051`、`tech-054` | [硬貨のデザイン](<https://www.mint.go.jp/kids/know/know_01>)、[銀行券と貨幣](<https://www.boj.or.jp/note_tfjgs/note/valid/issue.htm>)、[新千円札](<https://www.npb.go.jp/ja/n_banknote/design01>) |
| `time-005`、`time-020`、`time-024` | [日本銀行](<https://www.boj.or.jp/about/outline/history/his_1850.htm>)、[鉄道](<https://www.mlit.go.jp/common/000227427.pdf>)、[郵便制度](<https://www.archives.go.jp/ayumi/kobetsu/m04_1871_01.html>)、[カップ麺](<https://www.nissin.com/jp/about/history/topics/575>)、[沖縄の本土復帰](<https://www.archives.go.jp/ayumi/kobetsu/s47_1972_02.html>) |
| `phrase-001`、`phrase-003`、`phrase-005`、`phrase-009`、`phrase-011`、`phrase-012`、`phrase-032`、`phrase-040` | [ことば食堂](<https://www.bunka.go.jp/seisaku/kokugo_nihongo/kokugo_shisaku/kotoba_shokudo/index.html>)、[国語に関する世論調査](<https://www.bunka.go.jp/koho_hodo_oshirase/hodohappyo/pdf/94441001_01.pdf>) |
| `kanji-018`、`kanji-019`、`kanji-033` | [木耳](https://www.kanjipedia.jp/kotoba/0006472500)、[南瓜](https://www.kanjipedia.jp/kanji/0000640200)、[雰囲気](https://www.kanjipedia.jp/kotoba/0006167500) |
| `names-001`、`names-006`、`names-008`、`names-015`、`names-017`、`names-018`、`names-030`、`names-031`、`names-034`、`names-038`、`names-040`、`names-042`、`names-044`、`names-045` | [日本語の初出・語源](<https://ndlsearch.ndl.go.jp/rnavi/humanities/etymology-origin>)、[カステラ](<https://crd.ndl.go.jp/reference/entry/index.php?id=1000077165&page=ref_view>)、[単位](<https://unit.aist.go.jp/nmij/library/si-units>) |

## 三択の題材から確認資料を探す

同じ題材や関連する事実の確認に使える上記の資料を、三択の問題ID順に引くための索引。右欄のIDはこの文書内の資料の検索用で、出題時のIDや正答を共有するものではない。

| 三択のID | 上の表の関連項目 |
|---|---|
| `tri-acorn` | `day-leaf` |
| `tri-adult-teeth` | `teeth`、`wild-047` |
| `tri-agari` | `agari` |
| `tri-almond` | `tab-086` |
| `tri-answer` | `wd-yes` |
| `tri-arches` | `mall-004` |
| `tri-archosaur` | `bio-039` |
| `tri-area` | `versus-008`、`versus-007` |
| `tri-asakusa` | `ride-010` |
| `tri-athens` | `cu-silver` |
| `tri-baby-teeth` | `body-002` |
| `tri-backpack` | `names-017` |
| `tri-bag` | `wd-bag` |
| `tri-banknote` | `cu-banknote` |
| `tri-baran` | `tab-221` |
| `tri-bathboat` | `era-018` |
| `tri-bean` | `green-024` |
| `tri-bear` | `sc-polar-bear` |
| `tri-bee-dance` | `ocean-050` |
| `tri-beppu` | `tour-052` |
| `tri-bindweed` | `green-012` |
| `tri-bird-nest` | `bio-036` |
| `tri-blackbox` | `ride-025` |
| `tri-block` | `pet-018` |
| `tri-blood` | `ocean-002` |
| `tri-book` | `books-005` |
| `tri-bottles` | `item-014` |
| `tri-bow` | `art-007` |
| `tri-bremen` | `fable-009` |
| `tri-bridge` | `ride-021` |
| `tri-bud` | `green-044` |
| `tri-burger` | `buns` |
| `tri-bus-train` | `ride-056` |
| `tri-butterfly` | `play-055` |
| `tri-button` | `screen-013` |
| `tri-cake` | `tab-203` |
| `tri-calpis` | `tab-033` |
| `tri-cards` | `game-020` |
| `tri-cash` | `namecall-004` |
| `tri-chime` | `season-013` |
| `tri-choux` | `tab-164` |
| `tri-chuck` | `closet-004` |
| `tri-claw` | `sc-rhino` |
| `tri-clockwise` | `ball-040` |
| `tri-coin` | `tech-050` |
| `tri-consent` | `wd-plug` |
| `tri-cookie` | `tab-209` |
| `tri-corn` | `green-005` |
| `tri-cousin` | `wild-051` |
| `tri-cousins` | `ocean-028` |
| `tri-cow-nose` | `pet-013` |
| `tri-cow-stripes` | `pet-012` |
| `tri-cricket` | `sc-cricket` |
| `tri-crystal` | `sky-022` |
| `tri-cup` | `ball-052` |
| `tri-cupnoodles` | `tab-049` |
| `tri-currency` | `tech-048` |
| `tri-curry` | `tab-052` |
| `tri-cutter` | `desk-015` |
| `tri-dad` | `ocean-036` |
| `tri-dance` | `cu-tap` |
| `tri-datemaki` | `custom-005` |
| `tri-dates` | `tab-215` |
| `tri-diameter` | `play-036` |
| `tri-dome` | `ride-009` |
| `tri-early` | `expedition` |
| `tri-eclair` | `tab-165` |
| `tri-egg-dent` | `tab-145` |
| `tri-egg-pack` | `match-013` |
| `tri-elephant` | `sc-trunk` |
| `tri-ema` | `custom-033` |
| `tri-enamel` | `body-005` |
| `tri-encore-bansan` | `encore-bansan` |
| `tri-encore-benji` | `encore-benji` |
| `tri-encore-dry` | `encore-dry` |
| `tri-encore-future` | `song-015` |
| `tri-encore-iris` | `encore-iris` |
| `tri-encore-kabuto` | `encore-kabuto` |
| `tri-encore-kaiju` | `encore-kaiju` |
| `tri-encore-march` | `encore-march` |
| `tri-encore-official` | `song-003` |
| `tri-encore-sakura` | `encore-sakura` |
| `tri-encore-usse` | `encore-usse` |
| `tri-encore-xmas` | `encore-xmas` |
| `tri-engawa` | `tab-122` |
| `tri-famicom` | `game-002` |
| `tri-father` | `bio-010` |
| `tri-feathers` | `play-033` |
| `tri-first-ad` | `tube-013` |
| `tri-fishwindow` | `tour-023` |
| `tri-flamingo` | `ocean-040` |
| `tri-fox` | `rain-004` |
| `tri-friction` | `desk-005` |
| `tri-friend` | `wd-easy` |
| `tri-frog` | `bio-044` |
| `tri-fruit` | `tab-075` |
| `tri-fuel` | `ride-037` |
| `tri-game` | `game-007` |
| `tri-gameboy` | `game-004` |
| `tri-gelatin` | `sc-jelly` |
| `tri-genji` | `ocean-057` |
| `tri-ghost` | `season-015` |
| `tri-giraffe` | `pet-004` |
| `tri-giveup` | `tab-109` |
| `tri-glue` | `desk-002` |
| `tri-goldleaf` | `tour-071`、`play-046` |
| `tri-gon` | `books-004` |
| `tri-grimm-shoe` | `fable-001` |
| `tri-gut-string` | `listen-006` |
| `tri-hatenko` | `phrase-012` |
| `tri-heat` | `sky-033` |
| `tri-height` | `tower` |
| `tri-hiccup` | `body-023` |
| `tri-hiyaatsu` | `dish-009` |
| `tri-hokusai` | `art-037` |
| `tri-hover` | `ocean-043` |
| `tri-hump` | `sc-camel` |
| `tri-icepop` | `tab-212` |
| `tri-ichihime` | `ear-003` |
| `tri-instant` | `tab-054`、`tab-229` |
| `tri-inventor` | `item-012` |
| `tri-ivory` | `wild-003` |
| `tri-karaoke` | `namecall-001` |
| `tri-karuta` | `custom-057` |
| `tri-kazunoko` | `roe` |
| `tri-ken` | `wd-hair` |
| `tri-koharu` | `wd-spring` |
| `tri-kokera` | `wd-chips` |
| `tri-kouhaku` | `tube-001` |
| `tri-kuroneko` | `shop-016` |
| `tri-latte` | `tab-176` |
| `tri-lava` | `local-025` |
| `tri-leafcutter` | `bio-059` |
| `tri-lotte` | `tab-228` |
| `tri-low` | `cu-lowest` |
| `tri-lucky` | `season-005` |
| `tri-lucky-koala` | `tab-010` |
| `tri-lunch` | `then-011` |
| `tri-matcha` | `tab-182` |
| `tri-mawashi` | `play-049` |
| `tri-mirror-van` | `recall-012` |
| `tri-mistake` | `wd-laugh` |
| `tri-monalisa` | `cu-poplar` |
| `tri-moneyfiber` | `found-006` |
| `tri-mud-boat` | `mud-boat` |
| `tri-mustache` | `game-015` |
| `tri-nagano` | `play-065` |
| `tri-nepal` | `world-057` |
| `tri-nintendo` | `game-003` |
| `tri-notch` | `milk` |
| `tri-oboe` | `listen-005` |
| `tri-octopus-brain` | `bio-001` |
| `tri-ogre` | `tale-010` |
| `tri-ohako` | `namecall-008` |
| `tri-old-olympic` | `cu-tug` |
| `tri-olympic` | `cu-silver` |
| `tri-othello` | `game-009` |
| `tri-other-rice` | `tab-118` |
| `tri-otter-nap` | `bio-021` |
| `tri-palette` | `station-006` |
| `tri-panda-thumb` | `wild-023` |
| `tri-peach-basket` | `play-024` |
| `tri-pendulum` | `tour-032` |
| `tri-peppercorn` | `sc-pepper` |
| `tri-pepperoni` | `tab-135` |
| `tri-pine` | `tab-076` |
| `tri-pinecone` | `sc-cone` |
| `tri-pino` | `tab-015` |
| `tri-pitch` | `close-001` |
| `tri-pitcher` | `play-015` |
| `tri-pizza` | `tab-133` |
| `tri-plant` | `sc-broccoli` |
| `tri-pocket` | `closet-002` |
| `tri-poke` | `tab-005` |
| `tri-postage` | `names-045` |
| `tri-postnum` | `post` |
| `tri-potato-fruit` | `green-010` |
| `tri-protein` | `sc-yolk` |
| `tri-puffer` | `bio-008` |
| `tri-rabbit-jump` | `pet-038` |
| `tri-rabbit-teeth` | `wild-049` |
| `tri-rainflag` | `sky-004` |
| `tri-redhood` | `fable-002` |
| `tri-rhythm` | `wd-drum` |
| `tri-rich` | `play-026` |
| `tri-rockpaper` | `wild-033` |
| `tri-roof` | `cu-sumo-roof` |
| `tri-ruby` | `rain-028` |
| `tri-runway-number` | `ride-032` |
| `tri-sand` | `tab-130` |
| `tri-sapling` | `tech-046` |
| `tri-school-map` | `recall-004` |
| `tri-seal` | `ocean-029` |
| `tri-seams` | `ball-022` |
| `tri-seat` | `tech-003` |
| `tri-shackles` | `world-025` |
| `tri-shop` | `shop-004` |
| `tri-showa` | `era-007` |
| `tri-shrimp` | `tab-021` |
| `tri-signal` | `recall-009` |
| `tri-silvervine` | `pet-035` |
| `tri-skater` | `play-078` |
| `tri-skewer` | `tab-153` |
| `tri-sleeve` | `desk-004` |
| `tri-slide` | `ride-004` |
| `tri-sloth` | `pet-021` |
| `tri-slow` | `ear-005` |
| `tri-smell` | `ocean-053` |
| `tri-snack` | `tab-019` |
| `tri-snail` | `ear-013` |
| `tri-snail-tool` | `bio-067` |
| `tri-songkran` | `cu-songkran` |
| `tri-souseki` | `books-008` |
| `tri-sphinx` | `tour-056` |
| `tri-springwind` | `rain-012` |
| `tri-stamps` | `cu-penny` |
| `tri-staple` | `station-004` |
| `tri-starbucks` | `shop-007` |
| `tri-steam-train` | `tech-009` |
| `tri-stirrup` | `body-032` |
| `tri-stop` | `ride-042` |
| `tri-story` | `phrase-009` |
| `tri-strings` | `art-006` |
| `tri-subsea` | `rain-027` |
| `tri-subway` | `tech-007` |
| `tri-summit` | `tour-013` |
| `tri-suzushiro` | `custom-011` |
| `tri-swim` | `ocean-022` |
| `tri-tail` | `panda` |
| `tri-taiwan-ramen` | `dish-006` |
| `tri-tall` | `tour-005` |
| `tri-tamagotchi` | `toys-007` |
| `tri-tanabata` | `season-010` |
| `tri-tapioca` | `tab-195` |
| `tri-tazukuri` | `custom-004` |
| `tri-ten-yen` | `tech-049` |
| `tri-thinker` | `cu-thinker` |
| `tri-three-point` | `ball-037` |
| `tri-throw-in` | `cu-corner` |
| `tri-tokoroten` | `kanji-019` |
| `tri-tokyo-medal` | `play-068` |
| `tri-towerball` | `tour-002` |
| `tri-tsumaru` | `phrase-003` |
| `tri-turmeric` | `tab-147` |
| `tri-typhoon` | `rain-030` |
| `tri-ugatsu` | `ear-009` |
| `tri-uno` | `game-012` |
| `tri-upper` | `lights` |
| `tri-vangogh` | `arts-003` |
| `tri-vanilla` | `tab-092` |
| `tri-video` | `then-013` |
| `tri-vienna` | `tour-066` |
| `tri-vienna-coffee` | `tab-178` |
| `tri-vitamin` | `sc-vitamin` |
| `tri-volcano` | `tour-053` |
| `tri-witch` | `fable-006` |
| `tri-wombat` | `pet-019` |
| `tri-yakubusoku` | `wd-role` |
| `tri-yam` | `tab-078` |
| `tri-yellow-card` | `play-009` |
| `tri-yokan` | `tab-154` |
| `tri-yolk` | `dish-045` |
| `tri-yoshinobu` | `era-017` |
