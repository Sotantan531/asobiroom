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
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const rooms=new Set(['nave','westLoft','eastLoft','entry','choir','altar']);
  let last=-100,n=0;
  return {
    render(time,quality,camera){
      const sz=[0,1024,1536,2048][quality];
      if(n!==sz){
        n=sz;
        target.setSize(n||1,n||1);
        last=-99;
        u.uShadowTexel.value.set(1/(n||1),1/(n||1));
      }
      const visible=camera.position.y>-.9&&Math.abs(camera.position.x)<21;
      u.uShadowEnable.value=n&&visible?1:0;
      if(!n||!visible||(time>=last&&time-last<(quality>=3?.049:quality>1?.11:.23)))return;
      yard.select(cam,1,true,rooms);
      scene.overrideMaterial=cast;
      const old=r.getRenderTarget();
      r.setRenderTarget(target);r.render(scene,cam);
      scene.overrideMaterial=null;
      r.setRenderTarget(old);
      u.uShadow.value=target.depthTexture;
      last=time;
    },
    dispose(){cast.dispose();target.dispose();}
  };
}
