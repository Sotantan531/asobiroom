import {exampleLayout,monthAt,cupStages} from './atlas.js';
import {family,families,headline,goal,description} from './adjudicate.js';
import {$,buttons,stars,diagram,number,shotText,short,on} from './diagram.js';
import {edit} from './editor.js';

const levelNos=index=>Array.from({length:10},(_,i)=>10*index+i+1);
const training='<details class="practice"><summary>初めての一打</summary>'+
  '<p>① 白い手球で黄色の1番を狙います。台の左右ドラッグか矢印キーで方向を合わせ、下へ引いたパワーゲージを放して打ちます。ボタンで打つ場合は設定した強さ、未設定なら55%。</p>'+
  '<p>② 打点は球の図で変更。下を突くと引き球、上なら押し球です。精密調整で角度や強さを入力すれば同じショットを再現できます。</p>'+
  '<p>③ 001 は狙いを変えず55%で練習。最初の1打で星3、2打目は星2、その後とお手本利用時は星1。手球も落ちると失敗です。</p></details>';
export function library(host,index) {
  const {book,link,api}=host;
  const ids=levelNos(index);
  const {stars:sum,cleared}=book.totals;
  const first=book.data.recent;
  const season=monthAt(),best=book.data.cups[season];
  const invited=!!api?.roomInvite('cue-cup');
  const notice=link?'<button id="poolLetter">届いた挑戦状　'+(link.layout?headline(link.layout):'5台戦')+'　→</button>':'';
  host.dialog('トリックショット','ARTISTIC POOL　/　100',
    '<div class="studioTabs"><span>'+cleared+' / 100 クリア</span><span>★ '+sum+' / 300</span>'+
    '<button class="primary" id="quickShot">'+number(first)+' を遊ぶ</button></div>'+notice+
    '<div class="studioSection"><label for="studioChapter">課題集</label><select id="studioChapter">'+
    buttons(families.map(({name},i)=>[i,'第'+(i+1)+'章　'+name]),index)+'</select></div>'+
    '<div id="courseTiles">'+ids.map(n=>'<button data-lesson="'+n+'" aria-label="課題'+number(n)+' 星'+(book.data.stars[n]||0)+'">'+
       '<canvas aria-hidden="true"></canvas><span>'+number(n)+'</span><b>'+stars(book.data.stars[n])+'</b></button>').join('')+
    '</div><p class="lessonHint">'+families[index].tip+'</p>'+
    '<div class="poolRow"><button id="pagePrev"'+(index===0?' disabled':'')+'>前の章</button><span>'+(index+1)+' / 10</span><button id="pageNext"'+(index===9?' disabled':'')+'>次の章</button></div>'+
    '<div class="studioSpecial"><button id="cupMenu"><b>'+season%100+'月のカップ</b><small>'+(best==null?'5台に挑む':'自己ベスト '+best+'点')+'</small></button>'+
    '<button id="editMenu"><b>配置を作る</b><small>挑戦状</small></button>'+
    (api?.room&&crypto?.getRandomValues?'<button id="roomMenu"><b>'+(invited?'招待された部屋へ':'通信カップ')+'</b><small>2〜4人対戦</small></button>':'')+
    '</div>'+training+
    '<label class="vibration"><input type="checkbox" id="poolLeft"'+(book.data.left?' checked':'')+'> パワーゲージを左に置く</label>'+
    (navigator.vibrate?'<label class="vibration"><input type="checkbox" id="poolVibration"'+(book.data.vibrate?' checked':'')+'> ショット時の振動</label>':''),
    ()=>host.leaveHome());
  on('pagePrev',()=>host.list(index-1));
  on('pageNext',()=>host.list(index+1));
  on('poolLetter',()=>host.invitation());
  on('quickShot',()=>host.start(exampleLayout(first)));
  on('cupMenu',()=>cupInfo(host,season));
  on('roomMenu',()=>cupInfo(host,null));
  on('editMenu',()=>edit(host));
  $('poolLeft').onchange=e=>{book.data.left=e.target.checked;book.save();};
  if($('poolVibration'))$('poolVibration').onchange=e=>{book.data.vibrate=e.target.checked;book.save();};
  $('studioChapter').onchange=e=>host.list(Number(e.target.value));
  for(const b of $('courseTiles').children){
    const layout=exampleLayout(Number(b.dataset.lesson));
    diagram(b.querySelector('canvas'),layout,{thumb:true});
    b.onclick=()=>host.start(layout);
  }
}

