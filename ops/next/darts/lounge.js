import {maps} from './stage.js';

const unit=1/(1000*(170/(393.7/2)));
const smooth=t=>t*t*(3-2*t);

// Reuse the exact kit's faceted barrel, elastomer point, shaft and fins.
function model(T,mesh) {
  const xyz=[],color=[];
  for(const f of mesh.surfaces) {
    const rgb=f.color.match(/[0-9]+/g).slice(0,3).map(c=>Number(c)/255);
    const tone=new T.Color().setRGB(...rgb,T.SRGBColorSpace);
    for(let n=2;n<f.ids.length;n++) for(const k of [0,n-1,n]) {
      const q=mesh.vertices[f.ids[k]];
      xyz.push(q.a*unit,-q.b*unit,q.s*unit);
      color.push(tone.r,tone.g,tone.b);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry,new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.36,metalness:.23,
  }));
}

function flat(target,assets,options,clip) {
  const c=target.getContext('2d');
  const draw=(t,angle)=>{
    const w=target.width,h=target.height;
    c.fillStyle='#071727';c.fillRect(0,0,w,h);
    c.drawImage(assets.wall,0,0,w,h*.86);
    c.drawImage(assets.floor,0,h*.86,w,h*.3);
    c.drawImage(assets.logo,w*.025,h*.13,w*.33,h*.36);
    c.drawImage(assets.display,w*.714,h*.137,w*.212,h*.35);
    const scale=(clip?Math.min(h*.925,w*.88):h*(.45+t*.09))/426;
    c.save();c.translate(w*.5,h*.49);c.scale(scale,scale);
    c.fillStyle='#07131e';c.fillRect(-245,-384,490,857);
    c.strokeStyle='#6de9e9';c.lineWidth=5;c.strokeRect(-234,-373,468,752);
    const state=clip?.path.sample(Math.min(1,t)*clip.path.seconds);
    const side=angle==='wire' && state;
    const view=side?{sin:.8,cos:.6,distance:100000,zoom:.97,rollX:1,rollY:0,
      pan:-54-(2400-state.pos[2])*.78}:null;
    c.save();
    if(view){c.translate(view.pan,0);c.scale(view.cos*view.zoom,view.zoom);}
    c.drawImage(assets.board,-213,-213,426,426);
    c.restore();
    if(clip) {
      for(const pin of clip.previous) options.drawMesh(c,pin.mesh,[pin.x,pin.y,2400],pin.dir,pin.roll,view);
      options.drawMesh(c,clip.mesh,state.pos,state.direction,clip.pose.roll*Math.min(1,t),view);
    }
    c.restore();
    target.dataset.engine='canvas';
  };
  return {draw,dispose(){}};
}

export async function open(target,options,clip) {
  const assets=maps(options);
  const canvas=document.createElement('canvas');
  let gl;
  try { gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'}); } catch {}
  if(!gl) return flat(target,assets,options,clip);
  let T;
  try { T=await import('/dev/refresh/billiards/vendor/three.module.min.js'); }
  catch { gl.getExtension('WEBGL_lose_context')?.loseContext();return flat(target,assets,options,clip); }
  const {furnish}=await import('./stage.js');
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setSize(target.width,target.height,false);
  const scene=new T.Scene();
  scene.background=new T.Color(0x091422);
  furnish(T,scene,assets);
  const camera=new T.PerspectiveCamera(44,target.width/target.height,.012,20);
  const forward=new T.Vector3(0,0,1);
  const dir=new T.Vector3();
  const point=(obj,pos,direction,roll)=>{
    obj.position.set(pos[0]*unit,1.73-pos[1]*unit,.021+(2400-pos[2])*unit);
    obj.quaternion.setFromUnitVectors(forward,dir.set(-direction[0],direction[1],direction[2]).normalize());
    obj.rotateZ(-roll);
  };
  let dart;
  if(clip) {
    for(const pin of clip.previous) {
      const obj=model(T,pin.mesh);
      point(obj,[pin.x,pin.y,2400],pin.dir,pin.roll);scene.add(obj);
    }
    dart=model(T,clip.mesh);scene.add(dart);
  }
  const display=target.getContext('2d');
  let disposed=false,fallback;
  const draw=(progress,angle='follow')=>{
    if(disposed) return;
    if(gl.isContextLost()) {
      fallback??=flat(target,assets,options,clip);
      return fallback.draw(progress,angle);
    }
    if(clip) {
      const t=Math.min(1,progress);
      const state=clip.path.sample(t*clip.path.seconds);
      const axis=t>=1?clip.pose.dir:state.direction;
      point(dart,state.pos,axis,clip.pose.roll*t);
      const u=smooth(t);
      if(angle==='follow') {
        camera.fov=42;
        camera.position.set(.18+.29*(1-u),1.86+.16*(1-u),.59+(1-t)*2.14);
        camera.lookAt(dart.position.x*.69,1.73+(dart.position.y-1.73)*.69,dart.position.z*.79);
      } else {
        camera.fov=44;
        camera.position.set(-.54,1.89,.67+dart.position.z*.78);
        camera.lookAt(dart.position.x*.55,1.73+(dart.position.y-1.73)*.58,dart.position.z+.08);
      }
    } else {
      const t=smooth(progress);
      camera.fov=43;
      camera.position.set(-.88+.96*t,1.55+.065*t,3.43-.92*t);
      camera.lookAt(-.19+t*.13,1.52,.005);
    }
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    display.drawImage(canvas,0,0);
    target.dataset.engine='webgl';
  };
  return {draw,dispose() {
    if(disposed) return;
    disposed=true;
    scene.traverse(item=>{
      if(!item.isMesh)return;
      item.geometry.dispose();
      item.material.map?.dispose();
      item.material.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.width=canvas.height=1;
  }};
}
