import {cases,knobs,verified,diagnosis} from './mission.js';
import {element,action,choices,text,heading,canvas} from './controls.js';
import {detector,plate,memoryPicture} from './detector.js';

const options=['1','2','3','4','5'];
function location(run,site){
  return '測点 '+(run.index+1)+' / '+run.sites.length+'　　'+site.zone;
}
function notice(view){
  const node=element(view,'p','','xi-notice');
  node.setAttribute('role','status');return message=>text(node,message);
}
function printHeading(view,site,remote=false){
  const d=cases[site.phenomenon];
  element(view,'p',(remote?'受信した現象　':'')+d.clue,'xi-clue');
}
function evidence(view,site,d,control){
  const {hear,submit,assist}=control;
  const body=element(view,'div','','xi-meter');
  const left=element(body,'div','','xi-lab');
  const target=element(body,'div','','xi-operator');
  const readout=canvas(left,864,288,'観測波形','xi-scope');
  const gauge=element(left,'div','','xi-energy');
  const label=element(gauge,'b');
  const strength=element(gauge,'meter');
  strength.min=0;strength.max=100;strength.setAttribute('aria-label','信号');
  const tools=choices(left,cases.map(o=>o.tool),d.tool,n=>{
    d.tool=n;d.reading=0;hear('click');refresh();
  },'測定器','xi-tools');
  const arm=element(target,'div','','xi-band');
  const move=dir=>{
    d.dial=1+(d.dial+dir+6)%7;d.reading=0;
    hear('relay');refresh();
  };
  action(arm,'−',()=>move(-1)).setAttribute('aria-label','周波数を下げる');
  const cursor=element(arm,'strong');
  action(arm,'＋',()=>move(1)).setAttribute('aria-label','周波数を上げる');
  const note=element(target,'p','','xi-help');
  const group=choices(target,options,d.reading,n=>{
    d.reading=n;hear('click');refresh();
  },'測定した数','xi-count',1);
  const assistButton=action(target,'読み上げ用の手掛かり',()=>{
    assist();
    message('反応は'+cases[site.phenomenon].tool+'の第'+site.frequency+'帯。'+site.reading+cases[site.phenomenon].unit+'を検出。');
  },'xi-link');
  const check=action(target,control.name,()=>{
    if(!check.disabled)submit(message,check);
  },'primary');
  check.id='xi-measure';
  const message=notice(target);
  const signal=action(left,'反応音を聞く',()=>hear('pulses',site.reading),'xi-repeat');
  function refresh(){
    const amount=detector(readout,site,d);
    const fixed=amount===100;
    cursor.textContent='第 '+d.dial+' 帯';
    strength.value=amount;
    text(label,'信号 '+amount+'%');
    text(note,fixed?cases[d.tool].target+'はいくつ？':amount<14?'別の測定器に切り替える。':'＋か−で信号を100%に合わせる。');
    for(const item of group.children){
      item.disabled=!fixed;
      item.setAttribute('aria-pressed',String(d.reading===Number(item.dataset.choice)));
    }
    check.disabled=!fixed||!d.reading;
    signal.hidden=!fixed;
    assistButton.hidden=!assist;
    readout.setAttribute('aria-label',fixed?'信号を捕捉。数を選択。手掛かりで数値を表示できます。':'信号 '+amount+'%');
    tools.dataset.fix=String(fixed);
    message('');
  }
  refresh();
}

