import { localBook } from './course-book.mjs';
import { clamp, integer } from './sport-shared.mjs';
const key='asobiroom.grand-prix.stadium.v1';
const presets=['auto','power','normal','high','best'];
const $=id=>document.getElementById(id);
const valid=o=>o?.v===1&&presets.includes(o.quality)&&[0,30,60,120].includes(o.fps)&&
  integer(o.volume,0,100)&&['reduced','mute','still','contrast'].every(id=>typeof o[id]==='boolean');

export function optionsPanel(ctx,dialog){
  const base=()=>({
    v:1,quality:'auto',fps:0,volume:65,mute:false,still:false,contrast:false,
    reduced:matchMedia('(prefers-reduced-motion:reduce)').matches
  });
  const prefs=localBook(key,base,valid);
  const values=Object.fromEntries(Object.keys(base()).map(key=>[key,prefs.data[key]]));
  dialog.innerHTML=`
    <form method="dialog">
      <div class="options-head"><strong>競技設定</strong><button>戻る</button></div>
      <p id="venueClock"></p>
      <label><span>効果音</span><input type="range" id="volume" min="0" max="100" step="1"></label>
      <label><input id="mute" type="checkbox">音を消す</label>
      <label><span>画質</span>
        <select id="quality">
          <option value="auto">自動</option><option value="power">省電力</option>
          <option value="normal">標準</option><option value="high">高画質</option>
          <option value="best">最高画質</option>
        </select>
      </label>
      <label><span>描画上限</span>
        <select id="fps">
          <option value="0">自動</option><option value="30">30 FPS</option>
          <option value="60">60 FPS</option><option value="120">120 FPS</option>
        </select>
      </label>
      <label><input id="still" type="checkbox">カメラの揺れを抑える</label>
      <label><input id="reduced" type="checkbox">演出を減らす</label>
      <label><input id="contrast" type="checkbox">操作表示をくっきり</label>
      <p id="engineNote"></p>
      <small id="settingsNote"></small>
      <button class="action" value="next">競技に戻る</button>
    </form>`;
  $('venueClock').textContent=ctx.online?'対戦中の手番の制限時間は進みます。':'競技を一時停止しています。';
  const paint=()=>{
    document.body.classList.toggle('high-contrast',values.contrast);
    document.body.classList.toggle('calm',values.reduced);
    $('settingsNote').textContent=prefs.issue||'3種のスポーツ用の端末設定です。実際の画質とFPSは端末や画面で変わります。';
  };
  let slow=false,software=false;
  const cap=()=>values.fps||({auto:slow||software?30:60,power:30,normal:60,high:60,best:120})[values.quality];
  const ratio=(w,h)=>{
    const size=Math.max(1,w*h);
    const [dpr,pixels]={
      auto:slow?[1,245000]:software?[1.2,600000]:[1.75,2450000],
      power:[1,470000],normal:[1.35,1500000],high:[2,3250000],best:[2.65,6250000]
    }[values.quality];
    return clamp(Math.min(devicePixelRatio,dpr,Math.sqrt(pixels/size)),.18,2.65);
  };
  const graphics=canvas=>{
    let gl;
    try{
      gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
      const soft=/SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render/i;
      if(gl)slow=soft.test(gl.getParameter(gl.RENDERER));
      if(gl&&!slow&&!/Firefox\//.test(navigator.userAgent)){
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        if(info)slow=soft.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
      }
    }catch{}
    software=!gl;
    $('engineNote').textContent=software?'ソフトウェア3Dで表示中。':
      slow?'低負荷の自動設定を使えます。':'WebGL 2で表示中。';
    return gl??null;
  };
  for(const id of Object.keys(values).slice(1)){
    const field=$(id),kind=typeof values[id];
    if(kind==='boolean')field.checked=values[id];else field.value=values[id];
    field.oninput=()=>{
      values[id]=kind==='boolean'?field.checked:kind==='number'?+field.value:field.value;
      paint();
      if(id==='quality'||id==='contrast'||id==='reduced')ctx.resize();
      if(id==='volume'||id==='mute')ctx.sound?.mix();
    };
    field.onchange=()=>{
      field.oninput();
      prefs.save({...values});
      paint();
      if(id==='volume'||id==='mute')ctx.sound?.cue('click');
    };
  }
  paint();
  return {values,cap,ratio,graphics};
}

