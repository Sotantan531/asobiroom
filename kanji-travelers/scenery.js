import { landmarkMaterial } from './landmarks.js'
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
        c*=.091;
        c+=vec3(.003,.037,.148)*exp(-8.*length(p));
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
         c=mix(c,vec3(.05,.235,.098),smoothstep(.6,.8,v)*.78);
         float cyclone=mist(a*2.4+swirl);
         c+=vec3(.56,.63,.78)*smoothstep(.65,.868,cyclone+.13*sin(a.y*.46));
         c+=vec3(.67,.82,1.)*smoothstep(.76,1.,v);
       }
      #elif STAGE==11
       mask=smoothstep(.24,.28,d);
       c+=vec3(1.,.29,.055)*(2.*exp(-abs(d-.25)*72.)+.19*exp(-abs(p.y-.07-.39*p.x)*32.));
      #endif
      #if STAGE==11
       // Hot, streaked accretion flow, front and strongly lensed rear limb.
       vec2 acc=mat2(.921,-.389,.389,.921)*offset;
       float warped=length(vec2(acc.x,acc.y*5.8));
       float angle=atan(acc.y,acc.x)+seconds*.45;
       vec2 polar=vec2(warped*110.,3.*sin(angle+warped*6.));
       float temp=mist(polar+vec2(seconds*3.,0.));
       float glow=smoothstep(.16,.26,warped)*(1.-smoothstep(.32,.53,warped));
       glow*=1.-smoothstep(.017,.068,acc.y);
       c+=vec3(2.8,1.12,.34)*glow*temp*temp;
       c+=vec3(1.,.3,.065)*exp(-88.*abs(d-.231))*(.82+.37*sin(angle*8.));
      #endif
      c+=mask*tint*dust*dust*(.3+5.*exp(-13.*aurora));
      c+=mask*smoothstep(.91,1.,texture(speckle,p*2.).g)*(.04+.08*ribbons);
    #else
      vec2 u=vec2(p.x,1.)*5./max(.08,p.y+.09)+seconds*.04;
      float cl=mist(u)+.22*mist(u*5.);
      c=mix(c,vec3(.89,.96,1.),smoothstep(.67,.91,cl)*smoothstep(-.08,.14,p.y)*.66);
      #if STAGE==0 || STAGE==4 || STAGE==5 || STAGE==8
        float ridge=mist(vec2(p.x*12.,1.3))*.27+.068*sin(8.81*p.x)-.056;
        vec3 farRock=STAGE==5?vec3(.28,.074,.082):vec3(.08,.16,.297);
        vec3 closeRock=STAGE==5?vec3(.12,.026,.043):vec3(.014,.12,.117);
        c=mix(c,farRock,.76*(1.-smoothstep(ridge,ridge+.008,p.y)));
        float cliff=mist(vec2(p.x*25.,2.75))*.27-.096;
        c=mix(c,closeRock,.71*(1.-smoothstep(cliff,cliff+.008,p.y)));
      #endif
      #if STAGE==9 || STAGE==3
        // Advect the lower cloud layer below the path, with its own
        // perspective and density rather than extending the sky gradient.
        float depth=max(.04,-p.y+.022);
        vec2 base=vec2(p.x,1.)/depth+vec2(.01*seconds,travel*.041);
        float cumulus=mist(base*1.45)+.26*mist(base*7.);
        vec3 violet=STAGE==3?vec3(.089,.36,.78):vec3(.3,.055,.23);
        vec3 peach=STAGE==3?vec3(.97,1.,1.):vec3(1.,.62,.33);
        vec3 bank=mix(violet,peach,smoothstep(.39,.88,cumulus));
        c=mix(c,bank,smoothstep(.041,.196,depth));
      #endif
      #if STAGE==9
        c=mix(c,c/(.89+c*.63),smoothstep(.044,.21,p.y));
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
     float run=abs(q.x)-.8*(-q.z-4.);
     float wake=exp(-abs(run+.43*a.x)*1.84)*smoothstep(1.7,3.8,edge);
     c+=vec3(.42,.74,.95)*wake*(.08+smoothstep(.41,.72,b.y));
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
      ? 'hsl(' + (325 + r() * 25) + ' 89% ' + (49 + 51 * top) + '%)'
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
    if (geo === 'burn') return sprites(uniforms, 1)
    if (geo === 'aura') return sprites(uniforms, 2)
    if (geo === 'falls') return sprites(uniforms, 3)
    if (geo === 'spray') return sprites(uniforms, 4)
    if (geo === 'fish') {
      const fin = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
      fin.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader =
          'uniform float seconds;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
          #include <begin_vertex>
          transformed.z+=pow(max(.0,-position.x),1.7)*.53*sin(seconds*10.1+position.x*7.+instanceMatrix[3].z);
        `,
          )
      }
      return fin
    }
    if (geo.startsWith('land')) return landmarkMaterial(uniforms, stage)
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
      #if STAGE==0 || STAGE==5
        // Tiled stone banks, clay tile ridges and warm light near eaves.
        float roofMask=step(.35,normal.y)*step(-2.,v.y);
        outgoingLight*=1.-roofMask*.34*smoothstep(.69,.92,sin(33.*(abs(normal.x)>abs(normal.z)?v.z:v.x)));
        float torch=exp(-abs(v.y+1.)-abs(abs(v.x)-5.1))*pow(.5+.5*cos(v.z*1.571),4.);
        outgoingLight+=vec3(.84,.144,.041)*torch;
        #if STAGE==5
          float blaze=exp(-.41*abs(v.y-1.9)-.51*abs(abs(v.x)-6.7))*(.79+.13*sin(seconds*9.1+v.z));
          outgoingLight+=vec3(.95,.142,.013)*blaze;
        #endif
      #elif STAGE==3
        float goldEdge=pow(abs(sin(v.y*4.19)),16.);
        outgoingLight*=.68+.28*goldEdge+.31*stains;
        outgoingLight+=vec3(.21,.112,.018)*goldEdge;
      #elif STAGE==6
        float gloss=.34+.29*grit.b+.21*stains;
        float track=exp(-abs(abs(v.x)-3.+grit.x*.19)*1.7);
        outgoingLight+=mix(vec3(0.,.21,.51),vec3(.55,.02,.34),step(.0,v.x))*gloss*track;
        vec2 cityUV=vec2((abs(normal.x)>.1?v.z:v.x)*2.,v.y*1.94);
        vec2 panes=abs(fract(cityUV)-.5);
        float office=step(panes.x,.34)*step(panes.y,.24)*step(.83,texture(speckle,floor(cityUV)*.004).r);
        outgoingLight+=office*vec3(.12,.4,.69)*(1.-abs(normal.y));
      #elif STAGE==8
        float runway=exp(-2.3*abs(abs(v.x)-3.75))*smoothstep(.15,1.,cos(v.z*1.571));
        outgoingLight+=vec3(.018,.42,.85)*runway;
      #endif
      #if STAGE>=12
        vec2 waves=uv*.27+seconds*.034;
        float c=1.-abs(mist(waves*13.)*2.-1.);
        outgoingLight*=vec3(.49,.71,.96);
        outgoingLight+=vec3(.045,.32,.52)*pow(c,9.)*max(.1,normal.y)*float(STAGE<14);
        #if STAGE==14
          float light=pow(max(0.,sin(v.z*.781+1.1+seconds*.2)),9.);
          outgoingLight+=vec3(.017,.163,.414)*light*exp(-.6*abs(abs(v.x)-5.)-.56*abs(v.y+3.));
          outgoingLight+=vec3(.056,.029,.16)*smoothstep(.72,.94,stains)*smoothstep(.1,.9,normal.y);
        #endif
        #if STAGE==15
          float melt=sin(v.z*1.51+2.*stains+v.x*2.3)+.31*cos(v.x*3.1+v.z);
          float fissure=exp(-22.*abs(melt))*(.81+.19*cos(seconds*2.65+v.z));
          outgoingLight+=vec3(3.,.26,.026)*fissure*smoothstep(2.,4.1,-v.y)*smoothstep(.22,.69,stains);
          float magma=exp(-1.25*abs(abs(v.x)-5.+sin(v.z)+.55*(stains-.5)))*max(0.,-v.y*.35);
          outgoingLight+=vec3(1.5,.093,.008)*magma*(.28+.78*grit.r);
          outgoingLight+=vec3(1.5,.31,.02)*magma*pow(1.-abs(stains*2.-1.),12.);
        #endif
      #elif STAGE==10 || STAGE==11
        float pock=smoothstep(.48,.56,stains);
        outgoingLight*=.34+stains*stains*1.08+.42*pock+.18*grit.g;
        outgoingLight+=vec3(.95,.36,.13)*max(0.,dot(normal,normalize(vec3(-.61,.56,-.24))))*stains;

        outgoingLight+=vec3(.32,.27,.48)*pow(1.-abs(dot(normal,normalize(land))),3.);
      #elif STAGE==1 || STAGE==2
        // Running masonry bond with a thin, warm worn edge.
        vec2 brick=vec2((abs(normal.z)>.6?v.x:v.z)*.69,(abs(normal.y)>.61?v.x:v.y)*1.46);
        brick.x+=mod(floor(brick.y),2.)*.5;
        float edge=max(abs(fract(brick.x)-.5),abs(fract(brick.y)-.5));
        outgoingLight*=1.-smoothstep(.447,.489,edge)*.39*float(STAGE==2||abs(normal.y)<.46);
        float shadow=pow(.5+.5*cos((v.z-3.8+.54*v.x)*.7854),3.)*smoothstep(1.1,6.7,abs(v.x));
        outgoingLight*=1.-shadow*.59*step(.74,normal.y);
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
  const geo = new T.CylinderGeometry(0.15, 0.71, 1, 16, 3).rotateY(PI / 4).toNonIndexed()
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const radius = Math.hypot(p.getX(i), p.getZ(i))
    const ratio = (0.7071 * radius) / Math.max(0.001, Math.abs(p.getX(i)), Math.abs(p.getZ(i)))
    const rise = 0.18 * (radius / 0.71) ** 4 + 0.36 * ratio ** 4 * radius
    p.setXYZ(i, p.getX(i) * ratio, p.getY(i) + rise, p.getZ(i) * ratio)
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
      const c = (i === 2 || i === 4 ? 0.17 : i === 1 ? 0.46 : 1.24) * (0.91 - 0.32 * cos(a))
      colors.push(c, c, c)
      if (i) tri.push(k, k - 10, n, n, k - 10, n - 10)
    }
  }
  // Fins and eyes share the body buffer so a school stays one draw call.
  const fin = (a, b, c, light) => {
    const k = p.length / 3
    p.push(...a, ...b, ...c)
    tri.push(k, k + 1, k + 2)
    colors.push(1, 1, 1, 0.2, 0.2, 0.2, light, light, light)
  }
  for (const k of [-1, 1]) {
    for (const [z, rad, v] of [
      [0.087, 0.051, 3],
      [0.095, 0.029, 0.005],
    ]) {
      const center = p.length / 3
      p.push(0.326, 0.053, z * k)
      colors.push(v, v, v)
      for (let j = 0; j < 10; j++) {
        p.push(0.326 + rad * cos(j * 0.6283), 0.053 + rad * sin(j * 0.6283), z * k)
        colors.push(v, v, v)
        tri.push(center, center + j + 1, center + ((j + 1) % 10) + 1)
      }
    }
    fin([0.15, 0, k * 0.123], [0.096, -0.083, k * 0.12], [-0.092, -0.14, k * 0.247], 0.35)
    fin([-0.26, 0, 0], [-0.42, 0.09 * k, 0], [-0.638, 0.291 * k, 0], 0.76)
  }
  fin([-0.17, 0.155, 0], [0.183, 0.199, 0], [-0.19, 0.338, 0], 0.31)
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

// Translucent, animated surfaces share the same coarse-to-fine density field
// as the sky and river. Depth testing keeps them behind physical railings.
function sprites(uniforms, kind) {
  const material = new T.ShaderMaterial({
    uniforms,
    defines: { SPRITE: kind },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: kind === 1 || kind === 2 ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
   varying vec2 st;
   varying float phase;
   void main(){
     st=uv;
     vec4 p=instanceMatrix*vec4(position,1.);
     phase=instanceMatrix[3].x*.847;
     gl_Position=projectionMatrix*modelViewMatrix*p;
   }`,
    fragmentShader:
      noise +
      `
    varying vec2 st;
    varying float phase;
    void main(){
     vec2 p=st;
     float t=seconds+.74*phase;
     float x=(st.x-.5)*2.;
     #if SPRITE==1
       vec2 jitter=vec2(3.*p.x+phase,2.*p.y-t*3.);
       float tex=mist(jitter);
       float core=clamp((1.-abs(x+.4*(tex-.5)))*(1.-p.y)+tex*.57-.31,0.,1.);
       vec3 c=mix(vec3(1.,.027,.002),vec3(1.,.86,.07),smoothstep(.32,.81,core));
       float alpha=smoothstep(.04,.39,core)*smoothstep(0.,.12,p.y)*(1.-smoothstep(.66,1.,p.y))*(1.-smoothstep(.8,.99,abs(x)));
     #elif SPRITE==2
       float alpha=exp(-4.*dot((p-.5)*2.,(p-.5)*2.))*(.49+.11*sin(t*4.));
       vec3 c=vec3(1.,.2,.034);
     #elif SPRITE==3
       float foam=mist(vec2(p.x*14.,p.y*3.7+t*4.));
       float alpha=(.82+foam*.2)*(1.-smoothstep(.47,.94,abs(x)+.34*(foam-.6)))*smoothstep(.0,.064,p.y);
       vec3 c=mix(vec3(.012,.228,.46),vec3(.81,.99,1.),smoothstep(.19,.73,foam+.15*exp(-6.*p.y)));
     #else
       float f=mist(vec2(p.x*5.+phase,p.y*2.7-t*1.3));
       float alpha=pow(max(0.,1.-length((p-.5)*2.)),1.46)*(.51+f);
       vec3 c=vec3(.63,.91,1.);
     #endif
     gl_FragColor=vec4(c,alpha);
     #include <colorspace_fragment>
    }`,
  })
  material.forceSinglePass = true
  return material
}

// Eroded radial pits with a raised lip, cut into the mineral surface.
export function meteor() {
  const geo = new T.IcosahedronGeometry(0.5, 3)
  const p = geo.attributes.position
  const sites = [
    new T.Vector3(0.61, 0.17, 0.69).normalize(),
    new T.Vector3(-0.73, 0.58, 0.16).normalize(),
    new T.Vector3(0.28, -0.81, -0.66).normalize(),
  ]
  const v = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const { x, y, z } = v
    let rad =
      0.46 + 0.034 * sin(x * 16 + z * 7) + 0.036 * cos(y * 9 - z * 13) + 0.054 * sin(4.2 * z + x * 3.1)
    for (const loc of sites) {
      const d = v.distanceTo(loc)
      rad -= 0.121 * Math.exp(-21 * d * d)
      rad += 0.042 * Math.exp(-85 * (d - 0.31) ** 2)
    }
    p.setXYZ(i, x * rad, y * rad, z * rad)
  }
  geo.computeVertexNormals()
  return geo
}
