// Reuse a stationary venue on fill-rate-limited devices. Reprojecting a
// screenshot would lose occlusion at the shooting line. Keep the actual
// WebGL depth buffer alongside the colour attachment, in drawing pixels.
import { T } from './engine.js?v=kyudo20261227';

const capacity = 1_500_000;
const changed = (a, b) => a.elements.some((v, i) => Math.abs(v - b.elements[i]) > 1e-7);
export function sceneryCache(renderer) {
  let surface, screen, material, last, stable = 0, built = false, failed = false;
  const size = new T.Vector2();
  const view = new T.Matrix4();
  const projection = new T.Matrix4();
  const camera2D = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function allocate(w, h) {
    surface = new T.WebGLRenderTarget(w, h, {
      depthTexture: new T.DepthTexture(w,h,T.UnsignedIntType),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      colorSpace: T.SRGBColorSpace,
      samples: Math.min(4,renderer.capabilities.maxSamples),
    });
    surface.depthTexture.minFilter = surface.depthTexture.magFilter = T.NearestFilter;
    material = new T.ShaderMaterial({
      uniforms: { field:{value:surface.texture}, depth:{value:surface.depthTexture} },
      vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader: `
        uniform sampler2D field;
        uniform sampler2D depth;
        void main(){
          ivec2 pixel = ivec2(gl_FragCoord.xy);
          gl_FragDepth = texelFetch(depth, pixel, 0).r;
          gl_FragColor = texelFetch(field, pixel, 0);
          #include <colorspace_fragment>
        }`,
      depthFunc:T.AlwaysDepth,depthTest:true,depthWrite:true, toneMapped:false,
    });
    screen = new T.Mesh(new T.PlaneGeometry(2,2),material);
    screen.frustumCulled=false;
  }
  function dispose() {
    surface?.dispose();
    material?.dispose();
    screen?.geometry.dispose();
    surface = screen = material = last = null;
    stable=0;
    built=false;
  }
  function draw(scene, camera, key, active) {
    renderer.getDrawingBufferSize(size);
    const {x:w,y:h}=size;
    if (!active || failed || w*h>capacity) {
      if(surface)dispose();
      return renderer.render(scene,camera);
    }
    if (surface && (w!==surface.width || h!==surface.height))dispose();
    if (key!==last || changed(camera.matrixWorldInverse,view) || changed(camera.projectionMatrix,projection)) {
      view.copy(camera.matrixWorldInverse);
      projection.copy(camera.projectionMatrix);
      last=key;
      built=false;
      stable=0;
    }
    // No extra passes while tracking the arrow or orbiting the bow.
    if (++stable < 3) return renderer.render(scene,camera);
    const fixed=[], actors=[];
    scene.traverseVisible(o=>{
      if(o.isMesh || o.isLine || o.isPoints)
        (o.userData.stageStatic?fixed:actors).push(o);
    });
    const background=scene.background, clear=renderer.autoClear;
    try {
      if (!surface) allocate(w,h);
      if(!built){
        for(const o of actors)o.visible=false;
        renderer.setRenderTarget(surface);
        const gl=renderer.getContext();
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer');
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        for(const o of actors)o.visible=true;
        built=true;
      }
      for(const o of fixed)o.visible=false;
      scene.background=null;
      renderer.render(screen,camera2D);
      renderer.autoClear=false;
      renderer.render(scene,camera);
    } catch(error){
      failed=true;
      console.warn('道場を直接描画します',error);
    } finally {
      if (renderer.getRenderTarget())renderer.setRenderTarget(null);
      for(const o of fixed)o.visible=true;
      for(const o of actors)o.visible=true;
      scene.background=background;
      renderer.autoClear=clear;
    }
    if(failed){
      dispose();
      renderer.render(scene,camera);
    }
  }
  return {draw,dispose};
}
