// The front panel and score stay live DOM. Everything behind its glass
// is projected from meshes, including the other lanes, shelves and lamps.
import * as T from '../billiards/vendor/three.module.min.js';
import { interior, housing, lamps, tables } from './lounge-model.js?v=cam2';
import { vertexShader, fragmentShader } from './lounge-light.js?v=cam2';
import { softwareView } from './lounge-software.js?v=cam2';

function graphics(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'});
  if (!gl) return null;
  const renderer=new T.WebGLRenderer({canvas,context:gl});
  renderer.autoClear=false;
  renderer.setClearColor(0x0d0c19);
  return renderer;
}
// Soft halos anchored in world space to the bulbs, occluded by the room.
function lampHalos() {
  const geometry=new T.BufferGeometry();
  const positions=[], coordinates=[], indices=[];
  for (const [x,y,z,r] of [...lamps.map(([x,y,z])=>[x,y-6,z+17,107]),
    ...tables.map(x=>[x,-143,-125,56])]) {
    const i=positions.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      positions.push(x,y,z);
      coordinates.push(u*r,v*r,r);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('corner',new T.Float32BufferAttribute(coordinates,3));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 corner;
      varying vec2 uvLocal;
      void main() {
        uvLocal=corner.xy/corner.z;
        vec4 center=modelViewMatrix*vec4(position,1.);
        center.xy+=corner.xy;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 uvLocal;
      void main() {
        float r=length(uvLocal);
        float glow=exp(-r*3.7)*.76+exp(-r*12.)*.55;
        gl_FragColor=vec4(1.,.49,.13,glow*(1.-smoothstep(.66,1.,r)));
      }`
  });
  return new T.Mesh(geometry,material);
}
function layer(geometry,cabinet) {
  const scene=new T.Scene();
  const paint=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{cabinet:{value:cabinet}}});
  scene.add(new T.Mesh(geometry,paint));
  return {scene,geometry};
}
// A compressed perspective for the distant scenery keeps both sides of the
// room visible in portrait. Match the existing pinhole exactly at the cabinet.
function viewpoint(w,h,scale,angle,view,room,shift) {
  const d=room ? 635 : view?.distance ?? 2400;
  const zoom=room ? 1 : view?.zoom ?? 1;
  const pan=(view?.pan ?? 0)*scale;
  const fov=2*Math.atan(h/(2*d*zoom*scale))*180/Math.PI;
  const camera=new T.PerspectiveCamera(fov,w/h,10,4600);
  camera.setViewOffset(w,h,-pan,-shift,w,h);
  camera.rotation.set(0,-angle,0,'YXZ');
  camera.position.set(0,0,d).applyQuaternion(camera.quaternion);
  camera.updateMatrixWorld();
  return camera;
}
function attach(canvas) {
  const renderer=graphics(canvas);
  const bar=layer(interior(),false);
  const shell=layer(housing(),true);
  if(renderer) bar.scene.add(lampHalos());
  const drawStatic=renderer ? null : softwareView(canvas);
  let previous='';
  function draw(w,h,scale,angle,view,shift) {
    if (!w||!h) return;
    // A software-only browser uses the same meshes at rest. Avoid blocking
    // throws with CPU rasterization during a camera sweep.
    if (!renderer && angle && angle<.79) return;
    const ratio=renderer ? Math.min(Math.max(1.35,devicePixelRatio),1.55,1620/w,1440/h) : Math.min(1,920/w);
    const key=[w,h,scale,angle,ratio,shift].join('/');
    if (previous===key) return;
    previous=key;
    const width=Math.round(w*ratio), height=Math.round(h*ratio);
    const a=viewpoint(w,h,scale,angle,view,true,shift);
    // From directly in front the glass fully covers the side panels.
    const b=angle ? viewpoint(w,h,scale,angle,view,false,shift) : null;
    if (!renderer) {
      drawStatic(width,height,bar.geometry,a,shell.geometry,b);
      return;
    }
    if (canvas.width!==width || canvas.height!==height) renderer.setSize(width,height,false);
    renderer.clear();
    renderer.render(bar.scene,a);
    if (b) {
      renderer.clearDepth();
      renderer.render(shell.scene,b);
    }
  }
  function update(...args) {
    try {
      draw(...args);
    } catch (error) {
      // The room is cosmetic. Keep the SVG target and input usable even
      // if the device loses its drawing surface in the middle of a turn.
      canvas.drawView=null;
      canvas.dataset.view='unavailable';
      console.warn('Could not draw dart lounge',error);
    }
  }
  const refresh=()=>{
    previous='';
    canvas.drawView=update;
    canvas.dataset.view=renderer?'webgl2':'software';
    frameScene();
  };
  canvas.addEventListener('webglcontextrestored',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('pagehide',function release(event){
    if (event.persisted) return;
    canvas.drawView=null;
    canvas.removeEventListener('webglcontextrestored',refresh);
    window.removeEventListener('pageshow',refresh);
    window.removeEventListener('pagehide',release);
    for(const layer of [bar,shell]) {
      for(const mesh of layer.scene.children) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    renderer?.dispose();
  });
  refresh();
}
attach(document.getElementById('lounge'));
