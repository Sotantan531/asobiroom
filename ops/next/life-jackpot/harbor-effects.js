// Short location effects use the cabinet's existing Web Audio effects bus.
// No additional contexts or audio assets.
export function harborEffect({tone,noise},sound){
  if(sound==='wake'){
    noise(0,612,.83,.089,-1,.812,.117,1489);
    noise(.11,282,.92,.097,1,.66,.145,183);
    tone(.072,172,.418,.051,-1,161,'triangle',.057);
    tone(.077,348,.339,.022,-1,325,'sine',.057);
  }
  if(sound==='stamp'){
    noise(.003,275,.127,.142,0,1.6);
    tone(0,738,.069,.052,0,326,'triangle');
    tone(.034,122,.147,.073,0,69);
    noise(.059,2470,.097,.036,1,.89);
  }
  if(sound==='glass'){
    for(const [n,f] of [1129,2563,4590].entries())tone(.004,f,.48/(1+n),.026/(n+1),0,f*.996);
    noise(0,4300,.067,.017,0,1.7);
  }
  if(sound==='sky'){
    noise(0,739,.371,.071,1,1.2,.076,4212);
    tone(0,612,.296,.041,1,2247,'sine',.033);
    for(let i=0;i<2;i++){
      const t=.305+i*.337;
      noise(t,184,.429,.148,-1+i*2,.729,.006,68);
      tone(t,119,.288,.085,-1+i*2,58);
      for(let j=0;j<8;j++)noise(t+.082+j*.023,3600-j*172,.052,.041,j%2?-1:1,1.31);
    }
  }
}
