import {paintQR} from '/dev/refresh/next/core/qr.js';
import {modal} from './desk.js';
import {roomName,angle} from './gates.js';

const sizes=[[1080,1080,'正方形'],[1080,1920,'縦長'],[1200,630,'横長']];
function region({view,overlay,lens:l}){
  const a=view.width/l.width,b=view.height/l.height;
  return {x:l.x*a,y:l.y*b,w:l.w*a,h:l.h*b,view,overlay};
}
function picture(ctx,src,x,y,w,h){
  // Keep the release, the hoop and the end of the rack inside the shot.
  const factor=Math.min(w/src.w,h/src.h);
  const rw=src.w*factor,rh=src.h*factor;
  const left=x+(w-rw)*.5,top=y+(h-rh)*.5;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(const source of [src.view,src.overlay]){
    const xRatio=source.width/src.view.width,yRatio=source.height/src.view.height;
    ctx.drawImage(source,src.x*xRatio,src.y*yRatio,src.w*xRatio,src.h*yRatio,left,top,rw,rh);
  }
  ctx.restore();
}
const filmName=({gate,film})=>gate?.name||roomName(film.level)+(film.level===9?'・'+(film.target+1)+'台目':'');
const achievement=({film,points})=>(film.success?'成功　':film.type==='detach'?'落下　':'')+
  (points!=null?points+' pt':'最接近 '+(film.closest.dist*100).toFixed(1)+' cm');
export function roll(shot){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{alpha:false});
  const bounds=region(shot.source());
  const ratio=Math.max(.55,Math.min(2.2,bounds.w/bounds.h));
  const edge=Math.min(1280,Math.max(720,bounds.w,bounds.h));
  canvas.width=2*Math.round(Math.min(edge,edge*ratio)/2);
  canvas.height=2*Math.round(canvas.width/ratio/2);
  const w=canvas.width,h=canvas.height;
  function copy(){
    ctx.fillStyle='#062733';ctx.fillRect(0,0,w,h);
    picture(ctx,region(shot.source()),0,0,w,h);
    ctx.fillStyle='#041925ce';ctx.fillRect(0,h-58,w,58);
    ctx.fillStyle='#9cffe3';ctx.font='bold 25px sans-serif';
    ctx.textAlign='left';ctx.fillText(filmName(shot),24,h-21,w*.48);
    ctx.fillStyle='#fff';ctx.textAlign='right';
    ctx.fillText(achievement(shot),w-24,h-21,w*.42);
  }
  return {canvas,copy};
}

