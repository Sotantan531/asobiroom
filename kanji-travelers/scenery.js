import * as T from '../billiards/vendor/three.module.min.js'
const { sin, cos, PI } = Math

// Mipmapped, tileable noise. Explicit LOD retains large scale variations
// when very close to a surface or when ripples become subpixel.
function turbulence(random) {
  const size = 256,
    data = new Uint8Array(size * size * 4)
  for (let i = 0; i < data.length; i++) data[i] = 255 * random()
  const texture = new T.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

const noise = `
uniform sampler2D speckle;
uniform float travel,seconds;
float mist(vec2 p){
 return dot(texture(speckle,p*.004),vec4(.4,.15,.05,.05))+
 texture(speckle,p*.012).g*.2+texture(speckle,p*.03).b*.15;
}
`
const flat = `
varying vec3 q;varying vec2 st;
void main(){
 q=position;st=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`

// Procedural sky pass. The texture contains far celestial bodies and sunlight.
// Animated caustics, turbulent cloud edges, lensing and space dust are in shader.
function atmosphere(uniforms, stage) {
  const material = new T.ShaderMaterial({
    uniforms,
    defines: { STAGE: stage },
    vertexShader: flat,
    fragmentShader:
      noise +
      `
   varying vec2 st;uniform sampler2D sky;
   void main(){
    vec2 uv=st;
    vec2 p=(uv-.5)*vec2(2.,1.);
    #if STAGE==11
      vec2 offset=p-vec2(0.,.07);
      float d=length(offset);
      uv+=offset*(.17*sin(seconds*1.7-58.*d)*exp(-abs(d-.27)*21.)+.018*sin(13.*d+seconds));
    #endif
    vec3 c=texture2D(sky,uv).rgb;
    #if STAGE>=12
      vec2 u=vec2(p.x/(1.35-p.y),p.y);
      float shaft=mist(vec2(u.x*27.+sin(seconds*.7),p.y*1.25+seconds*.35));
      vec2 k=p*vec2(48.,172.)+seconds*.76;
      float caustic=1.-abs(mist(k)*2.-1.);
      c*=vec3(.36,.55,.71)+shaft*shaft*2.;
      c+=vec3(.22,.86,1.)*pow(caustic,12.)*smoothstep(.16,.5,p.y)*.73;
      c+=vec3(.045,.36,.72)*smoothstep(.42,.81,shaft)*smoothstep(-.3,.4,p.y);
      #if STAGE==14
        c*=.054;
      #endif
      #if STAGE==15
        c*=.54;
        c+=vec3(.72,.041,.004)*exp(-6.*abs(abs(p.x)-.31)-11.*abs(p.y+.09));
      #endif
    #elif STAGE==6 || STAGE==7 || STAGE==10 || STAGE==11
      vec2 u=p*11.;
      float swirl=mist(u);
      float ribbons=mist(7.*u+vec2(swirl*4.,swirl*5.));
      float aurora=abs(p.y-.06-.16*cos(p.x*10.)+.45*(swirl-.5));
      float dust=max(0.,swirl+ribbons*.8-.74);
      vec3 tint=mix(vec3(.61,.02,1.),vec3(.01,.67,1.),smoothstep(.18,.82,swirl));
      float mask=1.;
      #if STAGE==10
       mask=smoothstep(-.145,-.083,p.y)*smoothstep(.12,.14,length(p-vec2(.366,.231)));
       // Earth, seen through the blue light at the limb.
       float land=length(p-vec2(0.,-1.53))-1.404;
       c+=vec3(.26,.88,1.)*exp(-abs(land)*57.);
       if(land<-.01){
         vec2 a=vec2(p.x*32.,sqrt(abs(land))*82.)+seconds*.1;
         float v=mist(a+6.*swirl)+.29*mist(a*6.);
         c=mix(c,vec3(.075,.35,.17),smoothstep(.6,.8,v)*.68);
         c+=vec3(.67,.82,1.)*smoothstep(.76,1.,v);
       }
      #elif STAGE==11
       mask=smoothstep(.24,.28,d);
       c+=vec3(1.,.29,.055)*(2.*exp(-abs(d-.25)*72.)+.19*exp(-abs(p.y-.07-.39*p.x)*32.));
      #endif
      c+=mask*tint*dust*dust*(.3+5.*exp(-13.*aurora));
      c+=mask*smoothstep(.91,1.,texture(speckle,p*2.).g)*(.04+.08*ribbons);
    #else
      vec2 u=vec2(p.x,1.)*5./max(.08,p.y+.09)+seconds*.04;
      float cl=mist(u)+.22*mist(u*5.);
      c=mix(c,vec3(.89,.96,1.),smoothstep(.67,.91,cl)*smoothstep(-.08,.14,p.y)*.66);
      #if STAGE==9
        c+=vec3(.54,.47,1.)*exp(-120.*abs(p.x-.25-.16*p.y-.16*(mist(p*35.)-.5)))*pow(max(0.,sin(seconds*1.8)),23.);
      #endif
    #endif
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(372, 186), material)
  mesh.position.z = -170
  return mesh
}

function stream(uniforms, stage) {
  const material = new T.ShaderMaterial({
    uniforms,
    defines: { STAGE: stage },
    vertexShader: flat,
    fragmentShader:
      noise +
      `
   uniform sampler2D sky;
   varying vec3 q;
   void main(){
     vec2 u=vec2(q.x,q.z-travel);
     vec2 l=u*vec2(.011,.026);
     vec2 a=texture(speckle,l+seconds*.009).xy;
     vec2 b=texture(speckle,l*2.1-seconds*.016).zw;
     vec2 f=texture(speckle,l*4.5+seconds*.007).xy;
     vec2 wave=(a-.5)*.14+(b-.5)*.092+(f-.5)*.05;
     vec3 eye=normalize(q);
     vec3 dir=reflect(eye,normalize(vec3(wave.x,1.,wave.y)));
     vec2 uv=dir.xy/max(.05,-dir.z);
     vec3 skyLight=texture(sky,vec2(.46,.91)*uv+.5).rgb;
     float edge=abs(q.x+wave.x*9.);
     float treeline=mist(vec2(u.y*.7,uv.y*10.));
     float canopy=smoothstep(3.3,4.6,edge+treeline+1.6*wave.y+sin(u.y*.86)*.34);
     vec3 leaves=STAGE==0?vec3(.93,.32,.47):vec3(.19,.41,.088);
     vec3 shore=mix(vec3(.018,.027,.068),leaves,smoothstep(.38,.79,treeline));
     float fresnel=.26+.68*pow(1.+eye.y,3.);
     vec3 c=mix(vec3(.005,.065,.12),mix(skyLight,shore,canopy),fresnel);
     float lane=abs(uv.x+.35);
     c+=vec3(1.,.68,.27)*exp(-9.*lane)*smoothstep(.43,.81,a.x)*.62;
     float sparkle=max(dot(dir,normalize(vec3(-.35,.28,-1.))),0.);
     c+=vec3(2.6,2.,1.4)*pow(sparkle,222.);
     c+=vec3(.41,.65,.94)*smoothstep(.075,.138,wave.y+f.x*.02);
     c+=vec3(.4,.68,.87)*smoothstep(.74,.88,a.y)*smoothstep(4.,5.,edge);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
   }`,
  })
  return new T.Mesh(new T.PlaneGeometry(120, 110).rotateX(-PI / 2).translate(0, -4, -52), material)
}

function leaves(pink, r) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  for (let i = 0; i < 480; i++) {
    const a = r() * 2 * PI,
      d = Math.sqrt(r()) * 102
    const x = 128 + cos(a) * d,
      y = 128 + sin(a) * d * 0.82
    const top = Math.min(1, Math.max(0, 1 - y / 210 + r() * 0.48))
    g.strokeStyle = pink ? '#65283e' : '#282b0a'
    if (i < 30) {
      g.beginPath()
      g.moveTo(128, 242)
      g.quadraticCurveTo(128, 141, x, y)
      g.lineWidth = 2
      g.stroke()
    }
    g.fillStyle = pink
      ? 'hsl(' + (330 + r() * 20) + ' 91% ' + (32 + 67 * top) + '%)'
      : 'hsl(' + (73 + r() * 53) + ' 83% ' + (12 + 50 * top) + '%)'
    g.beginPath()
    for (let k = 0; k < (pink ? 5 : 2); k++) {
      const b = a + (k * 2 * PI) / 5
      g.ellipse(x + 6 * cos(b), y + 6 * sin(b), pink ? 6 : 13, pink ? 4 : 3, b, 0, 2 * PI)
    }
    g.fill()
    if (pink) {
      g.fillStyle = '#ffda81'
      g.fillRect(x - 1, y - 1, 2, 2)
    }
  }
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

// Shared shading for instanced scenery. The detail coordinates follow the
// original meshes through the course wrap, not the camera.
export function scenery(root, map, stage, r) {
  const noiseMap = turbulence(r)
  const uniforms = {
    speckle: { value: noiseMap },
    sky: { value: map },
    travel: { value: 0 },
    seconds: { value: 0 },
  }
  const foliage = [0, 4, 8].includes(stage) ? leaves(stage === 0, r) : null
  root.add(atmosphere(uniforms, stage))
  if (stage === 0 || stage === 4) root.add(stream(uniforms, stage))
  function material(geo, lit) {
    if (geo === 'leaf') return new T.MeshBasicMaterial({ map: foliage, alphaTest: 0.32, side: T.DoubleSide })
    if (lit) return new T.MeshBasicMaterial()
    const mat = new T.MeshLambertMaterial()
    mat.defines = { STAGE: stage }
    if (geo === 'palm') mat.side = T.DoubleSide
    mat.customProgramCacheKey = () => 'land-' + stage
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        'varying vec3 land;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       land=mvPosition.xyz;
     `,
        )
      shader.fragmentShader =
        noise +
        'varying vec3 land;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
      vec3 v=land-vec3(0.,0.,travel);
      vec2 uv=vec2(v.x+v.z*.8,v.y+v.z*.41-v.x*.56);
      vec3 grit=texture(speckle,uv*.085).rgb;
      float stains=texture(speckle,uv*.012).g;
      float occlusion=smoothstep(-4.6,2.,v.y);
      outgoingLight*= (.33+.69*occlusion)*(.35+.72*stains+dot(grit,vec3(.206)));
      outgoingLight+=max(0.,normal.y)*vec3(.026,.031,.051)*occlusion;
      #if STAGE>=12
        vec2 waves=uv*.27+seconds*.034;
        float c=1.-abs(mist(waves*13.)*2.-1.);
        outgoingLight*=vec3(.49,.71,.96);
        outgoingLight+=vec3(.045,.32,.52)*pow(c,9.)*max(.1,normal.y)*float(STAGE<14);
        #if STAGE==15
          float magma=exp(-1.25*abs(abs(v.x)-5.+sin(v.z)+.55*(stains-.5)))*max(0.,-v.y*.35);
          outgoingLight+=vec3(1.5,.093,.008)*magma*(.28+.78*grit.r);
          outgoingLight+=vec3(1.5,.31,.02)*magma*pow(1.-abs(stains*2.-1.),12.);
        #endif
      #elif STAGE==10 || STAGE==11
        outgoingLight*=.48+stains*stains*1.35;
        outgoingLight+=vec3(.32,.27,.48)*pow(1.-abs(dot(normal,normalize(land))),3.);
      #elif STAGE==1 || STAGE==2 || STAGE==13
        outgoingLight+=vec3(.78,.36,.05)*max(0.,normal.x*sign(v.x)*-1.)*pow(max(0.,sin(v.z*.7854)),8.)*.6;
      #endif
      #include <opaque_fragment>
     `,
        )
    }
    return mat
  }
  return {
    material,
    update(t, d) {
      uniforms.seconds.value = t
      uniforms.travel.value = d
    },
    dispose() {
      noiseMap.dispose()
      foliage?.dispose()
    },
  }
}

// Layered radial profile with valleys that guide the snow and incandescent
// streams down the mountainside. Color interpolation follows each ridge.
export function peak(x, z, width, height, snow, random) {
  const geom = new T.BufferGeometry()
  const pos = [],
    color = [],
    index = []
  const around = 96,
    rings = 22
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    for (let j = 0; j < around; j++) {
      const a = (2 * PI * j) / around
      const ridge = cos(13 * a) + cos(22 * a + 0.4) + sin(a * 7 - t)
      const radius = width * (0.062 + 0.44 * t ** 1.43) * (1 + 0.043 * ridge + 0.023 * random())
      const h = height * (1 - t + 0.031 * random() + 0.015 * ridge)
      pos.push(radius * cos(a), h, radius * sin(a))
      const icy = t < 0.18 + 0.13 * random() + 0.05 * ridge
      const lava = t === 0 || (sin(13 * a + t * 2 + random() * 0.8) > 0.88 && t < 0.73 + 0.26 * random())
      const c = new T.Color(snow ? (icy ? 0xeafaff : 0x225294) : lava ? 0xff4405 : 0x120d29)
      if (lava && !snow) {
        c.r = 2.9
        c.g = 0.04 + 0.65 * random()
      } else c.multiplyScalar(0.6 + random() * 0.47 + 0.14 * ridge)
      color.push(...c.toArray())
      const k = i * around + j,
        n = i * around + ((j + 1) % around)
      if (i < rings) index.push(k, n, k + around, n, n + around, k + around)
    }
  }
  geom.setIndex(index)
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geom.computeVertexNormals()
  const mesh = new T.Mesh(geom, new T.MeshLambertMaterial({ vertexColors: true, fog: false }))
  mesh.position.set(x, -5, z)
  return mesh
}

export function eaves() {
  const geo = new T.CylinderGeometry(0.15, 0.71, 1, 4, 4).rotateY(PI / 4).toNonIndexed()
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const radius = Math.hypot(p.getX(i), p.getZ(i))
    p.setY(i, p.getY(i) + 0.28 * Math.pow(radius / 0.71, 4))
  }
  geo.computeVertexNormals()
  return geo
}

export function vapor(stage, r) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  for (let i = 0; i < 86; i++) {
    const a = r() * 2 * PI,
      d = Math.sqrt(r()) * 83
    const x = 128 + cos(a) * d,
      y = 128 + sin(a) * d
    const k = 14 + 29 * r()
    const f = g.createRadialGradient(x, y, 0, x, y, k)
    const col =
      stage === 9
        ? y > 145
          ? '#b98399'
          : '#fff1de'
        : stage === 15
          ? '#5881aa'
          : y > 150
            ? '#854145'
            : '#4c4662'
    f.addColorStop(0, col + 'ad')
    f.addColorStop(0.62, col + '63')
    f.addColorStop(1, col + '00')
    g.fillStyle = f
    g.fillRect(x - k, y - k, k * 2, k * 2)
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function fishShape() {
  const section = [
    [-0.54, 0.28],
    [-0.38, 0.059],
    [-0.24, 0.09],
    [-0.06, 0.21],
    [0.17, 0.226],
    [0.38, 0.14],
    [0.54, 0.016],
  ]
  const p = [],
    tri = [],
    colors = []
  for (let i = 0; i < section.length; i++) {
    const [x, h] = section[i]
    for (let j = 0; j < 10; j++) {
      const a = (j * PI) / 5,
        k = i * 10 + j,
        n = i * 10 + ((j + 1) % 10)
      p.push(x, h * cos(a), h * 0.52 * sin(a))
      const c = i === 2 || i === 4 ? 0.24 : i === 1 ? 0.54 : 1
      colors.push(c, c, c)
      if (i) tri.push(k, k - 10, n, n, k - 10, n - 10)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(tri)
  g.computeVertexNormals()
  return g
}

// Swept, tapered sections along a quadratic neck centerline.
export function neck() {
  const curve = new T.QuadraticBezierCurve3(
    new T.Vector3(0, 0, 0),
    new T.Vector3(0, 2.71, 0),
    new T.Vector3(2.16, 4.34, 0),
  )
  const g = new T.TubeGeometry(curve, 16, 1, 10, false)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 11) / 16,
      c = curve.getPointAt(t)
    const v = new T.Vector3().fromBufferAttribute(p, i).lerp(c, 0.48 + 0.35 * t)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

export function palm() {
  const g = new T.PlaneGeometry(0.74, 1, 2, 10)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5,
      x = p.getX(i)
    p.setXYZ(i, x * (0.06 + sin(PI * t) ** 0.75), 1.65 * t - 2.1 * t * t - 0.43 * Math.abs(x), -t)
  }
  g.computeVertexNormals()
  return g
}
