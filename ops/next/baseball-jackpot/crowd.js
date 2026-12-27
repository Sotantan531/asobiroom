import {dice} from './clubs.js';

// A ball-sized trail and a pennant shower for a long home run or a cup win.
export function confetti(T,scene){
  const rand=dice(99031);
  const n=112,positions=new Float32Array(3*n),colors=new Float32Array(3*n);
  const data=[];
  const palette=['#f5b63b','#fff6c4','#50f6f2','#ff7669'].map(c=>new T.Color(c));
  for(let i=0;i<n;i++){
    data.push({x:(rand()-.5)*10,z:rand()*7-.38,y:rand()*8+3,v:rand()*1.4+1.13,w:rand()*3.4+2.34});
    palette[i%4].toArray(colors,i*3);
  }
  const geometry=new T.BufferGeometry();
  const p=new T.BufferAttribute(positions,3);
  geometry.setAttribute('position',p);geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const pieces=new T.Points(geometry,new T.PointsMaterial({size:.082,vertexColors:true}));
  pieces.frustumCulled=false;scene.add(pieces);
  return amount=>{
    pieces.visible=amount>=0;
    if(!pieces.visible)return;
    for(const [i,a] of data.entries()){
      const h=amount*a.v;
      p.setXYZ(i,a.x+.29*Math.sin(i+a.w*h),a.y-h*.29-.79*h*h,-a.z+.21*h);
    }
    p.needsUpdate=true;
  };
}
export function trail(T,scene){
  const n=72,geometry=new T.BufferGeometry();
  const attribute=new T.BufferAttribute(new Float32Array(n*3),3);
  const colors=new T.BufferAttribute(new Float32Array(n*3),3);
  const a=new T.Color('#ff9346'),b=new T.Color('#fffbe0');
  for(let i=0;i<n;i++){
    const c=a.clone().lerp(b,i/n);
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  geometry.setAttribute('position',attribute);geometry.setAttribute('color',colors);
  const line=new T.Line(geometry,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.94}));
  line.frustumCulled=false;scene.add(line);
  return (show,fn)=>{
    line.visible=show;
    if(!show)return;
    for(let i=0;i<n;i++){
      const [x,y,z]=fn(i/(n-1));
      attribute.setXYZ(i,x,y,-z);
    }
    attribute.needsUpdate=true;
  };
}
export function grandSlam(T,scene){
  const particles=132;
  const position=new T.BufferAttribute(new Float32Array(3*particles),3);
  const colors=new T.BufferAttribute(new Float32Array(3*particles),3);
  const g=new T.BufferGeometry();
  g.setAttribute('position',position);g.setAttribute('color',colors);
  const spray=new T.Points(g,new T.PointsMaterial({
    size:.26,transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false}));
  spray.frustumCulled=false;
  scene.add(spray);
  const directions=[];
  const light=[new T.Color('#ff9438'),new T.Color('#feeac8'),new T.Color('#20faaa')];
  for(let k=0;k<particles;k++){
    const t=k*2.399963,axial=(k+.5)/particles*2-1;
    const radius=Math.sqrt(1-axial*axial);
    directions.push([Math.cos(t)*radius,axial,Math.sin(t)*radius]);
    const shade=light[k%3];
    colors.setXYZ(k,shade.r,shade.g,shade.b);
  }
  return (point,stage,grand)=>{
    spray.visible=!!point&&stage>=0&&stage<1;
    if(!spray.visible)return;
    const [x,y,z]=point;
    const size=grand?9.85:5.47;
    const radius=size*(1-Math.exp(-2.68*stage));
    spray.material.opacity=Math.min(1,(1-stage)*1.7);
    for(const [k,[dx,dy,dz]] of directions.entries()){
      position.setXYZ(k,x+radius*dx,y+radius*dy-stage*stage*1.4,-z+radius*dz);
    }
    position.needsUpdate=true;
  };
}
