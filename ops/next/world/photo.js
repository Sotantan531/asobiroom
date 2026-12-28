// Local postcard. Use the 3D scene only, omitting all profile DOM and links.
export function portrait(canvas,name,day,container,dialog,draw){
  const out=document.createElement('canvas'),w=1080;
  out.width=w;out.height=1192;
  out.setAttribute('aria-label','遊園地の景色を収めた絵はがき');
  const ctx=out.getContext('2d',{alpha:false});
  ctx.fillStyle='#fffaf0';
  ctx.fillRect(0,0,w,out.height);
  const scale=Math.min(1012/canvas.width,931/canvas.height);
  const height=scale*canvas.height,width=scale*canvas.width,y=35;
  out.height=Math.ceil(height+218);
  ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,w,out.height);
  draw();
  ctx.drawImage(canvas,(w-width)/2,y,width,height);
  ctx.fillStyle='#182c4c';
  ctx.font='900 51px system-ui';ctx.fillText(name,46,height+117,687);
  ctx.fillStyle='#2c60c2';
  ctx.font='italic 900 32px system-ui';ctx.fillText('ASOBI WORLD',46,height+171);
  ctx.textAlign='right';ctx.fillStyle='#4c657f';
  ctx.font='bold 29px system-ui';ctx.fillText(day.replaceAll('-',' / '),w-48,height+120);
  ctx.font='bold 28px system-ui';ctx.fillText('asobiroom',w-48,height+167);
  const label=document.createElement('p');
  label.textContent='画像を準備中です…';
  container.replaceChildren(out,label);
  dialog.showModal();
  out.toBlob(blob=>{
    if(!blob||!dialog.open||!container.contains(out)){label.textContent='端末の画面保存をお使いください。';return;}
    const url=URL.createObjectURL(blob);
    const save=document.createElement('a');
    save.className='primary';save.href=url;
    save.download='asobi-world-'+day+'.png';
    save.textContent='画像を保存';
    label.replaceWith(save);
    dialog.addEventListener('close',()=>{
      URL.revokeObjectURL(url);
      out.width=1;out.height=1;
      container.replaceChildren();
    },{once:true});
    if(!navigator.canShare||!navigator.share||!globalThis.File)return;
    const data={files:[new File([blob],save.download,{type:'image/png'})]};
    if(!navigator.canShare(data))return;
    const share=document.createElement('button');
    share.textContent='絵はがきを共有';
    share.addEventListener('click',async()=>{
      try{await navigator.share(data);}
      catch(e){if(e.name!=='AbortError')share.textContent='共有できません。画像を保存できます';}
    });
    container.append(share);
  },'image/png');
}
