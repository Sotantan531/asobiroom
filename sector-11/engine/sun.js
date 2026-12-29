import {beam} from '../world/moon.js';
import * as T from './three.js';

const vertexShader=`
varying vec3 pt;
void main(){
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
    m*=instanceMatrix;
  #endif
  vec4 world=m*vec4(position,1.);
  pt=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader=`
varying vec3 pt;
void main(){
  if(pt.x< ${beam.wall+.016}||pt.x>11.||pt.y<-.22||pt.y>18.2)discard;
  gl_FragColor=vec4(1.);
}`;
export function sun(r,scene,yard,u){
  const cam=new T.OrthographicCamera(-24,24,15,-15,.3,69);
  const at=new T.Vector3(0,6,0);
  const delta=new T.Vector3(-1,beam.fall,-beam.drift).normalize();
  cam.position.copy(at).addScaledVector(delta,32);
  cam.lookAt(at);cam.updateMatrixWorld();
  u.uSun.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const cast=new T.ShaderMaterial({vertexShader,fragmentShader,colorWrite:false,side:T.DoubleSide});
  // The building and the moon are fixed. Cache the shell once and only
  // re-rasterise the doors, altar, actors and moving fittings. A single
  // unused R8 channel keeps each framebuffer portable on mobile WebGL 2.
  const depth=()=>new T.WebGLRenderTarget(1,1,{format:T.RedFormat,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const masonry=depth(),moving=depth();
  const rooms=new Set(['nave','westLoft','eastLoft','entry','choir','altar']);
  // Mirror the caster shader's world-space clip volume before submission.
  rooms.misses=box=>box.max.x<beam.wall||box.min.x>11.01||box.max.y<-.23||box.min.y>18.21;
  let last=-100,n=0,dirty=true,run;
  function invalidate(){dirty=true;last=-100;run=null;}
  function draw(target,dynamic){
    yard.select(cam,1,true,rooms,dynamic);
    r.setRenderTarget(target);
    r.render(scene,cam);
  }
  return {
    invalidate,
    render(time,quality,camera,open,state){
      const size=[0,1024,1536,2048][quality];
      if(n!==size){
        n=size;
        const live=[1,768,1024,1536][quality];
        masonry.setSize(n||1,n||1);
        moving.setSize(live,live);
        u.uShadowTexel.value.set(1/(n||1),1/live);
        invalidate();
      }
      let visible=!open;
      if(open)for(const id of rooms)if(open.has(id)){visible=true;break;}
      u.uShadowEnable.value=n&&visible?1:0;
      if(!n||!visible){last=-100;return;}
      const due=quality>=3?.037:quality>1?.066:.117;
      if(run===state&&time>=last&&time-last<due)return;
      const old=r.getRenderTarget(),prior=scene.overrideMaterial;
      scene.overrideMaterial=cast;
      try{
        if(dirty){
          draw(masonry,false);
          u.uShadow.value=masonry.depthTexture;
          dirty=false;
        }
        draw(moving,true);
        u.uMovingShadow.value=moving.depthTexture;
        last=time;
        run=state;
      }finally{
        scene.overrideMaterial=prior;
        r.setRenderTarget(old);
      }
    },
    dispose(){cast.dispose();masonry.dispose();moving.dispose();run=null;}
  };
}
