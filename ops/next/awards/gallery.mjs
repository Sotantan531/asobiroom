// Keep the selected appearance next to its controls on short screens.
// Source joins are guarded by pack.mjs before the DEV client is generated.
export function gallery(source,change) {
  const choices=`
      <div class="journey-actions journey-filters">
        <select id="wardrobePart" aria-label="装備の種類"><option value="">すべての装備</option></select>
        <select id="wardrobeState" aria-label="装備の獲得状態">
          <option value="">獲得状況</option><option value="earned">獲得済み</option>
          <option value="locked">未獲得</option><option value="worn">装備中</option>
        </select>
      </div>
      <p id="wardrobeCount" aria-live="polite"></p>
      <div id="journeyItems"></div>`;
  const sample=`        box.dataset.part=slot;
        box.dataset.item=id;
        box.dataset.worn=String(equipped);
        box.dataset.earned=String(badge.earned);
        const example=node('div','journey-sample');
        const shown=preview===id;
        example.setAttribute('aria-hidden','true');
        if(shown){
          // The same renderer as the nameplate. Never copy IDs or listeners.
          const copy=display.cloneNode(true);
          copy.removeAttribute('id');
          copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
          example.classList.add('fitted');
          example.append(copy);
        }else{
          const medal=node('span','arcade-avatar',me.avatar);
          medal.dataset.frame=me.frame;
          const picture=iconArt[slot==='icon'?id:worn.icon];
          if(picture)medal.innerHTML='<svg viewBox="0 0 64 64" focusable="false">'+picture+'</svg>';
          example.dataset[slot+'Reward']=id;
          if(slot==='title'||slot==='color') {
            const tag=node('span','arcade-identity-meta');
            tag.append(node('strong','',slot==='title'?name:me.name));
            example.append(tag);
          }else example.append(medal);
        }
        box.append(example);`;
  return change(source,[
    ['<div id="journeyItems"></div>',choices],
    ['    const rewards=',`    const part=$('#wardrobePart'),statusFilter=$('#wardrobeState');
    selectors.push('#wardrobePart','#wardrobeState','#awardQuality');
    for(const [key,text] of Object.entries(slots)){
      const option=node('option','',text);
      option.value=key; part.append(option);
    }
    const rewards=`],
    ['        const box=node(\'div\',\'journey-item\');',`        if(part.value&&slot!==part.value)continue;
        if(statusFilter.value==='worn'&&!equipped)continue;
        if(statusFilter.value==='locked'&&badge.earned)continue;
        if(statusFilter.value==='earned'&&!badge.earned)continue;
        const box=node('div','journey-item');
${sample}`],
    ['          preview=id; wardrobe(me,badges);',`          preview=preview===id?null:id; wardrobe(me,badges);`],
    ["          display.scrollIntoView({block:'nearest'});",
      "          rewards.querySelector('[data-item=\"'+id+'\"]')?.scrollIntoView({block:'nearest'});"],
    ["        action('preview','試着',","        action('preview',shown?'試着を終了':'試着',"],
    ["        box.append(buttons);",`        box.append(buttons);
        if(!badge.earned&&badge.game&&!badge.hidden){
          const play=node('a','journey-play','挑戦する　→');
          play.href=gameIcons[badge.game].href;
          play.setAttribute('aria-label',gameIcons[badge.game].name+'で'+name+'に挑戦');
          box.append(play);
        }`],
    ["      rewards.replaceChildren(...(rows.length?rows:[node('p','arcade-small','お気に入りに登録された装飾はありません。')]));",
      `      $('#wardrobeCount').textContent=rows.length?rows.length+' 件を表示':'この条件に合う装備はありません。';
      rewards.replaceChildren(...rows);`],
    ['<select id="journeyGame"',`<select id="awardQuality" aria-label="レアリティ">
        <option value="">レアリティ</option><option>ブロンズ</option><option>シルバー</option><option>ゴールド</option>
        <option>プラチナ</option><option>レジェンド</option><option>シークレット</option></select><select id="journeyGame"`],
    ['      return badges.filter(b=>',`      const quality=$('#awardQuality').value;
      return badges.filter(b=>(!quality||quality===b.rarity) && `],
    ['        if(game) icon.textContent=game.icon;',`        icon.replaceChildren();
        const stamp=node('span','badge-stamp',badge.hidden?'?':badge.earned?'✓':'');
        icon.append(stamp);
        if(!badge.hidden&&!badge.earned){
          const bar=node('progress','badge-progress');
          bar.max=badge.target;bar.value=badge.current;
          bar.setAttribute('aria-label',badge.title);
          copy.append(bar);
        }`],
  ]);
}
