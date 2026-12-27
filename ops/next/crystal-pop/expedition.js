// Seeded story stages use the original engine's swaps, portals, blasts,
// pinned obstacles, gravity and combo scoring. Randomness never controls UI.
export const worlds = [
  ['朝露の浮島','琥珀の羽トワ',175,'同じ色が縦か横に3つ並ぶように交換。4つ並ぶと列を消せるよ。'],
  ['白夜の入り江','氷角のユキノ',205,'氷は動かせない。中の宝石と同じ色をそろえるか、ボムの光を当てよう。'],
  ['黄昏の砂時計','砂の王サイ',34,'宝箱の真下を消すと落ちてくる。最下段で回収すると2手増える。'],
  ['紫電の軌道','稲妻のラウ',270,'鎖は1回消すと外れる。鎖が外れたら中の宝石も動かせる。'],
  ['紅の隕石群','火山鳥イオ',354,'岩の隣を消すか、爆風を当てよう。ひびが入ったらあと1回。'],
  ['木漏れ日の森','森の番人ミナ',138,'固まった樹液の隣を消すと取り除ける。ストーリーでは増殖しない。'],
  ['蒼海の回廊','潮の竜ウル',195,'入口 IN の下は出口 OUT につながるよ。出口の下に空間を作ろう。'],
  ['月の工房','銀の翼リム',222,'4個でライン、L字・T字で大ボム、5個一列で虹のボム。'],
  ['真珠の灯台','夜光のセラ',312,'隣り合うボムは色に関係なく交換できる。2つの効果が合体するよ。'],
  ['極光の宮殿','双子星ノア',163,'二重の氷は2回ヒットが必要。縦の列をそろえて奥まで光を通そう。'],
  ['流星の庭','流星のレイ',14,'横一列の下を消すと、上の色がそろうことも。連鎖のきっかけを作ろう。'],
  ['星々の夜明け','星冠竜オルタ',48,'虹のボムとラインボムを交換すると、ある色がすべて光線に変わるよ。']
];
export const hues=['紅','青','黄緑','金','紫','翠'];
const targets=['point','color','locks','chain','jewel','fuse','guard','race'];
const sets=[
  ['point','color','chain','jewel','fuse'],
  ['locks','point','color','chain','jewel'],
  ['locks','point','color','locks','chain'],
  ['point','locks','chain','color','jewel'],
  ['locks','chain','jewel','point','color'],
  ['color','locks','point','chain','locks'],
  ['point','color','jewel','locks','chain'],
  ['jewel','fuse','point','jewel','chain'],
  ['fuse','point','chain','fuse','jewel'],
  ['locks','color','locks','jewel','chain'],
  ['chain','point','jewel','color','chain'],
  ['point','locks','fuse','color','chain']
];
export function generator(seed) {
  let word=seed>>>0;
  return ()=> {
    word=(Math.imul(word,1664525)+1013904223)>>>0;
    return word/4294967296;
  };
}
export function seedFor(id,attempt=0) {
  return 1+((Math.imul(id,0x9e3779b1)+Math.imul(attempt+17,0x63d83595))>>>1)%2147483646;
}
export function stage(id,seed=seedFor(id),mode='orbit'){
  if(!Number.isInteger(id)||id<1||id>300||!Number.isInteger(seed)||seed<=0||seed>2147483647)
    throw Error('未知の星図');
  const world=Math.floor((id-1)/25),step=(id-1)%25+1;
  const [name,boss,tone,hint]=worlds[world],threat=Math.floor(world/3);
  const type=mode==='duel'?'race':mode==='relay'||mode==='pair'||step===25?'guard':
    step===1&&world===0?'point':sets[world][(step-1+Math.floor((step-1)/5)*2)%5];
  const tier=Math.floor((step-1)/5);
  const goal={
    point:620+260*tier+world*185, color:6+2*tier+threat*2, locks:0,
    chain:2+Math.floor((world+tier)/5),jewel:1+Math.floor((tier+world)/4),
    fuse:1+Math.floor((tier+world+2)/7), guard:mode==='pair'||mode==='relay'?128:85+world*9, race:15
  }[type];
  const moves={point:7+tier+threat,color:11+tier,locks:14+threat*2,chain:10+tier,jewel:9+tier,
    fuse:10+threat,guard:mode==='pair'||mode==='relay'?18:18+threat,race:15}[type];
  const n=world===0||world===2||world===5||mode==='training'?7:8;
  const colors=mode==='training'||world===0||type==='chain'?5:n===8?6:5;
  const color=seed%colors;
  return {id,world,step,name,boss,tone,hint,seed,type,n,moves,goal,mode,colors,color,tier};
}
function shuffle(a,rng){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
export function describe(c,goal=c.goal){
  return {
    point:goal.toLocaleString()+' 点に到達',locks:'仕掛けをすべて解く',
    chain:'一度に '+goal+' 連鎖',jewel:'ボムを '+goal+' 個作る',color:hues[c.color]+'の宝石を '+goal+' 個消す',
    fuse:'ボム同士を '+goal+' 回交換',guard:c.boss+'を倒す',race:'15手でスコア勝負'
  }[c.type];
}
function decorate(g) {
  const {world:w,step,type,tier}=g.config;
  const {n,board,random}=g;
  const filled=new Set(), mid=Math.floor(n/2);
  function free(i){
    if(i<0||i>=board.length||filled.has(i))return false;
    filled.add(i);return true;
  }
  const row=1+(step%3),col=1+(Math.floor(step/2)%(n-2));
  // Change topology, orientation and symmetry within each constellation.
  const layout=[];
  for(let y=1;y<n-1;y++)for(let x=0;x<n;x++){
    const dx=Math.abs(mid-x),dy=Math.abs(mid-y),i=y*n+x;
    const motif=[dx+dy===2, y===row||y===n-row-1, x===col||x===n-col-1,
      (x+y+step)%3===0,dx===dy,dx*dx+dy*dy<=5&&dx+dy>=2][step%6];
    if(motif)layout.push(i);
  }
  const spots=[...shuffle(layout,random),...shuffle(board.map((_,i)=>i).filter(i=>i>=n),random)];
  function pin(kind,strength=1){
    for(const i of spots)if(free(i)){
      if(kind==='stone'||kind==='slime')board[i]={c:-1,[kind]:strength};
      else board[i][kind]=strength;
      return i;
    }
  }
  function power(i,kind,direction='h'){
    if(free(i))Object.assign(board[i],{special:kind,axis:direction});
  }
  function cargo(i){if(free(i))board[i]={c:-1,treasure:true};}
  if(type==='fuse'||w===8||type==='guard'){
    const i=(1+step%(n-3))*n+1+Math.floor(step/2)%(n-3);
    power(i,'line',step%2?'h':'v');power(i+(type==='fuse'&&w>0&&step%3===1?2:1),step%3?'big':'line','v');
    if(type==='fuse'&&g.target>1&&step%2===0){
      const j=n*(i<board.length/2?n-2:1)+mid-1;
      power(j,'line','v');power(j+1,'line');
    }
  }
  if(w===6||w===11) {
    const from=2*n+col,to=(n-2)*n+n-col-1;
    if(free(from)&&free(to))g.portals=[{from,to}];
  }
  if(w===2||(w===11&&step%3===1)){
    cargo(step%n);if(step>=9)cargo(n+(step+3)%n);
  }
  if(w===0&&type==='jewel')power(3*n+2,'line','v');
  const obstacle=[null,'ice',null,'chain','stone','slime','ice','chain',null,'ice','stone','ice'][w];
  if(obstacle){
    const count=type==='locks'?3+tier:2+(step%3);
    for(let j=0;j<count;j++){
      const kind=w>=10&&j%2?'chain':obstacle;
      pin(kind,(kind==='stone'||(kind==='ice'&&w===9))&&j%2===1?2:1);
    }
  }
  if(type==='guard'){
    const at=spots.find(i=>!filled.has(i));
    if(at!=null)power(at,'rainbow');
  }
  if(type==='locks'){
    if(!g.remainingObjectives())pin('ice');
    g.target=g.remainingObjectives();
  }
  if(!targets.includes(type))throw Error(type);
}

export const expedition=Base=>class Expedition extends Base{
  constructor(c){
    super(c.n===7?'easy':'normal',generator(c.seed));
    this.mode='orbit';
    this.config=c;
    this.colors=c.colors;
    this.board=Array.from({length:c.n*c.n},()=>this.piece());
    this.settleInitial();
    this.moves=c.moves;
    this.target=c.goal;
    this.prog=0;
    this.peak=0;
    this.actions=[];
    this.focus=c.color;
    this.damage=0;
    this.events=[];
    decorate(this);
    this.ensureMoves();
    this.events=[];
  }
  decorate(){} // Parent bootstraps an unobstructed board.
  get left(){return Math.max(0,this.target-this.progress);}
  get progress(){
    const type=this.config.type;
    return type==='locks'?this.target-this.remainingObjectives():
      type==='point'?this.score:type==='chain'?this.peak:type==='race'?this.actions.length:this.prog;
  }
  get weak(){return hues[this.focus];}
  get tip(){
    const c=this.config;
    return c.type==='guard'?'弱点3・他1。連鎖で＋1。毎手弱点が変化。':
      c.type==='fuse'?'隣り合うボムを交換しよう。虹と普通の宝石の交換は対象外。':
      c.type==='race'?'相手と同じ初期配置。15手を使い切って得点を競おう。':c.hint;
  }
  get stars(){
    if(!this.won)return 0;
    const {type,moves,world}=this.config;
    const target=type==='race'?7000:2100+140*world;
    return 1+Number(this.moves>=Math.ceil(moves*.27)||this.score>=target)+Number(this.peak>=4||this.score>=target*2);
  }
  blast(initial,created,opts){
    const before=this.board.map(p=>p?.c);
    const start=this.events.length;
    super.blast(initial,created,opts);
    const hit=new Set(this.events.slice(start).filter(e=>e.type==='pop').map(e=>e.at));
    if(opts?.all)for(let i=0;i<this.board.length;i++)if(!this.board[i])hit.add(i);
    this.peak=Math.max(this.peak,this.combo);
    const c=this.config;
    if(c.type==='guard'){
      for(const i of hit)if(before[i]>=0){
        const dmg=(before[i]===this.focus?3:1)+Number(this.combo>1);
        this.prog+=dmg;this.damage+=dmg;
      }
    }
    if(c.type==='color')for(const i of hit)if(before[i]===c.color)this.prog++;
    if(c.type==='jewel')this.prog+=this.events.slice(start).filter(e=>e.type==='create').length;
  }
  mix(a,b){
    if(this.config.type==='fuse'&&this.board[a].special&&this.board[b].special)this.prog++;
    return super.mix(a,b);
  }
  canClear(){
    if(this.config.type==='guard')this.focus=(this.focus+1+(this.actions.length%2))%this.colors;
    return !this.dead&&this.left===0;
  }
  async play(a,b,fn){
    if(this.dead||this.busy||!this.legal(a,b))return false;
    this.damage=0;
    this.actions.push([a,b]);
    return super.play(a,b,fn);
  }
};

export async function restore(Engine,spec,path) {
  if(!Array.isArray(path)||path.length>40)return;
  const game=new Engine(spec);
  for(const pair of path){
    if(!Array.isArray(pair)||pair.length!==2||pair.some(i=>!Number.isInteger(i)||i<0||i>=game.board.length))return;
    if(!await game.play(...pair))return;
    game.events.length=0;
  }
  return game;
}
