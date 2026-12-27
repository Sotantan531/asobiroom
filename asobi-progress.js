/* Private, versioned result facts. No network or identifiers. A fact is a
 * non-negative integer personal best, not a competitive score submission.
 * The storage keys are stable even if the Japanese wording changes. */
(() => {
  'use strict';
  const rarities = ['ブロンズ','シルバー','ゴールド','プラチナ','レジェンド','シークレット'];
  // Metric, target, title, condition. Only facts observed by the game count.
  const goals = {
    kyudo: [
      ['hits',1,'初的中','監督モード以外で1中'],
      ['streak',2,'澄んだ弦音','2射連続で的中'],
      ['perfect',4,'皆中','4射以上、すべて的中'],
      ['far',30,'六十メートル先へ','遠的の得点制で合計30点'],
    ],
    bowling: [
      ['strikes',1,'初ストライク','1ゲームにストライク1回'],
      ['streak',2,'ダブル','連続ストライク2回'],
      ['streak',3,'ターキー','連続ストライク3回'],
      ['score',200,'炎のレーン','200点以上を記録'],
      ['score',300,'パーフェクトゲーム','300点を記録'],
    ],
    darts: [
      ['bull',1,'初ブル','ブルに1投入れる'],
      ['turn',100,'百の壁','1ラウンド3投で100点'],
      ['bull',3,'ハットトリック','1ラウンドにブルを3投'],
      ['out',100,'高得点フィニッシュ','01で100点以上から1ラウンドで上がる'],
      ['turn',180,'180マスター','1ラウンド3投で180点'],
    ],
    'sector-09': [
      ['clear',1,'庭からの生還','庭を脱出する'],
      ['difficulty',2,'霧の向こう','ふつう以上で脱出'],
      ['swift',1,'駆け抜ける影','180秒以内で脱出'],
      ['difficulty',3,'濃霧を越えて','むずかしいで脱出'],
    ],
    'sector-02': [
      ['clear',1,'扉の外へ','屋敷を脱出する'],
      ['difficulty',2,'静かな探索','ふつう以上で脱出'],
      ['clean',1,'音も立てずに','解錠ミスなしで脱出'],
      ['difficulty',3,'闇の道しるべ','むずかしいで脱出'],
    ],
    'crystal-pop': [
      ['combo',2,'きらめきの連鎖','2連鎖を作る'],
      ['combo',3,'三つの輝き','3連鎖を作る'],
      ['clear',1,'光を集めて','ステージをクリア'],
      ['hard',1,'結晶の達人','ハードをクリア'],
    ],
    'hanger-toss': [
      ['stage',1,'きれいに収納','ラックに掛ける'],
      ['stage',4,'奥のラックへ','ステージ4以上をクリア'],
      ['single',1,'一投で決める','1投でクリア'],
      ['stage',10,'ワードローブの主','ステージ10をクリア'],
    ],
    'otoshidama-gacha': [
      ['found',1,'最初の一袋','図鑑に1種類登録'],
      ['found',50,'集める楽しみ','図鑑に50種類登録'],
      ['found',75,'百連への扉','図鑑に75種類登録'],
      ['found',100,'黄金のポチ袋','図鑑を100種類完成'],
    ],
    'new-year-jump': [
      ['success',1,'空中で年越し','ジャンプ成功'],
      ['precision',900,'時を刻む','成功時の誤差100ms以内'],
      ['precision',950,'頂点に迫る','成功時の誤差50ms以内'],
      ['precision',990,'一瞬の静寂','成功時の誤差10ms以内'],
    ],
    'zero-dive': [
      ['correct',1,'潜航開始','1問正解'],
      ['correct',5,'深海探査員','5問連続正解'],
      ['correct',8,'海底への挑戦','8問連続正解'],
      ['correct',10,'竜宮城に到着','10問連続正解'],
    ],
    'choice-ten': [
      ['correct',1,'選択の一歩','1問正解'],
      ['correct',5,'迷いのない選択','5問正解'],
      ['correct',10,'十問突破','10問正解'],
      ['left',45,'即断即決','45秒以上残して全問正解'],
    ],
    'dobon-quiz': [
      ['correct',1,'安全確認','正解を1個選ぶ'],
      ['correct',5,'順調な選択','正解を5個連続で選ぶ'],
      ['correct',9,'最後の二択','正解を9個連続で選ぶ'],
      ['correct',10,'危機回避','ドボンを避けて10個正解'],
    ],
    'homerun-impact': [
      ['hrs',1,'スタンドへ','本塁打を放つ'],
      ['distance',100,'百メートルの弧','100m以上の打球'],
      ['hrs',5,'一発屋を超えて','10球で本塁打5本'],
      ['hard',3,'剛球に挑む','ハードで本塁打3本'],
    ],
    shogi: [
      ['level',1,'初勝利','CPUに勝つ'],
      ['level',5,'次の一手','CPU Lv.5以上に勝つ'],
      ['level',10,'盤上の読み','CPU Lv.10以上に勝つ'],
      ['level',20,'詰みまでの道','CPU Lv.20に勝つ'],
    ],
    reversi: [
      ['level',1,'初勝利','CPUに勝つ'],
      ['level',5,'裏を読む','CPU Lv.5以上に勝つ'],
      ['stones',45,'鮮やかな盤面','CPUに45石以上で勝つ'],
      ['level',20,'盤上の支配者','CPU Lv.20に勝つ'],
    ],
    gunman: [
      ['valid',5,'冷静な早撃ち','反応測定で5回すべて有効'],
      ['survival',2,'流れ者','サバイバル2連勝'],
      ['cpu',5,'荒野の伝説','最後のライバルを撃破'],
      ['survival',5,'無敵の早撃ち','サバイバル5連勝'],
    ],
    billiards: [
      ['cpu',1,'初めての一勝','CPUに勝つ'],
      ['nine',1,'ナインボール','9ボールでCPUに勝つ'],
      ['eight',1,'エイトボール','8ボールでCPUに勝つ'],
    ],
    'gravity-crash': [
      ['cpu',1,'崩落の瞬間','CPUに勝つ'],
      ['removed',5,'支えを見極める','支柱を合計5本以上抜いた対局でCPUに勝つ'],
      ['removed',10,'均衡の達人','支柱を合計10本以上抜いた対局でCPUに勝つ'],
    ],
  };
  const records = {
    kyudo:['hits','的中','中'], bowling:['score','スコア','点'], darts:['turn','3投','点'],
    shogi:['level','CPU勝利 Lv.',''], reversi:['level','CPU勝利 Lv.',''],
    'sector-09':['difficulty','脱出難度',''], 'sector-02':['difficulty','脱出難度',''],
    'hanger-toss':['stage','クリア面',''], 'otoshidama-gacha':['found','図鑑','種'],
    'new-year-jump':['precision','誤差','ms'], 'homerun-impact':['hrs','本塁打','本'],
    'crystal-pop':['combo','連鎖','回'], gunman:['survival','連勝','回'],
    'gravity-crash':['removed','CPU勝利時の支柱除去','本'],
    billiards:['cpu','CPU勝利',''], 'zero-dive':['correct','正解','問'],
    'choice-ten':['correct','正解','問'], 'dobon-quiz':['correct','正解','個'],
  };
  const date = ms => new Date(ms + 32400000).toISOString().slice(0,10);
  function clean(raw) {
    const map = (src, key, val) => Object.fromEntries(Object.entries(src || {}).filter(([k,v])=>key.test(k) && val(v)).slice(0,160));
    const count = v => Number.isSafeInteger(v) && v >= 0 && v <= 1e9;
    const facts = src => map(src,/^[a-z0-9-]{1,32}\.[a-z]{1,16}$/,count);
    const id = /^[a-z0-9.-]{1,64}$/;
    return {
      v:1, best:facts(raw?.best), daily:facts(raw?.daily), date:/^\d{4}-\d\d-\d\d$/.test(raw?.date) ? raw.date : '',
      earned:map(raw?.earned,id,x=>Number.isSafeInteger(x) && x >= 0 && x <= Date.now()),
      favorites:map(raw?.favorites,id,x=>x===true),
      outfit:map(raw?.outfit,/^(icon|frame|title|color|effect|background)$/,x=>typeof x==='string' && id.test(x)),
      seconds:count(raw?.seconds) ? raw.seconds : 0,
    };
  }
  function note(j, game, facts, today) {
    if (!Object.hasOwn(goals,game)) return;
    if (j.date !== today) { j.date=today; j.daily={}; }
    for(const [field,n] of Object.entries(facts)) {
      if(!/^[a-z]{1,16}$/.test(field) || !Number.isSafeInteger(n) || n<0 || n>1e9) continue;
      const key=game+'.'+field;
      if (j.best[key] !== undefined && n>j.best[key] && records[game][0]===field) j.daily[game+'.improved']=1;
      j.best[key]=Math.max(j.best[key]||0,n);
      j.daily[key]=Math.max(j.daily[key]||0,n);
    }
  }
  function awards(me, original) {
    const {best,earned}=me.journey;
    const badges=[];
    function add(id,icon,title,hint,current,target,rank,game='') {
      const unlocked=Object.hasOwn(earned,id) || current>=target;
      const hidden=rank===5 && !unlocked;
      badges.push({id,icon,title:hidden?'シークレット':title,hint:hidden?'遊びながら発見しよう':hint,
        current:Math.min(current,target),target,earned:unlocked,rarity:rarities[rank],game,hidden});
    }
    const known=Object.keys(goals).filter(g=>me.games[g]>0).length;
    const claims=Object.values(me.claimed).filter(Boolean).length;
    const legacy=[
      ['first',me.starts,1,0],['explorer',known,4,1],['regular',me.starts,10,1],['clear',me.clears,5,2],
      ['hundred',me.starts,100,3],['missions',claims,10,2],['levelten',me.level,10,2],
    ];
    original.forEach(({icon,title,hint,earned},i)=>{
      const [key,n,t,r]=legacy[i];
      add(key,icon,title,hint,earned?t:n,t,r);
    });
    add('five','Ⅴ','新しい遊び','異なる5作品を遊ぶ',known,5,1);
    add('ten','Ⅹ','十人十色','異なる10作品を遊ぶ',known,10,2);
    add('all','◎','全館踏破','全作品を遊ぶ',known,Object.keys(goals).length,4);
    add('thousand','✦','千の挑戦','合計1,000回遊ぶ',me.starts,1000,4);
    add('leveltwenty','✧','星を集める人','レベル20に到達',me.level,20,3);
    const fullDay=Object.keys(me.claimed).some(k=>k.endsWith(':first')&&['first','three','pick'].every(id=>me.claimed[k.slice(0,11)+id]));
    add('daily','◈','今日も皆勤','基本のデイリー3種を同じ日に受け取る',+fullDay,1,2);
    add('midnight','✧','新年の瞬間','年越しジャンプの誤差0msで成功',best['new-year-jump.precision']||0,1000,5);
    add('season','✧','迎春','1月1日〜7日に年越しジャンプを遊ぶ',+me.recent.some(e=>e.game==='new-year-jump'&&e.action==='start'&&/-01-0[1-7]$/.test(date(e.time))),1,2);
    for(const [game,rows] of Object.entries(goals)) rows.forEach(([metric,t,title,hint],i)=>{
      const key=game+'.'+metric;
      add(key+'.'+t,'◇',title,hint,best[key]||0,t,i,game);
    });
    add('spectrum','✦','六色の光','6種のレアリティの実績を獲得',new Set(badges.filter(x=>x.earned).map(x=>x.rarity)).size,6,4);
    return badges;
  }
  const rotation=[
    ['kyudo','four',3,'4射で3中以上'],
    ['darts','turn',100,'3投で100点以上'],
    ['bowling','strikes',2,'1ゲームでストライク2回'],
    ['crystal-pop','combo',3,'3連鎖以上'],
    ['dobon-quiz','correct',5,'5個連続正解'],
    ['sector-02','clean',1,'解錠ミスなしで脱出'],
    ['homerun-impact','hrs',1,'本塁打を1本'],
    ['zero-dive','correct',3,'3問連続正解'],
    ['choice-ten','correct',4,'4問連続正解'],
  ];
  function extraMissions(state,today,games) {
    const j=state.journey, day=Date.parse(today+'T00:00Z')/86400000;
    const monday=new Date((day-(day+3)%7)*86400000).toISOString().slice(0,10);
    const week=new Set(state.recent.filter(e=>e.action==='start' && date(e.time)>=monday && date(e.time)<=today).map(e=>e.game));
    const [game,metric,target,description]=rotation[day%rotation.length];
    const d=j.date===today ? j.daily : {};
    const tasks=[
      {id:'skill',game,title:games[game].name,icon:games[game].icon,target,current:d[game+'.'+metric]||0,description,bonus:40},
      {id:'best',title:'昨日の自分を超えて',icon:'↗',target:1,current:+Object.keys(d).some(k=>k.endsWith('.improved')),description:'作品別の自己ベストを更新（初記録を除く）',bonus:25},
      {id:'weekly',period:monday,title:'今週の寄り道',icon:'◈',target:3,current:week.size,description:'月曜から日曜までに3作品遊ぶ',bonus:50},
    ];
    if(!state.claimed['1970-01-01:beginner']) tasks.push({id:'beginner',period:'1970-01-01',title:'初めての探索',icon:'☆',target:2,current:Object.values(state.games).filter(n=>n>0).length,description:'2作品を遊ぶ（初回限定）',bonus:20});
    if(/-01-0[1-7]$/.test(today)) tasks.push({id:'season',period:today.slice(0,4)+'-01-01',game:'new-year-jump',title:'迎春ウィーク',icon:'✧',target:1,current:+state.recent.some(e=>e.game==='new-year-jump'&&e.action==='start'&&date(e.time)>=today.slice(0,4)+'-01-01'&&date(e.time)<=today),description:'年越しジャンプを遊ぶ（1/7まで）',bonus:30});
    return tasks;
  }
  function bestLabel(j,game) {
    const [metric,label,unit]=records[game]||[];
    const n=j.best[game+'.'+metric];
    if(n===undefined) return '';
    const v=metric==='difficulty'?['','やさしい','ふつう','むずかしい'][n]:metric==='precision'?1000-n:metric==='cpu'?'達成':n;
    return label+' '+v+unit;
  }
  // Equal weight per game. Each input is clamped before averaging.
  const axes=[
    ['反射神経','スピード型','gunman',[['gunman.speed',500],['new-year-jump.precision',1000]]],
    ['正確性','精密操作型','darts',[['darts.turn',180],['bowling.score',300],['kyudo.rate',100]]],
    ['判断力','即断型','choice-ten',[['choice-ten.correct',10],['dobon-quiz.correct',10]]],
    ['知識','頭脳派','zero-dive',[['zero-dive.correct',10],['choice-ten.correct',10]]],
    ['集中力','集中型','crystal-pop',[['crystal-pop.combo',6],['kyudo.streak',4],['sector-02.difficulty',3]]],
    ['戦略性','戦略型','shogi',[['reversi.level',20],['shogi.level',20]]],
  ];
  function style(j) {
    return axes.map(([label,type,game,fields])=>{
      const samples=fields.filter(([key])=>Object.hasOwn(j.best,key)).map(([key,t])=>Math.min(100,j.best[key]*100/t));
      return {label,type,game,value:samples.length>=2?Math.round(samples.reduce((a,b)=>a+b,0)/samples.length):null};
    });
  }
  const items=[
    ['seed','icon','旅立ちのアオバ','first'],
    ['welcome','title','ゲーム探検家','explorer'],
    ['turquoise','color','ヒスイの光','five'],
    ['stars','effect','星のまたたき','levelten'],
    ['cosmos','background','星めぐり','leveltwenty'],
    ['marksman','frame','皆中の金環','kyudo.perfect.4'],
    ['blaze','icon','炎のボウリング','bowling.score.200'],
    ['master','title','180マスター','darts.turn.180'],
    ['fog','background','隔離区画の夜霧','sector-09.clear.1'],
    ['gold','icon','黄金のポチ袋','otoshidama-gacha.found.100'],
    ['spectrum','frame','全館制覇の虹','all'],
    ['plum','background','初春の梅','season'],
  ].map(([id,slot,name,award])=>({id,slot,name,award}));
  let toast, timer;
  function notify(messages) {
    if(!document.body || document.hidden || !document.dispatchEvent(new CustomEvent('asobi:reward',{detail:messages,cancelable:true}))) return;
    if(!toast) {
      toast=document.createElement('div');
      toast.setAttribute('role','status');
      toast.style.cssText='position:fixed;z-index:2147483646;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));color:#fff;background:#102739ed;padding:10px 16px;border:1px solid #81d9ce;border-radius:12px;pointer-events:none;font:bold 13px/1.5 system-ui;text-align:center;white-space:pre-line;max-width:85vw;width:max-content;box-shadow:0 4px 16px #03151b40';
    }
    const host=document.querySelector('dialog[open]') || document.fullscreenElement || document.body;
    host.append(toast);
    toast.textContent=messages.join('\n');
    clearTimeout(timer);
    timer=setTimeout(()=>toast.remove(),2450);
    try {
      const mix=window.AsobiRoom?.levels || JSON.parse(localStorage.getItem('asobiroom.mix.v1')||'{}');
      if(mix.muted || mix.effects===0 || mix.master===0 || !window.AudioContext || !navigator.userActivation?.isActive) return;
      // A short, inharmonic glass strike. No long-lived context or audio file.
      const ctx=new AudioContext();
      const volume=Math.min(1,(mix.master??100)*(mix.effects??100)/10000);
      for(const [frequency,amplitude] of [[890,.046],[2094,.017],[3590,.009]]) {
        const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime;
        osc.frequency.value=frequency;
        gain.gain.setValueAtTime(.00001,t);
        gain.gain.exponentialRampToValueAtTime(Math.max(.0001,amplitude*volume),t+.008);
        gain.gain.exponentialRampToValueAtTime(.00001,t+.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t); osc.stop(t+.36);
      }
      setTimeout(()=>ctx.close().catch(()=>{}),500);
    } catch { /* Audio is optional. */ }
  }
  window.asobiProgress=Object.freeze({items,notify,clean,note,awards,extraMissions,bestLabel,style,goals});
})();
