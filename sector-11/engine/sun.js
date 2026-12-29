import {beam,cloisterMoon,reading} from '../world/moon.js';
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
uniform vec3 bottom,top;
void main(){
  if(any(lessThan(pt,bottom))||any(greaterThan(pt,top)))discard;
  gl_FragColor=vec4(1.);
}`;

// One orthographic cache for each open volume lit through a different
// set of apertures. In a wing the second tile must survive a later clear
// of the first one, including a return from the cellar on the same run.
function depth(){
  return new T.WebGLRenderTarget(1,1,{format:T.RedFormat,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
}
function pair(){
  const fixed=depth(),live=depth();
  return {
    fixed,live,
    resize(n,m,texel,wing){
      const w=wing?.75:1;
      fixed.setSize(n*w,n);
      live.setSize(m*w,m);
      texel.set(1/(n*w),1/(m*w));
    },
    dispose(){fixed.dispose();live.dispose();}
  };
}

function frame(rooms,limits,ray,c,hx,hy,matrix,storage,a,b,tile){
  const cam=new T.OrthographicCamera(-hx,hx,hy,-hy,.3,69);
  const centre=new T.Vector3(...c);
  const delta=new T.Vector3(-1,ray.fall,-ray.drift).normalize();
  cam.position.copy(centre).addScaledVector(delta,32);
  cam.lookAt(centre);cam.updateMatrixWorld();
  matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const [x,y,z,X,Y,Z]=limits;
  const low=new T.Vector3(x,y,z),high=new T.Vector3(X,Y,Z);
  const set=new Set(rooms);
  set.misses=({min,max})=>max.x<x||min.x>X||max.y<y||min.y>Y||max.z<z||min.z>Z;
  return {cam,low,high,set,storage,a,b,tile,last:-100,dirty:true,run:null};
}

export function sun(r,scene,yard,u){
  const uniforms={bottom:{value:null},top:{value:null}};
  const cast=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,colorWrite:false,side:T.DoubleSide});
  const main=pair(),wings=pair();
  const volumes=[
    frame(['nave','westLoft','eastLoft','entry','choir','altar'],
      [beam.wall+.016,-.22,-40,11,18.2,40],beam,[0,6,0],24,15,u.uSun.value,
      main,u.uShadow,u.uMovingShadow,-1),
    frame(['procession','court','cloister'],
      [-31.1,-.16,-17.02,-10.83,9.24,19.02],cloisterMoon,[-21,3.63,1],22.16,14.55,
      u.uCourtSun.value,wings,u.uFixedWing,u.uLiveWing,0),
    frame(['library','reading'],
      [reading.wall+.022,-.15,-19.1,34.15,13.94,7.07],reading,[26.7,6.88,-6],14.91,12.06,
      u.uShelfSun.value,wings,u.uFixedWing,u.uLiveWing,1)
  ];
  let n=0;
  function invalidate(){
    for(const v of volumes){v.dirty=true;v.last=-100;v.run=null;}
  }
  function draw(v,target,dynamic){
    yard.select(v.cam,1,true,v.set,dynamic);
    if(v.tile>=0){
      const h=target.height/2;
      target.viewport.set(0,v.tile*h,target.width,h);
      target.scissor.copy(target.viewport);
      target.scissorTest=true;
    }
    r.setRenderTarget(target);
    cast.uniformsNeedUpdate=true;
    r.render(scene,v.cam);
  }
  function render(time,quality,camera,open,state){
    const size=[0,1024,1536,2048][quality];
    if(n!==size){
      n=size;
      const live=[4,768,1024,1536][quality];
      main.resize(n||4,live,u.uShadowTexel.value,false);
      wings.resize(n||4,live,u.uWingTexel.value,true);
      invalidate();
    }
    u.uWingOn.value.set(0,0);
    u.uShadowEnable.value=0;
    if(!n)return;
    const due=quality>=3?.037:quality>1?.066:.117;
    const old=r.getRenderTarget(),prior=scene.overrideMaterial;
    try{
      for(const v of volumes){
        let visible=!open;
        if(open)for(const id of v.set)if(open.has(id)){visible=true;break;}
        if(!visible){v.last=-100;continue;}
        if(v.tile<0)u.uShadowEnable.value=1;
        else u.uWingOn.value.setComponent(v.tile,1);
        if(v.run===state&&time>=v.last&&time-v.last<due)continue;
        scene.overrideMaterial=cast;
        uniforms.bottom.value=v.low;
        uniforms.top.value=v.high;
        if(v.dirty){
          draw(v,v.storage.fixed,false);
          v.a.value=v.storage.fixed.depthTexture;
          v.dirty=false;
        }
        draw(v,v.storage.live,true);
        v.b.value=v.storage.live.depthTexture;
        v.last=time;
        v.run=state;
      }
    }finally{
      scene.overrideMaterial=prior;
      if(r.getRenderTarget()!==old)r.setRenderTarget(old);
    }
  }
  return {
    invalidate,render,
    dispose(){cast.dispose();main.dispose();wings.dispose();invalidate();}
  };
}
