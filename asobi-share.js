/* User-initiated result sharing: never uploads profiles or results. */
(() => {
  'use strict';
  const names={'choice-ten':'2択ラッシュ','zero-dive':'深海ゼロダイブ','dobon-quiz':'ドボンクイズ','darts':'FLIGHTLINE DARTS','billiards':'BILLIARDS CLUB','bowling':'ポケット・ボウリング','crystal-pop':'クリスタル・ポップ','homerun-impact':'ホームラン・インパクト','gunman':'早撃ちガンマン','kyudo':'弓道 — 一射の間','sector-01':'隔離区画01','sector-02':'隔離区画02'};
  const urls={'choice-ten':'/choice-ten/play.html','homerun-impact':'/homerun-impact.html','gunman':'/gunman.html','kyudo':'/kyudo.html'};
  const clean=v=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,200);
  function remove(anchor){anchor?.parentElement?.querySelector(':scope > .asobi-share-result')?.remove()}
  function imageFor(title,lines){
    const c=document.createElement('canvas');c.width=1080;c.height=720;const x=c.getContext('2d');if(!x)return Promise.reject(Error('canvas'));
    x.fillStyle='#101e35';x.fillRect(0,0,1080,720);x.fillStyle='#ffc955';x.fillRect(0,0,1080,20);x.font='bold 42px system-ui,sans-serif';x.fillText('asobiroom',64,88);
    x.fillStyle='#fff';x.font='bold 60px system-ui,sans-serif';x.fillText(title,64,190,952);
    x.font='bold 58px system-ui,sans-serif';lines.slice(0,4).forEach((line,i)=>{x.fillStyle=i===0?'#ffc955':'#e5edf8';x.fillText(line,64,310+84*i,952)});
    x.font='32px system-ui,sans-serif';x.fillStyle='#a7b9ce';x.fillText('asobiroom.net  /  PLAY SOMETHING GOOD.',64,660,952);
    return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('image')),'image/png'));
  }
  function mount(anchor,id,values){
    if(!anchor||!anchor.parentElement||!names[id])return;
    remove(anchor);const title=names[id],lines=(Array.isArray(values)?values:[values]).map(clean).filter(Boolean).slice(0,4);
    const url='https://asobiroom.net'+(urls[id]||'/'+id+'/'),text=[title,...lines,'#asobiroom'].join('\n');
    const wrap=document.createElement('div');wrap.className='asobi-share-result';wrap.style.cssText='display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:12px 0';
    const status=document.createElement('span');status.setAttribute('role','status');status.style.cssText='flex-basis:100%;font:12px system-ui;text-align:center';
    const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:44px;padding:8px 12px;border:1px solid #9aaac0;border-radius:10px;background:#152b46;color:#fff;font:600 13px system-ui;cursor:pointer';b.onclick=async()=>{try{await fn()}catch(e){if(e.name!=='AbortError')status.textContent='共有できませんでした。画像保存または文章コピーをお試しください。'}};wrap.append(b);return b};
    const copyText=async()=>{if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text+'\n'+url);status.textContent='結果をコピーしました';return;}catch{}}window.prompt('結果をコピー',text+'\n'+url);};
    button('結果を共有',async()=>{if(navigator.share){await navigator.share({title,text,url});status.textContent=''}else await copyText();});
    button('文章をコピー',copyText);
    button('結果画像を保存',async()=>{const blob=await imageFor(title,lines),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='asobiroom-'+id+'-result.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);status.textContent='画像を作成しました'});
    wrap.append(status);anchor.after(wrap);
  }
  window.asobiShare={mount,remove};
})();