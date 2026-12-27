const $=id=>document.getElementById(id);
const events=[
  ['hit',1,'ヒットできる'],['off',2,'盤外へ出せる'],['bar',4,'バーから復帰'],
  ['finish',8,'この番に勝利'],['blocked',16,'1個も動けない'],['double',32,'ゾロ目']
];
export function chancesPanel({current,study,allow,execute}){
  const open=document.createElement('button');
  open.id='chances';open.textContent='確率';
  $('moves').append(open);
  const dialog=document.createElement('dialog');
  dialog.id='odds';dialog.setAttribute('aria-labelledby','oddsTitle');
  dialog.innerHTML='<div class="desk-row"><h2 id="oddsTitle">出目の研究</h2><button id="oddsBack" autofocus>閉じる</button></div>'+
    '<p id="oddsExplain"></p><div id="oddsGrid" role="group" aria-label="事象別の確率"></div>'+
    '<p id="oddsPairs" role="status"></p>'+
    '<div class="desk-row" id="oddsTry"><select aria-label="1個目" id="die1"></select>'+
    '<select aria-label="2個目" id="die2"></select><button id="useDice">この出目を試す</button></div>'+
    '<p>全36通りを数え、条件を満たす合法な手順が一つでもある場合を集計します。事象は重複します。</p>';
  document.body.append(dialog);
  for(const id of ['die1','die2'])for(let i=1;i<=6;i++)$(id).add(new Option(String(i),String(i)));
  let engine=null,timer=null;
  const stop=()=>{clearTimeout(timer);engine?.terminate();engine=null;};
  const close=()=>dialog.close();
  $('oddsBack').onclick=close;
  dialog.onclose=stop;
  function details(data){
    const grid=$('oddsGrid');
    grid.replaceChildren();
    if(!data){$('oddsPairs').textContent='確率を計算できませんでした。';return;}
    const buttons=[];
    for(const [id,bit,title] of events){
      const n=data[id],percent=Math.round(1000*n/36)/10;
      const btn=document.createElement('button');
      const count=document.createElement('strong');
      count.textContent=percent+'%';
      const small=document.createElement('small');
      small.textContent='　'+n+' / 36';
      const label=document.createElement('span');
      label.textContent=title;btn.append(label,count,small);
      btn.onclick=()=>{
        for(const v of buttons)v.setAttribute('aria-pressed',String(v===btn));
        const pairs=data.rolls.filter(([a,b,mask])=>bit===32?a===b:mask&bit)
          .map(([a,b])=>a+'-'+b).join('、');
        $('oddsPairs').textContent=title+'　'+(pairs?pairs+'（順不同）':'該当なし');
      };
      btn.setAttribute('aria-pressed','false');buttons.push(btn);grid.append(btn);
    }
    buttons[0].click();
  }
  function present(){
    const p=current();stop();
    const label=p.turn===1?'先手':'後手';
    $('oddsExplain').textContent=label+'が今の盤面で新しく振ると仮定します。'+
      (p.dice.length?'現在残っている出目は含めません。':'')+(p.restricted?'両方の目を優先。':'自由ルール。');
    $('oddsPairs').textContent='36通りを計算しています…';
    $('oddsGrid').replaceChildren();
    $('oddsTry').hidden=!study()||p.dice.length>0||p.win!==null;
    dialog.showModal();
    try{
      engine=new Worker(new URL('./chance-worker.js',import.meta.url),{type:'module'});
      timer=setTimeout(()=>{stop();details(null);},7500);
      engine.onmessage=e=>{stop();details(e.data);};
      engine.onerror=e=>{e.preventDefault();stop();details(null);};
      engine.postMessage(p);
    }catch{stop();details(null);}
  }
  open.onclick=()=>{if(allow())present();};
  $('useDice').onclick=()=>{
    const p=current();
    if(!study()||p.dice.length||p.win!==null)return;
    const q=[0,+$('die1').value,+$('die2').value];
    close();execute(q);
  };
  return {stop,open:present};
}