// Short, original impacts. No audio file downloads, music or microphone.
export function stadiumSound(values,silent=false){
  let ac,output,noise;
  let last=0;
  function mix(){
    if(output)output.gain.setTargetAtTime(values.mute?0:values.volume*.0023,ac.currentTime,.008);
  }
  function wake(){
    if(silent||values.mute||!values.volume)return;
    try{
      if(!ac){
        ac=new (window.AudioContext||window.webkitAudioContext)();
        output=ac.createGain();output.gain.value=values.volume*.0023;output.connect(ac.destination);
        noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.6),ac.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      if(ac.state==='suspended')ac.resume().catch(()=>{});
    }catch{}
  }
  function pulse(kind,start,end,length,gain,delay=0){
    if(!ac||ac.state!=='running'||values.mute)return;
    const t=ac.currentTime+delay;
    const envelope=ac.createGain();
    envelope.gain.setValueAtTime(.0001,t);
    envelope.gain.exponentialRampToValueAtTime(gain,t+.003);
    envelope.gain.exponentialRampToValueAtTime(.0001,t+length);
    envelope.connect(output);
    const hiss=kind==='noise';
    const oscillator=hiss?ac.createBufferSource():ac.createOscillator();
    const filter=hiss?ac.createBiquadFilter():oscillator;
    if(hiss){
      oscillator.buffer=noise;
      filter.type='bandpass';filter.Q.value=.75;
      oscillator.connect(filter);
    }else oscillator.type=kind;
    filter.frequency.setValueAtTime(start,t);
    filter.frequency.exponentialRampToValueAtTime(end,t+length);
    filter.connect(envelope);
    oscillator.onended=()=>{
      oscillator.disconnect();
      if(hiss)filter.disconnect();
      envelope.disconnect();
    };
    oscillator.start(t);oscillator.stop(t+length+.01);
  }
  function cue(tag,strength=1){
    if(!ac||ac.state!=='running'||values.mute)return;
    if(['pin','ball','rail'].includes(tag)){
      if(ac.currentTime-last<.025)return;
      last=ac.currentTime;
    }
    const v=clamp(strength,.2,1);
    switch(tag){
      case 'arrow':
        pulse('triangle',182,56,.23,.51);pulse('noise',3550,590,.41,.69);
        pulse('sine',468,175,.17,.3);break;
      case 'hit':
        pulse('noise',2700,460,.083,.99);pulse('sine',298,109,.184,.63);break;
      case 'miss':
        pulse('noise',1170,134,.174,.68);break;
      case 'pin':
        pulse('noise',4620,771,.119,v);pulse('triangle',742,337,.14,.38*v);
        pulse('sine',381,131,.182,.64*v);break;
      case 'bowl':
        pulse('noise',333,128,.48,.83);pulse('sine',187,51,.23,.68);break;
      case 'cue':
        pulse('noise',5300,1180,.064,.62);pulse('triangle',840,244,.1,.62*v);break;
      case 'ball':
        pulse('sine',1441,633,.064,.91*v);pulse('noise',7120,4122,.05,.69*v);break;
      case 'rail':
        pulse('sine',412,163,.087,.79*v);break;
      case 'pot':
        pulse('noise',1064,333,.29,.65);pulse('sine',196,65,.14,.72);
        pulse('sine',554,239,.08,.54,.116);break;
      default:
        pulse('sine',990,711,.053,.44);
    }
  }
  function dispose(){
    try{ac?.close().catch(()=>{});}catch{}
    ac=output=noise=null;
  }
  return {wake,cue,mix,dispose};
}
