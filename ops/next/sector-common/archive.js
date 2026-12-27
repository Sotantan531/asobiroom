import { has, stamp, grant, transient } from './records.js';
import { passport } from './passport.js';

export const episodes = [
  ['01','石像の庭園'], ['02','呪われた屋敷'], ['03','消灯当番'], ['04','消灯区画'], ['11','古びた洋館と礼拝堂']
];
// The collected fragments reconstruct a single night in different buildings.
// Secret contents stay out of the DOM until recovered.
export const reports = [
  ['01.wax', '庭師が残した蝋管', '庭園に落ちている小さな蓄音機を拾う',
   '23時14分。水道を止めたのに、像の目から水が流れ続ける。立ち会った技師の顔が、翌朝には胸像になっていた。目を離してはいけない。私の声まで石に残る前に。'],
  ['01.log', '水位計の裏の走り書き', '地下揚水棟で保守日誌を回収する',
   '庭園で流した水は旧邸の地下へ戻る。鷺沢研究所の実験で水が覚えた「歩き方」だけが、今も廊下を行き来している。止水操作は必ず計器室から行うこと。'],
  ['01.tape', '送水試験の原音', '地下揚水棟で磁気テープを回収する',
   '「一番、聞こえるか。庭から屋敷まで、五つの棟を同じ配管でつないだ。最初の弁を合わせる。指針は七。続きは屋敷の受話器に残す」'],
  ['01.lone', '結末 Ⅰ　乾いた朝', '記録を送信せずに揚水棟の西口から脱出する',
   '乾いた芝を踏んで門を抜けた。駅の手洗い場で、自分の掌からではない水音を聞いた。'],
  ['01.broadcast', '結末 Ⅱ　告発', '記録を送信して揚水棟の西口から脱出する',
   '屋敷の交換台で誰かが原音を録音している。「受け取りました」。一拍おいて、同じ声が排水溝から答えた。'],
  ['01.still', '結末 Ⅲ　静水', '庭師の蝋管を入手し、記録を送信後に止水して脱出する',
   '水が引いた貯水槽の底に、五つの棟の職員証が眠っていた。どの顔写真にも同じ人が写っている。裏面には零号室の刻印。'],
  ['02.log', '電話交換手の日誌', '連夜観測の第1夜を生還する',
   '停電中も電話が鳴った。天井裏を左へ、右へ。水圧計に合わせて私の歩いた順に音をなぞる。ときどき杖の音が混じる。杖を使ったのは、入院した母だけだ。'],
  ['02.receiver', '交換台の通話録', '一晩のうちに監視カメラで二人の客を撮影する',
   '「二番。水を抜く間は局線を四番につないで。水が覚えている声と、こっち側の声が入れ替わる。次は百貨店の館内放送で」'],
  ['02.morning', '結末 Ⅰ　朝の電話', '連夜観測の第5夜を通常の手順で生還する',
   '朝、外灯が消えた時刻に一度だけ受話器が鳴った。屋敷には誰も残っていない。それでも母の杖が、外からこちらへ近づいてくる。'],
  ['02.silent', '結末 Ⅱ　先回り', '第5夜に非常電源を使わず二人を撮影し、生還する',
   '交換台の影にもう一台の受話器があった。耳に当てると、自分の声で呼び出しがかかる。「次は、三階で待ってる」。紙テープは明日の日付で止まった。'],
  ['03.roll', '夜間勤務名簿', '銀嶺百貨店ですべての巡回記録を回収する',
   '印刷された氏名は八人分。鉛筆で書き足された九行目は、紙の裏から指でなぞるとやっと読めた。私の名前だった。'],
  ['03.name', '濡れた従業員証', '中3階、東側の机をライトで調べる',
   '母の写真の隣に、鷺沢研究所の入館証が挟まっている。「元の声を取り返すなら、消さないで」'],
  ['03.reel', '館内放送の原盤', '中3階の録音をすべて正しい順に再生する',
   '「三番。閉店の合図で時計の針を二分戻した。次は四番の消灯区画で、暗くなった回路の数を記録すること」。母の声が、次の棟を呼び出している。'],
  ['03.usual', '結末 Ⅰ　最終客', '「最後の放送」で8売場を消灯して正面出口で退勤する',
   '逃げ切ったはずなのに、ガラスに映った私の胸には来客用の札が掛かっていた。裏側に「お預かり期限　永久」の文字。'],
  ['03.erase', '結末 Ⅱ　無音の朝', '名簿を消去して退勤する',
   '社員の名も母の声も、磁気と一緒に消えた。十年ぶりに雨音だけの朝が来た。'],
  ['03.voice', '結末 Ⅲ　八人の呼び出し', '名簿を放送して退勤する',
   '八人分の靴音が昇降機を降りる。録音にない一人分の足音だけが、放送室に戻っていった。'],
  ['03.mother', '結末 Ⅳ　十年ぶりの返事', '巡回記録8件をそろえ、社員証を持って放送して退勤する',
   '母の手は温かかった。戻った声で、研究所に連れていかれた人の名を一人ずつ話してくれた。最後のひとりはまだ、礼拝堂にいる。'],
  ['04.specimen', '試料 A　採水瓶の伝票', '逆送試験の02室で調査記録を読む',
   '石像の庭園から届いた瓶を、空になった壺の隣に置いた。二つの容器が触れるたび、電話の呼び出し音がした。受取先は「礼拝堂」。'],
  ['04.cable', '試料 B　古い継ぎ線', '逆送試験の05室で調査記録を読む',
   '屋敷の交換手にも、百貨店の放送係にも、妹が一人いる。線の向こうから同じ名前を二度聞いた。最後の呼び出しは「礼拝堂」で取ってください。'],
  ['04.records', '試料 C　搬送記録', '逆送試験の08室で調査記録を読む',
   '本日の搬送は八人。礼拝堂に残っている九人目の名前だけがない。信号を逆に流せば、水が聞いた声を一度だけ返せるかもしれない。'],
  ['04.dark', '試験報告　四番回路', '逆送試験の06室で遮断器を復旧する',
   '「四番。最初の記録で暗かった回路は三つ。これが弁の目盛りになる。最後の目盛りは礼拝堂で、記録にないあの子に聞いてほしい」'],
  ['04.block', '結末 Ⅰ　遮断したまま', '逆送試験で最終送信をせずに外へ出る',
   '扉を背に、電源が一つずつ落ちる音を聞いた。最後の一つだけが、まだ鳴りやまない。'],
  ['04.return', '結末 Ⅱ　遠い受話器', '逆送試験で信号を屋敷へ返して脱出する',
   '屋敷の電話が鳴る。受話器を取った人は、いつまでも自分の声に聞き入っていた。'],
  ['04.chapel', '結末 Ⅲ　礼拝堂からの返事', '今回の逆送試験で資料3枚を回収し、礼拝堂へ送って脱出する',
   '「ここにいるよ」。名前を呼んだ覚えはない。それでも、小さな返事が鐘と一緒に届いた。'],
  ['11.bell', '試料 Ⅰ　逆鐘の録音', '残響調査で集音器の反応を記録する',
   '鐘は最初に余韻が届いて、最後に槌の音がする。音を後ろからたどると、七体の石像が口をそろえて「逃げて」と言っていた。'],
  ['11.frost', '試料 Ⅱ　凍る蝋', '残響調査で熱画像の反応を記録する',
   '水は止まっているのに、燭台だけが氷点下に下がる。蝋に閉じ込められていた空気の粒が、上へと吸い込まれていく。天井に誰かが息をしている。'],
  ['11.palm', '試料 Ⅲ　濡れた手', '残響調査で紫外線の反応を記録する',
   '礼拝堂のガラスで見つけた小さな手の跡と、屋敷の交換台に残っていた跡は、指の節まで同じだった。'],
  ['11.pipe', '五番弁　聖歌隊の名簿', '残響調査で礼拝堂の試料を採取する',
   '名簿の裏に細い字がある。「五番。最後の目盛りは六。零号室の扉を開けたら、録音にない私の足音を見つけて」'],
  ['11.twin', '二人の調査票', '協力調査で測定係の試料を一つ以上採用し、玄関へ戻る',
   '当直の調査票に二人分の署名。位置の異なる二台の受信機から、同じ高さの声が同時に届いた。'],
  ['11.ashes', '結末 Ⅰ　灰色の雪', '残響調査で最後の記録を焼却し、玄関を出る',
   '玄関の外に白い灰が降っていた。焼却炉に入れた紙よりもはるかに多い。名前を呼ぶ声はもう聞こえない。'],
  ['11.echo', '結末 Ⅱ　残響', '手掛かりを使うか測定をやり直し、記録を送って玄関を出る',
   '鷺沢研究所の扉の向こうで母が笑った。近づくと、同じ長さで途切れる、同じ笑い声が繰り返された。'],
  ['11.reply', '結末 Ⅲ　妹の声', '手掛かり・照合ミス・地点再開なしで記録を送って玄関を出る',
   '「お姉ちゃん」。走り出す前から足音が聞こえる。妹の声に重なって、母が止水栓を回す音がした。'],
  ['00.relay', '水時計の保守記録', '零号室で五つの管の水圧をそろえる',
   '23時14分。各棟の記録を重ねた。九人目は水を止めようとして、管の中に声を残した。何度録音を巻き戻しても、そのすぐ後を歩く小さな靴音だけが写らない。'],
  ['00.ending', '終幕 Ⅰ　雨上がり', '零号室で止水する',
   '五つの針が重なる。庭の像から水が引き、屋敷の電話が鳴りやんだ。門まで歩く音はひとり分。\n家に着くと、玄関に小さな濡れた靴がそろえてあった。'],
  ['00.voice', '終幕 Ⅱ　九人目の名前', '五つの資料の数字を零号室の弁に刻み、妹を呼ぶ',
   '母が名簿から消したのは、妹の名前だった。もう誰にも、あの子の声を試料にさせないために。\n録音にない足音が私を追い越す。扉の先で振り返った妹が、私の名前を呼んだ。'],
];