function design(canvas,shot,link,index){
  const [w,h]=sizes[index],wide=index===2,tall=index===1;
  const {film}=shot;
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{alpha:false});
  const line=(v,px,x,y,cap,color='#fff')=>{
    c.fillStyle=color;
    c.font='800 '+px+'px system-ui, sans-serif';
    c.fillText(v,x,y,cap);
  };
  c.fillStyle='#062733';c.fillRect(0,0,w,h);
  const area=wide?[500,26,674,578]:[36,tall?270:194,1008,tall?1220:604];
  const [x,y,width,height]=area;
  c.fillStyle='#143b48';c.fillRect(x,y,width,height);
  shot.still(width,height,()=>picture(c,region(shot.source()),x,y,width,height));
  c.strokeStyle='#9bfce2';c.lineWidth=5;
  for(const [ax,ay] of [[0,0],[1,0],[0,1],[1,1]]){
    const l=x+width*ax,r=y+height*ay;
    c.beginPath();c.moveTo(l+38*(1-2*ax),r);c.lineTo(l,r);c.lineTo(l,r+38*(1-2*ay));c.stroke();
  }
  const origin=wide?36:48;
  const title=wide?427:972;
  line('ASOBIROOM    /    SHOT STUDIO',wide?24:tall?52:36,origin,tall?94:66,title,'#86efdc');
  line(filmName(shot),wide?52:tall?94:74,origin,tall?209:148,title);
  const base=wide?254:tall?1632:898;
  line(achievement(shot),wide?74:tall?108:70,origin,base,wide?421:720,'#ffcf72');
  const sub=wide?315:tall?1738:973;
  line(angle(film.heading).toFixed(1)+'°　強さ '+film.power.toFixed(1),wide?35:tall?54:42,origin,sub,wide?425:700);
  if(shot.points!=null)line('最接近 '+(film.closest.dist*100).toFixed(1)+' cm',wide?32:tall?43:34,origin,wide?369:tall?1830:1038,wide?425:690,'#aae8e1');
  if(link.length<=134){
    const scale=tall?6:4;
    const qr=49*scale;
    paintQR(c,link,wide?origin:w-qr-40,h-qr-(wide?26:40),scale);
    if(wide)line('DEV　練習室へ',25,origin+220,h-93,200,'#a2dbc9');
  }
}
function make(h,t,v,id){
  const el=document.createElement(t);
  if(v)el.textContent=v;if(id)el.id=id;
  h.append(el);return el;
}
export function photo(shot){
  const link=new URL(location.pathname,location.origin);
  if(shot.gate)link.hash='gate='+shot.gate.id;
  else link.searchParams.set('level',String(shot.film.level));
  const host=modal('この瞬間を画像にする');
  const form=make(host,'div');form.className='tsRow';
  const buttons=sizes.map(([w,h,label],i)=>{
    const b=make(form,'button',label,'tsAspect'+i);
    b.title=w+' × '+h;b.onclick=()=>render(i);
    return b;
  });
  const preview=make(host,'canvas',null,'tsPreview');
  preview.setAttribute('aria-label','リプレイの結果画像');
  const status=make(host,'p',null,'tsPhotoNote');status.setAttribute('role','status');
  const row=make(host,'div');row.className='tsRow';
  const save=make(row,'a','画像を保存','tsDownload');
  const share=make(row,'button','共有','tsShare');share.hidden=true;
  const copy=make(row,'button','URL','tsCopyLink');
  copy.setAttribute('aria-label','同じ部屋のURLをコピー');
  const url=make(host,'input');url.readOnly=url.hidden=true;
  url.setAttribute('aria-label','同じ部屋のURL');url.value=link.href;
  const hint=make(host,'small','共有するのは画像と開発版へのリンクです。名前やプロフィールは含みません。開くにはDEVの認証が必要です。');
  hint.className='tsShareNote';
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(link.href);status.textContent='URLをコピーしました。';}
    catch{url.hidden=false;url.focus();url.select();status.textContent='表示されたURLをコピーしてください。';}
  };
  let handle,ticket=0;
  function revoke(){if(handle)URL.revokeObjectURL(handle);handle=null;}
  document.getElementById('tsDialog').addEventListener('close',()=>{
    ++ticket;revoke();
    preview.width=preview.height=1;share.onclick=null;
    host.replaceChildren();
  },{once:true});
  function render(index){
    const key=++ticket;
    revoke();save.hidden=share.hidden=true;share.onclick=null;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
    status.textContent='画像を作成中…';
    try{
      design(preview,shot,link.href,index);
      preview.toBlob(blob=>{
        if(key!==ticket)return;
        if(!blob){status.textContent='このブラウザでは書き出せません。';return;}
        const name='Asobiroom-Shot-'+preview.width+'x'+preview.height+'.png';
        handle=URL.createObjectURL(blob);save.href=handle;save.download=name;save.hidden=false;
        status.textContent=preview.width+' × '+preview.height+' px';
        const file=new File([blob],name,{type:'image/png'});
        if(navigator.canShare?.({files:[file]})){
          share.hidden=false;
          share.onclick=async()=>{
            try{await navigator.share({files:[file],title:'Asobiroom '+filmName(shot),url:link.href});}
            catch(e){if(e.name!=='AbortError')status.textContent='画像を保存してから共有してください。';}
          };
        }
      },'image/png');
    }catch{status.textContent='画像を生成できません。映像室で撮り直してください。';}
  }
  render(0);
}
