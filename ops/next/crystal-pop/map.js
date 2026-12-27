import atlas from './atlas.js';
import {stage,worlds,describe} from './expedition.js';
import {guardian,galaxy} from './guardian.js';

const get=id=>document.getElementById('orbit'+id);
const el=(tag,text,parent)=>{
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  parent?.append(node);
  return node;
};
const progress=data=>Object.values(data.stages).reduce((all,e)=>all+e.stars,0);
const nextStage=data=>Math.min(300,atlas.findIndex((_,idx)=>!data.stages[idx+1])+1||300);
export const chapter=id=>stage(id,atlas[id-1][0]);
export const prefix=(data,id)=>data.stages[id]?'達成 '+data.stages[id].stars+'★　':'';
export function map(actions){
  const {read,launch,resume,party,showReplay,practice,challenge,challengeText,storage}=actions;
  const dialog=get(''),sky=dialog.querySelector('canvas');
  let selected=nextStage(read()),tab='story',lastSky=-1;
  const tabs=[...dialog.querySelectorAll('nav button')];
  get('Close').onclick=()=>dialog.close();
  get('Prev').onclick=()=>select(selected-25);
  get('After').onclick=()=>select(selected+25);
  for(let i=0;i<12;i++)el('option',(i+1)+'章　'+worlds[i][0],get('Select')).value=i;
  get('Select').onchange=e=>select(1+25*Number(e.target.value));
  get('Go').onclick=()=>launch(selected);
  get('Continue').onclick=()=>resume();
  const panels=[...dialog.querySelectorAll('[data-pane]')];
  tabs.forEach(b=>b.onclick=()=>open(b.dataset.tab));
  function select(id){
    if(id<1||id>300)return;
    const data=read(),c=chapter(id);
    selected=id;
    if(c.world!==lastSky){
      lastSky=c.world;
      galaxy(sky,c.world,c.tone);
      get('Creature').innerHTML=guardian(c.world,c.tone);
      dialog.style.setProperty('--hue',String(c.tone));
    }
    get('Select').value=String(c.world);
    get('Prev').disabled=c.world===0;
    get('After').disabled=c.world===11;
    get('Title').textContent='星の航路　'+Object.keys(data.stages).length+' / 300';
    get('No').textContent='STAGE '+id+'　／　'+c.moves+'手　'+prefix(data,id);
    get('Target').textContent=describe(c);
    get('Info').textContent=data.stages[id]?'自己ベスト　'+data.stages[id].score.toLocaleString()+'点':
      c.type==='guard'?'弱点の色は毎手変化。連鎖と同時消しで大ダメージ。':c.hint;
    get('Go').textContent=(data.stages[id]?'再挑戦　':'出発　')+id+'面';
    get('Continue').hidden=!data.pause;
    if(data.pause)get('Continue').textContent='続き　'+data.pause.id+'面';
    const nodes=get('Nodes');
    if(nodes.dataset.index!==String(c.world)){
      nodes.replaceChildren();nodes.dataset.index=c.world;
      for(let i=0;i<25;i++){
        const r=Math.floor(i/5),x=i%5,j=25*c.world+i+1;
        const b=el('button',null,nodes);
        b.style.gridRow=r+1;b.style.gridColumn=r%2?5-x:x+1;
        b.dataset.stage=j;
        el('strong',j,b);
        el('span','',b).setAttribute('aria-hidden','true');
        b.onclick=()=>select(j);
        if(i===24)b.classList.add('boss');
      }
    }
    for(const b of nodes.children){
      const j=+b.dataset.stage;
      b.setAttribute('aria-label',j+'面 '+prefix(data,j)+describe(chapter(j)));
      b.setAttribute('aria-pressed',String(j===id));
      b.lastElementChild.textContent='★'.repeat(data.stages[j]?.stars||0);
      b.classList.toggle('clear',!!data.stages[j]);
    }
    get('Message').textContent=storage.problem||'好きな面から挑戦できます。各章の最後に守護獣が登場。';
  }
  function open(name='story',id=selected){
    tab=name;
    select(id);
    for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
    let pane;
    for(const x of panels){x.hidden=x.dataset.pane!==tab;if(!x.hidden)pane=x;}
    if(tab!=='story'){
      const d=read();
      pane.replaceChildren();
      const option=(heading,detail,fn)=>{
        const b=el('button',null,pane);
        el('strong',heading,b);el('span',detail,b);b.onclick=fn;
      };
      if(tab==='play'){
        if(challengeText)option('届いた挑戦状',challengeText,challenge);
        option('星屑の遠征','失敗するまでランダムな面をつなぐ。クリアした面の合計点で競おう。',()=>launch(0,'endless'));
        if(d.run)option('遠征を再開','第'+d.run.round+'戦から　'+d.run.score.toLocaleString()+'点',()=>resume('endless'));
        option('月間の15手戦','月ごとに同じ盤面。1人で練習でき、参加するときだけ月間リーグに送信。',()=>launch(0,'monthly'));
        option('連鎖の練習','1手で3連鎖。どの2つを入れ替えるか考えよう。記録は残りません。',practice);
        option('いま選んだ面を練習',selected+'面　手本の一手を順番に表示。記録は残りません。',()=>practice(selected));
      }else if(tab==='party'){
        option('1台で交代　2人協力','1手ずつ交代して守護獣を倒す。相談して弱点を狙おう。',()=>launch(selected,'pair'));
        option('通信で協力　2〜4人','全員で1つの盤面に挑戦。1手ごとのリレーで守護獣と戦う。',()=>party('relay'));
        option('通信で対戦　2〜4人','同じ初期配置から15手。自分のペースで高得点を競う。',()=>party('duel'));
      }else{
        el('h3','集めた星　'+progress(d)+' / 900',pane);
        el('p','達成で1つ。手数を残すか高得点で＋1。4連鎖またはさらに高い得点で＋1。',pane);
        const group=el('div',null,pane);group.className='c-medals';
        for(let i=0;i<worlds.length;i++){
          const n=(i+1)*25,c=chapter(n),b=el('button',null,group);
          b.innerHTML=guardian(i,c.tone);
          b.classList.toggle('obtained',!!d.stages[n]);
          el('span',c.boss,b);el('small',d.stages[n]?'撃破　'+d.stages[n].stars+'★':n+'面へ',b);
          b.onclick=()=>open('story',n);
        }
        for(const pair of d.recent){
          const record=d.stages[pair];
          if(record)option(pair+'面　ベストを再生',record.score.toLocaleString()+'点　'+record.path.length+'手　最大'+record.peak+'連鎖',()=>showReplay(pair));
        }
      }
      get('Message').textContent=storage.problem||'';
    }
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  return {open,close:()=>dialog.close(),set(id){selected=id;}};
}
