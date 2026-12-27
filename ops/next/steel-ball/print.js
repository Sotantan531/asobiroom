import {paintQR} from '../core/qr.js';
import {alloys,lineName,digits,stars} from './order.js';
import {time} from './panel.js';

export const ratios={square:[1080,1080],wide:[1200,630],tall:[1080,1920]};
export function tag(c,text,x,y,size,width,color='#fff6dc',align='left'){
  c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.font='900 '+size+'px "Hiragino Sans", "Noto Sans JP", system-ui';
  c.fillText(text,x,y,width);
}
export function surface(c,x,y,w,h){
  const shade=c.createRadialGradient(x+w*.5,y+h*.47,0,x+w*.5,y+h*.47,Math.max(h,w)*.73);
  shade.addColorStop(0,'#21667d');shade.addColorStop(.71,'#0b2738');shade.addColorStop(1,'#040e19');
  c.fillStyle=shade;c.fillRect(x,y,w,h);
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  c.fillStyle='#90ebff0b';
  for(let i=0;i<h;i+=30)c.fillRect(x,y+i,w,2);
  for(let i=0;i<w;i+=30)c.fillRect(x+i,y,2,h);
  c.restore();
}
function trim(c,x,y,w,h){
  c.lineWidth=4;c.strokeStyle='#cc9752';c.beginPath();c.roundRect(x,y,w,h,32);c.stroke();
  for(const x0 of [x+22,x+w-22])for(const y0 of [y+22,y+h-22]){
    c.beginPath();c.arc(x0,y0,8,0,2*Math.PI);c.fillStyle='#fbdb99';c.fill();
    c.strokeStyle='#754023';c.lineWidth=4;c.beginPath();c.moveTo(x0-4,y0+4);c.lineTo(x0+4,y0-4);c.stroke();
  }
}
function sheet(c,x,y,w,h,photo){
  c.save();c.beginPath();c.roundRect(x,y,w,h,32);c.clip();
  surface(c,x,y,w,h);
  const size=Math.min(w,h);
  c.drawImage(photo,x+(w-size)/2,y+(h-size)/2,size,size);
  c.restore();
  trim(c,x,y,w,h);
}

export function plate(c,app,photo,url){
  const {width:w,height:h}=c.canvas,{run,save,register}=app,{spec}=run;
  const wide=w>h,tall=h>w;
  const local=spec.type==='club';
  const last=run.items.at(-1),hero=spec.type==='line';
  const rank=save?.rank;
  const highest=register.best(spec);
  const total=local?digits(Math.max(...run.list.map(p=>p.score))):digits(run.score);
  const title=hero?lineName(last.k):spec.name;
  const short=spec.type==='pair'?run.hits+' / 2台　'+stars(run.seal):hero?last.outcome.win?stars(run.stars):'再挑戦':local?
    run.list.filter(p=>p.rank===1).map(p=>(p.index+1)+'P').join('・')+' 優勝':run.hits+' / 3台 完成';
  const best=rank||(spec.target!=null?'目標 '+digits(spec.target)+'点':highest?'保存 '+digits(highest.score)+'点':
    local?spec.players+'人で交代':'自己申告戦');
  const alloy=alloys[register.state.value.alloy][0];
  const details=hero?(last.outcome.distance==null?'着地計測なし':'中心の差 '+last.outcome.distance+' mm')+' ・ '+time(last.row[8]):
    local?'最終台 '+lineName(last.k):run.items.map((i)=>i.outcome.score+'点').join(' ＋ ');
  const gold='#ffcc72',cyan='#89f3fa';
  c.fillStyle='#071b2a';c.fillRect(0,0,w,h);
  c.fillStyle='#d89946';c.fillRect(0,0,w,12);c.fillRect(0,h-12,w,12);
  if(wide){
    sheet(c,33,33,561,564,photo);
    tag(c,'ASOBIROOM   /   鉄球の試練',631,79,27,519,cyan);
    tag(c,'精密鋳造所　'+title,631,150,37,530,gold);
    tag(c,total+' 点',631,241,88,501);
    tag(c,details,631,323,30,521,cyan);
    tag(c,short,631,399,36,265,gold);
    tag(c,best,631,465,28,260);
    tag(c,alloy,631,530,29,255,cyan);
  }else{
    tag(c,'ASOBIROOM   /   鉄球の試練',57,tall?84:63,tall?37:31,936,cyan);
    if(tall){
      tag(c,'精密鋳造所　'+title,57,181,62,946,gold);
      sheet(c,52,259,976,976,photo);
      tag(c,total+' 点',53,1383,141,953);
      tag(c,short,57,1546,64,578,gold);
      tag(c,details,57,1651,38,582,cyan);
      tag(c,best+' ・ '+alloy,57,1766,40,590);
    }else{
      sheet(c,43,125,649,733,photo);
      tag(c,'精密鋳造所',725,198,50,324,gold);
      tag(c,title,725,286,43,314);
      tag(c,short,725,377,42,312,gold);
      tag(c,best,725,467,33,303,cyan);
      tag(c,alloy,725,545,34,310);
      tag(c,total+' 点',49,948,95,602);
      tag(c,details,49,1022,32,644,cyan);
    }
  }
  const scale=tall?6:wide?4:5;
  const qx=tall?696:wide?953:767,qy=tall?1496:wide?365:660;
  paintQR(c,url,qx,qy,scale);
  tag(c,'鋳造所を開く',qx+24.5*scale,qy+54*scale,5.3*scale,49*scale,'#fff2e0','center');
}

export function gameURL(spec){
  const u=new URL('/dev/refresh/labs/steel-ball/',location.origin);
  u.hash='forge='+(spec.type==='line'?spec.k:spec.type==='month'?'shift':spec.type==='pair'?'pair-'+spec.pair:spec.type);
  return u.href;
}
