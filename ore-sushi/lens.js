import * as T from '../billiards/vendor/three.module.min.js'

// Distant tables soften gradually while hands, belt and food remain in focus.
// A single lookup into a linear-light mip chain avoids a full-screen tap kernel.
export function lens(renderer) {
  let buffer
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = { frame: { value: null }, depth: { value: null }, focus: { value: 0 }, px: { value: 1 } }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
    varying vec2 p;
    uniform sampler2D frame,depth;
    uniform float focus,px;
    void main(){
      float z=.18/(18.-texture2D(depth,p).r*17.99);
      float blur=smoothstep(.75+focus,3.4+focus,z);
      vec3 color=textureLod(frame,p,log2(1.+blur*px)).rgb;
      float vig=smoothstep(.19,.75,length(p-.5));
      color*=1.04-.24*vig;
      color+=vec3(1.,.55,.23)*.075*max(textureLod(frame,p,4.4).r-.68,0.);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  const size = new T.Vector2()
  const capable = renderer.extensions.has('EXT_color_buffer_float')
  return (world, eye, on, focus) => {
    if (!on || !capable) {
      if (buffer) {
        buffer.dispose()
        buffer = null
      }
      renderer.render(world, eye)
      return
    }
    renderer.getDrawingBufferSize(size)
    const { x: w, y: h } = size
    if (!buffer) {
      buffer = new T.WebGLRenderTarget(w, h, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
        depthTexture: new T.DepthTexture(w, h),
      })
      uniforms.frame.value = buffer.texture
      uniforms.depth.value = buffer.depthTexture
    }
    buffer.setSize(w, h)
    uniforms.px.value = clampLens(h * 0.0031)
    uniforms.focus.value = focus
    renderer.setRenderTarget(buffer)
    renderer.render(world, eye)
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  }
}
function clampLens(n) {
  return Math.min(6.4, Math.max(1.4, n))
}
