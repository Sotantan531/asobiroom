import {el,button,row,select,section,tags,note,style} from './widgets.js';
import {roles,slots,talents,skill,TRAINING,plans,nextClub,teams,stage,eligible} from './clubs.js';

const stats=(box,p,delta)=>{
  const grid=el(box,'div','','wvBars');
  for(const [j,label] of skill.entries()){
    const parent=el(grid,'div');
    const bar=el(parent,'i');
    bar.style.setProperty('--rate',p.value[j]+'%');
    el(parent,'small',label);
    el(parent,'b',p.value[j]);
    const gain=delta?delta[j]:p.value[j]-p.start[j];
    if(gain)el(parent,'em','＋'+gain);
  }
};
export function lineupPage(ui,s){
  const {screen,show,foot,put,navigate,notice,settings,audio}=ui;
  const {club}=s;
  const target=(p,i)=>p.name+'　'+(club.starters.includes(i)?slots[club.starters.indexOf(i)]:p.pitcher?'控投':'控野');
  const names=()=>club.members.map(target);
  const schedule=()=>ui.schedule(s,home);
  let player=club.starters[club.order[0]];
  function camp(id=player){
    player=id;
    const available=plans(s),p=club.members[id];
    const box=screen('camp','個別練習','どの能力を伸ばす？',
      '出た数字を本人に加算。ほかの11人には指定2能力の出目を7で割り、切り上げて加算。最大99。');
    show({kind:'poster',light:s.round,ids:[0,nextClub(s)]},'背番号 '+p.no+'　'+p.name,'練習 残り'+((s.round+1)*2-s.session)+'回');
    select(box,'練習する選手',names(),id,camp,'wavePlayer');
    stats(box,p);
    note(box,talents[p.talent].join('　'));
    for(const [n,i] of available.entries()){
      const [name,_,info]=TRAINING[i];
      const b=button(box,'','waveDrill'+n,()=>{
        if(!put(['camp',player,i]))return;
        audio.pull();receipt(s.drills.at(-1));
      },'wvChoice');
      el(b,'b',name);el(b,'small',info+' ↑');
    }
    if(s.hot||s.games.at(-1)?.winner===0)note(box,s.hot?'フィーバー継続中':'前戦勝利。ミートとパワーも強化。');
    foot('合宿に戻る','waveBack',home);
  }
  function receipt(r){
    const p=club.members[r.player];
    const box=screen('growth',r.ice?'全リール解放':r.hot?'フィーバー！':'練習の成果',
      p.name+'　'+TRAINING[r.choice][0],'6つのリールで能力が成長。下の数値は上限を反映した練習後の能力。');
    const sum=r.gain.reduce((a,b)=>a+b);
    show({kind:'poster',light:s.round,ids:[0,nextClub(s)],cup:r.ice||r.hot},'能力合計 ＋'+sum,r.ice?'FREEZE':r.hot?'FEVER':'CAMP');
    const reels=el(box,'div','','wvRoll');
    r.roll.forEach((v,i)=>{
      const tile=el(reels,'div','','wvRoll'+(v>=15?'Top':v>=10?'Big':''));
      el(tile,'small',skill[i]);el(tile,'b',v);
      if(!settings.calm)tile.style.animationDelay=(i*.079)+'s';
      audio.tone(240+i*53,.18,.034,settings.calm?0:.076*i,'triangle',680);
    });
    stats(box,p,r.gain);
    const bonus=TRAINING[r.choice][1].map(i=>skill[i]+' ＋'+Math.ceil(r.roll[i]/7)).join('　');
    note(box,'仲間にも　'+bonus);
    if(r.ice||r.hot)ui.cheer();
    foot('合宿に戻る','waveNext',home,true);
  }
  function order(mark=null){
    const box=screen('order','オーダー','打順を組み替える',
      mark===null?'2人を順番に選ぶと打順が入れ替わります。':club.members[club.starters[club.order[mark]]].name+' と入れ替える選手を選択。');
    show({kind:'play',light:s.round,cam:1,ids:[0,nextClub(s)]},teams[0][0],'先攻');
    const grid=el(box,'div','','wvRoster');
    club.order.forEach((at,i)=>{
      const p=club.members[club.starters[at]];
      const b=button(grid,'','waveOrder'+i,()=>{
        if(mark===null)return order(i);
        if(mark!==i&&!put(['swap',mark,i]))return;
        order();
      });
      style(b,i===mark);
      el(b,'small',(i+1)+'　'+slots[at]);el(b,'b',p.name);
      el(b,'span','ミ '+p.value[0]+'　力 '+p.value[1]+'　走 '+p.value[2]);
    });
    for(const [i,p] of club.members.entries())if(!club.starters.includes(i)){
      const b=button(grid,'','waveBench'+i,()=>sub(i));
      el(b,'small',p.pitcher?'控投':'控野');el(b,'b',p.name);
      el(b,'span',p.pitcher?'肩 '+p.value[3]+'　疲労 '+p.fatigue:'ミ '+p.value[0]+'　力 '+p.value[1]+'　走 '+p.value[2]);
    }
    foot('守備と成績','waveTeam',()=>book(0));
    foot('決定','waveBack',home,true);
  }
  function sub(i){
    const p=club.members[i];
    const box=screen('bench','控えから先発へ',p.name+'　背番号 '+p.no,talents[p.talent].join('　'));
    show({kind:'poster',ids:[0,nextClub(s)],light:s.round},p.pitcher?'控え投手':'控え野手');
    stats(box,p);note(box,'交代する守備位置を選択。試合前なら元に戻せます。');
    club.starters.forEach((member,j)=>{
      if(!eligible(club,i,j))return;
      const a=club.members[member];
      const b=button(box,'','waveReplace'+j,()=>{
        if(put(['field',i,j]))order();
      },'wvChoice');
      el(b,'b',roles[j]+'　'+a.name);
      el(b,'small',p.pitcher?'疲労 '+a.fatigue:'守備 '+a.value[4]);
    });
    foot('戻る','waveBack',()=>order());
  }
  function book(id){
    const p=club.members[id];
    const box=screen('club','チーム名鑑',p.name+'　背番号 '+p.no,talents[p.talent].join('　'));
    show({kind:'poster',light:s.round,ids:[0,nextClub(s)]},teams[0][0],p.pitcher?'投手':'野手');
    select(box,'選手名鑑',names(),id,book,'wavePlayer');
    stats(box,p);
    tags(box,[['打数',p.ab],['安打',p.hits],['本塁打',p.hr],['打点',p.rbi]]);
    if(p.pitcher)tags(box,[['投球数',p.throws],['奪三振',p.k],['疲労',p.fatigue]]);
    note(box,'練習開始時からの伸びを表示。大会中の成績は飛距離決戦を含みません。');
    if(!s.session&&s.alum&&id===11)note(box,'選手生活の引退時の成績を換算した控え選手です。');
    foot('オーダー','waveOrder',()=>order());
    foot('合宿へ','waveBack',home,true);
  }
  function home(){
    const left=(s.round+1)*2-s.session;
    const opponent=teams[nextClub(s)];
    const box=screen('camp',stage(s)+'　/　試合前の合宿',teams[0][1]+' 対 '+opponent[1],
      opponent[0]+'は「'+opponent[4]+'」。先発投手の疲労と打線を確認しよう。');
    const ace=club.members[club.starters[0]],first=club.members[club.starters[club.order[0]]];
    show({kind:'play',cam:1,ids:[0,nextClub(s)],light:s.round},'青波球場　・　'+['デーゲーム','夕暮れ','ナイター'][s.round],
      '第'+(s.round+1)+'試合');
    tags(box,[['先発',ace.name],['疲労',ace.fatigue],['先頭打者',first.name]]);
    if(ace.fatigue>21)note(box,'投手は投球で疲れ、42を超えると球威が低下。控え投手はオーダーの下にいます。');
    const links=row(box);
    button(links,'打順・交代','waveOrder',()=>order());
    button(links,'選手名鑑','waveTeam',()=>book(s.alum&&!s.session?11:club.starters[0]));
    button(links,'対戦表','waveBracket',schedule);
    const intro=section(box);
    el(intro,'b',left?'試合前に あと'+left+'回 練習':'試合の準備ができました');
    if(left)note(intro,'1人を重点的に育て、仲間にも力を分けます。伸ばしたい能力が上がりやすいメニューを選んでください。');
    else note(intro,'先攻は青波。1打席1球、3イニングで対決。負けても次の順位戦があります。');
    for(const r of s.drills.slice(s.round*2))el(intro,'p',club.members[r.player].name+'　'+TRAINING[r.choice][0]+'　＋'+r.gain.reduce((a,b)=>a+b));
    foot('試合のルール','waveRules',()=>ui.rules(home));
    if(left)foot('練習する','waveTrain',()=>camp(),true);
    else foot('試合開始','wavePlay',()=>{
      if(!put(['begin']))return;
      audio.effect('enter');navigate();
    },true);
  }
  home();
}
