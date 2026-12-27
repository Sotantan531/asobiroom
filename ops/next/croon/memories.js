import {$,put,reveal,item,reduced,now} from '../../labs/arcade/hall.js';
import {paintQR} from '../core/qr.js';
import {solve,step} from './mechanics.js';
import {mark,digits} from './menus.js';
import {notation} from './calibrate.js';
import {titles} from './stars.js';

const ratios={square:[1080,1080],wide:[1200,630],tall:[1080,1920]};
const time=t=>t.toFixed(2)+'秒';
const outcome=row=>row.hit?'赤穴へ':row.pocket<0?'時間切れ':'白い穴へ';
function box(c,x,y,w,h,r,ink,line){
  c.fillStyle=ink;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  if(line){c.strokeStyle=line;c.lineWidth=3;c.stroke()}
}
function label(c,text,x,y,size,limit,ink='#fff0d0',align='left'){
  c.fillStyle=ink;c.textAlign=align;c.textBaseline='middle';
  c.font='900 '+size+'px "Hiragino Sans","Noto Sans JP",system-ui';
  c.fillText(text,x,y,limit);
}
function base(c,w,h,root){
  const sky=root.querySelector('.sky canvas');
  c.fillStyle='#17112e';c.fillRect(0,0,w,h);
  if(sky)c.drawImage(sky,(w-2*h)/2,0,2*h,h);
}
function plaque(c,app,photo,url){
  const {width:w,height:h}=c.canvas,{run}=app;
  const wide=w>h,tall=h>w;
  base(c,w,h,app.host.root);
  const size=wide?556:tall?958:672;
  const x=wide?39:(w-size)/2,y=wide?37:tall?198:92;
  if(!wide){
    label(c,'ASOBIROOM   /   三段クルーン',w/2,y*.52,tall?48:34,w-70,'#ffe297','center');
  }
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36;
    const u=x+size*.5,v=y+size*.5;
    const radius=size*.49;
    c.beginPath();c.moveTo(u+radius*Math.sin(a),v+radius*Math.cos(a));
    c.lineTo(u+radius*1.11*Math.sin(a),v+radius*1.11*Math.cos(a));
    c.strokeStyle=i%6?'#febf585d':'#ffe9bb';c.lineWidth=i%6?3:5;c.stroke();
  }
  c.save();
  c.beginPath();c.roundRect(x,y,size,size,50);c.clip();
  c.drawImage(photo,x,y,size,size);
  c.restore();
  c.lineWidth=3;c.strokeStyle='#e9b767';c.stroke();
  const bx=wide?634:42,by=wide?37:tall?1220:813;
  const bw=w-bx-39,bh=h-by-35;
  box(c,bx,by,bw,bh,38,'#1e112ff2','#fdce78');
  const u=bx+(wide?30:38),v=by+(tall?82:54);
  if(wide)label(c,'ASOBIROOM   /   三段クルーン',u,v,28,bw-60,'#b4f2ff');
  label(c,'星時計工房 ・ '+run.spec.name,u,v+(wide?63:0),tall?56:39,wide?456:682,'#ffdf98');
  label(c,digits(run.score)+' 点',u,v+(wide?150:tall?126:78),tall?98:72,wide?452:677);
  const detail=run.passes+'段突破　'+run.rows.length+'球　'+'★'.repeat(run.stars);
  const ball=titles[app.album.state.value.finish];
  const best=app.session||run.spec.target!=null?null:app.album.best(run.spec);
  const trophy=app.session?.rank||(best?'保存 '+digits(best.score)+'点':
    app.session?.coop?'協力リレー':run.spec.target!=null?'目標 '+digits(run.spec.target)+'点':
    run.spec.type==='bench'?'試運転':'今回の記録');
  label(c,detail,u,v+(wide?228:tall?248:142),tall?53:34,wide?458:655,'#a9f5fb');
  const scale=tall?5:wide?4:3;
  const qx=wide?w-273:w-(tall?339:235),qy=wide?h-273:tall?h-363:h-245;
  if(wide){
    label(c,ball,u,421,36,230,'#ffcf85');
    label(c,trophy,u,490,32,230,'#f3eaff');
  }else if(!tall){
    label(c,ball,u+446,v+65,33,267,'#ffcf85');
    label(c,trophy,u+446,v+122,30,267,'#f3eaff');
  }
  paintQR(c,url,qx,qy,scale);
  if(tall){
    const row=run.rows.at(-1);
    label(c,ball+' ・ '+trophy,u,by+403,36,560,'#ffd482');
    label(c,notation(row.t),u,by+494,34,535);
    label(c,outcome(row)+'　'+time(row.elapsed),u,by+568,34,535);
  }
  label(c,'工房を開く',qx+24.5*scale,qy+54*scale,scale*5.5,220,'#f5e6ff','center');
}

