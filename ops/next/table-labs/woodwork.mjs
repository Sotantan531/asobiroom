import {createHash} from 'node:crypto';

// Pins exact multi-line regions of the verified DEV source. Do not use
// a broad regular expression to replace edits from another session.
export function segment(files,path,first,last,hash) {
  const src=files[path],start=src?.indexOf(first),end=src?.indexOf(last,start+first.length);
  if(start==null||start<0||src.indexOf(first,start+1)>=0||end<=start)
    throw Error('Missing or ambiguous region in '+path);
  const block=src.slice(start,end);
  if(createHash('sha256').update(block).digest('hex')!==hash)
    throw Error('Changed region in '+path+' near '+first);
  return block;
}

export function woodwork(files,edit) {
  const path='labs/table/pieces.js';
  const p=(a,b)=>edit(path,a,b);
  p('export function createPieces(T, renderer, world, state, spec) {',`import { addRails, crown, horse, quietGrain } from '../../next/table-labs/finish.js';
export function createPieces(T, renderer, world, state, spec) {`);
  p("    const lines = grid === 'line';\n    if (lines) {",`    const lines = grid === 'line';
    if (lines) {
      addRails({T,renderer,mat,staticMaterials,mesh,cached},w,parent,y);`);
  p('    mat.files?.map.dispose();',`    mat.files?.map.dispose();
    for(const [k,m] of Object.entries(mat))if(k.startsWith('axis-')||k.startsWith('glyph-'))m.map.dispose();`);
  p("    mat.two.color.setHex(0x3b3739);","    mat.two.color.setHex(0x252931);");
  p('    mat.light.color.setHex(0xe1ba89);','    mat.light.color.setHex(0xe2bd91);');
  p('  function label(txt, x, y, z, p, parent = world) {',`  function label(txt, x, y, z, p, parent = world) {
    const code='glyph-'+p+'-'+txt;
    if(mat[code]){
      const label=mesh(cached('tile-glyph',()=>new T.PlaneGeometry(.7,.7)),mat[code],x,y,z,parent);
      label.rotation.x=-Math.PI/2;
      return label;
    }`);
  p('      new T.PlaneGeometry(0.7, 0.7),',"      cached('tile-glyph',()=>new T.PlaneGeometry(.7,.7)),");
  p('      new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),',
    '      mat[code]=new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),');
  p('    o.rotation.x = -Math.PI / 2;\n    return o;\n  }\n  function woodTexture()',
    '    o.rotation.x = -Math.PI / 2;\n    staticMaterials.add(mat[code]);\n    return o;\n  }\n  function woodTexture()');
  const horse=segment(files,path,"    if (p === 'n') {\n      const s = new T.Shape();","    if (p === 'b') {",
    '0cbcc0d6cdba1a48677b71f7c029eb5f260237eef02079f9f59311c223540056');
  p(horse,`    if(p==='n')horse({T,mesh,cached,mat},g,side===1);
    crown({T,mesh,cached,torus,mat},g,p,side===1);
`);
  p("      mesh(new T.SphereGeometry(0.08, 20, 12), m, 0, 1.12, 0, g);",
    "      mesh(cached('queen-finial',()=>new T.SphereGeometry(0.08, 20, 12)), m, 0, 1.12, 0, g);");
  p("    mesh(new T.SphereGeometry(0.2, 24, 16), m, 0, 0.67, 0, g);",
    "    mesh(cached('table-pawn-head',()=>new T.SphereGeometry(0.2, 24, 16)), m, 0, 0.67, 0, g);");
  const grain=segment(files,path,'    for (let i = 0; i < 420; i++) {','    let t = new T.CanvasTexture(c);',
    '5537e3970bad55ca9cbe5264765ace181083c290a086e592e4ca0333bf1b4cfa');
  p(grain,`    if(id==='go'||id==='gomoku'||id==='chess')quietGrain(ctx,seed);
    else `+grain.trimStart());
  edit('labs/cube-four/rules.js','    const glass = new T.MeshStandardMaterial({',
    '    const glass = mat.layerGlass??(mat.layerGlass=new T.MeshStandardMaterial({');
  edit('labs/cube-four/rules.js','        depthWrite: false,\n      });','        depthWrite: false,\n      }));');
  p('      if (m && !staticMaterials.has(m)) {','      if (m && !staticMaterials.has(m) && m!==mat.layerGlass) {');
  p('    grain.dispose();','    grain.dispose();\n    mat.layerGlass?.dispose();');
}

export function optics(edit) {
  const v=(a,b)=>edit('labs/table/view.js',a,b);
  v('    zoom = 1,','    zoom = 1,\n    panX=0,panY=0,');
  v('    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();',`    const mx=Math.max(0,(maxX-minX-1.96)*.5);
    const my=Math.max(0,(maxY-minY-1.96)*.5);
    panX=Math.min(mx,Math.max(-mx,panX));
    panY=Math.min(my,Math.max(-my,panY));
    camera.projectionMatrix.elements[8]+=panX;
    camera.projectionMatrix.elements[9]+=panY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();`);
  v('      zoom = 1;\n      travel = null;','      zoom = 1;\n      panX=panY=0;\n      travel = null;');
  v('    held.set(e.pointerId, { x: e.clientX, y: e.clientY });\n    if (glass',`    const old=held.get(e.pointerId);
    if(held.size===2&&old&&zoom>1){
      panX-=(e.clientX-old.x)/w;
      panY+=(e.clientY-old.y)/h;
    }
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (glass`);
  v('      yaw -= dx * 0.0088;',`      if(e.shiftKey&&zoom>1){
        panX-=2*dx/w;panY+=2*dy/h;
        ptr.x=e.clientX;ptr.y=e.clientY;ptr.moved=true;
        pose();return;
      }
      yaw -= dx * 0.0088;`);
  v('    const front = id === \'connect-four\',','    panX=panY=0;\n    const front = id === \'connect-four\',');
  v("    if (clock.paused || !state.started) return;",`    if (clock.paused || !state.started) return;
    if(['+','=','-','0'].includes(e.key)){
      e.preventDefault();
      if(e.key==='0')homeView(true);
      else zoomBy(e.key==='-'?1/1.18:1.18);
      return;
    }`);
  v("      lastCursor = cursor.tag;",`      lastCursor = cursor.tag;
      const [x,y]=screen(cursor.point);
      if(zoom>1&&(x<14||x>w-14||y<14||y>h-14)){
        panX+=2*(x-w/2)/w;panY-=2*(y-h/2)/h;pose();
      }`);
}
