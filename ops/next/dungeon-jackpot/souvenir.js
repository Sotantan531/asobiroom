import {el,note,row,description,option,picture} from './widgets.js';
import {endings,epilogue,glory} from './journey.js';

const sizes=[[1080,1080],[1080,1920],[1200,630]];
function draw(ui,s,canvas,format,paintQR,url){
  const [w,h]=sizes[format];
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{alpha:false});
  const tall=format===1,wide=format===2;
  const stroke='#e6b767',pale='#fff1cc',mint='#96f1dd',dim='#bdc6dc';
  const head=tall?212:wide?93:137,tail=tall?1088:wide?356:706;
  ctx.fillStyle='#111429';ctx.fillRect(0,0,w,h);
  if(!ui.copy(ctx,0,head,w,tail-head))throw Error('Scene not ready');
  const type=(text,x,y,size,color=pale,width=w-100,font='sans-serif')=>{
    ctx.fillStyle=color;ctx.font='900 '+size+'px '+font;ctx.fillText(text,x,y,width);
  };
  ctx.fillStyle=stroke;
  ctx.fillRect(0,head-5,w,5);ctx.fillRect(0,tail,w,5);
  const x=49;
  type('逆さの塔',x,head*.708,tall?83:wide?48:63,pale,w*.5,'"Yu Mincho",serif');
  type('Asobiroom',w-303,head*.666,44,mint,251,'Georgia');
  if(tall)type('ダンジョン・ジャックポット',x,head-18,28,dim);
  const q=tall?6:wide?4:5;
  const y=tail+(tall?132:wide?73:89),right=w-49*q-x;
  type(endings[epilogue(s)][0],x,y,tall?79:wide?47:58,pale,right-x-27);
  type(glory(s).toLocaleString('ja-JP')+' pt',x,y+(tall?153:wide?78:109),tall?139:wide?75:101,stroke,right-x-48,'Georgia');
  type(description(s),x,y+(tall?249:wide?128:183),tall?42:wide?32:41,mint,right-x-17);
  type('守護者 '+s.guardians+'/3　撃破 '+s.defeated+'体　救出 '+s.spirits.length+'/3',x,y+(tall?318:wide?173:235),
    tall?36:wide?28:33,dim,right-x-26);
  const top=tail+(tall?169:wide?31:56);
  paintQR(ctx,url,right,top,q);
  type('同じ塔に挑戦・DEV',right,top+q*49+(tall?48:wide?31:38),tall?30:wide?19:24,mint,q*49);
  if(tall){
    type('塔の番号　'+s.seed,53,1678,42,pale);
    type('会心 '+s.criticals+'回　構え崩し '+s.breaks+'回',53,1768,44,dim);
    type('DUNGEON JACKPOT   /   ASOBIROOM',53,1861,37,stroke);
  }
}
async function png(canvas,filename){
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
  if(!blob)throw Error('No PNG');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export async function souvenir(ui,s,back){
  const box=ui.screen('image','旅の一枚','結果画像','QRから同じ塔に挑めます。DEVへのログインが必要です。',null);
  ui.show(picture(s,s.won?'victory':'fallen'),description(s));
  const url=location.origin+location.pathname+'#tower='+[s.seed,s.order,s.trial,glory(s)].join('.');
  const badge=el(box,'canvas','','spThumb');
  badge.setAttribute('role','img');badge.setAttribute('aria-label','旅の結果と同じ塔へのQRコード');
  ui.foot('戻る','spireBack',back);
  try{
    const {paintQR}=await import('/dev/refresh/next/core/qr.js');
    if(!badge.isConnected)return;
    const refresh=i=>{
      try{draw(ui,s,badge,i,paintQR,url);}
      catch{badge.hidden=true;ui.alert('画像を作れません。描画が終わってから再度お試しください。',true);}
    };
    const formats=option(box,'spireFormat','画像の形式',['正方形 1080×1080','縦長 1080×1920','横長 1200×630'],0,refresh);
    box.prepend(formats.parentNode);
    refresh(0);
    if(badge.hidden)return;
    note(box,'表示中の旅の結果・塔の条件のみで作成します。');
    ui.foot('PNGを保存','spireSave',()=>png(badge,'spire-'+s.seed+'.png').catch(()=>ui.alert('画像を保存できませんでした。')),true);
  }catch{
    if(badge.isConnected){badge.remove();ui.alert('QRの読み込みに失敗しました。接続を確認してからお試しください。',true);}
  }
}
