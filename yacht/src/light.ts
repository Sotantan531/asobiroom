import * as T from 'three'

// The room is reflected in the lacquer, brass and ivory at every camera
// angle. Generate one small linear HDR panorama for Three's PMREM filter.
function room() {
  const w = 256,
    h = 128
  const hdr = new Uint16Array(w * h * 4)
  const half = T.DataUtils.toHalfFloat
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h
      const light = (a: number, b: number, dx: number, dy: number) =>
        Math.max(0, Math.min(1, 12 * (1 - Math.max(Math.abs((u - a) / dx), Math.abs((v - b) / dy)))))
      const window = light(0.136, 0.66, 0.062, 0.14) * 5 + light(0.73, 0.67, 0.12, 0.042) * 3.6
      const rim = light(0.424, 0.58, 0.025, 0.077) * 3
      const ceiling = light(0.36, 0.91, 0.39, 0.047) * 2.5
      const i = (y * w + x) * 4
      hdr[i] = half(0.12 + window * 0.86 + rim * 1.3 + ceiling)
      hdr[i + 1] = half(0.1 + window * 0.93 + rim * 0.82 + ceiling * 0.96)
      hdr[i + 2] = half(0.08 + window + rim * 0.49 + ceiling * 0.85)
      hdr[i + 3] = half(1)
    }
  const map = new T.DataTexture(hdr, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}
export function lightStage(scene: T.Scene) {
  scene.background = new T.Color(0x251910)
  scene.environment = room()
  scene.environmentIntensity = 0.75
  const fill = new T.HemisphereLight(0xfff9eb, 0x85725d, 1.1)
  const key = new T.DirectionalLight(0xffedd4, 2.25)
  key.position.set(-0.135, 0.31, -0.066)
  key.castShadow = true
  key.shadow.camera.left = -0.171
  key.shadow.camera.right = 0.171
  key.shadow.camera.bottom = -0.171
  key.shadow.camera.top = 0.171
  key.shadow.camera.near = 0.075
  key.shadow.camera.far = 0.6
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.00017
  key.shadow.bias = -0.00007
  key.shadow.radius = 3.3
  const rim = new T.DirectionalLight(0xe0efff, 0.56)
  rim.position.set(0.24, 0.15, 0.07)
  scene.add(key, key.target, fill, rim)
  return key
}

// Bounce from the green wool falls off over the lower few millimetres of
// resin. The second shader models the penumbra of the lamp on the table.
export function floorBounce(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    'varying vec3 atCloth;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\natCloth=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  shader.fragmentShader =
    'varying vec3 atCloth;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float floorY=step(.083,max(atCloth.x,atCloth.z))*.004;
    float contact=smoothstep(.0,.007,max(0.,atCloth.y-floorY));
    outgoingLight*=mix(vec3(.21,.33,.26),vec3(1.),contact);
    // Keep dark pips legible even at the peak of an award highlight.
    outgoingLight-=totalEmissiveRadiance*(1.-smoothstep(.05,.52,diffuseColor.g));
    #include <opaque_fragment>`,
    )
}

export function lamp(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    'varying vec3 atTable;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\natTable=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  shader.fragmentShader =
    'varying vec3 atTable;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec2 delta=(atTable.xz-vec2(.014,-.003))*vec2(1.,1.1);
    float beam=1.-smoothstep(.02,.192,length(delta));
    outgoingLight*=.18+.82*beam;
    #include <opaque_fragment>`,
    )
}
