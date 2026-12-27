import {panel,el,button} from '../core/sheet.js';
import {paintQR} from '../core/qr.js';
import {zones,format} from './port.js';
import {badge} from './trial.js';
import {tally} from './physics.js';
import {comparison,cars} from './logbook.js';
import {invitation} from './lab.js';

const options=[['正方形',1080,1080],['縦長',1080,1920],['横長',1200,630]];
export function print(app,run,source){
  const {state:s,spec}=run;
  const {body,dlg,log}=panel('走行写真','MIDNIGHT GYMKHANA');
  const root=new URL(location.pathname,location.origin).href;
  const challenge=app.api.challengeURL(invitation(s));
  const best=comparison(app.book,spec);
  const stats=tally(s);
  const logo=new Image();
  const names=el('div',null,body,'row');
  const preview=el('canvas',null,body);
  preview.setAttribute('aria-label','走行写真のプレビュー');
  preview.style.cssText='display:block;width:100%;max-height:47dvh;object-fit:contain';
  const c=preview.getContext('2d');
  let serial=0,layout=0,blob,show=false,nick='';
  const tabs=options.map(([text],i)=>button(names,text,()=>{layout=i;paint();}));
  try{
    const p=window.asobiPlayer?.get?.();
    if(!p?.loggedOut&&typeof p?.name==='string')nick=Array.from(p.name.replace(/[\p{Cc}\p{Cf}]/gu,'')).slice(0,16).join('');
  }catch{}
  if(nick){
    const label=el('label',null,body);
    const box=el('input',null,label);box.type='checkbox';box.onchange=()=>{show=box.checked;paint();};
    el('span',' ニックネームを画像に表示',label);
  }
  const controls=el('div',null,body,'row');
  const name=()=> 'asobiroom-port-'+preview.width+'x'+preview.height+'.png';
  const file=()=>new File([blob],name(),{type:'image/png'});
  const save=button(controls,'画像を保存',()=>{
    if(!blob)return;
    const a=el('a');a.download=name();a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  },'primary');
  const copy=button(controls,'挑戦状のURLをコピー',async()=>{
    try{await navigator.clipboard.writeText(challenge);log.textContent='挑戦状のURLをコピーしました。';}
    catch{
      const input=el('input',null,body);
      input.type='text';input.value=challenge;input.readOnly=true;input.select();
      log.textContent='選択中のURLをコピーしてください。';copy.disabled=true;
    }
  });
  const send=button(controls,'共有',async()=>{
    if(!blob)return;
    try{await navigator.share({files:[file()],text:spec.name+'　'+format(s.score),url:challenge});}
    catch(e){if(e.name!=='AbortError')log.textContent='画像を保存し、共有先で開いてください。';}
  });
  function paint(){
    if(!preview.isConnected)return;
    const version=++serial;
    const [,w,h]=options[layout];
    const wide=layout===2,tall=layout===1;
    tabs.forEach((b,i)=>{b.className=i===layout?'primary':'';b.setAttribute('aria-pressed',String(i===layout));});
    preview.width=w;preview.height=h;
    const guide=zones[spec.zone];
    const accent='#'+guide.ink.toString(16).padStart(6,'0');
    const stripe=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
    const text=(x,y,size,msg,width=w-108,color='#f8f9fc',italic=false)=>{
      c.fillStyle=color;c.font=(italic?'italic ':'')+'900 '+size+'px system-ui,sans-serif';
      c.fillText(msg,x,y,width);
    };
    stripe(0,0,w,h,'#071725');
    const top=tall?208:0,photo=tall?870:wide?316:516;
    const view=app.view.photo(w,photo);
    c.drawImage(view||source,0,top,w,photo);
    if(view)view.width=view.height=1;
    if(!tall){
      const g=c.createLinearGradient(0,0,0,wide?102:160);
      g.addColorStop(0,'#05101edb');g.addColorStop(1,'#05101e00');
      c.fillStyle=g;c.fillRect(0,0,w,wide?102:160);
    }
    if(tall){
      text(58,69,34,'ASOBIROOM    /    DRIVING CLUB',800,accent);
      text(46,160,77,'MIDNIGHT GYMKHANA',975,'#ffffff',true);
    }else text(44,wide?64:88,wide?46:61,'MIDNIGHT GYMKHANA',w-94,'#ffffff',true);
    const y=top+photo;
    stripe(0,y,w,9,accent);
    for(let i=0;i<18;i++)stripe(i*20,y+8,11,10,i%2?'#ffd57b':accent);
    const qr=wide?4:6,qrSize=qr*49;
    const qrY=y+(tall?97:wide?33:66);
    paintQR(c,root,w-qrSize-50,qrY,qr);
    text(52,y+(wide?65:92),wide?30:43,guide.name+'　／　'+spec.name,w-qrSize-151,accent);
    text(40,y+(wide?157:232),wide?91:126,format(s.score),w-qrSize-142,'#ffd17b',true);
    text(54,y+(wide?215:307),wide?28:38,badge(s)+(best?'　ベスト '+format(best.score):''),w-qrSize-139);
    if(!wide)text(54,y+378,37,'通過 '+stats.passed+' / '+s.rows.length+'　中心 '+stats.bull+'回',w-qrSize-139);
    if(tall){
      text(54,y+491,42,'走行 '+format(s.ms)+'　加算 '+format(s.penalty),w-110,accent);
      text(54,y+574,36,'横滑り '+(s.driftTicks/120).toFixed(1)+' 秒　／　'+cars[app.book.color][0]);
      const m=(w-108)/s.rows.length;
      for(let i=0;i<s.rows.length;i++){
        stripe(54+i*m,y+635,m-8,31,s.rows[i].precise?'#ffd17b':s.rows[i].clean?accent:'#ef8d7d');
        text(54+i*m,y+709,26,'G'+(i+1),m-10);
      }
    }
    stripe(48,h-(wide?65:106),w-96,1,'#597183');
    const side=wide?36:55;
    if(logo.naturalWidth)c.drawImage(logo,50,h-(wide?51:81),side,side);
    text(68+side,h-(wide?24:38),wide?24:38,'Asobiroom   /   DEV');
    text(w*.54,h-(wide?24:38),wide?22:32,show?nick:'PORT  '+guide.time,w*.4,accent);
    blob=null;save.disabled=true;send.hidden=true;
    log.textContent=w+' × '+h+' px　QRはゲームへ。挑戦状は同じ配置の練習へ。ともにDEVのログインが必要です。';
    preview.toBlob(result=>{
      if(serial!==version||!preview.isConnected)return;
      if(!result){log.textContent='画像を生成できませんでした。';return;}
      blob=result;save.disabled=false;
      try{send.hidden=!(navigator.share&&navigator.canShare?.({files:[file()]}));}catch{}
    },'image/png');
  }
  dlg.addEventListener('close',()=>{
    serial++;blob=null;logo.onload=null;
    preview.width=preview.height=source.width=source.height=1;
  },{once:true});
  logo.onload=paint;
  logo.src='/dev/refresh/icon-192.png';
  paint();
}
