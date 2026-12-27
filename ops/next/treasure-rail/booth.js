import { paintQR } from '/dev/refresh/next/core/qr.js'
import { issued } from './itinerary.mjs'
import { zones,gems } from './ride.mjs'
import { dateKey } from './seeds.mjs'
import { btn, make, fmt } from './station.js'

const sizes=[[1080,1080,'正方形'],[1080,1920,'縦長'],[1200,630,'横長']]
function url(item){
  const u=new URL(location.pathname,location.origin)
  if(item.run)u.hash=issued(item.run).short
  return u.href
}
export function camera(source,item,row){
  const canvas=document.createElement('canvas')
  const h=source.height,w=source.width
  const limit=Math.min(1280,Math.max(720,w,h))
  const scale=limit/Math.max(h,w)
  canvas.width=2*Math.round(w*scale/2)
  canvas.height=2*Math.round(h*scale/2)
  const c=canvas.getContext('2d',{alpha:false})
  function copy(frame){
    const W=canvas.width,H=canvas.height
    c.drawImage(frame,0,0,W,H)
    c.fillStyle='#082641ea';c.fillRect(0,H-52,W,52)
    c.fillStyle='#ffdd95';c.font='bold 22px sans-serif';c.textAlign='left'
    c.fillText(zones[row.index],17,H-18,W*.49)
    c.fillStyle='#e8fffd';c.textAlign='right'
    c.fillText(fmt(item.score)+' pt',W-19,H-18,W*.38)
  }
  return {canvas,copy}
}
function artwork(canvas,snapshot,item,row,link,index,nickname,best){
  const [width,height]=sizes[index],tall=index===1,wide=index===2
  canvas.width=width;canvas.height=height
  const c=canvas.getContext('2d')
  const narrowFrame=snapshot.width<snapshot.height*.85
  const split=narrowFrame&&!wide&&!tall
  const title=item.run?'星図の特急':'天空の秘宝'
  const name=zones[row.index]
  const tint=gems[row.index]
  const front='#ffdb85'
  const font=(s,x,y,n,max,color='white')=>{
    c.fillStyle=color;c.font='900 '+n+'px system-ui, sans-serif'
    c.fillText(s,x,y,max)
  }
  function frame(x,y,w,h){
    c.fillStyle='#fce3a8';c.fillRect(x-4,y-4,w+8,h+8)
    c.fillStyle='#27445a';c.fillRect(x,y,w,h)
    const sw=snapshot.width,sh=snapshot.height
    // Keep the hero in the frame for landscape, portrait and square cards.
    const zoom=Math.max(w/sw,h/sh)
    const sourceW=w/zoom,sourceH=h/zoom
    const sy=Math.max(0,Math.min(sh-sourceH,sh*.55-sourceH*.50))
    c.drawImage(snapshot,(sw-sourceW)/2,sy,sourceW,sourceH,x,y,w,h)
    const corners=[[0,0],[1,1],[0,1],[1,0]]
    for(const [a,b] of corners){
      const sx=x+w*a,ty=y+h*b,dx=a?-1:1,dy=b?-1:1
      c.strokeStyle=front;c.lineWidth=10
      c.beginPath();c.moveTo(sx+38*dx,ty);c.lineTo(sx,ty);c.lineTo(sx,ty+38*dy);c.stroke()
    }
  }
  c.fillStyle='#0b1d34';c.fillRect(0,0,width,height)
  c.fillStyle='#123451';c.fillRect(14,14,width-28,height-28)
  c.strokeStyle='#db9b57';c.lineWidth=3;c.strokeRect(21,21,width-42,height-42)
  const gap=wide?47:55
  const area=wide?(narrowFrame?545:424):964
  font('ASOBIROOM    /    DEV',gap,wide?74:tall?106:88,wide?25:tall?48:37,area*.8,tint)
  font('トロッコラッシュ！',gap,wide?151:tall?220:179,wide?51:tall?108:88,area,front)
  font(title+'　'+name,gap,wide?207:tall?296:240,wide?32:tall?57:45,area)
  const args=wide?(narrowFrame?[642,48,507,534]:[503,48,646,534]):tall?
    [54,347,972,1084]:split?[54,279,506,737]:[54,279,972,492]
  frame(...args)
  const total=item.rows.filter(r=>r.ok).length
  if(split){
    const x=609
    font(item.won?(total===5?'五つ星の旅':'終点に到着'):'第'+item.rows.length+'駅まで',x,363,46,414,tint)
    font(fmt(item.score)+' pt',x,478,77,410,front)
    font(total+' / 5 問正解',x,556,42,405)
    font('最高 '+fmt(best)+' pt',x,629,41,406,tint)
    font(dateKey(item.at).replaceAll('-','/'),x,690,33,400)
    if(nickname)font(nickname,x,749,34,408,'#ffe9bd')
    if(link.length<=134)paintQR(c,link,x,778,5)
    return
  }
  const scoreY=wide?309:tall?1560:868
  const max=wide?420:tall?615:718
  font(fmt(item.score)+' pt',gap,scoreY,wide?81:tall?116:83,max,front)
  const line1=wide?360:tall?1640:926
  font(total+' / 5 問正解　'+(item.won?'到着':'冒険終了'),gap,line1,
    wide?33:tall?48:39,max,'#e7fff9')
  const line2=wide?428:tall?1716:981
  const line3=wide?483:tall?1788:1032
  const inset=wide?258:gap
  const narrow=wide?(narrowFrame?305:204):max
  font('最高 '+fmt(best)+' pt',inset,line2,wide?23:tall?43:32,narrow,tint)
  font(dateKey(item.at).replaceAll('-','/'),inset,line3,wide?22:tall?36:28,narrow)
  if(nickname){
    const pos=wide?541:tall?1860:1032
    font(nickname,wide?inset:tall?gap:319,pos,wide?28:tall?42:31,wide?196:tall?602:429,'#ffe9bd')
  }
  if(link.length<=134){
    const px=wide?4:tall?7:4
    paintQR(c,link,wide?gap:width-49*px-gap,height-49*px-(wide?44:48),px)
  }
}
export function picture(api,item,row){
  const link=url(item)
  const source=api.view.canvas
  const snapshot=document.createElement('canvas')
  const scale=Math.min(1,Math.sqrt(2350000/(source.width*source.height)))
  snapshot.width=Math.round(source.width*scale);snapshot.height=Math.round(source.height*scale)
  snapshot.getContext('2d',{alpha:false}).drawImage(source,0,0,snapshot.width,snapshot.height)
  const best=item.run?api.diary.data.high[item.run.kind]:api.normalBest
  const dlg=make(document.body,'dialog')
  dlg.id='skyBooth';dlg.setAttribute('aria-label','冒険の絵葉書')
  const header=make(dlg,'div','','railBoothHead')
  make(header,'h2','冒険の絵葉書')
  btn(header,'skyDone','閉じる',()=>dlg.close())
  const options=make(dlg,'div','','railControls')
  const shape=sizes.map((size,i)=>btn(options,'skyAspect'+i,size[2],()=>redraw(i)))
  const preview=make(dlg,'canvas')
  preview.id='skyPrint'
  const details=make(dlg,'p')
  const check=make(dlg,'label')
  const consent=make(check,'input')
  consent.type='checkbox';consent.id='skyPrintName'
  make(check,'span','名前を画像に表示')
  check.hidden=!api.nickname
  const actions=make(dlg,'div','','railControls')
  const download=make(actions,'a','画像を保存')
  download.id='skyDownload';download.hidden=true
  const share=btn(actions,'skySpread','共有',()=>{})
  share.hidden=true
  const copy=btn(actions,'skyLink','URL',async()=>{
    try{await navigator.clipboard.writeText(link);details.textContent='URLをコピーしました。'}
    catch{locationBox.hidden=false;locationBox.select();locationBox.focus()}
  })
  copy.setAttribute('aria-label','ゲームのURLをコピー')
  const locationBox=make(dlg,'input')
  locationBox.readOnly=true;locationBox.value=link;locationBox.hidden=true
  locationBox.setAttribute('aria-label','ゲームのURL')
  make(dlg,'small',(link.length<=134?'QR':'URL')+(item.run?'は同じ路線への挑戦状。開くにはDEVの認証が必要です。':
    'から遊ぶにはDEVの認証が必要です。'))
  let handle=null,aspect=0,seq=0
  function clear(){
    if(handle)URL.revokeObjectURL(handle)
    share.hidden=download.hidden=true;share.onclick=null;handle=null
  }
  function redraw(i){
    aspect=i
    const token=++seq
    clear()
    shape.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
    artwork(preview,snapshot,item,row,link,i,consent.checked?api.nickname:'',best)
    details.textContent='画像を作成中…'
    preview.toBlob(blob=>{
      if(token!==seq)return
      if(!blob){details.textContent='画像を作成できませんでした。';return}
      const name='Asobiroom-Rail-'+preview.width+'x'+preview.height+'.png'
      handle=URL.createObjectURL(blob)
      download.href=handle;download.download=name;download.hidden=false
      details.textContent=preview.width+' × '+preview.height+' px'
      if(window.File&&navigator.canShare){
        const file=new File([blob],name,{type:'image/png'})
        if(navigator.canShare({files:[file]})){
          share.hidden=false
          share.onclick=async()=>{
            try{await navigator.share({title:'トロッコラッシュ！',files:[file],url:link})}
            catch(e){if(e.name!=='AbortError')details.textContent='保存した画像から共有してください。'}
          }
        }
      }
    },'image/png')
  }
  consent.onchange=()=>redraw(aspect)
  dlg.onclose=()=>{
    ++seq;clear();dlg.remove()
    snapshot.width=snapshot.height=preview.width=preview.height=1
  }
  dlg.showModal()
  redraw(0)
}
