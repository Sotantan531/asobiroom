import * as T from '../engine/three.js';

// One depth-tested point per real wick. The narrow flame and the broad
// optical scattering are evaluated in linear colour before bloom.
export function fire(scene,yard){
  const size=yard.wicks.length+192;
  const xyz=new Float32Array(size*3),properties=new Float32Array(size*3);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('appearance',new T.BufferAttribute(properties,3).setUsage(T.DynamicDrawUsage));
  const mat=new T.ShaderMaterial({
    uniforms:{height:{value:1},clock:{value:0}},
    vertexShader:`
      uniform float height;
      uniform float clock;
      attribute vec3 appearance;
      varying vec4 flame;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float wav=sin(appearance.y+clock*5.22)*.48+sin(appearance.y*5.17+clock*14.21)*.27;
        float size=appearance.x*(1.+wav*.057);
        float pixels=height*projectionMatrix[1][1]*.5*size/max(.1,-p.z);
        float s=clamp(pixels,9.,361.);
        flame=vec4(wav,appearance.z,clamp(pixels/s,.27,1.21),appearance.y);
        p.z+=.012;
        gl_Position=projectionMatrix*p;
        gl_PointSize=s;
      }`,
    fragmentShader:`
      varying vec4 flame;
      void main(){
        vec2 q=(gl_PointCoord-.5)/flame.z;
        float r=length(q);
        if(r>.485)discard;
        float h=.037+.004*cos(flame.w*3.47)+.005*flame.x;
        vec2 tip=vec2(q.x/.0118,(q.y-.0031)/h);
        float tipY=max(.0,-tip.y);
        tip.x+=flame.x*(.17+.433*tipY)*tipY;
        tip.x*=max(.79,.947-tip.y*.72+tipY*tipY*.27);
        float t=length(tip);
        float core=1.-smoothstep(.309,1.01,t);
        vec3 col=vec3(1.,.296,.046)*(exp(-t*t*1.5)*5.28+exp(-r*52.)*.511+exp(-r*10.77)*.059);
        col+=vec3(1.,.821,.527)*core*7.57;
        col+=vec3(.19,.18,.556)*exp(-dot(tip-vec2(0.,.498),tip-vec2(0.,.498))*3.3);
        gl_FragColor=vec4(col*flame.y*(1.-smoothstep(.31,.493,r)),1.);
      }`,
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  });
  const points=new T.Points(g,mat);
  points.name='Living candle flames';points.frustumCulled=false;points.renderOrder=4;
  points.layers.set(1);
  scene.add(points);
  return {
    draw(time,h,extra=[]){
      mat.uniforms.height.value=h;
      mat.uniforms.clock.value=time;
      let i=0;
      function emit(p,r,gain){
        const k=i*3;
        xyz[k]=p.x;xyz[k+1]=p.y;xyz[k+2]=p.z;
        properties[k]=r;properties[k+1]=p.x*8.83+p.y*12.5+p.z*3.14;properties[k+2]=gain;
        i++;
      }
      for(const w of yard.visibleWicks){
        const lamp=w.kind==='hanging'||w.kind==='lantern';
        emit(w.world,(w.t.p.scale||1)*(lamp?1.52:1.113),w.enabled*(lamp?.55:1.07));
      }
      for(const e of extra)emit(e,e.r,e.gain);
      g.setDrawRange(0,i);
      g.attributes.position.needsUpdate=g.attributes.appearance.needsUpdate=true;
    },
    dispose(){g.dispose();mat.dispose();scene.remove(points);}
  };
}
