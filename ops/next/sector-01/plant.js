import * as T from '../../billiards/vendor/three.module.min.js';
import {gap,cell,arc,heading,pitch} from './corridor.js';
import {surfaces} from './plant-art.js';
import {facility} from './facility.js';
import {watchman} from './watchman.js';

const pi=Math.PI;
const axisY=new T.Vector3(0,1,0);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));

function reflection(renderer,scene,material,point,normal,index) {
  // Oblique near-plane projection. Mirror and floor sample the reflected
  // room, the inspection guard and moving hardware, never the other reflector.
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(index?512:320,index?320:184,{depthBuffer:true});
  const clip=new T.Plane().setFromNormalAndCoplanarPoint(normal,point);
  const uv=new T.Matrix4();
  const vector=new T.Vector3(),plane=new T.Plane(),c=new T.Vector4(),q=new T.Vector4();
  const opacity={value:0};
  material.customProgramCacheKey=()=> 'pumphouse-reflection-'+index;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{reflected:{value:target.texture},mirrorMatrix:{value:uv},reflectivity01:opacity});
    shader.vertexShader='uniform mat4 mirrorMatrix; varying vec4 reflectedPoint;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 object01 = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        object01 = instanceMatrix * object01;
      #endif
      reflectedPoint = mirrorMatrix * modelMatrix * object01;`);
    shader.fragmentShader='uniform sampler2D reflected; uniform float reflectivity01; varying vec4 reflectedPoint;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 st01 = reflectedPoint.xy / max(.002,reflectedPoint.w) * .5 + .5;
      float visible01 = step(0.,st01.x) * step(st01.x,1.) * step(0.,st01.y) * step(st01.y,1.);
      vec3 reflected01 = texture2D(reflected,clamp(st01,0.,1.)).rgb;
      float fresnel01 = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)),0.,1.),2.);
      outgoingLight = mix(outgoingLight,reflected01 * vec3(.86,.96,.99),
        visible01 * reflectivity01 * ${index?'0.84':'(.17 + .51*fresnel01) * smoothstep(.003,.036,diffuseColor.r)'});
      #include <opaque_fragment>`);
  };
  let ready=false,last=-10;
  return {
    material,opacity,target,
    get ready(){return ready;},
    update(camera,t,period) {
      if(t-last<period || clip.distanceToPoint(camera.position)<.05) return;
      last=t;
      mirror.position.copy(camera.position).addScaledVector(normal,-2*clip.distanceToPoint(camera.position));
      camera.getWorldDirection(vector).reflect(normal).add(mirror.position);
      mirror.up.copy(axisY).applyQuaternion(camera.quaternion).reflect(normal);
      mirror.lookAt(vector);
      mirror.near=camera.near;mirror.far=camera.far;
      mirror.updateMatrixWorld();
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      uv.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      plane.copy(clip).applyMatrix4(mirror.matrixWorldInverse);
      c.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
      const a=mirror.projectionMatrix.elements;
      q.set((Math.sign(c.x)+a[8])/a[0],(Math.sign(c.y)+a[9])/a[5],-1,(1+a[10])/a[14]);
      c.multiplyScalar(2/c.dot(q));
      a[2]=c.x;a[6]=c.y;a[10]=c.z+1-.001;a[14]=c.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      const previous=renderer.getRenderTarget();
      const clear=renderer.autoClear;
      renderer.setRenderTarget(target);renderer.autoClear=true;
      renderer.render(scene,mirror);
      renderer.setRenderTarget(previous);renderer.autoClear=clear;
      ready=true;
    },
  };
}
export function createScene(canvas,g,settings,lost) {
  const context=canvas.getContext('webgl2',{alpha:false,antialias:settings.quality==='high',powerPreference:'high-performance'});
  if(!context) throw Error('webgl2');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:settings.quality==='high'});
  const sky=0x101e22;
  renderer.setClearColor(sky);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1,.052,35);
  scene.fog=new T.FogExp2(sky,.068);
  const m=surfaces(T);
  const low=settings.quality==='eco';
  const high=settings.quality==='high';
  const automatic=!high && !low;
  const reduced=settings.reduced;
  const hemi=new T.HemisphereLight(0xa9c3d6,0x688b84,.94);
  scene.add(hemi);
  const spot=new T.SpotLight(0xffebc9,38,20,.492,.55,1.43);
  spot.castShadow=!low;
  renderer.shadowMap.enabled=!low;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  spot.shadow.mapSize.set(high?1024:512,high?1024:512);
  spot.shadow.bias=-.0004;spot.shadow.normalBias=.018;spot.shadow.radius=2.1;
  spot.shadow.camera.near=.18;spot.shadow.camera.far=20;
  scene.add(spot,spot.target);
  const architecture=facility(T,m,scene,g);
  const inspector=watchman(T,m,scene);
  const glass=new T.MeshStandardMaterial({color:0x586a6b,roughness:.26,metalness:.3});
  const windowPoint=cell(6,8);
  const plane=new T.Mesh(new T.PlaneGeometry(1.86,1.19),glass);
  plane.position.set(windowPoint.x+pitch*.5-.169,1.58,windowPoint.z);
  plane.rotation.y=-pi/2;
  const windowBack=new T.Mesh(new T.BoxGeometry(.129,1.34,2.01),m.iron);
  windowBack.position.copy(plane.position);windowBack.position.x+=.074;
  scene.add(plane,windowBack);
  const pool=low?null:reflection(renderer,scene,m.floor,new T.Vector3(0,.013,0),axisY,0);
  const mirror=low?null:reflection(renderer,scene,glass,plane.position,new T.Vector3(-1,0,0),1);
  const coin=new T.Mesh(new T.CylinderGeometry(.04,.04,.012,18),m.brass);
  scene.add(coin);
  const motes=new T.BufferGeometry();
  const cloud=new Float32Array(3*170);
  for(let i=0;i<cloud.length;i+=3){
    cloud[i]=Math.random()*7.8-3.9;cloud[i+1]=Math.random()*3.1-.8;cloud[i+2]=Math.random()*7.8-3.9;
  }
  motes.setAttribute('position',new T.BufferAttribute(cloud,3));
  const dust=new T.Points(motes,new T.PointsMaterial({size:.012,color:0xc3d1c8,transparent:true,opacity:.3,depthWrite:false}));
  scene.add(dust);
  const origin=new T.Vector3(),forward=new T.Vector3(),hand=new T.Vector3();
  let prev=-1,width=1,height=1,ratio=1,spent=0,count=0,disposed=false;
  function size() {
    width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);
    const target=high?2150000:low?415000:985000;
    ratio=Math.min(window.devicePixelRatio||1,high?2:low?1:1.54,Math.sqrt(target/(width*height)));
    renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);
    camera.aspect=width/height;
    camera.fov=clamp(72+Math.max(0,1-camera.aspect)*34,68,92);
    camera.updateProjectionMatrix();
  }
  function draw(g,now) {
    if(disposed || context.isContextLost()) return;
    const t=g.time,p=g.player;
    const motion=reduced?0:settings.bob*(g.hidden?.1:g.moving?1:.11);
    const phase=g.walk*pi/.79;
    const lean=motion*Math.sin(phase)*.022;
    origin.set(p.x,1.586+.029*Math.sin(phase*2)*motion,p.z);
    camera.position.copy(origin);
    camera.rotation.set(p.pitch,-p.yaw,lean*.31,'YXZ');
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    hand.set(.197,-.12,-.075).applyQuaternion(camera.quaternion).add(origin);
    spot.position.copy(hand);
    spot.target.position.copy(origin).addScaledVector(forward,6.7);
    spot.intensity=g.light?35:0;
    renderer.shadowMap.needsUpdate=!low && g.light;
    architecture(g,reduced);
    inspector(g);
    dust.visible=g.light && !reduced && !low;
    dust.position.set(p.x,1+.18*Math.sin(.39*t),p.z);
    dust.rotation.y=.023*t;
    coin.visible=!!g.throwing;
    if(coin.visible) {
      const b=g.throwing,u=clamp((t-b.start)/b.duration,0,1);
      coin.position.set(b.from.x+(b.x-b.from.x)*u,1.24*(1-u)+.76*Math.sin(pi*u),b.from.z+(b.z-b.from.z)*u);
      coin.rotation.set(t*18,t*32,t*21);
    }
    if(pool) {
      m.floor.visible=false;glass.visible=false;
      pool.update(camera,t,high?.058:ratio<.71?.26:.128);
      if(gap(windowPoint,p)<5.4 && Math.abs(arc(heading(p,plane.position),p.yaw))<1.33)
        mirror.update(camera,t,high?.045:.094);
      m.floor.visible=glass.visible=true;
      pool.opacity.value=pool.ready?1:0;mirror.opacity.value=mirror.ready?1:0;
    }
    renderer.render(scene,camera);
    if(automatic && prev>0 && now>prev && now-prev<3000) {
      // Back off on sustained software rendering without downgrading a
      // device solely because its first shader compile took a long time.
      if(now-prev>180 && count>2 && ratio>.49) {
        ratio=Math.max(.48,ratio*.76);
        renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);
      }
      spent+=now-prev;count++;
      if(count>=75){
        if(spent/count>26 && ratio>.63) {
          ratio=Math.max(.63,ratio*.85);
          renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);
        }
        spent=count=0;
      }
    }
    prev=now;
  }
  const loss=e=>{ e.preventDefault(); lost(); };
  canvas.addEventListener('webglcontextlost',loss);
  function dispose() {
    if(disposed) return;
    disposed=true;
    canvas.removeEventListener('webglcontextlost',loss);
    const resources=new Set();
    scene.traverse(obj=>{
      if(obj.geometry) resources.add(obj.geometry);
      if(obj.isInstancedMesh) resources.add(obj);
      if(obj.material) {
        resources.add(obj.material);
        if(obj.material.map) resources.add(obj.material.map);
      }
    });
    for(const r of resources) r.dispose();
    spot.shadow.dispose();
    pool?.target.dispose();mirror?.target.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  size();
  return {draw,size,dispose};
}
