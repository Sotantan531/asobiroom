/* User-initiated result sharing: never uploads profiles or results. */
(() => {
  'use strict';
  const names={'choice-ten':'2択ラッシュ','zero-dive':'深海ゼロダイブ','dobon-quiz':'ドボンクイズ','darts':'FLIGHTLINE DARTS','billiards':'BILLIARDS CLUB','bowling':'ポケット・ボウリング','crystal-pop':'クリスタル・ポップ','homerun-impact':'ホームラン・インパクト','gunman':'早撃ちガンマン','kyudo':'弓道 — 一射の間','sector-01':'隔離区画01','sector-02':'隔離区画02'};
  const urls={'choice-ten':'/choice-ten/play.html','homerun-impact':'/homerun-impact.html','gunman':'/gunman.html','kyudo':'/kyudo.html'};
  const clean=v=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,200);
  // Independent results may share a container. Never remove another anchor's controls.
  const mounted = new WeakMap();
  function remove(anchor){if(!anchor)return;mounted.get(anchor)?.remove();mounted.delete(anchor);}
  const palettes={'choice-ten':['#3b2467','#f8c85e'],'zero-dive':['#073b59','#6aeee1'],'dobon-quiz':['#52243e','#ffbe71'],'darts':['#183d38','#e8cc88'],'billiards':['#103b2d','#efd18a'],'bowling':['#153b49','#ffc866'],'crystal-pop':['#43256e','#f7ace8'],'homerun-impact':['#203d25','#f8d071'],'gunman':['#4b2920','#ffc17b'],'kyudo':['#382d2a','#efd1a1'],'sector-01':['#1f3541','#9cdcd2'],'sector-02':['#302333','#e3b0ca']};
  function imageFor(id,title,lines){
    const c=document.createElement('canvas');c.width=1080;c.height=720;const x=c.getContext('2d');if(!x)return Promise.reject(Error('canvas'));
    const [base,accent]=palettes[id]||['#101e35','#ffc955'];
    const gradient=x.createLinearGradient(0,0,1080,720);gradient.addColorStop(0,base);gradient.addColorStop(1,'#101827');
    x.fillStyle=gradient;x.fillRect(0,0,1080,720);
    x.save();x.globalAlpha=.09;x.strokeStyle=accent;x.lineWidth=2;for(let i=0;i<7;i++){x.beginPath();x.arc(1000,90,80+i*58,0,Math.PI*2);x.stroke();}x.restore();
    x.fillStyle=accent;x.fillRect(0,0,1080,14);x.font='bold 40px system-ui,sans-serif';x.fillText('asobiroom',64,76);
    x.font='600 23px system-ui,sans-serif';x.textAlign='right';x.fillText('GAME RESULT',1016,76);x.textAlign='left';
    x.fillStyle='#fff';x.font='bold 54px system-ui,sans-serif';x.fillText(title,64,154,952);
    x.fillStyle='#ffffff10';x.fillRect(48,196,984,386);
    function fit(line,maxSize,minSize,width){let size=maxSize;do{x.font='bold '+size+'px system-ui,sans-serif';if(x.measureText(line).width<=width||size===minSize)break;size=Math.max(minSize,size-2);}while(true);if(x.measureText(line).width<=width)return line;const chars=Array.from(line);while(chars.length&&x.measureText(chars.join('')+'…').width>width)chars.pop();return chars.join('')+'…';}
    lines.slice(0,4).forEach((line,i)=>{x.fillStyle=i===0?accent:'#edf3fa';const shown=fit(line,i===0?62:43,26,920);x.fillText(shown,80,280+i*84);});
    x.strokeStyle='#ffffff38';x.beginPath();x.moveTo(64,612);x.lineTo(1016,612);x.stroke();
    x.font='28px system-ui,sans-serif';x.fillStyle='#c2d0e3';x.fillText('asobiroom.net  /  PLAY SOMETHING GOOD.',64,662,952);
    return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('image')),'image/png'));
  }
  function mount(anchor,id,values){
    if(!anchor||!anchor.parentElement||!names[id])return;
    remove(anchor);const title=names[id],lines=(Array.isArray(values)?values:[values]).map(clean).filter(Boolean).slice(0,4);
    const url='https://asobiroom.net'+(urls[id]||'/'+id+'/'),text=[title,...lines,'#asobiroom'].join('\n');
    const wrap=document.createElement('div');wrap.className='asobi-share-result';wrap.style.cssText='display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:12px 0';
    const status=document.createElement('span');status.setAttribute('role','status');status.style.cssText='flex-basis:100%;font:12px system-ui;text-align:center';
    let busy=false;
    const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:44px;padding:8px 12px;border:1px solid #9aaac0;border-radius:10px;background:#152b46;color:#fff;font:600 13px system-ui;cursor:pointer';b.onclick=async()=>{if(busy)return;busy=true;wrap.setAttribute('aria-busy','true');try{await fn()}catch(e){if(e.name!=='AbortError')status.textContent='共有できませんでした。画像保存または文章コピーをお試しください。'}finally{busy=false;wrap.removeAttribute('aria-busy');}};wrap.append(b);return b};
    const copyText=async()=>{if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text+'\n'+url);status.textContent='結果をコピーしました';return;}catch{}}window.prompt('結果をコピー',text+'\n'+url);};
    button('結果を共有',async()=>{if(navigator.share){try{await navigator.share({title,text,url});status.textContent='';return;}catch(e){if(e.name==='AbortError')return;}}await copyText();});
    button('文章をコピー',copyText);
    button('結果画像を保存',async()=>{const blob=await imageFor(id,title,lines),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='asobiroom-'+id+'-result.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);status.textContent='画像を作成しました'});
    wrap.append(status);anchor.after(wrap);mounted.set(anchor,wrap);
  }
  window.asobiShare={mount,remove};
})();