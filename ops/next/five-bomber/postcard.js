import {panel,el,button} from '../core/sheet.js';
import {paintQR} from '../core/qr.js';
import {cars} from './carriage.js';
import {landscape} from './landscape.js';
import {paints} from './book.js';
import {stops} from './rail.js';
import {label} from './station.js';

const sizes=[[1080,1080,'正方形'],[1080,1920,'縦長'],[1200,630,'横長']];
export function postcard(app,run,challenge){
  const {body,log,dlg}=panel('記念きっぷ','FIVE BOMBER!　／　星継ぎ鉄道');
  const options=el('div',null,body,'row');
  const paper=el('canvas',null,body);
  paper.style.cssText='display:block;width:100%;max-height:42dvh;object-fit:contain';
  paper.setAttribute('aria-label','記念きっぷの画像プレビュー');
  const ctx=paper.getContext('2d');
  const playURL=new URL(location.pathname,location.origin).href;
  const invitation=app.api.challengeURL(challenge);
  let index=0,show=false,current,serial=0;
  const names=el('div',null,body);
  let nick='';
  try{
    const p=window.asobiPlayer?.get();
    if(p&&!p.loggedOut&&typeof p.name==='string')nick=Array.from(p.name.replace(/[\p{Cc}\p{Cf}]/gu,'')).slice(0,16).join('');
  }catch{}
  if(nick){
    const line=el('label',null,names),input=el('input',null,line);
    input.type='checkbox';input.onchange=()=>{show=input.checked;paint();};
    el('span',' ニックネームも画像に入れる',line);
  }
  const actions=el('div',null,body,'row');
  const file=()=>new File([current],'asobiroom-rail-'+paper.width+'x'+paper.height+'.png',{type:'image/png'});
  const save=button(actions,'画像を保存',()=>{
    if(!current)return;
    const a=el('a');a.href=URL.createObjectURL(current);a.download=file().name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),45000);
  },'primary');
  const copy=button(actions,'招待URLをコピー',async()=>{
    try{await navigator.clipboard.writeText(invitation);log.textContent='同じ問題の招待URLをコピーしました。';}
    catch{
      const input=el('input',null,body);
      input.readOnly=true;input.value=invitation;input.focus();input.select();
      log.textContent='選択した招待URLをコピーしてください。';copy.disabled=true;
    }
  });
  const share=button(actions,'共有',async()=>{
    if(!current)return;
    try{await navigator.share({files:[file()],title:'星継ぎ鉄道',text:'星継ぎ鉄道　'+run.points+' 点',url:invitation});}
    catch(e){if(e.name!=='AbortError')log.textContent='画像の保存と招待URLのコピーをお使いください。';}
  });
  const tabs=sizes.map(([, ,name],i)=>button(options,name,()=>{index=i;paint();}));
  const text=(v,size,x,y,color='#fff2cb',width=paper.width*.84)=>{
    ctx.fillStyle=color;ctx.font='900 '+size+'px system-ui,sans-serif';ctx.fillText(v,x,y,width);
  };
  function paint(){
    const n=++serial;
    for(let i=0;i<tabs.length;i++){tabs[i].setAttribute('aria-pressed',String(i===index));tabs[i].className=i===index?'primary':'';}
    const [w,h]=sizes[index],wide=index===2;
    const start=wide?0:index===1?285:0,strip=wide?302:index===1?618:527;
    const j=run.tickets.at(-1);
    paper.width=w;paper.height=h;
    ctx.fillStyle='#101f34';ctx.fillRect(0,0,w,h);
    if(index===1){
      text('ASOBIROOM   /   FIVE BOMBER!',44,72,105);
      text('星継ぎ鉄道',94,68,224);
    }
    ctx.save();ctx.translate(0,start);
    landscape(ctx,w,strip,stops[j.q].line);
    cars(ctx,w,strip,paints[app.book.paint],j.answers.map(a=>a.k<=1),1);
    ctx.shadowColor='#121736';ctx.shadowBlur=14;
    text(index===1?label(run.spec.mode):'星継ぎ鉄道',wide?58:76,58,wide?84:117);
    ctx.restore();
    const y=start+strip+(index===1?128:0);
    text(label(run.spec.mode)+'　／　'+run.tickets.length+'駅',wide?28:39,62,y+(wide?54:77),'#aee8dc');
    text(run.points.toLocaleString('ja')+' 点',wide?91:112,56,y+(wide?156:215),'#ffcc71',w*.55);
    const all=run.tickets.reduce((acc,s)=>acc+s.rights,0);
    const best=app.api.book()?.best?.[run.spec.mode]?.score;
    text('正解 '+all+' / '+run.n+(best==null?'':'　自己ベスト '+best+'点'),wide?32:38,62,y+(wide?218:301),'#e7f1f4',w*.61);
    if(index===1){
      for(const [i,row] of run.tickets.entries())text(app.questions[row.q].cat+'　'+row.rights+' / 5',35,62,y+409+58*i);
    }
    const step=wide?4:6;
    paintQR(ctx,playURL,w-step*49-56,y+(wide?2:28),step);
    ctx.setLineDash([12,12]);ctx.lineWidth=2;ctx.strokeStyle='#ffd780';
    ctx.beginPath();ctx.moveTo(50,h-78);ctx.lineTo(w-50,h-78);ctx.stroke();
    text('asobiroom　/　DEV',wide?26:32,62,h-31);
    text(show?nick:'乗車記念',wide?25:32,w*.55,h-31,'#ffdf9a',w*.4);
    current=null;save.disabled=true;share.hidden=true;
    log.textContent=w+' × '+h+' px　QRはゲームへ移動します。DEVログインが必要です。';
    paper.toBlob(blob=>{
      if(serial!==n||!paper.isConnected)return;
      if(!blob){log.textContent='この端末では画像を保存できません。';return;}
      current=blob;save.disabled=false;
      try{share.hidden=!(navigator.share&&navigator.canShare?.({files:[file()]}));}catch{}
    },'image/png');
  }
  dlg.addEventListener('close',()=>{serial++;current=null;paper.width=paper.height=1;},{once:true});
  paint();
}
