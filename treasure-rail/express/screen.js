import { slot } from './persistence.mjs'

const $=id=>document.getElementById(id)
const normal=n=>[0,1,1.5,2].includes(n)
const valid=o=>o?.v===1&&['preset','book','max'].includes(o.mode)&&[0,30,60,120].includes(o.fps)
const displayKey='asobiroom.dev.treasure-rail.display.v1'
// Only retain the local rendering path. No device identity, model, driver or
// timing sample is stored or transmitted. Explicit quality takes precedence.
function software(gl){
  try{
    const software=/SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render/i
    const basic=gl.getParameter(gl.RENDERER)
    if(software.test(basic))return true
    if(/Firefox\//.test(navigator.userAgent))return false
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return !!info&&software.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  }catch{return false}
}
export async function openView(manual,defaultQuality){
  const pref=slot(displayKey,()=>({v:1,mode:'preset',fps:0}),valid)
  let choice=pref.value.mode==='preset'?String(defaultQuality):pref.value.mode
  let engine=null,book=false,zone=-1,last=null,previous=0,lost=false,soft=false,slowDevice=false
  let provider,onQuality=()=>{},onLoss=()=>{},busy=false,disposed=false,unavailable=false
  const params=()=>choice==='max'?Math.max(2,Math.min(devicePixelRatio,2.6)):choice==='book'?1:+choice
  function options(){
    $('quality').value=book?'book':choice
    $('skyFps').value=String(pref.value.fps)
    for(const option of $('quality').options)
      option.disabled=unavailable&&option.value!=='book'
    $('skyInfo').textContent=busy?'描画を準備中…':
      [pref.issue,book?(unavailable?'3Dを利用できないため絵本で表示中。':'絵本の線画で表示中。'):
        soft?'負荷に応じて3Dの解像度を調整中。':'3Dで表示中。',
        '自動は標準60、軽量と絵本は30、最高は対応画面で120 FPSまで。'].filter(Boolean).join(' ')
  }
  function clear(){
    if(!engine)return
    engine.dispose()
    if(!book){
      const canvas=$('world')
      canvas.removeEventListener('webglcontextlost',recover)
      const gl=canvas.getContext('webgl2')
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.replaceWith(canvas.cloneNode(false))
    }
    engine=null
  }
  const available=typeof WebGL2RenderingContext!=='undefined'
  async function switchTo(next,forced=false){
    if(busy||disposed)return
    busy=true
    $('quality').disabled=true
    options()
    const wanted=next==='book'
    let module
    try{
      const probe=!wanted&&available&&!lost&&!engine
        ?$('world').getContext('webgl2',{antialias:true,powerPreference:'high-performance'}):null
      if(!wanted && available && !lost && (engine||probe)){
        try{module=await import('./view.js')}
        catch{unavailable=true}
      }else if(!available||lost||!wanted)unavailable=true
      if(disposed)return
      const wasAuto=choice==='0'
      if(module){
        if(engine&&(book||wasAuto!==(next==='0')&&slowDevice))clear()
        if(!engine){
          let canvas=$('world')
          const context=probe||canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})
          if(context) {
            slowDevice=software(context)
            soft=next==='0'&&slowDevice
            if(soft){
              const fresh=canvas.cloneNode(false)
              canvas.replaceWith(fresh)
              context.getExtension('WEBGL_lose_context')?.loseContext()
              canvas=fresh
            }
            book=false
            try {
              engine=module.createView(canvas,manual,soft)
              canvas.addEventListener('webglcontextlost',recover)
              if(provider)engine.extend(provider)
            } catch {unavailable=true}
          }else unavailable=true
        }
      }
      if(!module||!engine||lost){
        const {bookView}=await import('./book.js')
        if(disposed)return
        if(!book||lost)clear()
        if(unavailable&&!engine){
          const canvas=$('world')
          canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
          canvas.replaceWith(canvas.cloneNode(false))
        }
        book=true
        if(!engine)engine=bookView($('storybook'))
      }
      $('world').hidden=book
      $('storybook').hidden=!book
      choice=book?'book':next
      previous=0
      engine.quality(params())
      if(zone>=0)engine.load(zone)
      if(last)engine.still(last)
      if(!forced&&(wanted||!book)){
        const standard=normal(+choice)
        if(standard)onQuality(+choice)
        pref.save({...pref.value,mode:standard?'preset':choice})
      }
    }finally{
      if(!disposed){busy=false;$('quality').disabled=false;options()}
    }
  }
  function recover(e){
    e.preventDefault()
    if(lost||book||disposed)return
    lost=true
    onLoss()
    switchTo('book',true).catch(()=>{$('skyInfo').textContent='絵本を準備できませんでした。再読み込みしてください。'})
  }
  $('quality').onchange=e=>{
    switchTo(e.target.value).catch(()=>{
      options();$('skyInfo').textContent='画質を切り替えられません。通信を確認して、再読み込みしてください。'
    })
  }
  $('skyFps').onchange=e=>{
    const fps=+e.target.value
    if([0,30,60,120].includes(fps))pref.save({...pref.value,fps})
    options()
  }
  await switchTo(choice,true)
  return {
    options,
    onQuality(fn){onQuality=fn},
    onLoss(fn){onLoss=fn},
    extend(fn){provider=fn;engine?.extend?.(fn)},
    load(index){
      if(zone!==index){zone=index;last=null;previous=0}
      engine.load(index)
    },
    get book(){return book},
    get canvas(){return $(book?'storybook':'world')},
    stats(){return {...engine.stats(),book}},
    draw(frame){
      if(disposed||document.hidden)return
      last=frame
      if(!manual){
        const fps=pref.value.fps||(book||choice==='1'?30:choice==='max'?120:60)
        const time=performance.now()
        if(previous&&time-previous<1000/fps-.85)return
        previous=time
      }
      engine.draw(frame)
    },
    still(frame=last){
      if(!disposed&&frame&&engine){last=frame;engine.still(frame)}
    },
    dispose(){disposed=true;clear()}
  }
}
