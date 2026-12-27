import {pair,dies} from './coupling.js';
import {$,put,reveal,item,room,clock} from '../../labs/arcade/hall.js';
import {shift,team,target,tools,proof,month} from './gauge.js';
import {station,series,receipt,assemble,incoming,stations,alloys,stars,id,digits,lineName} from './order.js';
import {Resume} from './register.js';

const svg='http://www.w3.org/2000/svg';
export const mark=(b,on)=>b.setAttribute('aria-pressed',String(!!on));
export function text(key,s){if($(key).textContent!==s)put(key,s)}
const lookup=(k)=>stations[k][0];
function die(k){
  const button=item('button');
  button.id='smPlate'+k;
  const sign=document.createElementNS(svg,'svg');
  sign.setAttribute('viewBox','0 0 44 24');sign.setAttribute('aria-hidden','true');
  const stroke=document.createElementNS(svg,'path');
  const line=[];
  const [,z,dx,dz,,,,x]=tools[k];
  for(let i=0;i<=72;i++){
    const p=target(k,0,tools[k][4]*i/72);
    line.push((22+17*(p.x-x)/(dx||1)).toFixed(1)+' '+(12+9*(p.z-z)/(dz||1)).toFixed(1));
  }
  stroke.setAttribute('d','M'+line.join('L'));
  const bead=document.createElementNS(svg,'circle');
  const [a,b]=line[0].split(' ');
  bead.setAttribute('cx',a);bead.setAttribute('cy',b);bead.setAttribute('r','2.2');
  bead.setAttribute('fill','currentColor');
  sign.append(stroke,bead);
  button.append(sign,item('span',id(k)),item('small'));
  return button;
}

