import { paintQR } from './qr.mjs';

const formats = {
  square: [1080,1080,'正方形'],
  portrait: [1080,1920,'縦長'],
  landscape: [1200,630,'横長']
};

function load(path) {
  return new Promise((resolve,reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = path;
  });
}

function image(result, assets, format, names, url, dev) {
  const canvas = document.createElement('canvas');
  const [w,h] = formats[format];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  const wide = w > h, tall = w < h;
  const gold = '#ffd15d', ice = '#c1d8f3';
  const edge = wide ? 44 : 64;
  const inside = w - edge*2;
  const { table, races, players } = result;
  const [logo, ...tiles] = assets;
  function rect(color,x,y,width,height) {
    c.fillStyle = color;
    c.fillRect(x,y,width,height);
  }
  function text(value,x,y,max,size,color = 'white',align = 'left',face = '800') {
    c.font = face + ' ' + size + 'px system-ui, sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(value,x,y,max);
  }
  rect('#0c1e35',0,0,w,h);
  rect(gold,0,0,w,12);
  c.save();
  c.translate(w-300,12);
  c.transform(1,0,-.3,1,0,0);
  for (let row = 0;row < 5;row++) for (let col=0;col<10;col++) {
    if ((row + col) % 2===0) rect('#193752',col*42,row*42,42,42);
  }
  c.restore();
  const top = wide ? 48 : tall ? 114 : 60;
  const icon = wide ? 42 : 52;
  c.drawImage(logo, edge,top,icon,icon);
  text('asobiroom',edge+icon+12,top+icon/2,300,icon*.8);
  text('FINAL',w-edge,top+icon/2,180,wide?28:36,gold,'right','italic 900');
  text('ASOBI GRAND PRIX',edge,top+(wide ? 102 : tall ? 160 : 130),inside,wide?70:98,gold,'left','italic 1000');
  const count = races.filter(r=>!r.sprint).length;
  const subtitle = players.length + '人　/　' + (players.length===table.length ? '個人戦' : 'チーム戦') +
    '　/　' + count + '種目' + (races.at(-1).sprint ? ' ＋ 決着戦' : '');
  text(subtitle,edge,top+(wide?170:tall?272:219),inside,wide?27:35,ice);
  // Use the same gameplay captures as the shelf. Repeated events appear
  // once here and are counted in the race total above.
  const cols = wide || tall ? tiles.length>4 ? 3 : 2 : tiles.length;
  const rows = Math.ceil(tiles.length/cols);
  const photoWidth = wide ? 385 : tall ? inside : Math.min(inside,cols*306);
  const gap = tall ? 16 : 10;
  const tw = (photoWidth-gap*(cols-1))/cols;
  const th = tw*9/16;
  const ty = wide ? 236+(2-rows)*(th+gap)/2 : tall ? 455+(2-rows)*(th+gap)/2 : 314;
  const tx = wide ? w-edge-photoWidth-40 : (w-photoWidth)/2;
  tiles.forEach((tile,i) => {
    const last = Math.floor(i/cols)===rows-1;
    const center = last ? (cols*rows-tiles.length)*(tw+gap)/2 : 0;
    const x = tx + (i%cols)*(tw+gap) + center;
    c.drawImage(tile,x,ty+Math.floor(i/cols)*(th+gap),tw,th);
  });

  const rowH = wide ? 78 : tall ? 118 : 85;
  const tableW = wide ? 616 : inside;
  const tableY = wide ? 250 : tall ? 1060 : Math.max(517,ty+th+24);
  const podiumY = tableY + (4-table.length)*rowH/2;
  table.forEach((entry,index) => {
    const first = entry.rank===1;
    const y = podiumY + index*rowH;
    const mid = y + (rowH-7)/2;
    const color = first ? gold : ice;
    const label = entry.rank===null ? '棄権' : entry.rank + '位';
    const name = names || players.length !== table.length ? entry.name : 'P' + (entry.i+1);
    rect(first ? '#213e56' : '#162f4b',edge,y,tableW,rowH-7);
    rect(first ? gold : '#53789d',edge,y,7,rowH-7);
    text(label,edge+23,mid,wide?72:103,wide?27:tall?45:34,color);
    const nameX=edge+(wide?108:155),nameWidth=tableW-(wide?288:374);
    const tiebreak=Number.isInteger(entry.sprint);
    text(name,nameX,mid-(tiebreak?rowH*.16:0),nameWidth,tiebreak?(wide?25:tall?39:30):(wide?31:tall?52:39));
    if(tiebreak)text('決着戦 '+entry.sprint+' pt',nameX,mid+rowH*.2,nameWidth,wide?19:tall?30:22,ice);
    text(entry.total+' pt',edge+tableW-22,mid,wide?152:210,wide?34:tall?49:39,color,'right');
  });
  const scale = wide ? 3 : tall ? 6 : 4;
  const side = scale*41;
  const qx = w-edge-side, qy = h-side-(wide?25:tall?80:34);
  paintQR(c,url,qx,qy,scale);
  const caption = dev ? 'DEV ・ ログインが必要です' : '1台で遊べるパーティー大会';
  text(caption,wide ? qx-16 : edge,wide ? qy+side*.7 : qy+side*.6,
    wide?336:inside-side-16,wide?23:tall?38:29,ice,wide?'right':'left');
  return new Promise((resolve,reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG作成失敗')), 'image/png');
  });
}

