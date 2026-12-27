const report=(state,outcome)=>({
  mode:state.coast?'harbor':'life',label:state.coast?'灯台通り編':'運命の35年',
  won:true,score:outcome.score,unit:'pt',highlight:outcome.score>=895,
  id:String(state.runId).slice(0,48)
});
const $=id=>document.getElementById(id);
const summary=()=>{
  try{
    const d=JSON.parse(localStorage.getItem('asobiroom.dev.life-jackpot.port.v1'));
    const r=d?.version===1&&d.run;
    if(r?.coast?.v!==1||r.complete||!Array.isArray(r.history))return null;
    const age=r.history.at(-1)?.age??0;
    return Number.isSafeInteger(age)&&age>=0&&age<=34?age:null;
  }catch{return null;}
};
// The original game starts without loading the new story, scenes or 3D library.
// Only the short title label uses this preview. Entering verifies the entire save.
export function harbor(options){
  const {test,audio,notice}=options;
  const button=$('coastOpen'),label=$('coastResume');
  const challenge=window.AsobiNext?.challenge('harbor');
  const invite=challenge?.score>=0&&challenge?.score<100000?challenge:null;
  let port=null;
  function top(){
    if(test)return;
    if(port)return port.top();
    const age=summary();
    button.hidden=false;
    label.textContent=age!==null?'再開　'+age+'歳':invite?'挑戦状':'街を育てる';
  }
  if(!test)button.onclick=async()=>{
    if(button.disabled)return;
    audio.unlock();
    if(!port){
      button.disabled=true;
      const previous=label.textContent;
      label.textContent='読込中…';
      try{
        const module=await import('./harbor.js');
        port=module.harbor({...options,invite,report});
      }catch{
        notice('街を読み込めませんでした。通信を確認して、もう一度お試しください。');
      }finally{
        label.textContent=previous;button.disabled=false;
      }
    }
    if(!$('title').hidden&&!document.querySelector('dialog[open]'))port?.enter();
  };
  return {
    top,
    advance:(previous,next)=>previous.coast?port.advance(previous,next):next,
    pending:s=>!!s?.coast&&port.pending(s),
    cue:s=>s.coast?port.cue(s):'',
    status:(parent,s)=>{if(s?.coast)port.status(parent,s);},
    result:(s,r)=>{
      $('ending').classList.toggle('harborResult',!!s.coast);
      if(s.coast)port.result(s,r);
    },
    finished:(s,r)=>{
      if(!test&&s.runId&&s.history.length===20)window.AsobiNext?.finish(report(s,r));
    },
    nextRun:value=>port.nextRun(value),
    open:(s,callbacks)=>port.open(s,callbacks),
    save:(s,r)=>port.save(s,r)
  };
}
