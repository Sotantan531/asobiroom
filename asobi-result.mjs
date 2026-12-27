// Render only game-owned imagery. Never rasterise the page, player labels,
// chat, other profile fields, room links, URL queries or invitation codes.
import {paintQR} from './grand-prix/qr.mjs';

const formats = {
  square: [1080,1080,'正方形'],
  tall: [1080,1920,'縦長'],
  wide: [1200,630,'横長'],
};
const colors = {
  'choice-ten':'#7ce5cf','zero-dive':'#62e8fc','dobon-quiz':'#9aefc2',darts:'#ff957a',
  billiards:'#4ee2ba',bowling:'#ffbf64','crystal-pop':'#cba4ff','homerun-impact':'#99e976',
  gunman:'#ffc477',kyudo:'#fbc572','sector-01':'#96d8b1','sector-02':'#d0acf7',
  shogi:'#eabf84',reversi:'#c8e090','gravity-crash':'#74cdff','hanger-toss':'#ffc391',
  'otoshidama-gacha':'#ffe17b','new-year-jump':'#ef9ea6',
};
const photos = new Set(['bowling','billiards','crystal-pop','homerun-impact','kyudo','sector-02','zero-dive']);
function load(path) {
  const img = new Image();
  img.src = new URL(path, import.meta.url);
  return img.decode().then(() => img);
}
function scene(id) {
  // These 2D canvases contain only in-game artwork. WebGL render buffers
  // can be discarded at presentation, so use the existing gameplay stills.
  const selector = {'crystal-pop':'#board','zero-dive':'#sea',gunman:'#world'}[id];
  const source = selector && document.querySelector(selector);
  if (source instanceof HTMLCanvasElement && source.width && source.height) {
    try {
      const still = document.createElement('canvas');
      const ratio = Math.min(1,1360/Math.max(source.width,source.height));
      still.width = source.width*ratio;
      still.height = source.height*ratio;
      const ctx = still.getContext('2d');
      ctx.drawImage(source,0,0,still.width,still.height);
      const sample = ctx.getImageData(still.width/2-12,still.height/2-12,24,24).data;
      if (sample.some((v,i) => i%4 !== 3 && v > 16)) return still;
    } catch {}
  }
  return load(photos.has(id) ? './assets/home/play/'+id+'.webp' : './thumbs/'+id+'-tile.webp');
}
function profile(id) {
  const player = window.asobiPlayer, ledger = window.asobiProgress;
  const data = player?.get?.();
  if (!data || data.loggedOut) return {};
  const journey = data.journey;
  const name = player.isPublicNameAllowed?.(data.name) ? data.name : '';
  if (!journey || !ledger) return {name};
  const item = ledger.items.find(x => x.slot==='title' && x.id===journey.outfit.title);
  const title = item && Object.hasOwn(journey.earned,item.award) ? item.name : '';
  const best = ledger.bestLabel(journey,id==='sector-01' ? 'sector-09' : id);
  return {name,title,best};
}

