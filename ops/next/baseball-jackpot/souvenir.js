import {teams} from './clubs.js';
import {score} from './inning.js';
import {mark} from './turf.js';

export async function picture(ui,m,play){
  const unit=document.createElement('canvas');unit.width=1200;unit.height=1200;
  const c=unit.getContext('2d',{alpha:false});
  c.fillStyle='#072842';c.fillRect(0,0,1200,1200);
  c.fillStyle='#f6bd55';c.fillRect(0,138,1200,8);c.fillRect(0,848,1200,8);
  if(!ui.copy(c,0,146,1200,702))throw Error('Rendering unavailable');
  const text=(s,x,y,size,ink='#fff8dc',w=1020)=>{
    c.fillStyle=ink;c.font='900 '+size+'px sans-serif';c.fillText(s,x,y,w);
  };
  mark(c,87,75,46,teams[0][2],teams[0][3]);
  text('青波カップ　・　球場の一枚',158,97,64);
  text('Asobiroom',900,89,42,'#acddec',254);
  text(play.previous.frame+'　'+play.previous.hitter+' 対 '+play.previous.pitcher,60,953,68);
  text(teams[m.teams[0].id][1]+' '+play.score.join(' − ')+' '+teams[m.teams[1].id][1]+'　'+play.speed+' km/h',60,1055,62,'#ffd887');
  text('BASEBALL JACKPOT    /    青波球場    /    第'+(m.round+1)+'試合',64,1149,38,'#adcee4');
  const blob=await new Promise(ok=>unit.toBlob(ok,'image/png'));
  if(!blob)throw Error('PNG unavailable');
  const a=document.createElement('a');
  a.download='aonami-'+(m.round+1)+'-'+(m.record.indexOf(play)+1)+'.png';
  a.href=URL.createObjectURL(blob);a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
