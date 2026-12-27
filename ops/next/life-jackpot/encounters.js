import {ages,current,has,names,family,withPet,pending} from './chronicle.js';

const letters=['手紙','星図','貝のお金'];
const jobHouse=['診療所','発明工房','劇場','競技場','食堂','図書室','旅の案内所','商店','苗木園','修理工房','星の研究所','寄り道の店'];
const invitations=['手紙を広げる','星図を重ねる','貝を並べる'];
const updateFamily=s=>{s.family=family(s);s.family=withPet(s);};

// The engine's career table is supplied at mount so this module is also
// testable against the exact active DEV data, without a second job list.
export function chapters(jobs){
  const byName=new Map(jobs.map(j=>[j.name,j]));
  return function scene(s){
    if(!pending(s))return null;
    const c=s.coast,h=s.history.at(-1),age=current(s),funds=s.stats.資産;
    const [bond,craft,town]=c.light;
    const j=byName.get(s.job),work=jobHouse[j?.field]||'工房';
    const friend=c.buddy||'ひなた';
    const number=ages.indexOf(age);
    const day=['sun','sun','sunset','night'][number%4];
    const rows=[];
    let title,lead;
    function text(name,body){title=name;lead=body;}
    function row(id,label,note,light,diff={},apply,why=''){
      const cost=-(diff.資産||0);
      rows.push({id,label,note,light,diff,apply,day,
        disabled:why||(cost>funds?'あと'+(cost-funds)+'万円必要':'')});
    }
    if(age===5){
      text('灯台の下に埋めたもの',s.dream+'。そう書いた日の夕方、ひなたとブリキ缶を砂に埋めた。何を入れよう？');
      row('letter','未来の自分への手紙','大人になったら、また一緒に読もう。',[2,0,0],{会話:5},(s,c)=>{c.capsule=0;});
      row('star','屋根から写した星図','光の届かない海にも目印を描いた。',[0,2,0],{知力:5},(s,c)=>{c.capsule=1;});
      row('shell','お店ごっこの貝のお金','桟橋から商店街まで、みんなに配ろう。',[0,0,2],{創造:5},(s,c)=>{c.capsule=2;});
    }
    if(age===11){
      text('夏休み、最後の一日',h.success?'大活躍の翌日。灯台祭の手伝いに、三人から声がかかった。':'落ち込んだ帰り道、灯台祭の手伝いに誘われた。誰と過ごそう？');
      row('friend','ひなたと小舟を飾る',c.capsule===0?'あの日の手紙と同じ色の旗を縫った。':'小舟に旗をつけて、町の人を迎えた。',[2,0,0],{人脈:5,幸福度:3},(s,c)=>{c.buddy='ひなた';});
      row('teacher','朝倉先生とレンズを磨く','三つの光がひとつに重なる仕組みを教わった。',[0,1,1],{知力:7},(s,c)=>{c.buddy='朝倉先生';});
      row('rival','蓮と屋台の売上を競う','一人では間に合わず、最後は二人で店を切り盛りした。',[0,2,0],{努力:6,信用:4},(s,c)=>{c.buddy='蓮';});
    }
    if(age===16){
      text('消えた灯り',friend+'から夜の電話。強風で古い灯台の電球が割れた。町には取り替える予算がない。');
      row('lantern','家々の窓にランプを','足の悪い人の家まで、一軒ずつ配って歩いた。',[2,0,1],{会話:6,健康:-2});
      row('dynamo','自転車で発電する','使わなくなった車輪が、灯台に小さな光をともした。',[0,2,1],{創造:8,体力:3},
        (s,c)=>{c.rotor=true;});
      row('poster','学校で募金を始める','絵が地元の新聞に載り、町の外からも便りが届いた。',[0,0,3],{人脈:7,知名度:5});
    }
    if(age===19){
      const detail=s.university?'大学の帰り':s.apprentice?'仕事を終えた夕方':'休日の朝';
      text('駅前、空き店舗あり',detail+'、ひなたが古い鍵を見せた。「この店、半年だけなら使っていいって」');
      row('table','近所の人と食堂を開く','夕飯どき、少しずつ椅子が増えた。',[2,0,1],{信用:6,健康:4},(s,c)=>{c.studio='食堂';});
      row('repair','古い道具を直して売る','壊れた時計に、ぼくたちの値札をつけた。',[0,2,0],{資産:62,経験:4},(s,c)=>{c.studio='修理店';});
      row('movie','港の記録映画を上映する','大人たちが子どもの頃の話をしてくれた。',[1,0,2],{人脈:8,知名度:5},(s,c)=>{c.studio='映画館';});
    }
    if(age===21){
      text('応募前の一週間','紹介された職場を体験できる。次の章で同じ道に進むと、働き始めた年から年収が36万円上がる。');
      for(const [i,name] of s.offers.entries()){
        const job=byName.get(name);
        const stat=job.stat;
        const career=jobHouse[job.field];
        row('prep'+i,name,career+'の経験者から、'+stat+'を生かすコツを聞いた。',
          i===0?[1,1,0]:i===1?[0,2,0]:[0,1,1],{[stat]:9},(s,c)=>{c.training=name;});
      }
      if(rows.length<3)row('network','街の相談会を開く','実習の代わりに、次の仕事を探す人たちをつないだ。',[0,0,2],{人脈:10,信用:4});
    }
    if(age===24){
      text('この先、どこで暮らす？',s.job+'の仕事が始まった。物件の金額は購入時に一括で差し引き、次の章から年数分の収入が入る。');
      const house=(id,income)=>(s,c)=>{
        c.estate=id;c.income=income;
        s.home=names[id];
      };
      row('flat',names.flat,'家賃補助を受けて、自由な時間を大切にする。家賃収入なし。',[1,1,0],{健康:9,幸福度:3},house('flat',0));
      row('shop',names.shop,'1階を貸して、毎年24万円の収入。人通りも増える。',[0,1,2],{資産:-105},house('shop',24));
      row('house',names.house,'海の見える庭付き。離れを貸して毎年12万円の収入。',[2,0,2],{資産:-215,幸福度:8},house('house',12));
    }
    if(age===26){
      text('最終電車のあとで',s.married?'澪と始めた暮らし。忙しい日にも大切にしたいものは？':'駅で澪に出会った。「あの日の灯台、覚えてる？」');
      row('promise',s.married?'週に一度の約束':'澪に気持ちを伝える',s.married?'一緒に夕食を作る日を決めた。':'帰り道、二人のこれからを話し合った。家族になる。',[3,0,0],{幸福度:8,健康:3},
        (s,c)=>{s.married=true;updateFamily(s);});
      row('cat','港の猫を家に迎える','動物病院と道具の費用を準備。家の前に小さな足跡が増える。',[2,0,1],{資産:-18,幸福度:6},(s,c)=>{c.cat=true;updateFamily(s);});
      row('atelier',friend+'と仕事を始める',work+'で休日の副業。以降の社会人編で成功した年は貯蓄が増える。',[0,2,1],{経験:6,健康:-4},(s,c)=>{s.side=true;c.studio=work;});
    }
    if(age===28){
      text('灯台通りでの初仕事',s.role+'になった今、商店街から相談が来た。'+s.job+'の力をどう使う？');
      row('apprentice','次の世代に教える','工房に机を二つ置いた。後輩と仕事を分け合い、教えることにも慣れてきた。',[1,1,1],{信用:9,人脈:6},s=>{s.service++;});
      row('business',work+'を広げる','設備を一新して、年収を増やす。工事費を今の資産から支払う。',[0,3,0],{資産:-180,年収:98},(s,c)=>{c.studio=work;c.large=true;});
      row('wind','風で灯台を動かす',c.rotor?'あの車輪が今度は本物の風車になった。':'灯台のそばに風車を建て、明かりを送った。',[0,1,3],{資産:c.rotor?-24:-80,信用:10},(s,c)=>{c.rotor=true;});
    }
    if(age===30){
      const born=s.children>0;
      text('家族写真をもう一枚','母から届いたアルバム。'+(c.cat?'写真のはしで港の猫が丸くなっている。':'最後の一枚は、まだ白いままだ。'));
      if(s.married){
        row('child',born?'子どもと灯台に登る':'二人で家族を迎える',born?'足元の海を指さす小さな手も、写真に収まった。':'家族が一人増えた。食卓の椅子も一つ増やそう。',[3,0,1],{資産:born?-8:-35,幸福度:12},
          s=>{s.children=Math.max(1,s.children);updateFamily(s);});
      }else{
        row('parents','父と母を旅に誘う','久しぶりに三人で、写真と同じ場所に立った。',[3,0,1],{資産:-24,健康:8,幸福度:8});
      }
      row('bench','みんなのベンチを作る','空き地が小さな公園になった。毎朝、誰かが花を替えている。',[1,0,2],{創造:8,信用:5});
      row('night','店を夜まで開ける','電車を降りた人を迎えた。夜更かしが少し続いた。',[0,2,1],{資産:135,健康:-6});
    }
    if(age===31){
      const rent=c.income,owned=rent>0;
      text('ふるさとの鍵',s.abroad?'海外の新居に届いた、'+s.origin+'からの封筒。灯台通りに残した場所をどうする？':
        names[c.estate]+'で迎える春。街から、これからの使い方を尋ねられた。');
      row('keep',owned?'改築して貸し続ける':'商店の一室を借りる',owned?'賃貸収入は年'+(rent+20)+'万円に。':'仕事場を増やして、毎年25万円の収入。',
        [0,2,1],{資産:owned?-52:-76},(s,c)=>{c.income=owned?rent+20:25;if(!owned)c.estate='shop';});
      row('open',owned?'一階を文庫に変える':'文庫の当番を始める',owned?'家賃収入は終了。仕事帰りに子どもたちが集まる。':'新刊を並べ、週末は子どもたちに読み聞かせる。',[1,0,3],{信用:8,幸福度:6},
        (s,c)=>{c.income=0;s.service++;c.studio='文庫';});
      row('sell',owned?'物件を手放す':'実家の一室を直す',owned?'これまでの収入を残して売却。今後の賃貸収入は終了する。':'次の帰省が楽しみになる。家族と過ごす時間を増やした。',[2,1,0],owned?{資産:c.estate==='shop'?89:180}:{健康:9,幸福度:5},
        (s,c)=>{if(owned){if(s.home===names[c.estate])s.home='駅前の賃貸';c.estate='sold';c.income=0;}});
    }
    if(age===32){
      text(c.sky?'流星の夜':'嵐が去った朝',c.sky?'港に星が降った。あのブリキ缶が砂から顔を出している。':'波打ち際にブリキ缶が流れ着いた。中には、5歳の自分の'+letters[c.capsule]+'。');
      row('capsule',invitations[c.capsule],['宛名は「ひなたと一緒にいる自分」だった。','子どもが描いた道が、灯台の真上に伸びていた。','あの貝で、かつての商店が一日だけ復活した。'][c.capsule],
        [[3,1,0],[0,3,1],[1,0,3]][c.capsule],{幸福度:10,精神:6});
      row('engine','町の発電機を直す','仕事の道具で止まった発電機を直し、街に電気を送った。',[0,2,2],{健康:-4,経験:8},(s,c)=>{c.rotor=true;});
      row('beacon',c.sky?'彗星の航路を調べる':'星を探す会を開く','灯台に観測レンズを入れた。祭の夜に一度だけ、海を越える光が見えるかもしれない。',
        [1,1,2],{資産:-60},(s,c)=>{c.sky=true;},!c.sky&&craft<5&&town<5?'仕事か街の灯りが5必要':'');
    }
    if(age===34){
      text('灯台をともす日','祭の夜。最後に残った一つの光を、誰に届けよう？');
      row('hearth',bond>=7?'家族と食卓を囲む':friend+'を招く','窓の明かりが一つ、また一つ。人が集まってきた。',[3,0,0],{幸福度:8});
      row('torch','後輩に仕事場の鍵を渡す','育てた店の看板は、明日から二人の名前になる。',[0,3,0],{信用:8,経験:7});
      row('festival','海辺の点灯式を開く','最終列車に合わせて、街と灯台の明かりを同時にともす。',[0,0,3],{資産:-48,知名度:15},
        null,town<4?'街の灯りが4必要':'');
    }
    if(!rows.some(row=>!row.disabled))throw Error('No available choice at '+age);
    return {number,age,title,lead,day,rows};
  };
}