function render(game,format,[photo,logo],extra) {
  const canvas = document.createElement('canvas');
  const [w,h] = formats[format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const accent = colors[game.id], ink = '#0b182c', light = '#c5d9ed';
  const wide = w>h, tall = h>w;
  const edge = wide?42:60;
  const inside = w-2*edge;
  function rect(color,x,y,width,height) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,width,height);
  }
  function text(value,x,y,size,max,color='#fff',weight=800) {
    ctx.font=weight+' '+size+'px system-ui,sans-serif';
    ctx.textBaseline='middle';
    ctx.fillStyle=color;
    ctx.fillText(value,x,y,max);
  }
  rect(ink,0,0,w,h);
  rect(accent,0,0,w,12);
  const header=tall?112:wide?51:66;
  ctx.drawImage(logo,edge,header-24,48,48);
  text('asobiroom',edge+60,header,36,260);
  text('PLAY RESULT',w-edge-192,header,25,192,accent);
  text(game.title,edge,header+(tall?130:83),tall?88:wide?54:62,inside);
  const x=wide?618:edge, y=wide?191:tall?355:223;
  const pw=wide?w-edge-x:inside, ph=wide?267:tall?720:389;
  ctx.save();
  ctx.beginPath();
  if(ctx.roundRect) ctx.roundRect(x,y,pw,ph,24);
  else ctx.rect(x,y,pw,ph);
  ctx.clip();
  rect('#142946',x,y,pw,ph);
  const scale=Math.min(pw/photo.width,ph/photo.height);
  if(Math.abs(scale*photo.width-pw)>1 || Math.abs(scale*photo.height-ph)>1) {
    const bleed=Math.max(pw/photo.width,ph/photo.height)*1.1;
    ctx.globalAlpha=.3;
    ctx.drawImage(photo,x+(pw-bleed*photo.width)/2,y+(ph-bleed*photo.height)/2,photo.width*bleed,photo.height*bleed);
    ctx.globalAlpha=1;
    rect(ink,x+(pw-photo.width*scale)/2-8,y+(ph-photo.height*scale)/2-8,photo.width*scale+16,photo.height*scale+16);
  }
  ctx.drawImage(photo,x+(pw-photo.width*scale)/2,y+(ph-photo.height*scale)/2,photo.width*scale,photo.height*scale);
  ctx.restore();

  const step=wide?3:tall?6:4, qr=step*41;
  const bottom=h-(tall?90:wide?30:42);
  const qx=w-edge-qr, qy=bottom-qr;
  const resultY=wide?226:tall?1190:680;
  const max=wide?535:inside;
  const [score,...rest]=game.lines;
  text(score,edge,resultY,tall?115:wide?66:80,max,accent,900);
  rest.forEach((line,i) => text(line,edge,resultY+(tall?125:wide?79:75)+i*(tall?84:wide?54:49),tall?57:wide?34:38,max,light,650));
  paintQR(ctx,game.url,qx,qy,step);
  const footer=wide?441:qy;
  const footerWidth=wide?875:inside-qr-30;
  if (extra.best) text('自己ベスト  ·  '+extra.best,edge,footer+(tall?13:wide?22:15),tall?40:wide?26:31,wide?535:footerWidth,light);
  const signature=[extra.title,extra.name].filter(Boolean).join('  /  ');
  if(signature) text(signature,edge,bottom-(tall?136:wide?84:91),tall?45:wide?31:35,footerWidth);
  rect(accent,edge,bottom-(tall?85:54),footerWidth,3);
  text('asobiroom.net',edge,bottom-(tall?31:17),tall?38:27,330,accent);
  text('QRから遊ぶ',edge+footerWidth-(tall?198:160),bottom-(tall?31:17),tall?31:24,tall?198:160,light);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG')),'image/png'));
}

