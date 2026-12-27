/* Only the result fields supplied by the game and its public URL leave this
 * component. The image editor and QR encoder load on explicit demand. */
(() => {
  'use strict';
  const names = {
    'choice-ten':'2択ラッシュ','zero-dive':'深海ゼロダイブ','dobon-quiz':'ドボンクイズ',
    darts:'FLIGHTLINE DARTS',billiards:'BILLIARDS CLUB',bowling:'ポケット・ボウリング',
    'crystal-pop':'クリスタル・ポップ','homerun-impact':'ホームラン・インパクト',
    gunman:'早撃ちガンマン',kyudo:'弓道 — 一射の間','sector-01':'隔離区画01','sector-02':'隔離区画02',
    shogi:'3D将棋',reversi:'3Dリバーシ','gravity-crash':'GRAVITY CRASH',
    'hanger-toss':'HANGER TOSS','otoshidama-gacha':'お年玉ガチャ','new-year-jump':'年越しジャンプ 2027',
  };
  const urls = {'choice-ten':'/choice-ten/','homerun-impact':'/homerun-impact.html',gunman:'/gunman.html',kyudo:'/kyudo.html'};
  const clean = v => String(v ?? '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,200);
  let editor;
  // The editor lives in a shadow root. Block the common P shortcut
  // while it is open so a second modal cannot grab focus behind it.
  window.addEventListener('keydown',event => {
    if (editor && event.code === 'KeyP') event.stopImmediatePropagation();
  },true);
  function remove(anchor) {
    const old = anchor?.parentElement?.querySelector(':scope > .asobi-share-result');
    if (old && editor?.owner === old) editor.close();
    old?.remove();
  }
  function mount(anchor,id,values,options = {}) {
    if (!anchor?.parentElement || !Object.hasOwn(names,id)) return;
    remove(anchor);
    const title = names[id];
    const lines = (Array.isArray(values) ? values : [values]).map(clean).filter(Boolean).slice(0,4);
    const url = 'https://asobiroom.net' + (urls[id] || '/' + id + '/');
    const text = [title,...lines,'#asobiroom'].join('\n');
    const wrap = document.createElement('div');
    wrap.className = 'asobi-share-result';
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0;grid-column:1/-1';
    const status = document.createElement('span');
    status.setAttribute('role','status');
    status.style.cssText = 'flex-basis:100%;font:12px system-ui;text-align:center';
    status.hidden = true;
    function button(label,fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'display:inline-block;min-height:44px;min-width:0;width:auto;height:auto;padding:7px 10px;border:1px solid #9aaac0;border-radius:10px;background:#152b46;color:#fff;font:600 13px system-ui;cursor:pointer';
      b.onclick = async () => {
        status.hidden = true;
        try { await fn(); }
        catch (e) {
          if (e.name !== 'AbortError') {
            status.hidden = false;
            status.textContent = '共有できませんでした。通信を確認するか、別の方法をお試しください。';
          }
        }
      };
      wrap.append(b);
      return b;
    }
    if (!options.imageOnly) button('結果を共有',async () => {
      if (navigator.share) return navigator.share({title,text,url});
      if (navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(text+'\n'+url);
          status.hidden = false;
          status.textContent = '結果をコピーしました';
          return;
        } catch {}
      }
      window.prompt('結果をコピー',text+'\n'+url);
    });
    const open = button('結果画像を保存',async () => {
      const { showPicture } = await import('./asobi-result.mjs?v=poster1');
      if (!wrap.isConnected || !wrap.getClientRects().length || editor?.owner === wrap) return;
      editor?.close();
      editor = showPicture({owner:wrap,id,title,lines,url,best:clean(options.best)},() => {
        editor = undefined;
      });
    });
    open.setAttribute('aria-haspopup','dialog');
    wrap.append(status);
    anchor.after(wrap);
  }
  window.asobiShare = { mount,remove };
})();
