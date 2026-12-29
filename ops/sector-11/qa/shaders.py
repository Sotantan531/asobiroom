"""Link the live GLSL with no texture downloads or geometry builds."""
import json
from local import chrome, website, new_page

CHECK = """
import * as T from './engine/three.js';
import {materials} from './engine/shade.js';
import {encode,decode} from './engine/reflect.js';
import {Film} from './engine/develop.js';
import {air} from './scene/air.js';
import {fire} from './scene/fire.js';
import {buildMap} from './world/map.js';
import {vertexShader,fragmentShader} from './engine/sun.js';
const r=new T.WebGLRenderer({canvas:document.getElementById('world')});
const gl=r.getContext();
const scene=new T.Scene(), cam=new T.PerspectiveCamera(68,1,.035,120);
const {solid,glazing,uniforms}=materials({});
const film=new Film(r,buildMap());
air(scene,cam,uniforms);
fire(scene,{wicks:[]});
const plain=new T.PlaneGeometry();
for(const material of film.shaders)scene.add(new T.Mesh(plain,material));
for(const material of [solid,glazing,new T.ShaderMaterial({vertexShader,fragmentShader})]){
  scene.add(new T.Mesh(plain,material),new T.InstancedMesh(plain,material,3));
}
r.debug.onShaderError=(gl,p,v,f)=>{
   throw Error([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].filter(Boolean).join(' '));
};
r.compile(scene,cam);
const programs=r.info.programs.slice();
const flags=programs.map(p=>gl.getProgramParameter(p.program,gl.LINK_STATUS));
const bad=programs.filter((p,i)=>!flags[i]).map(p=>gl.getAttachedShaders(p.program).map(s=>gl.getShaderInfoLog(s)));
window.linked={errors:bad,linked:flags.filter(Boolean).length,total:flags.length,
  hdr:r.extensions.has('EXT_color_buffer_float'),version:gl.getParameter(gl.VERSION)};
// Render every packed surface normal and reflectivity level through the
// actual colour attachment. Read a pass/fail word for each round trip.
function trial(uHalf) {
  const w=1024,h=15;
  const target=new T.WebGLRenderTarget(w,h,{type:uHalf?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false});
  const out=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  const source=`
    vec2 p=floor(gl_FragCoord.xy);
    vec2 grad=(vec2(floor(p.x/32.),mod(p.x,32.))-16.)/103.;
    float power=(p.y+1.)*.1;
    power*=power;
    if(!uHalf)power=min(power,1.);
  `;
  const prop={vertexShader:'void main(){gl_Position=vec4(position.xy*2.,0.,1.);}',depthTest:false};
  const input=new T.ShaderMaterial({...prop,uniforms:{uHalf:{value:uHalf}},
    fragmentShader:encode+'void main(){'+source+'gl_FragColor=vec4(0.,0.,0.,reflectance(power,vec3(grad.x,1.,grad.y)));}'});
  const test=new T.ShaderMaterial({...prop,uniforms:{uHalf:{value:uHalf},field:{value:target.texture}},
    fragmentShader:'uniform sampler2D field;'+decode+'void main(){'+source+`
      vec3 value=reflectedSurface(gl_FragCoord.xy/vec2(1024.,15.));
      vec3 expected=vec3(uHalf?grad:vec2(0.),power);
      float delta=distance(value,expected);
      gl_FragColor=vec4(delta<(uHalf?.00001:.002)?1.:0.,0.,0.,1.);`+'}'});
  const group=new T.Scene();
  const mesh=new T.Mesh(plain,input);
  mesh.frustumCulled=false;
  group.add(mesh);
  r.setRenderTarget(target);r.render(group,cam);
  r.setRenderTarget(out);mesh.material=test;r.render(group,cam);
  const data=new Uint8Array(w*h*4);
  r.readRenderTargetPixels(out,0,0,w,h,data);
  let ok=0;
  for(let i=0;i<data.length;i+=4)if(data[i]===255)ok++;
  r.setRenderTarget(null);
  return {expected:w*h,passed:ok};
}
window.linked.roundtrip=[trial(false),...(window.linked.hdr?[trial(true)]:[])];
"""

if __name__ == '__main__':
    def expose(source):
        return source + '\nexport {vertexShader,fragmentShader};\n'

    with website({'game.js': CHECK, 'engine/sun.js': expose}) as url, chrome() as browser:
        page, errors = new_page(browser, 512, 320, show=True)
        page.goto(url)
        result = page.evaluate('window.linked')
        print(json.dumps(result))
        assert not errors, errors
        assert result and not result['errors'] and result['total'] == result['linked'] >= 17
        for test in result['roundtrip']:
            assert test['expected'] == test['passed'], test