export class Shop{
  constructor(app){
    this.app=app;this.line=0;this.tab=0;this.pair=0;
    this.table=new Resume();
    this.tabs=['鋳型','月例','交代','通信','連動'].map((name,i)=>{
      const tab=item('button',name);
      tab.id='smTab'+i;
      tab.onclick=()=>{this.tab=i;this.render()};
      $('smTabs').append(tab);return tab;
    });
    this.buttons=stations.map((_,i)=>{
      const button=die(i);
      $('smPlates').append(button);
      button.onclick=()=>{this.line=i;this.render()};
      return button;
    });
    this.pairs=dies.map(([a,b],k)=>{
      const button=item('button');
      button.id='smPair'+k;
      button.append(item('span',id(a)+'・'+id(b)),item('small'));
      button.onclick=()=>{this.pair=k;this.render()};
      $('smPairs').append(button);return button;
    });
    $('smDuel').onclick=()=>{this.teams=false;this.render()};
    $('smTeam').onclick=()=>{this.teams=true;this.render()};
    $('smPlayers').onchange=()=>this.render();
    $('smLeave').onclick=()=>app.back();
    $('smStart').onclick=()=>this.start();
    $('smIgnore').onclick=()=>{this.invited=null;this.tab=0;this.render()};
    $('smResume').onclick=()=>{
      if(this.table.run)app.begin(this.table.run.spec,this.table);
    };
    $('smArchive').onclick=()=>{
      const best=app.register.best(this.current());
      if(best)app.study(best,best.rows.length-1,true);
    };
    $('smHow').onclick=()=>this.dialog('smManual','精密鋳造所の遊び方');
    $('smPulse').onchange=e=>{
      app.register.change(q=>{q.vibrate=e.target.checked;return true});app.vibrate(17);
    };
    $('smPath').onchange=e=>app.register.change(q=>{q.show=e.target.checked;return true});
    $('smBrake').onchange=e=>app.register.change(q=>{q.assisted=e.target.checked;return true});
    reveal('smPulseLabel',!!navigator.vibrate);
    $('smMetal').onclick=()=>this.metal();
    $('smDismiss').onclick=()=>$('smPopup').close();
    $('smConfirm').onclick=()=>{
      $('smPopup').close();
      const action=this.action;this.action=null;
      room?.resume();action?.();
    };
    $('smPopup').onclose=()=>{
      this.action=null;
      room?.resume();app.media.release();
      if(app.page==='Home')this.render();
      else if(app.page==='Ready')app.panel.hint();
      app.last=clock.performance.now();app.host.wake();
    };
  }
  dialog(key,title){
    for(const child of $('smBody').children)child.hidden=child.id!==key;
    put('smBoxTitle',title);
    if(!this.app.online)room?.pause();
    $('smPopup').showModal();$('smBody').scrollTop=0;
  }
  ask(message,button,action){
    this.action=action;
    put('smExitText',message);put('smConfirm',button);
    this.dialog('smAbort','作業の確認');
  }
  metal(){
    const {register}=this.app;
    const body=$('smCatalog');
    body.replaceChildren();
    for(const [i,[name,color,detail]] of alloys.entries()){
      const button=item('button');
      const plate=item('i');
      plate.style.background='radial-gradient(circle at 33% 24%,white,'+color+' 32%,#1d2f44 69%,'+color+' 90%)';
      const current=i===register.state.value.alloy;
      button.disabled=i===5?!register.state.sealed:i>register.state.tier;
      mark(button,current);
      button.append(plate,item('span',name),item('small',current?'使用中':button.disabled?detail:'使用する'));
      button.onclick=()=>{
        register.change(v=>{if(i===5?!register.state.sealed:i>register.state.tier)return false;v.alloy=i;return true});
        $('smPopup').close();
      };
      body.append(button);
    }
    body.append(item('p','鉄球の表面の仕上げです。重さや滑り方は変わりません。'));
    this.dialog('smCatalog','鉄球の仕上げ');
  }
  open(){
    const {register,api}=this.app;
    register.refresh();
    if(!this.opened){
      this.opened=true;
      this.invited=incoming(api?.challenge());
      if(this.invited){
        this.line=this.invited.k??0;
        if(this.invited.type==='pair'){this.pair=this.invited.pair;this.tab=4}
      }
      else if(api?.roomInvite(shift)||api?.roomInvite(team)){
        this.tab=3;this.teams=!!api.roomInvite(team);
      }else{
        const frag=/^#forge=([0-9]|1[01]|shift|duel|team|club|pair-[0-5])$/.exec(location.hash)?.[1];
        if(frag==='team'||frag==='duel'){
          this.tab=3;this.teams=frag==='team';
        }else if(frag?.startsWith('pair-')){
          this.tab=4;this.pair=Number(frag.slice(-1));
        }else if(frag==='shift')this.tab=1;
        else if(frag==='club')this.tab=2;
        else this.line=frag!=null?Number(frag):Math.max(0,register.state.reports.findIndex(r=>!r?.hits));
      }
    }
    const {vibrate,show,assisted}=register.state.value;
    $('smPulse').checked=vibrate;$('smPath').checked=show;$('smBrake').checked=assisted;
    this.render();
  }
  current(){
    if(this.invited)return this.invited;
    if(this.tab===0)return station(this.line);
    if(this.tab===1)return series('month');
    if(this.tab===4)return pair(this.pair);
    if(this.tab===3)return series(this.teams?'team':'duel');
    return series('club',month(),Number($('smPlayers').value));
  }
  render(){
    const {app,line,tab,invited,teams,table}=this;
    if(app.page!=='Home')return;
    const {register}=app,{reports,stars:sum,value}=register.state;
    const spec=this.current(),saved=!invited&&register.best(spec);
    this.tabs.forEach((b,i)=>mark(b,tab===i));
    this.buttons.forEach((b,i)=>{
      const n=reports[i]?.stars||0;
      mark(b,line===i);b.dataset.star=String(n);b.lastChild.textContent=stars(n);
      b.setAttribute('aria-label',lineName(i)+'　'+(n?'星'+n:'未完成'));
    });
    this.pairs.forEach((b,i)=>{
      mark(b,this.pair===i);
      b.lastChild.textContent=stars(register.state.pairs[i]?.seal||0);
      b.setAttribute('aria-label',pair(i).name+'　'+b.textContent);
    });
    mark($('smDuel'),!teams);mark($('smTeam'),teams);
    reveal('smIgnore',!!invited);
    reveal('smTabs',!invited);
    reveal('smPairs',!invited&&tab===4);
    reveal('smPlates',!invited&&tab===0);
    reveal('smSupply',!invited&&tab===2);
    reveal('smMatch',!invited&&tab===3);
    reveal('smResume',!!table.run&&!table.run.done);
    reveal('smArchive',!!saved);
    put('smHeading',invited?'届いた挑戦状':'精密鋳造所');
    put('smBadge',tab===4?'★'+register.state.seals+'/18':'★'+sum+'/36');
    put('smLeave','戻る');
    put('smMetal',alloys[value.alloy][0]+'　変更');
    put('smSpec',spec.type==='line'?lineName(line)+'　'+stars(saved?.stars||0):
      spec.type==='month'?spec.seed%100+'月の検定':spec.name);
    let blurb=stations[line][1],button='調整へ';
    if(invited){
      blurb=spec.ids.map(lookup).join(spec.type==='pair'?' ＋ ':' → ')+'　目標 '+digits(spec.target)+'点。挑戦状の結果は保存・登録しません。';
      button='挑戦する';
    }else if(tab===4){
      blurb=spec.ids.map(lookup).join(' ＋ ')+'。開閉を揃え、1つのレバーで両方に入れよう。';
      button='2台を調整';
    }else if(tab===1){
      blurb=spec.ids.map(lookup).join(' → ')+'。各1球の合計。希望者は自己申告制の月間リーグに参加できます。';
      button='検定を開始';
    }else if(tab===2){
      const saved=table.run;
      blurb=saved&&!saved.done?saved.spec.players+'人の対戦を保存中。'+saved.rows.length+' / '+saved.total+'球。':
        '3台で各1球ずつ。台ごとに順番を交代して、1台の画面で合計点を競います。';
      button='新しく始める';
    }else if(tab===3){
      blurb=(teams?'4人で1・3P対2・4P。':'2〜4人で対戦。')+
        '同じ3台で各1球。自己申告制で時刻・位置・得点の整合を確認します。';
      button='対戦ルーム';
    }
    put('smWarning',register.note||(tab===2&&table.unsaved?'このタブで途中保存を利用できません。':''));
    put('smStory',blurb);put('smStart',button);
    app.demo(spec.ids[0]);
    put('smClock',saved?'保存 '+digits(saved.score)+'点':tab===4&&!invited?'2台同時':tab>1&&!invited?'3台・各1球':invited?'非記録':'金型を狙う');
  }
  start(){
    const spec=this.current();
    if(spec.type==='duel'||spec.type==='team'){this.join(spec);return}
    if(spec.type!=='club'){this.app.begin(spec);return}
    const next=()=>{
      const run=series('club',1+Math.floor(Math.random()*2147483646),spec.players);
      this.table.update(assemble(run));
      this.app.begin(run,this.table);
    };
    if(this.table.run&&!this.table.run.done){
      this.ask('交代戦の途中記録を終了し、別の3台で新しく始めますか？','新しく始める',next);
    }else next();
  }
  join(spec){
    const {app}=this;
    app.api.room({
      mode:spec.mode,label:spec.name,maxPlayers:4,teams:spec.type==='team',unit:'点',
      mount:()=>$('smSeats'),
      onStart(seat){
        const s=series(spec.type,seat.seed);
        const memory=new Resume(s,seat);
        if(memory.invalid){
          app.api.closeRoom();
          put('smWarning','通信の途中記録が読めません。このタブの以前の記録を保持しました。');
          return;
        }
        app.begin(s,memory);
      },
      onResults(data){
        const save=app.save;
        if(!save?.seat)return;
        const row=data.ranks?.find(v=>v.index===save.seat.index);
        if(!row)return;
        save.rank=spec.type==='team'?row.teamRank+'位 ・ チーム '+digits(row.teamScore)+'点':
          row.rank+'位 ／ '+data.ranks.length+'人';
        put('smChange',save.rank);
      },
      onLeave(){if(app.save?.seat)app.home()}
    });
  }
  league(){
    const {app}=this,{run}=app,{spec}=run;
    if(spec.type==='month'&&spec.seed===month()&&spec.target==null&&!app.online&&run.done)
      app.api.league({...receipt(run),limit:3000,proof:proof(shift,spec.seed,run.rows)});
    else put('smChange','月が変わりました。今月の検定でご参加ください。');
  }
}
