// This function runs inside a local software Chromium page. Coordinates are
// checked after SVG transforms, independently of the source-level attributes.
({survey:s,level,name})=>{
  const all=(selector,parent=document)=>[...parent.querySelectorAll(selector)];
  const error=[],assert=(condition,message)=>{if(!condition)error.push(message)};
  const near=(a,b)=>Math.abs(a-b)<.021;
  const font=[...document.fonts].find(f=>f.family==='Survey');
  assert(font&&font.status==='loaded','Japanese lettering did not load');
  const root=document.documentElement;
  const width=+root.getAttribute('width'),height=+root.getAttribute('height');
  const boxes=all('text').map(el=>{
    const r=el.getBoundingClientRect(),h=Math.min(r.height,parseFloat(el.getAttribute('font-size'))*1.03);
    return {el,name:el.textContent,x:r.x,y:r.y+(r.height-h)/2,r:r.right,b:r.bottom-(r.height-h)/2};
  }).filter(q=>q.r>q.x);
  for(let i=0;i<boxes.length;i++){
    const a=boxes[i];
    assert(a.x>=36&&a.r<=width-36&&a.y>=31&&a.b<=height-32,'Text outside frame '+a.name);
    for(let j=i+1;j<boxes.length;j++){
      const b=boxes[j];
      const dw=Math.min(a.r,b.r)-Math.max(a.x,b.x),dh=Math.min(a.b,b.b)-Math.max(a.y,b.y);
      assert(dw<2.2||dh<2.2,'Text overlap '+a.name+' / '+b.name+' by '+dw.toFixed(1)+' × '+dh.toFixed(1));
    }
  }
  const {origin:[ox,oy],pixelsPerMetre:ppm}=s.floorPlan;
  const pixel=(el,x=0,y=0)=>new DOMPoint(x,y).matrixTransform(el.getScreenCTM());
  const check=(p,x,z,id)=>assert(near(p.x,ox+x*ppm)&&near(p.y,oy+z*ppm),'Position '+id);
  const lookup=(att,id)=>document.querySelector('[data-'+att+'="'+id+'"]');
  const verifyCount=(att,n)=>assert(all('[data-'+att+']').length===n,att+' count');
  const here=q=>q.level===level;
  if(level!==null) {
    const layer=document.querySelector('.hunters');
    if(layer)layer.removeAttribute('style');
    const items=[...s.sites,...s.starts].filter(here);
    verifyCount('point',items.length);
    const symbols=[];
    for(const p of items){
      const el=lookup('point',p.id);
      assert(el,'Missing '+p.id);
      if(!el)continue;
      const a=pixel(el);
      check(a,p.x,p.z,p.id);
      assert(near(+el.dataset.y,p.y),'Height of '+p.id);
      const icon=el.querySelector('[data-name]>g');
      const poi=pixel(icon),r=p.type==='shard'?17:13;
      symbols.push({x:poi.x,y:poi.y,r,id:p.id});
      if(!near(a.x,poi.x)||!near(a.y,poi.y)){
        const head=el.querySelector('[data-name]>ellipse');
        assert(head&&head.getAttribute('cx')==='0'&&head.getAttribute('cy')==='0','Missing leader '+p.id);
      }
    }
    for(const sym of symbols) {
      for(const other of symbols)if(sym!==other)
        assert(Math.hypot(sym.x-other.x,sym.y-other.y)>sym.r+other.r-1.2,'Marker overlap '+sym.id+'/'+other.id);
      for(const box of boxes) {
        if(box.el.closest('[data-point]'))continue;
        const dx=Math.max(box.x-sym.x,0,sym.x-box.r),dy=Math.max(box.y-sym.y,0,sym.y-box.b);
        assert(Math.hypot(dx,dy)>sym.r-1.2,'Label on point '+box.name+' / '+sym.id);
      }
    }
    if(layer)layer.setAttribute('style','display:none');
    for(const r of s.rooms.filter(here)) {
      const el=lookup('room',r.id);
      assert(el,'Room '+r.id);
      if(el)check(pixel(el),...r.label,r.id);
    }
    const slabs=s.slabs.filter(here);
    verifyCount('slab',slabs.length);
    all('[data-slab]').forEach((el,i)=>{
      const q=slabs[i],rect=el.querySelector('rect').getBoundingClientRect();
      assert(el.dataset.slab===q.room&&near(rect.width,q.w*ppm)&&near(rect.height,q.d*ppm),'Slab '+i);
      check(pixel(el),q.x,q.z,q.room);
    });
    for(const kind of ['door','gate']) {
      const series=s[kind+'s'].filter(here);
      verifyCount(kind,series.length);
      for(const g of series){
        const el=lookup(kind,g.id);
        assert(el,kind+' '+g.id);
        if(!el)continue;
        check(pixel(el),g.x,g.z,g.id);
        assert(near(+el.dataset.y,g.y),'Height '+g.id);
        if(kind==='door')check(pixel(el,g.w*ppm*.5),g.mx,g.mz,g.id+' midpoint');
      }
    }
    const flights=s.stairs.filter(f=>f.levels.includes(level));
    verifyCount('flight',flights.length);
    for(const f of flights){
      const el=lookup('flight',f.code);
      assert(el&&+el.dataset.steps===f.steps,'Steps of '+f.code);
      if(!el)continue;
      for(const side of ['low','high']){
        const pt=el.querySelector('[data-end="'+side+'"]');
        check(pixel(pt,+pt.getAttribute('cx'),+pt.getAttribute('cy')),...f[side],f.code+' '+side);
      }
      assert(all(':scope > path',el).length>=f.steps,'Treads of '+f.code);
    }
    const loops=s.routes.filter(here);
    verifyCount('loop',loops.length);
    for(const route of loops){
      const el=lookup('loop',route.metres);
      assert(el&&+el.dataset.count===route.path.length,'Route '+route.metres);
    }
  } else if(name==='立体図'){
    verifyCount('axon-slab',s.slabs.length);
    verifyCount('axon-stair',s.stairs.length);
    for(const r of s.rooms)assert(lookup('axon-room',r.id),'Axon room '+r.id);
    for(const f of s.stairs)assert(lookup('axon-stair',f.code),'Axon flight '+f.code);
    const anchors=all('[data-axon-room],[data-axon-stair]').map(el=>{
      const discs=all('ellipse',el),tag=discs.at(-1);
      const read=q=>({x:+q.getAttribute('cx'),z:+q.getAttribute('cy'),r:+q.getAttribute('rx')});
      return {id:el.dataset.axonRoom||el.dataset.axonStair,...read(tag),start:read(discs[0])};
    });
    for(const a of anchors)for(const b of anchors)if(a!==b){
      assert(Math.hypot(a.x-b.x,a.z-b.z)>a.r+b.r+4,'Badge collision '+a.id+' / '+b.id);
      const p=a.start,dx=a.x-p.x,dz=a.z-p.z;
      if(dx===0&&dz===0)continue;
      const t=Math.min(1,Math.max(0,((b.x-p.x)*dx+(b.z-p.z)*dz)/(dx*dx+dz*dz)));
      const gap=Math.hypot(b.x-(p.x+t*dx),b.z-(p.z+t*dz));
      assert(gap>b.r+4,'Leader crosses '+a.id+' / '+b.id);
    }
  } else {
    verifyCount('edge',s.connections.length);
    verifyCount('node',s.nodes.length);
    verifyCount('stair',s.stairs.length);
    for(const [a,b] of s.connections)assert(lookup('edge',a+'/'+b),'Graph '+a+'/'+b);
    for(const p of s.nodes)assert(lookup('node',p.id),'Node '+p.id);
    for(const f of s.stairs)assert(lookup('stair',f.code),'Graph flight '+f.code);
  }
  return {text:boxes.length,error};
}
