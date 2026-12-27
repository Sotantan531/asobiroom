import {dice,lineup} from './clubs.js';
import {ballpark,pitches,context,turn} from './inning.js';
import {matchPage} from './match.js';
import {button,note} from './widgets.js';

export function lesson(ui,leave){
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  let pitchesSeen=0,contacts=0,centres=0,best=Infinity,style=0;
  function intro(){
    const box=ui.screen('practice','打撃練習　/　記録対象外','一球を見極める',
      '相手の球種を指定して打つタイミングを練習します。能力は毎回同じ。大会も選手生活も進みません。');
    ui.show({ids:[0,1],kind:'play',light:0},'青波球場　・　打撃練習','練習');
    for(const [i,label] of pitches.entries()){
      const b=button(box,'','wavePitch'+i,()=>{style=i;one();},'wvChoice');
      const hint=['速い球を強振で','横への変化に流し打ち','落ちる球にはミート'][i];
      b.textContent=label+'　'+hint;
    }
    note(box,'狙いを選んだら白い線を見て、金色の帯で「打つ」。速い球ほど早く到達します。');
    if(pitchesSeen)note(box,summary());
    ui.foot('大会受付へ','waveBack',leave,true);
  }
  function summary(){
    return pitchesSeen+'球中 '+contacts+'球に接触　芯に命中 '+centres+'球　最小のずれ '+best+' ms';
  }
  function one(){
    const rng=dice(seed,pitchesSeen,style);
    let round;
    do{
      round=ballpark(Math.ceil(rng()*0x7fffffff),0,lineup(219,0),lineup(219,1));
    }while(context(round).pitch!==style);
    const s={live:round};
    const practice={...ui,
      settings:{...ui.settings,manual:true},
      practice:{pitch:pitches[style],intro,summary,again:one},
      put(command){
        const p=turn(s.live,command[1],command[2]);
        if(!p)return false;
        s.live=null;pitchesSeen++;
        if(p.shot)contacts++;
        if(p.precision)centres++;
        best=Math.min(best,Math.abs(p.error));
        return p;
      }
    };
    matchPage(practice,s);
  }
  intro();
}
