import * as T from '../billiards/vendor/three.module.min.js'

// Distant tables soften gradually while hands, belt and food remain in focus.
// A single lookup into a linear-light mip chain avoids a full-screen tap kernel.
export function lens(renderer) {
  let buffer, edges
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    frustum: { value: new T.Vector2() },
    shading: { value: null },
    invSize: { value: new T.Vector2() },
    relief: { value: 0 },
    frame: { value: null },
    depth: { value: null },
    focus: { value: 0 },
    pixel: { value: new T.Vector2() },
    dof: { value: false },
    px: { value: 1 },
  }
  const vertexShader = 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const viewport = new T.PlaneGeometry(2, 2)
  // A short contact pass, half resolution. The depth stays in the
  // texture for an edge-aware resolve, so fingertips do not leave halos.
  const contact = new T.Mesh(
    viewport,
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader,
      fragmentShader: `
      varying vec2 p;
      uniform sampler2D depth;
      uniform vec2 frustum;
      vec3 eyePoint(vec2 uv) {
        float d=.18/(18.-texture2D(depth,uv).r*17.99);
        return d*vec3((uv-.5)*frustum, -1.);
      }
      void main(){
        vec3 pos=eyePoint(p);
        float z=-pos.z;
        vec3 n=cross(dFdx(pos),dFdy(pos));
        n*=inversesqrt(max(dot(n,n),1.e-24));
        if(z>=1.62 || n.z<.05){gl_FragColor=vec4(1.);return;}
        float r=clamp(.062*z,.022,.079);
        float phase=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 rayStep=vec2(cos(phase),sin(phase))*r/(z*frustum);
        float s=0.;
        for(int i=0;i<12;i++) {
          vec3 ray=eyePoint(p+rayStep*((float(i)+1.)/12.))-pos;
          float d=dot(ray,ray);
          float facing=clamp(dot(ray,n)*inversesqrt(max(d,1e-9))-.08,0.,1.);
          s+=facing*(1.-smoothstep(.16,2.,d/(r*r)));
          rayStep=mat2(-.73737,.67549,-.67549,-.73737)*rayStep;
        }
        float occ=min(.50,s*.108)*(1.-smoothstep(.92,1.62,z));
        gl_FragColor=vec4(1.-occ,z*.55,0.,1.);
      }`,
    }),
  )
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader,
    fragmentShader: `
    varying vec2 p;
    uniform sampler2D frame,depth;
    uniform float focus,px,relief;
    uniform vec2 pixel;
    uniform bool dof;
    // Edge direction from diagonal luma taps. Work directly in the same
    // linear buffer as the lens and keep the centre contrast on flat areas.
    float luminance(vec2 stepUV) {
      vec3 c=textureLod(frame,p+stepUV*pixel,0.).rgb;
      float y=dot(c,vec3(.2126,.7152,.0722));
      return y/(y+0.38);
    }
    vec3 smoothEdge(vec3 centre){
      float a=luminance(vec2(-1.,1.)), b=luminance(vec2(1.,1.));
      float c=luminance(vec2(-1.,-1.)), d=luminance(vec2(1.,-1.));
      float contrast=max(max(a,b),max(c,d))-min(min(a,b),min(c,d));
      if(contrast<.045)return centre;
      vec2 dir=vec2((a+b)-(c+d),(a+c)-(b+d));
      float mag=max(abs(dir.x),abs(dir.y));
      vec2 h=pixel*dir*(.95/max(.073,mag));
      vec3 filtered=.5*(textureLod(frame,p-h,0.).rgb+textureLod(frame,p+h,0.).rgb);
      return mix(centre,filtered,.68*smoothstep(.04,.23,contrast));
    }
    uniform sampler2D shading;
    uniform vec2 invSize;
    float occlusion(float z){
      vec2 sum=vec2(.001);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 tap=vec2(x,y);
        vec2 sampleRG=texture2D(shading,p+tap*invSize*1.06).rg;
        float weight=(1.-smoothstep(.002,.018,abs(sampleRG.g-z*.55)))*(1.-.28*dot(tap,tap));
        sum+=vec2(sampleRG.r,1.)*weight;
      }
      return sum.x/sum.y;
    }
    void main(){
      float z=.18/(18.-texture2D(depth,p).r*17.99);
      float blur=dof?smoothstep(.75+focus,3.4+focus,z):0.;
      vec3 color=textureLod(frame,p,log2(1.+blur*px)).rgb;
      if(blur<.18)color=mix(smoothEdge(color),color,smoothstep(.02,.18,blur));
      if(relief>.5&&z<1.62)color*=occlusion(z);
      float vig=smoothstep(.19,.75,length(p-.5));
      color*=1.025-.34*vig;
      if(dof)color+=vec3(1.,.55,.23)*.12*max(textureLod(frame,p,4.4).r-.68,0.);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  scene.add(new T.Mesh(viewport, material))
  const size = new T.Vector2()
  const capable =
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  return (world, eye, on, focus, detailed = false) => {
    if (!detailed && edges) {
      edges.dispose()
      edges = uniforms.shading.value = null
    }
    if (!capable) {
      renderer.render(world, eye)
      return
    }
    renderer.getDrawingBufferSize(size)
    const { x: w, y: h } = size
    // Low and medium skip the mip chain. All levels share the same world
    // shaders, so switching quality does not force an ACES recompile.
    if (buffer && buffer.texture.generateMipmaps !== on) {
      buffer.dispose()
      buffer = null
    }
    if (!buffer) {
      buffer = new T.WebGLRenderTarget(w, h, {
        type: T.HalfFloatType,
        generateMipmaps: on,
        minFilter: on ? T.LinearMipmapLinearFilter : T.LinearFilter,
        depthTexture: new T.DepthTexture(w, h),
      })
      uniforms.frame.value = buffer.texture
      uniforms.depth.value = buffer.depthTexture
    }
    buffer.setSize(w, h)
    uniforms.pixel.value.set(1 / w, 1 / h)
    uniforms.dof.value = on
    uniforms.px.value = clampLens(h * 0.0031)
    uniforms.focus.value = focus
    renderer.setRenderTarget(buffer)
    renderer.render(world, eye)
    uniforms.relief.value = detailed ? 1 : 0
    if (detailed) {
      const f = 2 * Math.tan((eye.fov * Math.PI) / 360)
      uniforms.frustum.value.set(eye.aspect * f, f)
      const x = Math.ceil(w * 0.5),
        y = Math.ceil(h * 0.5)
      if (!edges) edges = new T.WebGLRenderTarget(x, y, { depthBuffer: false })
      edges.setSize(x, y)
      renderer.setRenderTarget(edges)
      renderer.render(contact, camera)
      uniforms.shading.value = edges.texture
      uniforms.invSize.value.set(1 / x, 1 / y)
    }
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  }
}
function clampLens(n) {
  return Math.min(6.4, Math.max(1.4, n))
}
