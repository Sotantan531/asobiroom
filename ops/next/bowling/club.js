import {Drill,Locker,modes,splits,tour,finishes} from './modes.js';
import {OilTrack} from './equipment.js';
import {describeShot,drawMap,verticalReplay} from './overlay.js';

const $ = id=>document.getElementById(id);
const nth = (list,index) => Number.isSafeInteger(index) && index>=0 && index<list.length;
const next = window.AsobiNext;
const guideURL='/dev/platform/features/guides/bowling/index.html';
const lesson=new Map([['#study-10','10'],['#study-split','7,10']]).get(location.hash);

export class BowlingClub {
  locker = new Locker();
  lab = {enabled:false,rpm:360,axis:45};
  constructor(opts,{wake,show,close,newGame,fullScore,challengeLog}) {
    this.opts=opts;
    try { this.vibration=localStorage.getItem('asobiroom.dev.bowling.vibrate')==='yes'; } catch {}
    Object.assign(this,{wake,show,close,newGame,fullScore,challengeLog});
    this.reset();
  }
  reset() {
    if (this.inRoom) next?.closeRoom?.();
    this.inRoom=false;
    this.match=null;
    this.stage=undefined;
    this.shots=[];
    this.tracks=[[],[]];
    this.wear=[null,null];
    this.highlights=[];
    this.posts=[];
    this.log=null;
    this.video=null;
    this.mini=false;
    this.stopReview();
  }
  init() {
    const option=$('splitChoice');
    for(const b of document.querySelectorAll('[data-club]')) b.onclick=()=>{
      const mode=$('modeSetting');
      mode.value=b.dataset.club===mode.value?'solo':b.dataset.club;
      mode.dispatchEvent(new Event('change'));
    };
    for(const [i,s] of splits.entries()) option.add(new Option((/^[0-9]/.test(s.title)?s.title:s.title+' · '+s.pins.join(' / ')),i));
    option.value=this.locker.data.split;
    option.onchange=()=>{
      this.invite=null;
      this.locker.data.split=+option.value;
      this.locker.save();
      this.preview();
    };
    $('clubLocker').onclick=()=>this.collection();
    $('clubDuel').onclick=()=>this.room();
    $('modeSetting').addEventListener('change',()=>{
      this.invite=null;
      this.preview();
    });
    if(lesson) {
      const index=splits.findIndex(s=>s.pins.join(',')===lesson);
      if(index>=0) {
        // Preselect only. Do not write the visitor's normal split choice.
        option.value=String(index);
        $('modeSetting').value='split';
        $('modeSetting').dispatchEvent(new Event('change'));
      }
    }
    for(const mode of Object.keys(modes)) {
      if(next?.roomInvite?.(mode)&&['hundred','trick'].includes(mode)) {
        $('modeSetting').value=mode;
        $('modeSetting').dispatchEvent(new Event('change'));
        queueMicrotask(()=>this.room());
        break;
      }
      const incoming=next?.challenge?.(mode);
      if(!incoming || !Number.isSafeInteger(incoming.score) || incoming.score<0 || incoming.score>modes[mode].limit) continue;
      if(mode==='split' && !nth(splits,incoming.params?.split)) continue;
      if(mode==='split') option.value=incoming.params.split;
      $('modeSetting').value=mode;
      $('modeSetting').dispatchEvent(new Event('change'));
      this.invite=incoming;
      break;
    }
    this.preview();
  }
  get special() { return modes[this.opts.mode]; }
  get oil() {
    return this.opts.mode==='tour' ? tour[this.stage ?? this.locker.data.resume.length].oil :
      this.special ? 'house' : this.opts.oil;
  }
  get skin() {
    return this.opts.mode==='ranked' ? null : finishes[this.locker.data.skin];
  }
  preview() {
    const mode=this.opts.mode, config=this.special, data=this.locker.data;
    for(const b of document.querySelectorAll('[data-club]')) b.setAttribute('aria-pressed',b.dataset.club===mode);
    const stage=data.resume.length;
    const skin=this.skin;
    $('splitLabel').hidden=mode!=='split';
    $('oilSetting').parentNode.hidden=!!config;
    $('clubDuel').hidden=!(next?.room && ['hundred','trick'].includes(mode));
    $('clubLocker').textContent='ボール '+(1+data.unlocked.length)+'/'+finishes.length;
    $('clubLocker').disabled=mode==='ranked';
    const duel=this.invite;
    const info=mode==='tour'
      ? '第'+(stage+1)+'戦 '+tour[stage].title+' · '+tour[stage].length+' ft · 目標'+tour[stage].target+'点'
      : mode==='split' ? splits[+$('splitChoice').value].tip : config?.hint;
    $('clubNote').hidden=!config;
    $('clubNote').textContent=(duel?'挑戦記録 '+duel.score+config.unit+' ｜ ':'')+
      (mode==='tour' && stage?'続きから ｜ ':'')+(info||'');
    if(lesson && mode==='split') {
      const back=document.createElement('a');
      back.href=guideURL;back.textContent='攻略ガイドに戻る';
      back.style.cssText='display:inline-block;color:var(--mint);font-weight:750;text-underline-offset:3px;white-space:nowrap;padding:3px 6px';
      $('clubNote').append(back);
    }
    $('newGame').firstChild.textContent=mode==='tour' && stage ? '第'+(stage+1)+'戦を始める ' : 'ゲーム開始 ';
    if(config) $('preview').hidden=true;
    if(mode==='practice') $('preview').textContent='投球でオイルが変化。「分析・回転」で回転数や軸角を指定できます。';
    const cover=$('cover');
    const banner=$('clubFeature');
    banner.hidden=!config;
    if(config) {
      banner.querySelector('b').textContent=config.name;
      const key=mode==='split' ? mode+$('splitChoice').value : mode;
      banner.querySelector('span').textContent=mode==='tour' && stage
        ? '合計 '+data.resume.reduce((a,b)=>a+b,0)+' 点'
        : data.best[key]!==undefined ? 'BEST '+data.best[key]+config.unit : 'HOUSE · 38 ft';
      if(mode==='tour' && !stage && data.best[key]===undefined) banner.querySelector('span').textContent='全3戦';
    }
    cover.dataset.finish=skin?.title||'';
    this.wake();
  }
  collection() {
    const data=this.locker.data;
    const equipped=data.skin;
    const items=finishes.map(({title,rule,color,dark},i)=>{
      const locked=i>0 && !data.unlocked.includes(i);
      const tag=locked ? '未獲得' : equipped===i?'装備中':'装備';
      const paint='--light:'+(color||'#d568ce')+';--deep:'+(dark||'#662774');
      return '<button data-ball="'+i+'" '+(locked?'disabled':'')+' aria-pressed="'+(i===equipped)+'">'+
        '<i style="'+paint+'"></i><span><b>'+title+'</b><small>'+rule+'</small></span><strong>'+tag+'</strong></button>';
    });
    this.show('<div class="kicker">PRO SHOP · '+(data.unlocked.length+1)+' / '+finishes.length+'</div>'+
      '<h2 id="heading">マイボール</h2><p>重さはタイトルで選択。カラーで球の性能は変わりません。</p>'+
      '<div class="ballShelf">'+items.join('')+'</div>'+this.saveNote()+
      '<div class="actions"><button id="clubBack" class="primary">タイトルへ</button></div>');
    for(const button of document.querySelectorAll('button[data-ball]:enabled')) button.onclick=()=>{
      data.skin=+button.dataset.ball;
      this.locker.save();
      this.preview();
      this.close();
    };
    $('clubBack').onclick=this.close;
  }
  saveNote() {
    return this.locker.persisted?'':'<p role="alert">端末へ保存できませんでした。このページ内のみ有効です。</p>';
  }
  saveHaptic() {
    try { localStorage.setItem('asobiroom.dev.bowling.vibrate',this.vibration?'yes':'no'); } catch {}
  }
  room() {
    const mode=this.opts.mode;
    if(!['hundred','trick'].includes(mode)) return;
    next?.room?.({mode,label:modes[mode].name,unit:modes[mode].unit,maxPlayers:4,seed:1,
      onStart:()=>{
        $('modeSetting').value=mode;
        $('modeSetting').dispatchEvent(new Event('change'));
        this.newGame();
        this.inRoom=true;
      },
    });
  }
  start(match,physics) {
    this.match=match;
    this.lab.enabled=false;
    const mode=match.mode;
    this.stage=this.locker.data.resume.length;
    this.split=+$('splitChoice').value;
    if(this.special && mode!=='tour') match.challenge=new Drill(mode,this.split);
    if(mode==='practice' || mode==='tour') this.wear=[new OilTrack(),new OilTrack()];
    this.mini=mode==='hundred';
    this.posts=match.challenge?.current.posts || [];
    physics.setDrill(this.mini,this.posts);
  }
  ready(physics,lane) {
    this.posts=this.match.challenge?.current.posts || [];
    if(this.match.mode==='trick') physics.setPosts(this.posts);
    this.lane=lane;
    physics.wear=this.wear[lane];
    this.rack=physics.pins.filter(p=>!p.removed).map(p=>({x:p.body.position.x,z:p.body.position.z}));
  }
  beforeCount(physics) {
    const c=this.match.challenge;
    if(c instanceof Drill) c.blocked=physics.blocked;
  }
  logShot(physics,film,result,oilLength) {
    const c=this.match.challenge;
    if(this.mini) result.kind=result.pins>=80?'cover':'pins';
    if(c instanceof Drill && c.kind==='trick') {
      result.kind=physics.blocked || !c.results.at(-1).success ? 'miss' : 'cover';
      if(physics.blocked) result.title='ポールに接触 · '+result.pins+'本';
      else result.title+= ' · '+result.pins+'本';
    }
    if(this.mini) result.title=result.pins+' / 100 本';
    physics.wear?.pass(physics.trail,oilLength);
    const trail=physics.trail.filter((_,i)=>!(i%3)).map(p=>[p.x,p.z]);
    this.shotFrames=film.length;
    const paths=this.tracks[this.lane];
    if(paths.length===6) paths.shift();
    paths.push(trail);
    this.log={...result,release:physics.release,entry:physics.entry,first:physics.firstPin,weight:physics.weight,
              gutter:physics.gutter,blocked:physics.blocked,oilLength,posts:this.posts,lane:this.lane,rack:this.rack};
    if(this.shots.length===30) this.shots.shift();
    this.shots.push(this.log);
    const index=result.player;
    const points=result.pins+(['strike','spare','cover'].includes(result.kind)?10:0);
    if(!this.mini && film.length>1 && film.hit && (!this.highlights[index] || points>this.highlights[index].points))
      this.highlights[index]={...this.log,points,film:film.duplicate()};
  }
  paintLab() {
    if (this.match.practice && this.lab.enabled)
      $('playerName').textContent=this.lab.rpm+' rpm · ±'+this.lab.axis+'°';
    else if (this.match.practice) $('playerName').textContent='PRACTICE';
  }
  score(match) {
    this.paintLab();
    const c=match.challenge;
    if(match.mode==='tour') $('playerName').textContent='第'+(this.stage+1)+'戦 · 目標 '+tour[this.stage].target;
    if(!(c instanceof Drill)) return;
    const s=$('scoreStrip');
    if(this.mini) {
      $('scoreTotal').textContent=match.last?.pins||0;
      s.innerHTML='<span>目標 80本 ｜ 自己ベスト '+(this.locker.data.best.hundred??'—')+' 本</span>';
      return;
    }
    $('playerName').textContent=c.current.title;
    s.style.setProperty('--n',5);
    s.innerHTML=c.rounds.map((r,i)=>{
      const item=c.results[i];
      return '<div class="frame '+(!match.done && i===c.index?'current':'')+'"><small>'+
        (i+1)+'</small><strong>'+(item?item.success?'○':item.blocked?'接触':'×':'·')+'</strong></div>';
    }).join('');
  }
  report(container,position,oilLength) {
    const section=document.createElement('section');
    section.className='laneReport';
    const lane=this.log?.lane ?? this.lane;
    const wear=this.wear[lane];
    section.innerHTML=describeShot(this.log)+'<h3>'+(this.log?'直近の投球':'次の投球')+' · レーン '+(Math.floor((this.opts.laneCount-1)/2)+1+lane)+'</h3>'+
      '<canvas width="680" height="260" aria-label="レーンの投球位置・球筋とオイル分布"></canvas>'+
      '<p>青はオイル、黄線は直近の球筋。'+(wear
        ? '橙は摩耗、明るい水色は奥に運ばれたオイルです。計'+wear.passes+'投。'
        : '水色の点は立ち位置。横幅は確認用に広げてあります。')+'</p>';
    if(this.match.practice) {
      const card=document.createElement('fieldset');
      card.className='rpmLab';
      const ID='laneLab';
      const input=(id,title,min,max,step,value,unit)=>'<label>'+title+
        '<input type="range" id="'+ID+id+'" min="'+min+'" max="'+max+'" step="'+step+
        '" value="'+value+'"><output>'+value+unit+'</output></label>';
      card.innerHTML='<legend>回転ラボ · 自由練習専用</legend><label><input type="checkbox" id="laneLabOn" '+
        (this.lab.enabled?'checked':'')+'> 回転数を指定して投げる</label>'+
        input('rpm','回転数',150,660,10,this.lab.rpm,' rpm')+
        input('axis','最大軸角',10,80,5,this.lab.axis,'°')+
        '<p>横の曲げ幅が回転軸の向きに変わります。ボタン投球では回転100％で最大軸角です。最初は右回転30％で試してみよう。</p>';
      container.append(card);
      const on=$('laneLabOn');
      const update=()=>{
        this.lab.enabled=on.checked;
        for(const name of ['rpm','axis']) {
          const e=$(ID+name);
          this.lab[name]=+e.value;
          e.disabled=!on.checked;
          e.nextElementSibling.textContent=e.value+(name==='rpm'?' rpm':'°');
          e.oninput=update;
        }
        this.paintLab();
      };
      on.onchange=update;
      update();
    }
    container.append(section);
    drawMap(section.querySelector('canvas'),{
      records:this.tracks[lane],wear,posts:this.log?.posts ?? this.posts,oil:oilLength,rack:this.log?.rack ?? this.rack,
      mini:this.mini,position:this.log?.release?.x ?? position,
    });
  }
  finish(match) {
    const mode=match.mode, c=match.challenge, m=modes[mode];
    const rounds=mode==='tour'?[...this.locker.data.resume,match.card.total]:[];
    const points=mode==='tour'?rounds.reduce((n,v)=>n+v,0):this.mini?match.last.pins:c.cleared;
    const {previous,next:more,unlock}=this.locker.commit(mode,points,rounds,this.split);
    const won=mode==='tour'?rounds.every((n,i)=>n>=tour[i].target):this.mini?points>=80:points===5;
    this.summary={mode,score:points,unit:m.unit,label:m.name,won,better:'high',seed:1,highlight:!!(this.log?.first || this.highlights.length),
      params:mode==='split'?{split:this.split}:{}};
    this.more=more;
    const header=m.name+(mode==='split'?' · '+splits[this.split].title:more?' · 第'+rounds.length+'戦':'');
    let body='<div class="result-number">'+points+' '+m.unit+'</div>';
    if(mode==='tour') {
      body+='<ol class="result-log">'+rounds.map((n,i)=>'<li>'+tour[i].title+'　'+n+' / '+tour[i].target+'点　'+
        (n>=tour[i].target?'目標達成':'目標まで '+(tour[i].target-n)+'点')+'</li>').join('')+'</ol>'+
        (more?'<p>次は '+tour[rounds.length].title+' · '+tour[rounds.length].length+' ft</p>':
          '<p>'+(won?'全会場の目標を達成！':'全3戦を完走')+'</p>')+this.fullScore(match);
    } else if(!this.mini) body+=this.challengeLog(c);
    else body+='<p>'+(won?'80本達成！':'目標まであと '+(80-points)+' 本')+'</p>';
    if(!more) {
      body+='<p>自己ベスト '+Math.max(previous||0,points)+m.unit+
        (previous!==undefined && points>previous?'　更新 ＋'+(points-previous)+m.unit:'')+'</p>';
      if(this.invite) body+='<p>挑戦記録 '+this.invite.score+m.unit+' · '+
        (points===this.invite.score?'同点':points>this.invite.score?'記録を突破！':'あと '+(this.invite.score-points)+m.unit)+'</p>';
    }
    for(const i of unlock) body+='<p class="ballWon">新しいボール「'+finishes[i].title+'」を獲得！</p>';
    body+=this.saveNote();
    return {header,body,share:[header,points+m.unit]};
  }
  attach(match,restore,review) {
    const actions=$('recordActions');
    if(!actions) return;
    function add(text,onclick) {
      const b=document.createElement('button');
      b.textContent=text;
      b.onclick=onclick;
      actions.append(b);
    }
    for(const [i,mark] of this.highlights.entries()) if(mark)
      add((this.highlights.length>1?'P'+(i+1)+' ':'')+'ベスト投球',()=>review(restore,mark));
    const best=this.highlights.filter(Boolean).sort((a,b)=>b.points-a.points)[0];
    if (next?.highlight && window.MediaRecorder && typeof $('ink').captureStream==='function' &&
        (best || this.log?.first)) add('縦動画を保存',()=>this.saveReplay(best,restore,review));
    if(this.log) actions.insertAdjacentHTML('afterend',describeShot(this.log));
    if(!this.special) return;
    if(this.more) {
      $('again').textContent='次の会場へ';
      $('endSettings').textContent='中断して戻る';
      return;
    }
    const result=this.summary;
    next?.finish?.(result);
    if(this.inRoom && next?.roomActive?.()) next.post(result.score);
    this.inRoom=false;
    if(lesson && match.mode==='split') add('攻略ガイドに戻る',()=>location.assign(guideURL));
    if(next?.share) add('挑戦状を送る',()=>next.share(result));
    if(next?.league && match.mode!=='split')
      add('月間リーグ',()=>next.league({...result,limit:this.special.limit}));
  }
  saveReplay(best,restore,review) {
    const log=best || this.log;
    const label=log.kind==='strike'?'STRIKE!':log.kind==='spare'?'SPARE!':
      log.kind==='cover' && !this.mini?'CLEAR!':log.pins+' PINS';
    const source=!$('scene').hidden?$('scene'):!$('surface').hidden?$('surface'):$('ink');
    const video=verticalReplay(log,label,source,$('ink'));
    const n=best?.film.length || this.shotFrames;
    const duration=Math.ceil((n/60/.4)*1000);
    next.highlight({canvas:video.canvas,label,duration,
      start:()=>{
        this.video=video;
        review(restore,best);
      },
      end:()=>{
        this.video=null;
        if(this.reviewFilm && $('stopReplay').isConnected) $('stopReplay').click();
      },
    });
  }
  stopReview() {
    this.video=null;
    for(const id of ['clubPause','clubCamera','clubRate','clubScrub']) {
      const el=$(id);
      if(el) el.onclick=el.oninput=el.onchange=null;
    }
    this.mark=null;
    this.reviewFilm=null;
  }
  review(film,mark,replay,wake) {
    this.mark=mark;
    this.reviewFilm=mark?.film || film;
    const scrub=$('clubScrub');
    const toggle=$('clubPause');
    const camera=$('clubCamera');
    const rate=$('clubRate');
    replay.speed=.4;
    replay.camera='deck';
    replay.paused=false;
    scrub.max=this.reviewFilm.length-1;
    scrub.value=0;
    toggle.textContent='止める';
    rate.value='.4';
    camera.textContent='上から';
    toggle.onclick=()=>{
      replay.paused=!replay.paused;
      toggle.textContent=replay.paused?'再生':'止める';
      if(!replay.paused && +scrub.value===+scrub.max) {
        replay.time=0;
        replay.heard=false;
      }
      wake();
    };
    camera.onclick=()=>{
      const top=replay.camera!=='top';
      replay.camera=top?'top':'deck';
      camera.textContent=top?'横から':'上から';
      wake();
    };
    rate.onchange=()=>{replay.speed=+rate.value;wake();};
    scrub.oninput=()=>{
      replay.paused=true;
      toggle.textContent='再生';
      replay.time=+scrub.value/60;
      replay.heard=true;
      wake();
    };
  }
}
