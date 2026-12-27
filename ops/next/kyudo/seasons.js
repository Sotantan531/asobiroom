// Recolour the game's own procedurally painted leaf atlas, preserving its
// alpha cutouts and each original crown's local light and shade. One
// temporary texture per orchard material, always restored on exit.
const leaves={
  sakura:['#9b5063','#f29faf','#fff2ed'],
  rain:['#143d39','#498355','#c2d983'],
  maple:['#78232d','#df5d23','#ffd467'],
  snow:['#435364','#9faebb','#fbfdff']
};
function canopy(T, source, colours) {
  const canvas=document.createElement('canvas');
  canvas.width=source.image.width;canvas.height=source.image.height;
  const c=canvas.getContext('2d');
  c.drawImage(source.image,0,0);
  const pixels=c.getImageData(0,0,canvas.width,canvas.height);
  const rgba=pixels.data, shades=colours.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
  let lo=255,hi=0;
  const luminance=i=>.26*rgba[i]+.63*rgba[i+1]+.11*rgba[i+2];
  for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>130) {
    const v=luminance(i);
    lo=Math.min(lo,v);hi=Math.max(hi,v);
  }
  for(let i=0;i<rgba.length;i+=4){
    const k=Math.min(2,Math.max(0,2*(luminance(i)-lo)/Math.max(1,hi-lo)));
    const j=k<1?0:1;
    for(let n=0;n<3;n++)rgba[i+n]=shades[j][n]+(shades[j+1][n]-shades[j][n])*(k-j);
  }
  c.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=source.colorSpace;
  return texture;
}
// One shared batch per active season, positioned in the open range. The
// billboard scale stays physical even through the target camera's telephoto.
const palettes={
  sakura:[0xffe9d9,0xf6d1da,0xfdc0cc,0xffede9,0xf9b5c7,0xfffaf8],
  maple:[0xffd6a1,0xffab63,0xc14c19,0xb82c19,0xdb761d,0xdcad28],
  rain:[0xc0d4eb,0xbfd5e1,0xb0cadd,0xbedcef,0xc4e6f4,0x9fcbde],
  snow:[0xdbe9ff,0xdaeefc,0xeffcff,0xdfefff,0xf4fcff,0xfafcff],
  final:[0xffeed1,0xffd296],
};
function wing(T, kind) {
  const outline = kind==='maple' ?
    [[0,-.63],[-.08,-.18],[-.47,-.1],[-.36,.01],[-.58,.31],[-.22,.24],[-.25,.48],[-.08,.32],[0,.74],
     [.08,.32],[.25,.48],[.22,.24],[.58,.31],[.36,.01],[.47,-.1],[.08,-.18]] :
    kind==='rain' ? [[-.018,-1],[-.006,1],[.006,1],[.018,-1]] :
    kind==='snow' ? [[0,-.5],[-.45,-.26],[-.45,.26],[0,.5],[.45,.26],[.45,-.26]] :
    [[0,-.6],[-.24,-.28],[-.37,.05],[-.32,.39],[-.15,.51],[0,.36],[.15,.51],[.32,.39],[.37,.05],[.24,-.28]];
  const points = [0,0,0], indices = [];
  for (const [i,[x,y]] of outline.entries()) {
    points.push(x,y,kind==='rain'?0:Math.abs(x)*.31+y*.08);
    indices.push(0,i+1,1+(i+1)%outline.length);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function seasons(T, scene, lights, rng) {
  const source=lights.map(l=>[l.color.clone(),l.intensity]);
  let mesh, style, far;
  const painted=new Map();
  const temp=new T.Object3D(), color=new T.Color();
  const flock = Array.from({length:520},()=>[rng(),rng(),rng(),rng(),rng()]);
  function change(next,quiet) {
    for (const [mat,original] of painted) {
      mat.map.dispose();
      mat.map=original;
    }
    painted.clear();
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose?.();
      mesh=null;
    }
    lights.forEach((l,i)=>{l.color.copy(source[i][0]);l.intensity=source[i][1];});
    style=next?.weather;
    far=next?.venue==='enteki';
    const palette=palettes[style];
    if(!palette) return;
    lights[0].color.setHex(palette[0]);
    lights[1].color.setHex(palette[0]);
    lights[2].color.setHex(palette[1]);
    if(style==='rain') lights[1].intensity*=.65;
    if(style==='snow'||style==='rain') {
      scene.fog.color.setHex(palette[1]);
      scene.background.setHex(palette[1]);
    }
    if(leaves[style]) scene.traverseVisible(o=>{
      if(!o.userData.canopy || !o.material?.map?.image || painted.has(o.material)) return;
      const previous=o.material.map;
      const tex=canopy(T,previous,leaves[style]);
      painted.set(o.material,previous);
      o.material.map=tex;
    });
    if(quiet || style==='final') return;
    const wet=style==='rain';
    const material = new T.MeshBasicMaterial({side:T.DoubleSide,transparent:wet,opacity:wet?.48:1,depthWrite:!wet});
    mesh = new T.InstancedMesh(wing(T,style),material,flock.length);
    mesh.name='四季・矢道';
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<flock.length;i++) mesh.setColorAt(i,color.setHex(palette[2+(i%4)]));
    scene.add(mesh);
  }
  function step(t,wind,low,quiet) {
    if(!mesh) return;
    mesh.visible=!quiet;
    if(quiet) return;
    const wet=style==='rain', snow=style==='snow';
    const total=(wet?520:snow?370:250)*(low?.44:1);
    mesh.count=Math.round(total);
    for(let i=0;i<mesh.count;i++){
      const [x,y,z,f,q]=flock[i];
      const fall=wet?9+3*f:snow?.39+.43*f:.55+.64*f;
      const age=(t*fall+8*y)%8;
      const drift=wet?0:.54*Math.sin(t*(.5+f)+x*77);
      const across=34*x+wind*age/fall+drift;
      temp.position.set(across-34*Math.floor(across/34)-17,7.64-age,-2.7-z*(far?54:23));
      if(wet) temp.rotation.set(0,0,Math.atan(wind/fall));
      else temp.rotation.set((f*5+t*.7)%6.283,drift+q*2.1,f*7+t*(.32+q));
      temp.scale.setScalar((.78+q*.7)*(wet?.115:snow?.034:style==='maple'?.074:.051));
      temp.updateMatrix();
      mesh.setMatrixAt(i,temp.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {change,step};
}
