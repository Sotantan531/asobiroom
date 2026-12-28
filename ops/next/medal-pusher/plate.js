import {$,put,reveal} from '../../labs/arcade/hall.js';
import {surface,gradient} from '../../labs/medal-pusher/art.js';
import {paintQR} from '../core/qr.js';
import {medal} from './engraving.js';
import {badges} from './keeps.js';

const ratios={square:[1080,1080],tall:[1080,1920],wide:[1200,630]};
function text(c,label,x,y,size,w,ink='#fff1c5',align='left'){
  c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=ink;c.font='950 '+size+'px "Noto Sans JP","Hiragino Sans",system-ui';
  c.fillText(label,x,y,w);
}
function url(run){
  const u=new URL('/dev/refresh/labs/medal-pusher/',location.origin);
  if(run)u.hash='night';
  return u.href;
}
function paint(c,{park,picture,frame,saved,run},name){
  const {width:w,height:h}=c.canvas;
  const tall=h>w,wide=w>h;
  const mint=surface(248);
  medal(mint,park.coat,true);
  const kind=run?'ナイトパレード':'通常台';
  const score=run?run.score:frame.info.score;
  const unit=run?'点':'枚';
  const best=run?run.kind==='month'?park.season?.score:null:saved.best;
  const parts=run?'指定穴 '+frame.parade.proof.gates.length+' 回　左右成功 '+
    frame.parade.lit.filter(([a,b])=>a===160&&b===160).length+' 組':
    '銀 '+frame.info.normal+' 枚　金 '+frame.info.special+' 枚　連続 '+frame.info.chain+' 枚';
  const nameOf=badges.find(b=>b[0]===park.coat)?.[1]||'星の刻印';
  const about=run?.rank?'部屋で '+run.rank+' 位':best!=null?'自己ベスト '+best.toLocaleString('ja')+' '+unit:kind;
  c.fillStyle=gradient(c,0,h,'#20163d','#4b2049','#140d25');c.fillRect(0,0,w,h);
  for(const off of [16,24]){
    c.beginPath();c.roundRect(off,off,w-2*off,h-2*off,29);c.lineWidth=off===16?5:1;
    c.strokeStyle='#f9c167';c.stroke();
  }
  for(let i=0;i<13;i++){
    const s=i/12;
    for(const side of [-1,1]){
      const x=w*.5+side*(w*.46-w*.169*s),y=43+Math.sin(s*Math.PI)*16;
      c.beginPath();c.arc(x,y,5,0,2*Math.PI);
      c.fillStyle=['#ffd067','#ffb19f','#aeffff'][i%3];c.fill();
    }
  }
  text(c,'Asobiroom',w/2,60,34,w*.41,'#ffe595','center');
  text(c,'MEDAL PUSHER',w/2,tall?154:125,tall?97:72,w*.82,'#fff9e2','center');
  const x=54,y=tall?247:181;
  const sw=tall?972:wide?498:628,sh=tall?984:wide?395:665;
  c.save();c.beginPath();c.roundRect(x,y,sw,sh,24);c.clip();
  const g=c.createRadialGradient(x+sw*.5,y+sh*.4,0,x+sw*.5,y+sh*.5,sh*.75);
  g.addColorStop(0,'#863c61');g.addColorStop(1,'#261631');
  c.fillStyle=g;c.fillRect(x,y,sw,sh);
  const ratio=Math.min(sw/picture.width,sh/picture.height);
  c.drawImage(picture,x+(sw-picture.width*ratio)/2,y+(sh-picture.height*ratio)/2,
    picture.width*ratio,picture.height*ratio);
  c.restore();c.lineWidth=4;c.strokeStyle='#ffcb7d';c.stroke();
  const side=tall?66:wide?586:725,first=tall?1308:wide?212:253;
  text(c,kind,side,first,tall?54:36,wide?526:340,'#80f5fc');
  const number=score.toLocaleString('ja')+' '+unit;
  text(c,number,side,first+(tall?119:wide?80:102),tall?133:wide?88:89,wide?547:tall?899:321);
  const lower=first+(tall?232:wide?159:207);
  text(c,about,side,lower,tall?45:31,wide?315:tall?590:301,'#ffc675');
  text(c,parts,side,lower+(tall?79:wide?58:74),tall?39:29,wide?314:tall?567:302);
  const r=tall?126:wide?61:118,bx=tall?67:wide?581:726,by=tall?1667:470;
  if(!wide&&!tall){
    c.drawImage(mint.canvas,bx,576,r,r);
    text(c,nameOf,bx+r+12,638,29,194);
    text(c,name,58,943,47,608,'#98eefa');
  }else{
    c.drawImage(mint.canvas,bx,by,r,r);
    text(c,nameOf,bx+r+12,by+r*.48,tall?39:26,tall?376:204);
    text(c,name,side,tall?1842:557,tall?45:27,tall?526:320,'#a0fbff');
  }
  const q=tall?6:wide?4:5,qx=tall?710:wide?944:758,qy=tall?1505:wide?332:730;
  paintQR(c,url(run),qx,qy,q);
  text(c,'台を遊んでみる',qx+24.5*q,qy+55*q,5.2*q,49*q,'#fff9e3','center');
}
export function card({enter,resize}){
  const c=$('paper').getContext('2d');
  let app=null,ratio='square',file=null,generation=0,anchor=null;
  function release(){
    generation++;file=app=null;
    if(anchor)URL.revokeObjectURL(anchor);
    anchor=null;c.canvas.width=c.canvas.height=1;
    $('nickname').value='';$('linkOut').hidden=true;$('linkOut').value='';
  }
  function prepare(){
    const token=++generation;
    $('png').disabled=true;reveal('other',false);
    const [w,h]=ratios[ratio];c.canvas.width=w;c.canvas.height=h;
    for(const k of Object.keys(ratios))$(k).setAttribute('aria-pressed',String(k===ratio));
    const alias=Array.from($('nickname').value.replace(/[\p{Cc}\p{Cf}]/gu,'')).slice(0,16).join('').trim();
    paint(c,app,alias);
    c.canvas.toBlob(blob=>{
      if(token!==generation||!app)return;
      if(!blob){put('noteCopy','画像を生成できませんでした。');return}
      file=new File([blob],'Asobiroom-Medal-Pusher-'+ratio+'.png',{type:'image/png'});
      $('png').disabled=false;
      if(navigator.share&&navigator.canShare?.({files:[file]}))reveal('other');
    },'image/png');
  }
  for(const k of Object.keys(ratios))$(k).onclick=()=>{ratio=k;prepare()};
  $('nickname').oninput=prepare;
  $('closePlate').onclick=()=>{
    release();enter('results');resize();$('print').focus({preventScroll:true});
  };
  $('png').onclick=()=>{
    if(!file)return;
    if(anchor)URL.revokeObjectURL(anchor);
    anchor=URL.createObjectURL(file);
    const a=document.createElement('a');a.href=anchor;a.download=file.name;
    document.body.append(a);a.click();a.remove();
  };
  $('other').onclick=async()=>{
    if(!file)return;
    try{await navigator.share({files:[file],title:'MEDAL PUSHER'})}
    catch(e){if(e?.name!=='AbortError')put('noteCopy','画像を保存してから共有してください。')}
  };
  $('copyLink').onclick=async()=>{
    const u=url(app.run);
    try{await navigator.clipboard.writeText(u);put('noteCopy','ゲームのURLをコピーしました。')}
    catch{reveal('linkOut');$('linkOut').value=u;$('linkOut').select();put('noteCopy','URLを選択してコピーできます。')}
  };
  return {release,open(data){
    release();app=data;ratio='square';prepare();
    put('noteCopy','名前は任意です。画像にだけ載せます。');
    enter('poster');$('poster').scrollTop=0;
    $('closePlate').focus({preventScroll:true});
  }};
}
