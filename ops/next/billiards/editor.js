import {editorKinds,requiredBalls,parseDesign,serialize,names,exampleLayout} from './atlas.js';
import {letter,description} from './adjudicate.js';
import {$,buttons,on,diagram,eventPoint,short} from './diagram.js';
import {POCKETS} from '../../billiards/physics.js?v=20261220';

const limit=(x,max)=>Math.max(-max,Math.min(max,x));
const fromCM=n=>Math.round(n*20)/1000;
const starter=()=>parseDesign(serialize(exampleLayout(1)));
const clean=board=>parseDesign(serialize(board));
const label=b=>b.id?b.id+'番':'手球';

function add(board) {
  const id=board.balls.length;
  if(id===7)return;
  for(const spot of [0,.45,-.45,.9,-.9]){
    for(const z of [0,.6,-.6,1.2,-1.2,1.7,-1.7]){
      if(board.balls.some(b=>Math.hypot(b.x-spot,b.z-z)<.27))continue;
      board.balls.push({id,x:spot,z});return;
    }
  }
}

export function edit(host,layout) {
  let board=clean(layout||host.draft||starter())||starter(),selected=0;
  const history=[];
  const redo=[];
  const {book}=host;
  let gesture=null,arm=null;
  const canvasId='designerBoard';
  host.dialog('配置エディター','CUSTOM　/　最大7球',
    '<div class="designer">'+
    '<div><canvas id="'+canvasId+'" role="img" tabindex="0" aria-label="配置図。球をドラッグ、または選択して矢印キーで移動"></canvas>'+
    '<div class="poolRow"><button id="studioUndo">戻す</button><button id="studioRedo">進む</button></div></div>'+
    '<div class="designFields"><p>球をドラッグで移動。穴をタップしてゴールを変更。</p>'+
    '<label>課題<select id="editorRule">'+buttons(editorKinds.map(v=>[v,names(v)]),board.kind)+'</select></label>'+
    '<label>ゴール<select id="editorPocket">'+buttons(POCKETS.map(p=>[p.index,letter(p.index)+'　'+p.name]),board.pocket)+'</select></label>'+
    '<p id="editorGoal"></p>'+
    '<label>球を選ぶ<select id="editorId"></select></label>'+
    '<div class="poolRow"><button id="editorAdd">＋ 追加</button><button id="editorRemove">削除</button></div>'+
    '<div class="designXY">'+['X','Z'].map(k=>'<label>'+k+' (cm)<input id="editor'+k+'" type="number" step="0.05"></label>').join('')+'</div>'+
    '<small id="editorAxis">中心が原点。X は右、Z は下が正の値。矢印は1 cm、Shift 併用で0.5 mm。</small>'+
    '<button id="editorApply">座標を反映</button><button class="primary" id="editorPlay">この配置で挑戦</button>'+
    '<p>クリアすると、同じ配置の挑戦状を作れます。</p></div></div>'+
    '<div class="poolRow slots">'+book.data.designs.map((o,i)=>'<div><button data-copy="'+i+'">保存 '+(i+1)+'</button>'+
      '<button data-read="'+i+'"'+(o?'':' disabled')+'>読込 '+(i+1)+'</button></div>').join('')+'</div>'+
    '<p role="status" id="editorMessage"></p>',()=>host.home());
  const canvas=$(canvasId);
  const say=message=>{$('editorMessage').textContent=message;};
  function renderBoard() {
    const portrait=!matchMedia('(max-width:510px)').matches;
    canvas.style.aspectRatio=portrait?'420 / 736':'736 / 420';
    $('editorAxis').textContent='中心が原点。X は'+(portrait?'右、Z は下':'下、Z は左')+'が正の値。矢印は1 cm、Shift 併用で0.5 mm。';
    diagram(canvas,board,{portrait,selection:selected});
  }
  // ResizeObserver is scoped to this board and disconnects on navigation.
  const size=new ResizeObserver(()=>{if(canvas.isConnected)renderBoard();else size.disconnect();});
  size.observe(canvas);
  function redraw() {
    selected=Math.min(selected,board.balls.length-1);
    host.draft=clean(board);
    renderBoard();
    $('editorId').innerHTML=buttons(board.balls.map(b=>[b.id,label(b)]),selected);
    $('editorX').value=short(board.balls[selected].x*50);
    $('editorZ').value=short(board.balls[selected].z*50);
    $('editorRule').value=board.kind;
    $('editorPocket').value=board.pocket;
    $('editorGoal').textContent=description(board);
    $('editorAdd').disabled=board.balls.length>=7;
    $('editorRemove').disabled=!selected||board.balls.length<=requiredBalls(board.kind);
    $('studioUndo').disabled=!history.length;
    $('studioRedo').disabled=!redo.length;
    arm=null;
  }
  function push(old) {
    history.push(clean(old));if(history.length>48)history.shift();
    redo.length=0;
    say('');
  }
  function change(fn){
    const copy=clean(board);
    fn(copy);
    if(!clean(copy))return false;
    push(board);board=copy;redraw();return true;
  }
  on('studioUndo',()=>{
    if(!history.length)return;
    redo.push(board);
    board=history.pop();redraw();say('');
  });
  on('studioRedo',()=>{
    if(!redo.length)return;
    history.push(board);
    board=redo.pop();redraw();say('');
  });
  $('editorRule').onchange=e=>change(next=>{
    next.kind=e.target.value;
    if(next.balls.length<requiredBalls(next.kind))add(next);
  });
  $('editorPocket').onchange=e=>change(next=>{next.pocket=Number(e.target.value);});
  $('editorId').onchange=e=>{selected=Number(e.target.value);redraw();};
  on('editorAdd',()=>change(next=>{add(next);selected=next.balls.length-1;}));
  on('editorRemove',()=>change(next=>{
    next.balls.splice(selected,1);
    next.balls.forEach((b,id)=>{b.id=id;});
  }));
  const invalid='球の中心を6.35 cm以上離し、X は±58.5、Z は±122 cm以内にしてください。';
  const move=(next,x,z)=>Object.assign(next.balls[selected],{x,z});
  function typed() {
    const x=$('editorX').valueAsNumber,z=$('editorZ').valueAsNumber;
    if(!Number.isFinite(x)||!Number.isFinite(z)){say('X と Z を数字で入力してください。');return false;}
    if(fromCM(x)===board.balls[selected].x&&fromCM(z)===board.balls[selected].z)return true;
    if(!change(next=>move(next,fromCM(x),fromCM(z)))){say(invalid);return false;}
    return true;
  }
  on('editorApply',()=>{if(typed())say('座標を反映しました。');});
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const d=e.shiftKey ? .001 : .02,b=board.balls[selected];
    const portrait=canvas.height>canvas.width;
    const right=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),down=(e.key==='ArrowDown')-(e.key==='ArrowUp');
    if(!change(next=>move(next,fromCM(50*(b.x+d*(portrait?right:down))),
      fromCM(50*(b.z+d*(portrait?down:-right))))))say(invalid);
  });
  canvas.onpointerdown=e=>{
    if(gesture||e.button!==0)return;
    e.preventDefault();
    const p=eventPoint(canvas,e);
    const distance=b=>Math.hypot(p.x-b.x,p.z-b.z);
    const nearest=[...board.balls].sort((a,b)=>distance(a)-distance(b))[0];
    const hole=POCKETS.find(b=>distance(b)<.33);
    if(hole&&distance(hole)<distance(nearest)){change(next=>{next.pocket=hole.index;});return;}
    canvas.focus({preventScroll:true});
    if(distance(nearest)<=.26) {
      selected=nearest.id;
      canvas.setPointerCapture(e.pointerId);
      gesture={id:e.pointerId,start:clean(board),x:nearest.x-p.x,z:nearest.z-p.z};
      redraw();
    } else if(!change(next=>move(next,p.x,p.z)))say(invalid);
  };
  canvas.onpointermove=e=>{
    if(gesture?.id!==e.pointerId)return;
    const p=eventPoint(canvas,e);
    const next=clean(board);
    move(next,limit(p.x+gesture.x,1.17),limit(p.z+gesture.z,2.44));
    if(clean(next)){board=clean(next);redraw();say('');}else say(invalid);
  };
  function finish(e) {
    if(gesture?.id!==e.pointerId)return;
    if(e.type!=='pointerup')board=gesture.start;
    else if(JSON.stringify(gesture.start)!==JSON.stringify(board))push(gesture.start);
    gesture=null;
    redraw();
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=finish;
  for(const b of $('studioDialog').querySelectorAll('[data-copy]'))b.onclick=()=>{
    if(!typed())return;
    const slot=Number(b.dataset.copy);
    if(book.data.designs[slot]&&arm!==slot){
      arm=slot;say('保存 '+(slot+1)+' の内容を置き換えるには、同じボタンをもう一度押してください。');return;
    }
    if(!book.design(slot,board))return say(invalid);
    $('studioDialog').querySelector('[data-read="'+slot+'"]').disabled=false;
    arm=null;
    say(book.ok?'配置 '+(slot+1)+' をこの端末に保存しました。':'保存領域を利用できません。この画面内のみで保持します。');
  };
  for(const b of $('studioDialog').querySelectorAll('[data-read]'))b.onclick=()=>{
    const next=parseDesign(book.data.designs[Number(b.dataset.read)]);
    if(next){push(board);board=next;selected=0;redraw();}
  };
  on('editorPlay',()=>{if(typed())host.start(board);});
  redraw();
}