export function invitation(host) {
  const {layout,score,seed}=host.link;
  if(!layout)return cupInfo(host,seed,score);
  host.dialog('挑戦状が届きました','CHALLENGE　/　★ '+score,
    '<canvas id="inviteTable" class="lessonBoard" aria-label="届いた配置"></canvas>'+
    '<h3>'+headline(layout)+'</h3><p>'+description(layout)+'</p>'+
    '<p>相手の記録は星'+score+'。同じ配置から始まります。</p>'+
    '<button id="poolAccept" class="primary">この配置に挑む</button>',()=>host.list());
  on('poolAccept',()=>host.start(layout,score));
  diagram($('inviteTable'),layout);
}

export function cupInfo(host,seed,incoming=null) {
  const monthly=seed===monthAt()&&incoming===null;
  const title=!seed?'通信カップ':monthly?'月例カップ':'5台戦の挑戦状';
  const ids=seed?cupStages(seed):null;
  host.dialog(title,'CIRCUIT　/　5 TABLES',
    (ids?'<div id="poolFive">'+ids.map(n=>'<div><canvas aria-hidden="true"></canvas><b>'+number(n)+'</b></div>').join('')+'</div>':'')+
    '<p>'+(monthly?'月替わりで同じ5台。成績はこの端末に保存。月間リーグに参加するかは終了後に選べます。':
      seed?'相手の記録は '+incoming+' 点。同じ5台で腕試し。':
      '2〜4人で同じ5台をそれぞれの端末でプレイ。全員の準備が整ったら、ホストが開始します。合計点で順位が決まります。')+
    '</p><p>1台につき3回まで。成功が1打目なら1000点、2打目700点、3打目400点。失敗は0点。お手本は使えません。</p>'+
    '<button id="poolAccept" class="primary">'+(seed?'5台戦を始める':'対戦室を開く')+'</button>',()=>host.list());
  if(ids)ids.forEach((n,i)=>diagram($('poolFive').children[i].querySelector('canvas'),exampleLayout(n),{thumb:true}));
  on('poolAccept',()=>seed?host.beginCup(seed,null,incoming):host.room());
}
export function lesson(host) {
  const {layout,attempt,cup}=host;
  host.dialog(headline(layout),cup?'CIRCUIT　/　'+(cup.stage+1)+' 台目':'TRICK　/　'+(attempt+1)+' 打目',
    '<canvas id="ruleBoard" class="lessonBoard" aria-label="この課題の配置"></canvas>'+
    '<h3>'+goal(layout)+'</h3>'+
    '<p>'+description(layout)+'</p><p>'+family(layout.kind).tip+'</p>'+
    training+'<button class="primary" id="returnToShot">ショットへ戻る</button>',()=>host.resume());
  diagram($('ruleBoard'),layout);
  on('returnToShot',()=>host.resume());
}