const paper = `
  :host { color-scheme:dark; font:14px/1.65 system-ui,sans-serif; }
  * { box-sizing:border-box }
  dialog { width:min(700px,96vw); max-width:none; max-height:90dvh; overscroll-behavior:contain;
    padding:0; color:#ece8d6; background:#101c21; border:1px solid #62726c; border-radius:6px;
    box-shadow:0 24px 70px #000c; -webkit-user-select:text; user-select:text }
  dialog::backdrop { background:#040b10d9 }
  .top { position:sticky;top:0;background:#102229;border-bottom:1px solid #3c5557;display:flex;
    align-items:center;justify-content:space-between;padding:12px 18px;gap:8px }
  button { min-height:44px; min-width:52px; padding:6px 12px; border:1px solid #607678; color:inherit;
    background:#172b31;border-radius:3px;cursor:pointer;font:inherit }
  button:hover,summary:hover { color:#fff8d3;background:#243c40 }
  :focus-visible { outline:2px solid #ffc973; outline-offset:-3px }
  .body { padding:clamp(12px,4vw,28px) }
  h2,h3,p { margin:0 }
  h2 {font:700 clamp(18px,4vw,25px)/1.4 'Yu Mincho',serif;letter-spacing:.08em}
  h3 { display:flex;align-items:center;gap:9px;font:700 16px/1.5 system-ui;margin:22px 0 6px }
  h3 span { margin-left:auto; font:13px system-ui; color:#a2c8c9 }
  strong { color:#f2ca87 }
  small { display:block;color:#9fc8c9;letter-spacing:.09em;font:11px/1.6 monospace }
  b { color:#eac086; font:700 20px/1.25 Georgia,serif; }
  summary { padding:12px 10px; cursor:pointer; color:#f3d698 }
  details { background:#17282e;margin:3px 0 }
  details p { padding:0 18px 16px; line-height:1.95 }
  time { display:block;color:#9dbdba;font-size:12px;padding:0 18px 7px }
  .hint { padding:10px;color:#bdd0cf;border-bottom:1px solid #304446;font-size:13px }
  .info { color:#bccbcc;font-size:12px;margin-top:14px }
  .passport { margin-top:14px }
  .passport p { font-size:13px; line-height:1.7; padding:0 12px 9px }
  .portable { display:flex;gap:5px; padding:4px 9px;align-items:center }
  .portable input { min-width:0;flex:1; font:16px/1.25 ui-monospace,monospace; user-select:text; -webkit-user-select:text;
    background:#101b22; color:#fff0bf; border:1px solid #647470; border-radius:4px;padding:10px 6px }
  .portable button { padding-inline:9px; font-size:13px }
  .portable button:disabled { opacity:.52 }
  .passport p.copy { color:#9edcc9; padding-top:4px }
  .passport .copy:empty { padding-bottom:0 }
  .annex {border:1px solid #4d6866;margin-top:14px;padding:12px;background:#0a191c}
  .annex strong {font-size:16px;font-family:serif;letter-spacing:.09em}
  .annex p {margin-top:4px;color:#cad9d3;font-size:13px}
  .annex button {width:100%;margin-top:11px;background:#f1cf94;color:#231b12;border-color:#ffe2b3;font-weight:700}
`;
export function openArchive(episode,notice='') {
  if (document.querySelector('aside[data-sector-research]')) return;
  const holder = document.createElement('aside');
  holder.dataset.sectorResearch = '';
  const root = holder.attachShadow({ mode:'open' });
  root.innerHTML = '<style>' + paper + '</style>' +
    '<dialog aria-labelledby="casebook-title"><div class="top"><div><small>SAGISAWA / INCIDENT  07</small>' +
    '<h2 id="casebook-title">鷺沢研究所　事件簿</h2></div><button>閉じる</button></div><div class="body"></div></dialog>';
  const dialog = root.querySelector('dialog');
  const body = root.querySelector('.body');
  const cleared = episodes.filter(([id]) => has('clear.' + id)).length;
  const collected = reports.filter(([id]) => has(id)).length;
  const add = (tag, text, parent = body, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  };
  add('strong', '区画脱出　' + cleared + ' / 5　　 資料　' + collected + ' / ' + reports.length);
  add('p','五つの区画で同じ夜に起きた失踪事件。各作品の探索で集めた手掛かりを、この端末の事件簿に記録します。',body,'info');
  if(notice)add('strong',notice).setAttribute('role','status');
  let refresh='';
  passport(body,add,message=>{refresh=message;dialog.close();});
  const shelf=[...episodes].sort(([a],[b]) => Number(b===episode) - Number(a===episode));
  const annex=add('section','',body,'annex');
  add('strong','00　零号室　水時計',annex);
  if(cleared===5){
    shelf.unshift(['00','零号室']);
    add('p','五つの脱出印で扉が開きました。管に残る足音をたどって、最後のひとりを探してください。',annex);
    const enter=add('button','零号室に入る',annex);
    enter.dataset.waterclock='';
    enter.onclick=async()=>{
      if(enter.disabled)return;
      enter.disabled=true;
      const url=new URL('./chamber.js',import.meta.url);
      try{
        const lab=await import(url.href);
        if(!dialog.open||!holder.isConnected)return;
        lab.enter(dialog,{has,grant,reports,close(){
          if(dialog.open){refresh='零号室の記録を確認できます。';dialog.close();}
        }});
      }catch{
        if(dialog.open&&!annex.querySelector('[role=alert]'))
          add('p','零号室を開けません。通信を確認し、もう一度お試しください。',annex).setAttribute('role','alert');
      }finally{enter.disabled=false;}
    };
  }else{
    const missing=episodes.filter(([id])=>!has('clear.'+id)).map(([id])=>id);
    add('p','あと'+missing.length+'区画を脱出すると解放。残る区画は '+missing.join('、')+'。',annex);
  }
  for (const [id, title] of shelf) {
    const row = add('h3','');
    add('b',id,row); row.append(title);
    const complete=id==='00'?has('00.ending')||has('00.voice'):has('clear.'+id);
    add('span',complete ? '脱出済' : '記録なし', row);
    for (const [key,name,where,copy] of reports) {
      if (!key.startsWith(id + '.')) continue;
      if (!has(key)) { add('p','未回収　' + where,body,'hint'); continue; }
      const d = add('details','');
      add('summary',name,d);
      if (stamp(key)) add('time',new Date(stamp(key)).toLocaleString('ja-JP'),d);
      add('p',copy,d);
    }
  }
  if (transient()) add('p','端末に保存できない記録があります。ページを閉じると失われる場合があります。',body,'info');
  root.querySelector('button').onclick = () => dialog.close();
  dialog.onclose = () => {
    holder.remove();
    if(refresh)openArchive(episode,refresh);
  };
  document.body.append(holder);
  dialog.showModal();
}
