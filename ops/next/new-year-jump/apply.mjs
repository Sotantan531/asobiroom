import {edit} from '../edit.mjs';

export function apply(files){
  const e=edit(files,'new-year-jump',import.meta.url);
  e.asset('album.js','festival.js','festival.css','solstice.js','venues.js','play.js','journal.js','theatre.js');
  e.change('index.html',
    ['<div class="book-links">\n            <button id="titleBook">','<div class="book-links"><button id="seasonOpen" disabled>四季の夜祭<small>1〜4人・通信</small></button><button id="titleBook">'],
    ['</main>', '<section hidden id="fete" aria-label="四季の夜祭"></section></main>']);
  e.change('jump.css',[".book-links {display:grid;",e.read('entry.css')+'\n.book-links {display:grid;']);
  // Use the same camera, WebGL and software renderers, character rig and
  // baked batches. The optional feature is loaded on demand.
  e.change('stage.js',
    ['function build(i) {','function build(i, concert) {'],
    ['    npcs = [];\n    const indoors',`    npcs = [];
    player.root.position.set(0,0,0);fill.color.set(0x90b5ff);
    if(concert){
      ground=0;tatami=false;
      concert({T,player,root:stageRoot,npcs,scene,hemi,key,fill,box,cyl,M,mesh,emit,human});
      bake(stageRoot);
      place(0,-1,0,false);
      return;
    }
    const indoors`],
    ['    player,\n    key,',`    player,
    concert(poses){
      poseKey=poses.map(p=>p.u).join('/');
      [player,...npcs].forEach((actor,i)=>{
        const {h,u,breath}=poses[i];
        actor.floor=0;
        pose(actor,0,h,u,breath);
      });
    },
    key,`]);
  e.change('jump.js',
    ['  const data = loadProgress();',e.read('legacy.inc')],
    ["    try {\n      localStorage.setItem('new-year-jump-v1', JSON.stringify(data));\n    } catch {}",'    const savedClassic=writeClassic();'],
    ["      pb ? '自己ベスト更新' : '',",`      savedClassic?'':'従来の記録を保護しています。今回は保存されません。',
      pb ? '自己ベスト更新' : '',`],
    ['  let framing;',`  let framing,festival,loading=false;
  const openFestival=async()=>{
    if(state!=='menu'||loading)return;
    loading=true;$('seasonOpen').disabled=true;
    try{
      const [mod]=await Promise.all([
        import('${e.root}festival.js'),
        festival||new Promise((resolve,reject)=>{
          const s=document.createElement('link');
          s.rel='stylesheet';s.href='${e.root}festival.css';
          s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Style unavailable'));};
          document.head.append(s);
        })
      ]);
      if(state!=='menu')return;
      festival??=mod.festivalApp({
        root:$('fete'),stage,audio,effects,playClock,clamp,reduce,
        render(f,shapes,turn,still){
          framing=f;camera.aspect=width()/height();camera.fov=42;
          stage.concert(shapes);
          effects.shadow(0,shapes[0].h);
          relight();
          paintScene(0,turn,still);
        },
        leave(){
          $('fete').hidden=true;stageId=1;stage.build(1);
          menu();$('seasonOpen').focus({preventScroll:true});
        }
      });
      state='festival';show('fete');
      $('menuBtn').hidden=true;$('fete').hidden=false;
      $('stage').textContent='';
      effects.clear();
      festival.enter();
    }catch(e){
      console.warn('Festival unavailable',e);
      if(state==='festival'){$('fete').hidden=true;stageId=1;stage.build(1);menu();}
      $('seasonOpen').querySelector('small').textContent='再接続する';
    }finally{loading=false;$('seasonOpen').disabled=false;}
  };`],
    ["    if (e.code === 'Escape' && state !== 'menu')",`    if (state==='festival')return;
    if (e.code === 'Escape' && state !== 'menu')`],
    ["  function animate() {",`  function animate() {
    if(state==='festival'){frameId=0;festival.resize();return;}`],
    ["  globalThis.AsobiRoom?.connect({ active: () => !['menu', 'end', 'book'].includes(state) });",`  globalThis.AsobiRoom?.connect({
    active:()=>state==='festival'?festival?.playing():!['menu','end','book'].includes(state),
    online:()=>state==='festival'&&festival?.realtime()
  });`],
    ["  $('start').textContent = '年越しスタート';",`  $('start').textContent = '年越しスタート';
  $('seasonOpen').disabled=false;
  $('seasonOpen').onclick=openFestival;
  const linked=location.hash==='#festival'||location.hash==='#study-apex'||window.AsobiNext?.challenge('night')||
    window.AsobiNext?.roomInvite('bell');
  if(linked)openFestival();`]);
  e.commit();
}