// The explorer reads a physical stamp. The operator independently counts
// the instrument response. Only the explorer can apply or erase a reading.
export function bench(ui,run,api){
  const site=run.sites[run.index];
  const d=run.knobs;
  let peerAccepted=false,delegated=false,refresh,closed=false;
  const remote=run.role==='explorer';
  const stay=()=>{
    closed=true;
    api.cancel();
  };
  function approval(){
    if(!diagnosis(site,d)||closed)return;
    const last=run.index+1===run.sites.length;
    const view=ui.show('seal',stay);
    heading(view,location(run,site),last?'最後の記録':'記録を確認');
    const waveform=canvas(view,864,288,'確定した信号','xi-scope');
    detector(waveform,site,d);
    const item=cases[site.phenomenon];
    element(view,'p',item.title+'　刻印 '+d.mark+'　／　'+item.tool+' '+d.reading+item.unit,'xi-clue');
    if(last)element(view,'p','水道管の奥から、母が呼ぶ声がする。採取した記録を鷺沢研究所に残すか、それとも焼却するか。','xi-story');
    else element(view,'p','計器の封を閉じると、次の測点が表示されます。','xi-story');
    const confirm=send=>{
      if(closed||!api.commit(send))return;
      closed=true;
    };
    action(view,last?'記録を研究所へ送る':'封をして先へ',()=>confirm(true),'primary').id='xi-commit';
    if(last)action(view,'記録を焼却する',()=>confirm(false),'xi-wide').id='xi-erase';
    action(view,'調査に戻る',stay,'xi-link');
  }
  function operator(){
    const view=ui.show('measure',explorer);
    heading(view,location(run,site),run.role==='solo'?'信号を測定':'測定係の計器');
    printHeading(view,site);
    evidence(view,site,d,{
      ...api,name:'照合する',
      submit(message){
        if(!verified(site,d)){
          api.mistake();message('数が合いません。計器の反応を数え直してください。');
          return;
        }
        approval();
      },
    });
    action(view,'刻印へ戻る',explorer,'xi-wide');
  }
  function explorer(){
    const view=ui.show('inspect',stay);
    heading(view,location(run,site),run.role==='solo'?'刻印を調べる':'探索係の記録');
    const body=element(view,'div','','xi-examination');
    const image=canvas(body,560,400,'計器を見つけたときの映像','xi-photo');
    api.photo(surface=>memoryPicture(surface,image));
    const side=element(body,'div');
    printHeading(side,site);
    const seal=canvas(side,560,120,'刻印の拡大','xi-stamp');
    plate(seal,site);
    element(side,'p','金の鋲はいくつ？','xi-help');
    choices(side,options,d.mark,n=>{d.mark=n;api.hear('click');refresh();},'金の鋲の数','xi-mark',1);
    const message=notice(side);
    const proceed=action(side,'',()=>{
      if(proceed.disabled)return;
      if(d.mark!==site.mark){
        api.mistake();message('刻印が合いません。明るい鋲を数え直してください。');return;
      }
      if(remote&&!delegated)approval();else operator();
    },'primary');
    proceed.id='xi-check-mark';
    action(side,'刻印の手掛かり',()=>{api.assist();message('金の鋲は'+site.mark+'個です。');},'xi-link');
    if(remote)action(side,'この端末で計器を代行',()=>{
      delegated=true;api.assist();refresh();
    },'xi-link').id='xi-substitute';
    action(view,'調査に戻る',stay,'xi-wide').id='xi-back';
    refresh=()=>{
      text(proceed,remote&&!delegated?peerAccepted?'二人の記録を照合':'測定係の信号を待つ':
        run.role==='local'?'測定係に交代':'計器で測定');
      proceed.disabled=!d.mark||remote&&!delegated&&!peerAccepted;
      if(delegated&&remote)view.querySelector('#xi-substitute').hidden=true;
      message(remote&&!delegated&&peerAccepted?'測定データ受信。':'');
    };
    refresh();
  }
  explorer();
  return {
    receive(update){
      if(closed||delegated||!remote||peerAccepted)return false;
      if(!verified(site,update)){api.mistake();return false;}
      d.tool=update.tool;d.dial=update.dial;d.reading=update.reading;
      peerAccepted=true;api.hear('relay');refresh();return true;
    },
    get accepted(){return peerAccepted&&!delegated;},
  };
}

export function remoteDetector(view,run,{send,hear,assist,mistake}){
  const site=run.sites[run.index];
  const d=knobs();
  printHeading(view,site,true);
  evidence(view,site,d,{name:'探索係へ送信',hear,assist,submit(message){
    if(!verified(site,d)){mistake();hear('knock');message('応答数が合いません。もう一度数えてください。');return;}
    message(send(d)?'送信しました。探索係の照合を待ちます。':'送信できません。接続後にもう一度送ってください。');
  }});
}
