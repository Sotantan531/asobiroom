import * as T from '../vendor/three-0.170.0.js';
import {buildPark,mascot} from './models.js';
import {studio} from './painter.js';
import {season} from './atlas.js';
import {points} from './walk.js';

// Water has no reflection pass and needs no textures. The wave phase is
// paused with the page. The background is always based on park time.
const waters=[
  ['#ffbd96','#4cafc7','#bfffeb'],['#42c1ec','#2474bb','#7ef6dc'],
  ['#f69467','#695a95','#ecc597'],['#125a88','#14234d','#38bace']
];
function lagoon(kit,light){
  const colors=waters[light].map(c=>new T.Color(c));
  return kit.asset(new T.PlaneGeometry(220,220),new T.ShaderMaterial({
    uniforms:{clock:{value:0},daylight:{value:colors[0]},deep:{value:colors[1]},foam:{value:colors[2]}},
    vertexShader:`varying vec2 sea;
      void main(){
        sea=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float clock;
      uniform vec3 daylight,deep,foam;
      varying vec2 sea;
      void main(){
        float d=length(sea);
        float rip=sin(3.41*sea.y-.75*clock+1.04*sin(sea.x*1.12+clock*.12));
        float rays=sin(sea.y*11.8+2.1*clock+sin(.75*sea.x+sea.y*.67+clock*.46)*3.7);
        float a=clamp(.66-d*.015-sea.y*.015,.04,.89);
        float sparkle=smoothstep(1.84,2.,rays+rip);
        vec3 color=mix(deep,daylight,a);
        color=mix(color,foam,.34*(1.-smoothstep(13.,21.,d))+.028*rip+.41*sparkle);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
}
function yacht(kit,scene,color){
  const boat=new T.Group();
  scene.add(boat);
  const b=kit.pen(boat);
  b.ball(0,0,0,.42,.23,1.05,'#213452');
  b.ball(0,.145,0,.41,.123,.98,'#fff9e7');
  b.drum(0,.87,0,.035,1.5,'#213452',1,8);
  for(let i=0;i<6;i++){
    const w=.86-i*.117;
    b.box(.035,.416+i*.177,-w/2+.04,.075,.205,w,i===1?color:'#fffce0',0,0,0,true);
  }
  b.box(0,1.58,.16,.06,.19,.39,color);
  b.finish();
  return boat;
}

export const limits={auto:[1.65,60],low:[.85,30],normal:[1.3,60],high:[1.75,60],ultra:[2.25,120]};
export function createScene(canvas,book,preferences,reduce,onLoss){
  if(!canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'}))throw Error('No WebGL2');
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'low-power'});
  renderer.resetState();
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,160);
  const kit=studio(scene);
  const time=preferences.time?preferences.time-1:season().light;
  const night=time===3;
  const sun=new T.DirectionalLight([0xffddbc,0xfff1d8,0xffcf9a,0xacbfff][time],[2.02,2.25,2.04,1.29][time]);
  sun.position.set(-16,37,18);
  const soft=!['low'].includes(preferences.quality)&&
    !(preferences.quality==='auto'&&((navigator.deviceMemory||8)<=2||navigator.connection?.saveData));
  if(soft){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    sun.castShadow=true;
    const px=preferences.quality==='ultra'?2048:preferences.quality==='high'?1536:1024;
    sun.shadow.mapSize.set(px,px);
    Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:86});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=-.00032;
    sun.shadow.normalBias=.047;
  }
  const sky=new T.HemisphereLight([0xfff3ec,0xe7f4ff,0xede1ff,0xd2dfff][time],
    [0xeeb8aa,0xa1c8ec,0xdc7ba7,0x7979bd][time],[1.74,1.62,1.37,.86][time]);
  scene.add(sun,sky);
  const sea=lagoon(kit,time);
  sea.rotation.x=-Math.PI/2;sea.position.y=-.873;
  const tick=buildPark(kit,scene,book,night);
  const puppet=mascot(kit,scene);
  const boats=['#e85438','#feb82e','#008385'].map(col=>yacht(kit,scene,col));
  const v=new T.Vector3(),focus=new T.Vector3(0,1,0);
  const range=new T.Vector3();
  let width=1,height=1,desired=0,span=0,dpr=0,aspect=1,seconds=0;
  let smooth=0,slow=0,fast=0;
  const project=(x,y,z)=>{
    v.set(x,y,z).project(camera);
    return [(v.x+1)*width*.5,(1-v.y)*height*.5];
  };
  const syncDpr=n=>{
    dpr=Math.max(.5,Math.min(n,devicePixelRatio||1,2940/Math.max(width,height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width,height,false);
  };
  function resize(){
    width=Math.max(1,canvas.clientWidth);
    height=Math.max(1,canvas.clientHeight);
    aspect=width/height;
    desired=limits[preferences.quality][0];
    if(preferences.quality==='auto'&&(navigator.connection?.saveData||(navigator.deviceMemory||8)<4))desired=1;
    syncDpr(desired);
    span=0;slow=fast=0;
  }
  const cameraAt=(minimap,next,dt)=>{
    range.set(minimap?0:next.x,minimap?1.05:1.22,minimap?0:next.z);
    const target=minimap?Math.max(29.8,35.4/aspect):Math.max(10,10.1/aspect);
    const f=reduce||!span?1:1-Math.exp(-dt*7.5);
    focus.lerp(range,f);
    span+=(target-span)*f;
    camera.top=span/2;camera.bottom=-span/2;
    camera.left=-(camera.right=span*aspect/2);
    camera.position.set(focus.x,focus.y+40,focus.z+(minimap?34:61));
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  function draw(state){
    const {dt,walker,moving,map,active}=state;
    const anim=preferences.effects&&!reduce;
    const base=moving||active===null?walker.pos:points[active];
    cameraAt(map,base,dt);
    if(anim)seconds+=dt;
    sea.material.uniforms.clock.value=seconds;
    for(const fn of tick)fn(seconds);
    for(let i=0;i<boats.length;i++){
      const a=seconds*.055+i*2.0944+.63;
      const b=boats[i];
      b.position.set(20.5*Math.sin(a),-.68+.06*Math.sin(seconds*2+i),20.5*Math.cos(a));
      b.rotation.set(0,a+Math.PI/2,.044*Math.sin(3*seconds+i));
    }
    puppet(walker,moving,reduce);
    renderer.render(scene,camera);
    if(preferences.quality==='auto'&&dt>.003&&dt<.16){
      smooth=smooth ? .92*smooth+.08*dt : dt;
      slow=smooth>.029?slow+1:0;
      fast=smooth<.019?fast+1:0;
      if(slow>60&&dpr>.76){syncDpr(Math.max(.75,dpr*.84));slow=0;}
      if(fast>270&&dpr+.08<Math.min(devicePixelRatio,desired)){syncDpr(dpr+.09);fast=0;}
    }
  }
  const lost=e=>{e.preventDefault();onLoss();};
  canvas.addEventListener('webglcontextlost',lost);
  resize();
  return {draw,resize,project,
    resources:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,dpr}),
    destroy(){
      canvas.removeEventListener('webglcontextlost',lost);
      kit.release();
      sun.shadow.dispose();
      renderer.resetState();
      renderer.dispose();
    }
  };
}
