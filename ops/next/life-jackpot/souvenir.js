import {marks} from './chronicle.js';

export async function photo(view,row,night){
  const c=document.createElement('canvas');
  c.width=1200;c.height=1400;
  const g=c.getContext('2d');
  const scene=night?['#0e2046','#405482','#dc8463']:['#246d83','#71c5bd','#ffe2af'];
  const ramp=g.createLinearGradient(0,0,0,1160);
  ramp.addColorStop(0,scene[0]);ramp.addColorStop(.638,scene[1]);ramp.addColorStop(1,scene[2]);
  g.fillStyle=ramp;g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#fff8e9';g.fillRect(0,977,1200,423);
  g.fillStyle='#ffffff';
  g.textAlign='center';g.textBaseline='middle';
  const label=(text,x,y,size,w,serif=false)=>{
    g.font='bold '+size+'px '+(serif?'"Yu Mincho","Hiragino Mincho ProN",serif':'"Hiragino Sans","Noto Sans JP",sans-serif');
    g.fillText(String(text),x,y,w);
  };
  label('人生スロット　 灯台通り編',600,96,47,1020,true);
  label('35歳　'+row.job+'　 /　'+row.city+'生まれ',600,176,33,1030);
  view.reset();
  await new Promise(res=>requestAnimationFrame(res));
  view.copy(g,28,189,1144,784);
  g.fillStyle='#173332';
  label(row.ending.title,600,1060,71,1020,true);
  g.fillStyle='#185e5d';
  label(marks.map((name,i)=>name+' '+row.coast.light[i]).join('　 ・　 ')+'　　'+row.score+' pt',600,1174,41,1008);
  g.fillStyle='#8d6031';
  label('Asobiroom    /    人生スロット',600,1290,32,980);
  g.strokeStyle='#ffe5a5';g.lineWidth=6;g.strokeRect(20,20,1160,957);
  g.strokeStyle='#bb8853';g.lineWidth=3;g.strokeRect(20,977,1160,403);
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('画像を保存できません')),'image/png'));
}