export class Memories{
  constructor(game){
    this.game=game;
    $('crPosition').oninput=e=>this.seek(e.target.valueAsNumber/1000);
    $('crPlay').onclick=()=>{
      if(this.pos>=game.data.duration)this.pos=0;
      this.running=!this.running;
      game.last=now();this.paint();
    };
    $('crNearest').onclick=()=>this.seek(game.data.closest);
    $('crTouch').onclick=()=>{
      const {marks,shot}=game.data.shot;
      const selected=marks.find(m=>shot.arrival+m.tick*step>this.pos+.02)||marks[0];
      if(selected)this.seek(shot.arrival+selected.tick*step);
    };
    $('crTrain').onclick=()=>game.practice(this.review);
    $('crFilm').onclick=()=>this.film();
    $('crImage').onclick=()=>this.preview();
    $('crRatio').onchange=()=>this.render();
    $('crShare').onclick=async()=>{
      if(!this.transfer)return;
      try{await navigator.share(this.transfer)}
      catch(err){if(err.name!=='AbortError')put('crFeedback','共有を開けません。画像を保存してください。')}
    };
    $('crCopy').onclick=async()=>{
      try{await navigator.clipboard.writeText(this.address);put('crFeedback','ゲームのURLをコピーしました。')}
      catch{put('crFeedback',this.address)}
    };
  }
  inspect(run,n,from){
    const game=this.game,row=run.rows[n];
    this.review={run,n,from};this.running=false;
    put('crHeading','1球ごとの軌跡');put('crTally','');put('crBack','戻る');
    game.setShot(row.board,solve(row.board,row.t,true),row.hit&&run.rows[n+1]?.board.s===row.board.s+1);
    $('crShots').replaceChildren(...run.rows.map((q,i)=>{
      const b=item('button',(i+1)+'球');
      b.setAttribute('aria-label',(i+1)+'球目　'+outcome(q));b.dataset.hit=String(q.hit);mark(b,i===n);
      b.onclick=()=>this.inspect(run,i,from);
      return b;
    }));
    put('crShot',(n+1)+'球目　'+outcome(row)+'　+'+row.points+'点');
    put('crRead',notation(row.t)+' ／ '+time(row.elapsed)+'　最接近時の速さ '+row.nearSpeed.toFixed(2)+' m/s');
    put('crMark','接触・作用 '+row.contacts+'回');
    reveal('crTrain',!game.session);
    reveal('crTouch',!!row.contacts);
    reveal('crFilm',!!(game.host.canvas.captureStream&&window.MediaRecorder&&game.api?.highlight)&&!game.session);
    $('crPosition').max=Math.ceil(game.data.duration*1000);
    this.pos=reduced?game.data.closest:0;
    this.running=!reduced;
    game.last=now();this.paint();
  }
  seek(t){
    this.running=false;
    this.pos=Math.max(0,Math.min(this.game.data.duration,t));
    this.paint();
  }
  paint(){
    put('crPlay',this.running?'停止':'再生');
    this.game.host.run();
  }
  frame(dt){
    const game=this.game;
    if(this.recording)return false;
    if(this.running){
      this.pos+=Math.min(.36,dt)*Number($('crSpeed').value);
      if(this.pos>=game.data.duration){this.pos=game.data.duration;this.running=false;put('crPlay','再生')}
    }
    $('crPosition').value=Math.round(1000*this.pos);
    $('crPosition').setAttribute('aria-valuetext',time(this.pos));
    put('crTime',time(this.pos));
    game.table.paint(game.data,this.pos,{review:true});
    const {release,speed,age}=game.table.frame;
    put('crDiagnostic',release?'発射台':age>=0?outcome(this.review.run.rows[this.review.n]):speed.toFixed(2)+' m/s');
    return this.running;
  }
  returnTo(){
    const game=this.game;
    if(this.recording)return;
    this.running=false;
    if(this.review.from==='Intro'){game.home();return}
    game.set('Result');
    put('crHeading',game.run.spec.name);put('crBack',game.session?'退出':'工房');
    put('crMark','全'+game.run.rows.length+'球 ・ 残り'+game.run.stock+'球');
    put('crDiagnostic',game.run.won?'全段突破':'最後の軌道を再生できます');
    game.finishPosition();
  }
  film(){
    if(this.recording)return;
    const game=this.game,{run,n}=this.review,row=run.rows[n];
    const canvas=document.createElement('canvas');
    canvas.width=720;canvas.height=938;
    const c=canvas.getContext('2d');
    const duration=Math.min(10500,Math.max(3350,game.data.duration*994));
    this.running=false;this.paint();
    let raf;
    game.api.highlight({
      canvas,duration,label:'三段クルーン　'+run.spec.name+'　'+(n+1)+'球目',
      start:()=>{
        const start=performance.now();
        this.recording=true;
        $('crReplay').inert=true;$('crBack').disabled=true;
        put('crMark','撮影中 ・ 視点を変更できます');
        const frame=()=>{
          const age=performance.now()-start;
          this.pos=game.data.duration*Math.min(1,age/(duration-214));
          game.table.paint(game.data,this.pos,{review:true});
          const current=game.table.frame;
          base(c,720,938,game.host.root);
          game.table.copy(c,0,106,720);
          label(c,run.spec.name+'　'+(n+1)+'球目',360,52,38,632,'#ffe199','center');
          label(c,current.age<0?notation(row.t):outcome(row)+'　+'+row.points+'点',
            360,879,34,624,'#ffecbf','center');
          $('crPosition').value=Math.round(this.pos*1000);
          put('crTime',time(this.pos));
          if(age<duration)raf=requestAnimationFrame(frame);
        };
        frame();
      },
      end:()=>{
        cancelAnimationFrame(raf);canvas.width=1;
        this.recording=false;
        $('crReplay').inert=false;$('crBack').disabled=false;
        put('crMark','接触・作用 '+row.contacts+'回');
        this.paint();
      }
    });
  }
  snapshot(){
    this.remove();
    const {host,table,data,ending}=this.game;
    const canvas=document.createElement('canvas');
    try{
      host.lens.size();table.resize();
      table.paint(data,ending,{review:true});
      canvas.width=canvas.height=900;
      if(!table.copy(canvas.getContext('2d'),0,0,900))return;
      canvas.hidden=true;
      canvas.setAttribute('data-asobi-next-picture','');
      $('cr').append(canvas);
      this.photo=canvas;
    }catch{canvas.width=1}
    finally{reveal('crImage',!!this.photo)}
  }
  remove(){
    if(this.photo){this.photo.remove();this.photo.width=1;this.photo=null}
  }
  preview(){
    if(!this.photo)return;
    const link=new URL('/dev/refresh/labs/croon/',location.origin);
    const {session,run}=this.game,{spec}=run;
    const b=spec.boards[0];
    link.hash='clock='+(session?(session.coop?'relay':'duel'):spec.type==='bench'?
      ['bench',b.kind,b.s,b.speed,Number(b.dir===1)].join('-'):spec.type==='drive'?'cup':spec.id);
    this.address=link.href;
    this.game.menu.dialog('crPicture','星時計の記録');
    this.render();
  }
  render(){
    this.release(false);
    const id=this.serial,canvas=$('crCanvas'),mode=$('crRatio').value;
    const [w,h]=ratios[mode];
    const error=()=>put('crFeedback','画像を作れません。別のサイズをお試しください。');
    reveal('crShare',false);reveal('crSave',false);put('crFeedback','画像を作っています…');
    try{
      canvas.width=w;canvas.height=h;
      plaque(canvas.getContext('2d'),this.game,this.photo,this.address);
      canvas.toBlob(blob=>{
        if(id!==this.serial)return;
        if(!blob)return error();
        const name='croon-'+mode+'.png';
        this.url=URL.createObjectURL(blob);
        const link=$('crSave');
        link.href=this.url;link.download=name;
        reveal('crSave',true);put('crFeedback',w+' × '+h+'　名前や個人情報は含みません。');
        if(window.File&&navigator.canShare&&navigator.share)try{
          const files=[new File([blob],name,{type:'image/png'})];
          if(navigator.canShare({files})){
            this.transfer={title:'三段クルーン',url:this.address,files};reveal('crShare',true);
          }
        }catch{}
      },'image/png');
    }catch{error()}
  }
  release(shrink=true){
    this.serial=(this.serial||0)+1;
    if(this.url)URL.revokeObjectURL(this.url);
    this.url=null;this.transfer=null;
    $('crSave').removeAttribute('href');if(shrink)$('crCanvas').width=1;
  }
  reset(){
    this.review=null;this.running=false;
    this.remove();this.release();
  }
}
