// Original turned profiles for the table laboratory. Cache every immutable
// mesh and the numbered rails so that review scrubbing can reuse GPU buffers.
export function boardRail(T,renderer,mat,owned,row,size) {
  const k=(row?'axis-y':'axis-x')+size;
  if(mat[k])return mat[k];
  const c=document.createElement('canvas');
  c.width=1024;c.height=32;
  const g=c.getContext('2d');
  g.fillStyle='#ffebbe';
  g.textAlign='center';g.textBaseline='middle';
  g.font='bold 27px Georgia,serif';
  for(let i=0;i<size;i++){
    g.save();g.translate((i+.5)*1024/size,16);
    if(row)g.rotate(-Math.PI/2);
    g.fillText(String(i+1),0,0);
    g.restore();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  mat[k]=material;owned.add(material);
  return material;
}
export function addRails({T,renderer,mat,staticMaterials,mesh,cached},size,parent,y) {
  const geometry=cached('scale-'+size,()=>new T.PlaneGeometry(size,.238));
  const top=mesh(geometry,boardRail(T,renderer,mat,staticMaterials,false,size),0,y+.047,-size/2-.208,parent);
  top.rotation.x=-Math.PI/2;
  const left=mesh(geometry,boardRail(T,renderer,mat,staticMaterials,true,size),-size/2-.208,y+.047,0,parent);
  left.rotation.x=left.rotation.z=-Math.PI/2;
}
function neck(T) {
  // Each horizontal ring sweeps toward the nose; the deeply recessed
  // throat and flared poll read clearly when viewed from above.
  const sections=[
    [.47,0,.105,.121],[.515,-.024,.149,.14],[.58,-.054,.164,.134],
    [.67,-.078,.145,.114],[.741,-.074,.124,.105],[.81,-.056,.131,.11],
    [.869,-.009,.171,.126],[.951,-.018,.156,.118],[1.015,-.04,.122,.086],
    [1.061,-.072,.054,.055],[1.074,-.072,.001,.001],
  ];
  const pos=[],idx=[];
  const n=18;
  for(const [j,[y,cx,a,b]] of sections.entries()){
    for(let k=0;k<n;k++){
      const theta=k*Math.PI*2/n;
      pos.push(cx+a*Math.cos(theta),y,b*Math.sin(theta));
      if(!j)continue;
      const u=(j-1)*n+k,v=(j-1)*n+(k+1)%n;
      idx.push(u,u+n,v,v,u+n,v+n);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  return geometry;
}
export function horse({T,mesh,cached,mat},parent,ivory) {
  const m=ivory?mat.one:mat.two,contrast=ivory?mat.two:mat.gold;
  const g=new T.Group();parent.add(g);g.rotation.y=.51;
  const ball=(p,s,material=m,tilt=0)=>{
    const o=mesh(cached('carving-round',()=>new T.SphereGeometry(1,18,12)),material,...p,g);
    o.scale.set(...s);o.rotation.z=tilt;return o;
  };
  mesh(cached('knight-carving',()=>neck(T)),m,0,0,0,g);
  ball([.137,.856,0],[.213,.113,.104],m,-.55);
  ball([.248,.761,0],[.082,.082,.108],m,-.47);
  for(const k of [-1,1]){
    const ear=mesh(cached('carving-ear',()=>new T.ConeGeometry(.056,.174,12)),m,-.071,1.072,k*.068,g);
    ear.rotation.x=k*.19;ear.rotation.z=.21;
    ball([.092,.922,k*.101],[.032,.032,.017],contrast);
    ball([.273,.796,k*.091],[.018,.016,.011],contrast);
  }
  for(let j=0;j<6;j++)
    ball([-.153-.054*Math.sin(j*.59),1.014-.066*j,0],[.095,.048,.082],m,.69-.2*j);
}
export function crown({T,mesh,cached,torus,mat},g,p,ivory) {
  const trim=ivory?mat.gold:mat.silver;
  if(p!=='p')torus(0,.219,0,.257,.011,trim,g);
  if(p==='r'){
    torus(0,.545,0,.258,.018,trim,g);
  }
  if(p==='k'||p==='q'){
    torus(0,p==='q'?.976:.967,0,p==='q'?.205:.194,.026,mat.gold,g);
    const jewel=mesh(cached('regalia',()=>new T.OctahedronGeometry(.062)),mat.marker,0,p==='k'?1.282:1.164,0,g);
    if(p==='k')jewel.scale.set(.68,.88,1.24);
  }
  if(p==='b')torus(0,.789,0,.164,.013,trim,g);
}
export function quietGrain(context,seed){
  let s=seed;
  const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  // Low contrast is important underneath a 19-line Go grid.
  for(let i=0;i<98;i++){
    const x=random()*256,phase=random()*Math.PI*2;
    context.beginPath();
    context.lineWidth=.26+1.8*random();
    context.strokeStyle='rgba(107,58,27,'+(.018+random()*.055)+')';
    for(let y=0;y<=512;y+=8){
      const drift=Math.sin(y*.004+x*.013)*4+Math.sin(y*.027+phase)*.82;
      context.lineTo(x+drift,y);
    }
    context.stroke();
  }
}