export function showPicture(game,onClose) {
  const host=document.createElement('div');
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`
    <style>
      dialog {box-sizing:border-box;color-scheme:light;background:#fff;color:#10243e;padding:17px;border:0;border-radius:18px;
        width:min(440px,96vw);max-height:92vh;max-height:92dvh;overscroll-behavior:contain;font:15px/1.55 system-ui,sans-serif}
      dialog::backdrop {background:#031227bd}
      h2 {font-size:19px;margin:0} p {margin:7px 0;font-size:13px;color:#405575}
      header,.row {display:flex;flex-wrap:wrap;align-items:center;gap:8px}
      header {justify-content:space-between}
      button,a,select {box-sizing:border-box;display:inline-grid;place-items:center;min-height:44px;
        text-decoration:none;font:700 14px system-ui;background:#eaf1fa;color:#173156;padding:9px 11px;
        border-radius:11px;border:none;cursor:pointer}
      button:focus-visible,a:focus-visible,select:focus-visible {outline:3px solid #246dca;outline-offset:1px}
      select {width:100%;padding-inline:12px}
      label {display:flex;align-items:center;min-height:38px;gap:7px;font-size:14px}
      input {width:18px;height:18px;margin:0}
      .row>* {flex:auto} a {background:#103f87;color:white}
      img {display:block;object-fit:contain;max-width:100%;max-height:41vh;max-height:41dvh;margin:12px auto;border-radius:7px}
      [hidden] {display:none}
      [role=status]:empty {display:none}
      @media (max-height:700px) {
        dialog {padding:12px}
        header button {min-height:39px}
        img {margin-block:7px;max-height:28vh;max-height:28dvh}
        label {min-height:34px}
        .row {gap:5px}
        .row>* {padding-inline:8px;font-size:13px}
      }
    </style>
    <dialog aria-labelledby="result-heading">
      <header><h2 id="result-heading">結果画像を作る</h2><button type="button" id="close">閉じる</button></header>
      <p>QRコードとURLはゲームを開きます。結果画像はこの端末で作成します。</p>
      <select aria-label="画像サイズ"></select>
      <img alt="結果画像のプレビュー" hidden>
      <label hidden><input type="checkbox" id="name">ニックネームを表示</label>
      <label hidden><input type="checkbox" id="best" checked>自己ベストを表示</label>
      <label hidden><input type="checkbox" id="title" checked>装備中の称号を表示</label>
      <div class="row">
        <a hidden>画像を保存</a>
        <button id="share" type="button" hidden>画像を共有</button>
        <button id="copy" type="button">URLをコピー</button>
      </div>
      <p role="status"></p>
    </dialog>`;
  const get=s=>shadow.querySelector(s);
  const dialog=get('dialog'), preview=get('img'), save=get('a'), share=get('#share');
  const select=get('select'), status=get('[role=status]');
  for(const [key,[w,h,label]] of Object.entries(formats)) select.add(new Option(label+'　'+w+' × '+h,key));
  const fields=profile(game.id);
  if(game.best) fields.best=game.best;
  const inputs=[...shadow.querySelectorAll('input')];
  for(const el of inputs) el.parentElement.hidden=!fields[el.id];
  let version=0, blobURL, file, closed=false;
  function clear() {
    ++version;
    save.hidden=share.hidden=preview.hidden=true;
    preview.removeAttribute('src');
    save.removeAttribute('href');
    if(blobURL) URL.revokeObjectURL(blobURL);
    blobURL=file=null;
  }
  function close() {
    if(closed) return;
    closed=true;
    clear();
    if(dialog.open) dialog.close();
    host.remove();
    window.removeEventListener('pagehide',close);
    window.removeEventListener('asobi:session-restored',close);
    onClose();
  }
  const sources=Promise.all([scene(game.id),load('./icon-192.png')]);
  async function refresh() {
    clear();
    const token=version;
    const fmt=select.value;
    status.textContent='画像を作成中…';
    try {
      const extra={};
      for(const el of inputs) if(el.checked) extra[el.id]=fields[el.id];
      const loaded=await sources;
      if(token!==version) return;
      const blob=await render(game,fmt,loaded,extra);
      if(token!==version) return;
      blobURL=URL.createObjectURL(blob);
      preview.src=save.href=blobURL;
      save.download='asobiroom-'+game.id+'-'+fmt+'.png';
      preview.hidden=save.hidden=false;
      status.textContent='';
      if(navigator.share && navigator.canShare && typeof File==='function') {
        file=new File([blob],save.download,{type:'image/png'});
        share.hidden=!navigator.canShare({files:[file]});
      }
    } catch {
      if(token===version) status.textContent='画像を作成できません。通信を確認して開き直してください。';
    }
  }
  get('#close').onclick=close;
  get('#copy').onclick=async()=>{
    try { await navigator.clipboard.writeText(game.url); status.textContent='ゲームのURLをコピーしました'; }
    catch { window.prompt('ゲームのURLをコピー',game.url); }
  };
  share.onclick=async()=>{
    if (!file) return;
    try { await navigator.share({title:game.title,files:[file]}); }
    catch(e) { if(e.name!=='AbortError') status.textContent='画像を保存し、端末の共有機能をお使いください。'; }
  };
  dialog.onchange=refresh;
  dialog.onclose=close;
  for (const type of ['keydown','keyup','click','pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','wheel']) {
    dialog.addEventListener(type,e=>e.stopPropagation());
  }
  window.addEventListener('pagehide',close);
  window.addEventListener('asobi:session-restored',close);
  document.body.append(host);
  dialog.showModal();
  refresh();
  return {owner:game.owner,close};
}
