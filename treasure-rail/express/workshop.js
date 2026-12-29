import { minimum, isLine } from './switchyard.mjs'
import { make, btn, explanation } from './station.js'
const orientation={3:0,6:90,12:180,9:270,5:0,10:90}
const names=['上','右','下','左']
function diagram(tile){
  const line=isLine(tile)?'M32 -1V65':'M32 -1Q32 32 65 32'
  const d=(color,w,extra='')=>`<path d="${line}" fill="none" stroke="${color}" stroke-width="${w}" ${extra}/>`
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <g transform="rotate(${orientation[tile]} 32 32)" stroke-linecap="butt">
      ${d('#995633',28,'stroke-dasharray="5 7"')}
      ${d('#ffc378',25,'stroke-dasharray="2 10"')}
      ${d('#05162b',20)}${d('#a5c6d6',17)}${d('#ebfffc',14)}
      ${d('#324156',10)}${d('currentColor',5)}
    </g>
  </svg>`
}
const accessible=(index,tile,lit)=>
  (Math.floor(index/4)+1)+'行 '+(index%4+1)+'列、'+names.filter((_,i)=>tile&(1<<i)).join('と')+
  'の線路'+(lit?'、つながっています。':'。')+'押すと右へ90度回転'
export function openYard({station,state,run,action,practice=false,back}) {
  const player=run.seats>1?' ・ '+(state.seat+1)+'P の番':''
  const host=station.page('yard',practice?'練習　／　記録対象外':'第'+(state.index+1)+'駅'+player,
    '橋をつなごう！',back,false)
  make(host,'p','マスを押すと右に90度回転。左の「入」から右の「出」までつないでください。','stNote')
  const remaining=make(host,'div','','stBudget')
  const counter=make(remaining,'b')
  const route=make(remaining,'span')
  counter.id='skyTurns'
  const board=make(host,'div','','stPuzzle')
  const area=make(board,'div','','stPieces')
  const incoming=make(board,'b','入','stFrom')
  const outgoing=make(board,'b','出','stTo')
  let grid=state.board
  const keys=[]
  function turn(i){
    const next=action(i)
    if(!next)return
    grid=next
    update()
  }
  function arrow(e){
    const signs={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}
    if(!(e.key in signs))return
    e.preventDefault()
    const old=keys.indexOf(e.target)
    const to=old+signs[e.key]
    if(Math.abs(signs[e.key])===1&&Math.floor(old/4)!==Math.floor(to/4))return
    keys[to]?.focus()
  }
  for(let i=0;i<16;i++){
    const el=make(area,'button')
    el.id='skyPart'+i
    el.onclick=()=>turn(i)
    el.onkeydown=arrow
    keys.push(el)
  }
  const tools=make(host,'div','','stYardTools')
  const undo=btn(tools,'skyUndo','１手戻す',()=>turn(-1))
  btn(tools,'skyClue','ヒント',()=>{
    const {cost,path}=minimum(grid)
    const move=path.find(v=>v.turns)
    if(!move)return
    const i=move.at
    keys[i].classList.add('hint')
    foot.textContent=cost>grid.remaining?
      (grid.canUndo?'残り手数が足りません。１手戻すと直せるか確認しましょう。':'連結にはあと'+cost+'手必要です。残りを試してから練習できます。'):
      (Math.floor(i/4)+1)+'行 '+(i%4+1)+'列を'+move.turns+'回、右に回しましょう。'
  })
  const foot=make(host,'div','','stNote')
  foot.id='skyYardNote';foot.setAttribute('role','status')
  if(state.row?.take)explanation(host,state.row)
  function update(){
    counter.textContent='残り '+grid.remaining+' 手'
    route.textContent='入口から '+grid.path.length+' マス連結'
    foot.textContent=grid.canUndo?'１手だけ、直前の回転を取り消せます。':'つないだ線路は金色と丸印で表示します。'
    incoming.style.top=(Math.floor(grid.from/4)*25+12.5)+'%'
    outgoing.style.top=(Math.floor(grid.to/4)*25+12.5)+'%'
    undo.disabled=!grid.canUndo
    for(const [i,b] of keys.entries()){
      const tile=grid.tiles[i],linked=grid.path.includes(i)
      b.classList.remove('hint')
      b.classList.toggle('lit',linked)
      if(b.dataset.part!==String(tile)){
        b.innerHTML=diagram(tile)
        b.dataset.part=String(tile)
      }
      b.setAttribute('aria-label',accessible(i,tile,linked))
    }
  }
  update()
}