// Same privacy contract as asobi-share.js. Generate locally, request the
// native share sheet only on a direct click, leave a download fallback.
export function mountPictures(host, result, photos) {
  const dev = !['asobiroom.net','www.asobiroom.net'].includes(location.hostname);
  // Never include query strings, room identifiers or fragments in the QR.
  const url = new URL('./',location.href).href;
  const panel = document.createElement('details');
  panel.className = 'gp-picture';
  panel.innerHTML = `
    <summary>結果画像を保存・共有</summary>
    <p>大会の総合順位と得点を画像にします。名前は初期状態では表示しません。</p>
    <label>画像サイズ<select></select></label>
    <label class="tick"><input type="checkbox">参加者の名前を表示する</label>
    <small class="destination"></small>
    <img alt="大会の結果画像プレビュー" hidden>
    <div class="row">
      <a class="primary save" hidden>画像を保存</a>
      <button type="button" class="send" hidden>画像を共有</button>
      <button type="button" class="copy">URLをコピー</button>
    </div>
    <p role="status"></p>`;
  host.append(panel);
  const get = selector => panel.querySelector(selector);
  const preview = get('img'), save = get('.save'), send = get('.send');
  const select = get('select'), check = get('input'), status = get('[role=status]');
  if (result.table.length !== result.players.length) check.parentElement.hidden = true;
  for (const [key,[w,h,label]] of Object.entries(formats)) select.add(new Option(label+' ・ '+w+' × '+h,key));
  get('.destination').textContent = dev
    ? 'QRコードとURLは認証が必要なDEV版の大会設定を開きます。'
    : 'QRコードとURLは大会設定を開きます。結果は送信されません。';
  let token = 0, imgUrl, sources, downloadable;
  const tiles = [...new Set(result.races.map(r => r.id))];
  let live = tiles.some(id=>photos?.has(id));
  if(live){
    const shot=document.createElement('button');
    shot.type='button';shot.className='live-picture';
    const text=()=>{
      shot.textContent=live?'この端末の試合場面を使用中':'全てカバー画像を使用中';
      shot.setAttribute('aria-pressed',live);
    };
    shot.onclick=()=>{live=!live;text();refresh();};
    text();
    const hint=document.createElement('small');
    hint.textContent='弓道・ボウリング・ビリヤードの画像を、カバーとこのタブで撮った好記録の1枚で切り替えられます。';
    get('.destination').before(shot,hint);
  }
  function clear() {
    token++;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    imgUrl = downloadable = null;
    save.hidden = send.hidden = preview.hidden = true;
    preview.removeAttribute('src');
    save.removeAttribute('href');
  }
  async function refresh() {
    clear();
    if (!panel.open || !panel.isConnected) return;
    const current = token;
    status.textContent = '画像を準備しています…';
    try {
      sources ??= Promise.all([load('../icon-192.png'),...tiles.map(id=>load('../thumbs/'+id+'-tile.webp'))]);
      const assets = await sources;
      if (token !== current || !panel.isConnected) return;
      const pictures=live?[assets[0],...tiles.map((id,i)=>photos?.get(id)?.canvas||assets[i+1])]:assets;
      const blob = await image(result,pictures,select.value,check.checked,url,dev);
      if (token !== current || !panel.isConnected) return;
      imgUrl = URL.createObjectURL(blob);
      preview.src = save.href = imgUrl;
      save.download = 'asobiroom-grand-prix-' + select.value + '.png';
      save.hidden = preview.hidden = false;
      if (navigator.share && navigator.canShare && typeof File !== 'undefined') {
        downloadable = new File([blob],save.download,{type:'image/png'});
        send.hidden = !navigator.canShare({files:[downloadable]});
      }
      status.textContent = '保存できない場合はプレビューを長押ししてください。';
    } catch {
      sources = null;
      status.textContent = '画像を作成できません。通信状態を確認して開き直してください。';
    }
  }
  send.onclick = async () => {
    if (!downloadable) return;
    try { await navigator.share({files:[downloadable],title:'ASOBI GRAND PRIX'}); }
    catch (e) { if (e.name !== 'AbortError') status.textContent = '画像を保存してから共有してください。'; }
  };
  get('.copy').onclick = async () => {
    try { await navigator.clipboard.writeText(url); status.textContent = '大会のURLをコピーしました。'; }
    catch { status.textContent = url; }
  };
  check.onchange = select.onchange = panel.ontoggle = refresh;
  return clear;
}
