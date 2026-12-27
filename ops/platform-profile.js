// Authenticated portal only. The existing tracker owns achievements, profile,
// studio and XP. Persist only the user's choice of local overlays.
(() => {
  'use strict';
  const key='asobiroom.dev.wardrobe.v1';
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined) el.textContent=text;
    if(cls) el.className=cls;
    return el;
  };
  const finite=(n,max)=>Number.isSafeInteger(n) && n>=0 && n<=max?n:null;
  function read(){
    try{
      const s=JSON.parse(localStorage.getItem(key)||'{}');
      return s && typeof s==='object' && !Array.isArray(s)?s:{};
    } catch{return {};}
  }
  function radar(parent,best,games) {
    const points=[null,null,null,null,null,null];
    const labels=['反射神経','正確性','判断力','知識','集中力','戦略性'];
    if(best.bowling!==null && best.hrs!==null)
      points[1]=Math.round(50*(best.bowling/300+best.hrs/10));
    if(best.streak!==null && best.levels>0)
      points[4]=Math.round(50*(Math.min(best.streak,5)/5+best.levels/3));
    const section=node('details',undefined,'dp-analysis');
    const type=points[1]===null && points[4]===null?'未測定':
      (points[1]??-1)>=(points[4]??-1)?'精密操作型':'集中型';
    section.append(node('summary','プレイスタイル　'+type));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 310 246');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',labels.map((l,i)=>l+' '+(points[i]??'未測定')).join('、'));
    const draw=(tag,attrs,s)=>{
      const el=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      if(s!==undefined) el.textContent=s;
      svg.append(el);
    };
    const xy=(i,r)=>[155+r*Math.sin(i*Math.PI/3),121-r*Math.cos(i*Math.PI/3)];
    for(const r of [20,40,60,80]){
      draw('polygon',{points:labels.map((_,i)=>xy(i,r).join(',')).join(' '),fill:'none',stroke:'currentColor',opacity:'.22'});
    }
    labels.forEach((label,i)=>{
      const [x,y]=xy(i,110), [ex,ey]=xy(i,80);
      draw('line',{x1:155,y1:121,x2:ex,y2:ey,stroke:'currentColor',opacity:'.21'});
      const dy=i===3?-11:i===0?4:-3;
      draw('text',{x,y:y+dy},label);
      draw('text',{x,y:y+dy+16,'font-weight':800},points[i]??'未測定');
      if(points[i]===null) return;
      const [cx,cy]=xy(i,points[i]*.8);
      draw('line',{x1:155,y1:121,x2:cx,y2:cy,stroke:'var(--ap-brand)','stroke-width':3});
      draw('circle',{cx,cy,r:5,fill:'var(--ap-brand)',stroke:'currentColor'});
    });
    section.append(svg,node('p','この端末のゲーム内の成績に基づく目安です。身体能力や知能の測定ではありません。','muted'));
    section.append(node('p','正確性はボウリングの自己ベスト（300点）とホームラン最高得点時の本塁打数（10本）。集中力は連続ストライク（5回）と隔離区画02のクリア難度数（3種）。各基準に対する割合を100で頭打ちにして2作品の平均を表示。値がそろわない軸は未測定です。','muted'));
    const chosen=games.find(g=>g.id===(type==='精密操作型'?'kyudo':'crystal-pop'));
    if(type!=='未測定' && chosen){
      const go=node('button','おすすめ　'+chosen.title+' ›','action');
      go.type='button';go.dataset.open=chosen.id;
      section.append(go);
    }
    parent.append(section);
  }
  window.platformProfile=(arc,games)=>{
    const head=document.querySelector('#main .phead');
    if(!head || !arc || !Array.isArray(games))return;
    const pane=head.parentElement;
    if(pane.querySelector('.dp-collection'))return;
    const s=arc.summary(),raw=arc.best()||{};
    const best={bowling:finite(raw.bowling,300),hrs:finite(raw.hrs,10),streak:finite(raw.streak,1e6),levels:finite(raw.levels,3)};
    const grid=node('section',undefined,'dp-collection');
    const achieved=s.total>0?Math.round(100*s.earned/s.total)+'%':'—';
    grid.append(node('p','次のレベルまで '+Math.max(0,s.max-s.xp)+' XP　·　実績解除率 '+achieved,'muted'));
    const slotNames={frame:'フレーム',title:'称号',color:'名前色'};
    const options=[
      ['seed','title','最初の一歩','ブロンズ','実績を1個解除',s.earned,1],
      ['teal','color','翡翠','シルバー','3作品で遊ぶ',s.played,3],
      ['gold','frame','金の星環','ゴールド','レベル5に到達',s.level,5],
      ['explorer','title','ゲーム探検家','ゴールド','5作品で遊ぶ',s.played,5],
      ['night','frame','夜霧','プラチナ','隔離区画02を1難度でクリア',best.levels,1],
      ['fire','frame','炎のレーン','プラチナ','ボウリング自己ベスト200点',best.bowling,200],
      ['power','title','スタンドの主役','ゴールド','ホームラン最高得点時に5本塁打',best.hrs,5],
      ['rainbow','frame','七色の光','レジェンド','レベル10に到達',s.level,10],
    ].map(([id,slot,name,rarity,hint,current,target])=>({id,slot,name,rarity,hint,current,target,earned:current!=null&&current>=target}));
    let outfit=read();
    const heading=head.querySelector('h2'),title=node('small','','dp-title');
    heading.after(title);
    function apply(candidate){
      const slots=Object.fromEntries(options.filter(x=>x.earned&&outfit[x.slot]===x.id).map(x=>[x.slot,x]));
      if(candidate)slots[candidate.slot]=candidate;
      head.dataset.dpFrame=slots.frame?.id||'';
      head.dataset.dpColor=slots.color?.id||'';
      title.textContent=slots.title?.name||'';
    }
    apply();
    const details=node('details'), count=options.filter(x=>x.earned).length;
    const summary=node('summary','実績の装飾　'+count+' / '+options.length);
    const text=node('p','既存のデザインに重ねて試着できます。装備はこの端末のDEV版だけに保存します。','muted');
    text.setAttribute('role','status');
    const list=node('div',undefined,'dp-list');
    const actions=[];
    function sync(){
      for(const {item,button} of actions){
        const equipped=item.earned&&outfit[item.slot]===item.id;
        button.textContent=equipped?'外す':item.earned?'装備':'未獲得';
        button.setAttribute('aria-label',item.name+'を'+button.textContent);
        button.setAttribute('aria-pressed',String(equipped));
      }
    }
    for(const item of options){
      const box=node('div'), copy=node('div');
      const progress=item.current==null?'未記録':Math.min(item.current,item.target)+' / '+item.target;
      copy.append(node('strong',item.name),node('small',slotNames[item.slot]+' · '+item.rarity,'muted'),node('small',item.hint+'　'+progress,'muted'));
      const preview=node('button','試着'),button=node('button');
      preview.type=button.type='button';button.disabled=!item.earned;
      preview.setAttribute('aria-label',item.name+'を試着');
      preview.onclick=()=>{
        apply(item);text.textContent='試着中　'+item.name+'　·　閉じると元に戻ります。';
        pane.scrollIntoView({block:'start'});
      };
      button.onclick=()=>{
        if(!item.earned)return;
        const next={...read()};
        if(next[item.slot]===item.id)delete next[item.slot];
        else next[item.slot]=item.id;
        try{localStorage.setItem(key,JSON.stringify(next));}
        catch{text.textContent='保存できませんでした。ブラウザの設定をご確認ください。';return;}
        outfit=next;apply();sync();
        text.textContent=next[item.slot]===item.id?item.name+'を装備しました。':'装備を外しました。';
      };
      actions.push({item,button});box.append(copy,preview,button);list.append(box);
    }
    sync();
    details.ontoggle=()=>{if(!details.open){apply();text.textContent='装備はこの端末のDEV版だけに保存します。';}};
    details.append(summary,text,list);grid.append(details);
    radar(grid,best,games);
    const links=pane.querySelector('.alist');
    if(links)links.before(grid);else pane.append(grid);
  };
})();
