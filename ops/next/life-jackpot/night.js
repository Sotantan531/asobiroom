// Deterministic, independent from game rolls. A launch trail and two
// spherical bursts, with linear drag and gravity in the town's world units.
export function nightLights(T,parent,full,silent){
  const n=full?120:66,tail=15,count=2*(n+tail);
  const geom=new T.BufferGeometry();
  const positions=new Float32Array(count*3),rgb=new Float32Array(count*3);
  const position=new T.BufferAttribute(positions,3),color=new T.BufferAttribute(rgb,3);
  geom.setAttribute('position',position);geom.setAttribute('color',color);
  const ink=new T.PointsMaterial({size:full?3.3:2.6,vertexColors:true,transparent:true,opacity:.96,
    blending:T.AdditiveBlending,depthWrite:false,sizeAttenuation:false});
  const cloud=new T.Points(geom,ink);
  cloud.frustumCulled=false;
  parent.add(cloud);
  const colors=['#f99351','#ffe3a3','#69def7','#aebdff'].map(x=>new T.Color(x));
  const start=new T.Color(0xffdd91),directions=[];
  for(let i=0;i<n;i++){
    const y=(i+.5)*2/n-1,r=Math.sqrt(1-y*y),a=i*2.399963;
    const speed=1.48+.26*Math.sin(i*1357.86);
    directions.push([r*Math.cos(a)*speed,y*speed,r*Math.sin(a)*speed]);
  }
  const put=(i,x,y,z,col,value)=>{
    positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z;
    rgb[i*3]=col.r*value;rgb[i*3+1]=col.g*value;rgb[i*3+2]=col.b*value;
  };
  return t=>{
    if(silent)t=.83;
    const cycle=t%6;
    if(cycle>3.107){cloud.visible=false;return;}
    cloud.visible=true;
    for(let burst=0;burst<2;burst++){
      const launch=.318+burst*.453;
      const elapsed=cycle-launch;
      const pos=burst*(n+tail);
      const x=burst?.46:-1.15,z=burst?-1.63:-2.05,y=burst?3.32:3.86;
      for(let j=0;j<tail;j++){
        const p=(cycle-j*.0064-launch+.318)/.318;
        const rise=p*(1.39-.39*p);
        put(pos+j,x+.173*(rise-1),.82+(y-.82)*rise,z,start,p>=0&&p<=1?1-j/tail:0);
      }
      const h=Math.max(0,elapsed);
      const drag=1.12,energy=(1-Math.exp(-h*drag))/drag;
      const drop=1.26*(h-energy)/drag;
      for(let i=0;i<n;i++){
        const [vx,vy,vz]=directions[i];
        const visibility=elapsed>=0?Math.max(0,1-h/(1.59+(i%11)*.037)):0;
        put(pos+tail+i,x+vx*energy,y+vy*energy-drop,z+vz*energy,colors[2*burst+(i%2)],visibility);
      }
    }
    position.needsUpdate=color.needsUpdate=true;
  };
}
