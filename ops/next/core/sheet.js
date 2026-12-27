let opened;
export function el(tag, text, parent, cls='') {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  parent?.append(node);
  return node;
}
export function button(parent, text, handler, cls='') {
  const node = el('button', text, parent, cls);
  node.type = 'button';
  node.onclick = handler;
  return node;
}
// Keep the game stylesheet, keyboard controls, and the browser's dialog
// focus stack separate. Game names, URLs and server values are text only.
export function panel(title, caption) {
  opened?.close();
  const host = el('div', null, document.body);
  host.setAttribute('data-next-modal','');
  const root = host.attachShadow({mode:'open'});
  const style = el('link',null,root);
  style.rel = 'stylesheet';
  style.href = new URL('sheet.css',import.meta.url);
  const dlg = opened = el('dialog',null,root);
  dlg.setAttribute('aria-labelledby','title');
  for (const name of ['keydown','keyup','pointerdown','pointerup','click']) host.addEventListener(name,e=>e.stopPropagation());
  const head = el('header', null, dlg);
  const close = button(head,'閉じる',()=>dlg.close(),'close');
  el('small',caption || 'ASOBIROOM  /  DEV',head);
  el('h2',title,head).id = 'title';
  const body = el('section',null,dlg);
  const log = el('p','',dlg,'log');
  log.setAttribute('role','status');
  const done = () => {
    if (opened === dlg) opened = null;
    host.remove();
  };
  dlg.addEventListener('close',done,{once:true});
  const open = () => { if (opened === dlg && !dlg.open) dlg.showModal(); };
  style.onload=open;
  style.onerror=open;
  setTimeout(open,750);
  return {body, dlg, log, close};
}
export function invite(body, log, url, text) {
  const link = el('input',null,body);
  link.value = url;
  link.readOnly = true;
  link.setAttribute('aria-label','招待URL');
  link.addEventListener('focus',()=>link.select());
  const actions = el('div',null,body,'row');
  button(actions,'URLをコピー', async () => {
    try {
      await navigator.clipboard.writeText(url);
      log.textContent = 'コピーしました';
    } catch {
      link.focus();
      link.select();
      log.textContent = '選択したURLをコピーしてください。';
    }
  },'primary');
  if (navigator.share) button(actions,'共有する',async () => {
    try { await navigator.share({text,url}); }
    catch (e) { if (e.name !== 'AbortError') log.textContent = 'URLをコピーして共有してください。'; }
  });
}
export function share(data, api) {
  const url = api.challengeURL(data);
  const {body,log} = panel(data.label || '挑戦状','CHALLENGE  /  挑戦状');
  if (!url) {
    el('p','この結果は条件を再現できないため、挑戦状を作れません。',body);
    return;
  }
  const target = data.score.toLocaleString('ja') + (data.unit || 'pt');
  el('strong',target,body,'score');
  el('p','目標は' + target + (data.better === 'low' ? '以下。' : '以上。') +
    '同じ条件で遊べるリンクです。受け取った人もDEVログインが必要です。',body);
  invite(body, log, url, (data.label || '挑戦状') + 'で' + target + 'に挑戦！');
  el('small','リンクはゲーム条件と自己申告の目標を含みます。氏名やアカウント情報は送りません。',body);
}
export async function room(options, api) {
  return (await import('./room.js')).open(options, api);
}
export async function league(options, api) {
  return (await import('./league.js')).open(options, api);
}
export async function highlight(options, api) {
  return (await import('./film.js')).open(options, api);
}