export function resultPage(host) {
  const {layout,lastResult,cup,port,api}=host;
  const {cleared,why,award,record,summary,shot,log}=lastResult;
  const next=cup&&!cup.complete?cup.results.length>cup.stage:cleared&&!!layout.id&&layout.id<100;
  const done=cup?.complete;
  const room=cup?.room;
  const editable=!layout.id;
  const final=done?host.total:null;
  const caption=done?'5台戦を終了':cleared?'ショット成功':next?'3回終了':'もう一度挑戦';
  const score=done?final+' 点':cleared?(cup?'＋'+award+' 点':stars(award)):'';
  const detail=done?cup.results.map((v,i)=>'台'+(i+1)+'　'+v).join('　 /　 '):why;
  const extra=host.target!=null&&record?
    '<p>挑戦状の目標 '+host.target+record.unit+'　'+(record.score>host.target?'記録を超えました':record.score===host.target?'同記録':'目標まであと'+(host.target-record.score)+record.unit)+'</p>':'';
  const replay=port.film.length>1;
  const monthly=done&&cup.monthly&&cup.seed===monthAt();
  const choices=[
    !done&&next?['nextTable',cup?'次の台へ':'次の課題','primary']:null,
    !room||!done?(!cup||!next||done?['retryPool',done?'もう一周':cup?'次の挑戦':'もう一度',next?'':'primary']:null):null,
    room?['roomBoard','得点内訳']:null,
    replay?['shotReplay','リプレイ']:null,
    replay&&port.theater.hasRecorder?['shotMovie','縦動画']:null,
    record&&api?.share?['sendShot','挑戦状']:null,
    monthly&&api?.league?['cupRank','月間リーグ']:null,
    editable?['editAgain','配置を編集']:null,
    !room?['leaveTable',cup&&!done?'5台戦を終了':'課題一覧']:null
  ].filter(Boolean);
  host.dialog(caption,done?'CIRCUIT　/　5 TABLES':headline(layout)+'　/　'+host.attempt+'打目',
    '<div class="studioColumns resultColumns"><div>'+
    '<canvas id="shotMap" aria-label="実際の軌跡。丸が止まった位置"></canvas>'+
    '<small>'+shotText(shot)+'</small></div><div>'+
    (score?'<strong class="studioScore">'+score+'</strong>':'')+
    '<p>'+detail+'</p>'+extra+
    (cup&&!done?'<p>合計 '+host.total+' 点　・　'+(cup.stage+1)+' / 5 台</p>':'')+
    (done&&!cleared?'<small>最終の台　'+why+'</small>':'')+
    '<dl class="poolMetrics">'+[
       ['初速',short(log.speed*1.8)+' km/h'],['手球移動',short(log.cueDistance*.5)+' m'],
       ['最大の跳躍',short(log.maxY*50)+' cm'],['クッション',log.railHits+' 回']
    ].map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+value+'</dd></div>').join('')+'</dl></div></div>'+
    '<div id="recordActions">'+choices.map(([id,label,cls])=>'<button id="'+id+'" class="'+(cls||'')+'">'+label+'</button>').join('')+'</div>',
    room?()=>host.room():()=>host.exit(),room?'対戦室':'一覧');
  diagram($('shotMap'),layout,summary);
  on('retryPool',()=>host.retry());
  on('nextTable',()=>host.next());
  on('leaveTable',()=>host.exit());
  on('editAgain',()=>{host.backToTitle();edit(host,layout);});
  on('roomBoard',()=>standing(host));
  on('shotReplay',()=>port.playHighlight());
  on('shotMovie',()=>port.theater.save(headline(layout),cleared?'成功　'+goal(layout):goal(layout)));
  on('sendShot',()=>api.share(record));
  on('cupRank',()=>api.league({...record,limit:5000}));
}

export function standing(host){
  const {cup,lastResult}=host;
  if(!cup)return;
  const back=()=>lastResult?host.report():host.resume();
  host.dialog('得点内訳','CIRCUIT　/　'+host.total+' 点',
    '<ol id="poolCard">'+cup.ids.map((id,i)=>{
      const status=i<cup.results.length?cup.results[i]+' 点':cup.stage===i?'挑戦中':'未挑戦';
      return '<li><span>'+headline(exampleLayout(id))+'</span><b>'+status+'</b></li>';
    }).join('')+'</ol>'+
    '<p>1打目の成功で1000点、2打目700点、3打目400点。全員の順位は5台戦の終了後に決まります。</p>',
    back,lastResult?'結果へ':'台に戻る');
}
