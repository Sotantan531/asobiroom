import {catalog,vessels} from './creatures.js';
import {log,amount,photograph,select} from './records.js';
import {readFrame,print,remember,stars,gradeLabel,download} from './field.js';

export function explorer(ctx){
  const {ocean,info,unlocked,$,scenes,panel,page,h,intro,button,number,text,flash,display,home,warn}=ctx;
  const glass=$('water'),cross=$('cross');
  const serial=n=>'No.'+String(n+1).padStart(2,'0');
  let cursor={x:.5,y:.5},ref,version=0,drag,zone=0,back,busy=false;
  function dispose(){
    if(ref){URL.revokeObjectURL(ref);ref=null;}
    drag=null;ocean.drag(false);version++;
  }
  function mark(x,y){
    cursor={x:Math.max(.03,Math.min(.97,x)),y:Math.max(.035,Math.min(.965,y))};
    cross.style.left=cursor.x*100+'%';cross.style.top=cursor.y*100+'%';
  }
  function move(d){
    ocean.rotate(d);
  }
  function rotate(){
    const g=h('div','twins',button('left','左に回す',()=>move(-.54)),button('right','右に回す',()=>move(.54)));
    return h('div','intro',g,text('画面を左右にドラッグしても回せます。','optional muted'));
  }
  function focus(i){
    const target=ocean.target(i);
    if(target)mark(target.x,target.y);
    else flash('海を描いています。もう一度選んでください。');
  }
  glass.addEventListener('pointerdown',e=>{
    if(!['photo','inspect','dock'].includes(page())||!e.isPrimary||e.button!==0)return;
    glass.setPointerCapture(e.pointerId);drag=e.clientX;
    ocean.drag(true);
    if(page()==='photo'){
      const {x,y}=ocean.pointer(e);mark(x,y);
    }
  });
  glass.addEventListener('pointermove',e=>{
    if(drag===null||drag===undefined||!glass.hasPointerCapture(e.pointerId))return;
    if(page()==='photo'){
      const {x,y}=ocean.pointer(e);mark(x,y);
    }else if(['dock','inspect'].includes(page()))move((e.clientX-drag)*.018);
    drag=e.clientX;
  });
  glass.addEventListener('lostpointercapture',()=>{drag=null;ocean.drag(false);});
  function key(e){
    const delta=({ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]})[e.key];
    if(['dock','inspect'].includes(page())&&delta?.[0]){move(.15*delta[0]);return true;}
    if(page()!=='photo'||busy)return false;
    if(delta){
      const d=e.shiftKey?.016:.04;mark(cursor.x+delta[0]*d,cursor.y+delta[1]*d);return true;
    }
    if(e.key==='1'||e.key==='2'){focus(Number(e.key)-1);return true;}
    if(e.key==='Enter'&&!e.target.matches('button,a')){
      if(!e.repeat)shoot();
      return true;
    }
    return false;
  }
  function photographMode(z,go=()=>map(z)){
    zone=z;back=go;
    display('photo','水中カメラ',{go:back,zone,kind:'photo'});
    mark(.5,.5);
    const data=log.read();
    panel.append(intro('海域 '+String(zone+1).padStart(2,'0')+'　/　撮影',
      '泳ぐ姿を捉えよう',text('画面をタップして照準を移動。生き物の中心に近いほど高評価です。','muted')),
      button('shutter','シャッター',shoot,'primary'),
      h('div','twins',...[0,1].map(i=>{
        const s=catalog[2*zone+i],saved=data.shots[s.id];
        return button('focus'+i,'被写体 '+(i+1),()=>focus(i),'',saved?s.name:'未撮影');
      })),
      text('ボタンで被写体に照準を合わせられます。キーボードは 1・2 で選択、矢印で微調整。','muted optional'));
  }
  async function shoot(){
    if(page()!=='photo'||busy)return;
    const shot=ocean.expose(cursor.x,cursor.y);
    if(!shot){flash('照準をもう少し生き物に近づけよう');info.sound('minus');return;}
    info.sound('go');busy=true;
    const id=zone*2+shot.i,s=catalog[id],before=log.read(),first=!before.shots[s.id];
    const updated=first||before.shots[s.id].best<shot.grade;
    const card=print(shot.image,s,scenes[zone],shot.grade);
    card.id='photo';card.setAttribute('aria-label',s.name+'の写真');
    const retry=()=>photographMode(zone,back);
    display('caught','撮影結果',{zone,go:retry,returnText:'‹ カメラ'});
    const now=version;
    const note=text('写真を整理しています。','muted');note.id='message';
    panel.append(h('div','folio',h('div','kicker',first?'初めての発見':serial(id)),h('span','gold',stars(shot.grade)+'　'+gradeLabel(shot.grade))),
      h('h2','',s.name),text(s.tip),note,card,
      h('div','twins',button('saveFrame','画像を保存',()=>download(card,s.id)),button('shootAgain','もう1枚',retry)),
      button('returnScan','撮影を終える',back,'primary'));
    try{
      const ok=await photograph(s.id,shot.grade);
      const frame=ok&&await remember(card,s,shot.grade);
      if(version!==now)return;
      const newShip=vessels.find(x=>x.goal>amount(before)&&x.goal<=amount(log.read()));
      note.textContent=!ok?'撮影記録を保存できません。画像は下のボタンで保存できます。':
        !frame?'発見を記録しました。写真は画像保存で残せます。':
        updated?'図鑑にこの写真を残しました。':'図鑑には前のベスト写真を残しています。';
      if(newShip)note.append('　新しい調査艇「'+newShip.name+'」が使えます。');
      if(first)info.sound('sonar');
      warn();
    }finally{busy=false;}
  }
  function map(start){
    const z=Math.min(start,unlocked()),data=log.read();
    const launch=()=>photographMode(z);
    display('map','自由探査',{zone:z,camera:launch,tag:scenes[z].place});
    const atlas=h('div','');atlas.id='atlas';
    for(const [i,s] of scenes.entries()){
      const count=catalog.filter(row=>row.zone===i&&data.shots[row.id]).length;
      const open=i<=unlocked(),b=button('area'+i,open?s.place:'未到達',()=>map(i),'',
        number(s.depth)+' m'+(open?'　'+count+' / 2 種':''));
      b.setAttribute('aria-current',String(z===i));b.disabled=!open;
      atlas.append(b);
    }
    panel.append(intro('到達済み　'+(unlocked()+1)+' / 11 海域','探索する海域を選ぶ'),
      button('take','ここで撮影',launch,'big primary',scenes[z].place+'　'+number(scenes[z].depth)+' m'),
      atlas,text('通常版と調査航海の到達記録で、新しい海域が開きます。登場する海域と水深はゲームの設定です。','muted'));
  }
  function index(scroll=0){
    const data=log.read(),total=amount(data);
    display('index','撮影図鑑',{zone:unlocked(),tag:'発見 '+total+' / '+catalog.length+' 種'});
    const grid=h('div','');grid.id='folio';
    for(const s of catalog){
      const entry=data.shots[s.id],ready=unlocked()>=s.zone;
      const b=button('species'+s.index,entry?s.name:ready?'見つけに行く':'未到達',()=>{
        const top=$('side').scrollTop;
        if(entry)inspect(s,top);
        else photographMode(s.zone,()=>index(top));
      },entry?'':'missing',entry?stars(entry.best):scenes[s.zone].place);
      b.prepend(h('b','',serial(s.index)+(s.fable?'  伝承':'')));b.disabled=!ready;
      grid.append(b);
    }
    panel.append(intro('発見 '+total+' / '+catalog.length+' 種','海の観察記録',
      text('実在の生き物20種と、竜宮城の伝承に登場する2種。水深はゲーム内の演出です。','muted')),grid);
    $('side').scrollTop=scroll;
  }
  async function inspect(s,top){
    const entry=log.read().shots[s.id];
    if(!entry){index(top);return;}
    display('inspect','観察記録',{zone:s.zone,kind:'inspect',focus:s.index%2,go:()=>index(top),returnText:'‹ 図鑑',tag:serial(s.index)});
    const next=version;
    const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium'}).format(entry.first);
    panel.append(intro(s.fable?'竜宮城の伝承':'海の生き物　'+serial(s.index),s.name),
      h('div','folio',h('span','gold',stars(entry.best)),h('small','','初撮影 '+date+'　'+entry.frames+'枚')),
      text(s.tip),text(s.about,'muted'),rotate(),
      button('reshoot','もう一度撮る',()=>photographMode(s.zone,()=>inspect(s,top)),'primary'));
    const blob=await readFrame(s.id);
    if(!blob||version!==next)return;
    const img=h('img','');img.id='stored';
    img.src=ref=URL.createObjectURL(blob);img.alt=s.name+'のベスト写真';
    panel.append(img,button('saveBest','ベスト写真を保存',()=>download(blob,s.id)));
  }
  function dock(n){
    const row=vessels[n],data=log.read();
    const count=amount(data),eligible=count>=row.goal;
    display('dock','調査艇',{kind:'dock',zone:0,ship:n,tag:'船体 '+(n+1)+' / 3'});
    const controls=h('div','',button('prev','‹',()=>dock((n+2)%3)),button('adopt',
      data.ship===n?'使用中':eligible?'この艇で潜る':'あと'+(row.goal-count)+'種で解放',async()=>{
        await select(n);info.sound('go');dock(log.read().ship);
      },data.ship===n||!eligible?'':'primary'),button('next','›',()=>dock((n+1)%3)));
    controls.id='map-controls';
    controls.children[0].setAttribute('aria-label','前の艇');
    controls.children[1].disabled=!eligible||data.ship===n;
    controls.children[2].setAttribute('aria-label','次の艇');
    panel.append(intro('船体 '+(n+1)+' / 3　・　発見 '+count+' 種',row.name,text(row.description)),
      controls,rotate(),text('5種、12種の撮影で新しい調査艇が使えます。どの艇でもクイズの条件は同じです。','muted'),
      button('menu','調査艇に戻る',home));
  }
  return {photo:photographMode,index,map,dock,key,dispose};
}
