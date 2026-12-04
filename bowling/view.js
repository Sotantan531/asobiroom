import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {mergeGeometries} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

import {SPEC,ROW_DEPTH,DECK_END,pinSpots,gutterProfile,PIN_PROFILE,PIN_COM,BALL_R,HALF,PIN_Z,BALLS,OILS} from './physics.js?v=renewal8pin';
// Varnished maple: procedural board pattern and a projected, reduced-size reflection pass.
function woodMaterial(view){
 const m=new T.MeshPhysicalMaterial({color:0xe6bc83,roughness:.23,metalness:0,clearcoat:.85,clearcoatRoughness:.16});
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,view.reflectionUniforms);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 timberPosition; varying vec4 reflectionPosition; uniform mat4 reflectionMatrix;').replace('#include <begin_vertex>','#include <begin_vertex>\ntimberPosition=position; reflectionPosition=reflectionMatrix*modelMatrix*vec4(position,1.);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 timberPosition; varying vec4 reflectionPosition; uniform sampler2D laneReflection; uniform float reflectionStrength; uniform vec2 reflectionTexel;
float hashWood(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`).replace('#include <color_fragment>',`#include <color_fragment>
float board=(timberPosition.x+.52705)/.02703;float plank=floor(board);float shift=hashWood(vec2(plank,1.));
float aa=max(fwidth(board),.012);float seam=(1.-smoothstep(.0,min(.49,aa*1.2),min(fract(board),1.-fract(board))))*.14;
float wave=sin(timberPosition.x*340.+sin(timberPosition.z*1.4+plank)*2.2);
float grain=wave*.025*(1.-smoothstep(.3,2.,fwidth(timberPosition.x*340.)));
float joint=1.-smoothstep(.0,.022,abs(fract(timberPosition.z/1.65+shift)-.5));
diffuseColor.rgb*=.86+shift*.22+grain-seam-joint*.075;`).replace('#include <opaque_fragment>',`
if(reflectionStrength>0.&&reflectionPosition.w>0.){
 vec2 uv=reflectionPosition.xy/reflectionPosition.w*.5+.5;
 if(all(greaterThan(uv,vec2(.002)))&&all(lessThan(uv,vec2(.998)))){
 vec4 r=texture2D(laneReflection,uv)*.5;
 r+=texture2D(laneReflection,uv+vec2(reflectionTexel.x,0.))*.125;
 r+=texture2D(laneReflection,uv-vec2(reflectionTexel.x,0.))*.125;
 r+=texture2D(laneReflection,uv+vec2(0.,reflectionTexel.y))*.125;
 r+=texture2D(laneReflection,uv-vec2(0.,reflectionTexel.y))*.125;
 outgoingLight=mix(outgoingLight,r.rgb,clamp(r.a*reflectionStrength,0.,.42));
 }}
#include <opaque_fragment>`);
 };
 return m;
}
export class LaneView{
 constructor(canvas,wrap,options={}){this.laneCount=[2,4,6,8].includes(+options.laneCount)?+options.laneCount:6;this.laneIDs=Array.from({length:this.laneCount},(_,i)=>i-Math.floor((this.laneCount-1)/2));this.adjacent=[];this.venueTime=0;this.onAmbientImpact=()=>{};this.wrap=wrap;this.pinMeshes=new Map();this.confetti=[];this.oil=false;this.weight=0;this.scene=new T.Scene();this.scene.background=new T.Color(0xb4a998);this.scene.fog=new T.Fog(0xb4a998,35,65);this.camera=new T.PerspectiveCamera(49,1,.035,80);this.camera.position.set(0,.58,1.35);this.look=new T.Vector3(0,.14,-7);this.cameraTarget=new T.Vector3();this.lookTarget=new T.Vector3();this.pinDummy=new T.Object3D();this.pinMatrix=new T.Matrix4();this.previousState=null;this.qualityTime=0;this.qualityFrames=0;
 this.quality=['high','balanced','low'].includes(options.quality)?options.quality:'high';this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(this.targetRatio());this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;this.renderer.shadowMap.enabled=this.quality!=='low';this.renderer.shadowMap.type=T.PCFSoftShadowMap;
 this.environmentGenerator=new T.PMREMGenerator(this.renderer);const roomEnvironment=new RoomEnvironment();this.environment=this.environmentGenerator.fromScene(roomEnvironment,.035);roomEnvironment.dispose();this.environmentGenerator.dispose();this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.45;
 this.renderer.shadowMap.autoUpdate=false;this.reflectionCamera=new T.PerspectiveCamera();this.reflectionTarget=new T.WebGLRenderTarget(512,512,{depthBuffer:true,stencilBuffer:false});this.reflectionUniforms={laneReflection:{value:this.reflectionTarget.texture},reflectionMatrix:{value:new T.Matrix4()},reflectionStrength:{value:0},reflectionTexel:{value:new T.Vector2(1/512,1/512)}};this.reflectionLook=new T.Vector3();this.reflectionColor=new T.Color();this.build();new ResizeObserver(()=>this.resize()).observe(wrap);this.resize();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();document.getElementById('status').textContent='3D描画が停止しました。ページを再読み込みしてください。';});}
 // Quality is an explicit player choice. High never silently drops below CSS resolution.
 targetRatio(){const dpr=Math.max(1,devicePixelRatio||1),w=Math.max(1,this.wrap.clientWidth),h=Math.max(1,this.wrap.clientHeight);if(this.quality==='high')return Math.min(2,dpr);const budget=this.quality==='balanced'?480000:300000,cap=this.quality==='balanced'?Math.min(1.35,dpr):.75;return Math.min(cap,Math.sqrt(budget/(w*h)));}
 setQuality(value){const mode=['high','balanced','low'].includes(value)?value:'high';if(mode===this.quality)return;this.quality=mode;this.qualityTime=this.qualityFrames=0;this.renderer.shadowMap.enabled=mode!=='low';this.renderer.shadowMap.needsUpdate=true;this.renderer.setPixelRatio(this.targetRatio());this.resize();}
 resize(){const w=Math.max(1,this.wrap.clientWidth),h=Math.max(1,this.wrap.clientHeight);const key=[w,h,this.quality,this.renderer.getPixelRatio()].join(':');if(key===this.resizeKey)return;this.camera.aspect=w/h;this.camera.fov=w<500?57:49;this.camera.updateProjectionMatrix();const ratio=this.targetRatio();if(this.quality==='high'||this.renderer.getPixelRatio()>ratio)this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);this.resizeKey=[w,h,this.quality,this.renderer.getPixelRatio()].join(':');this.needsDraw=true;this.renderer.domElement.dataset.quality=this.quality;const rw=Math.min(640,Math.max(128,Math.round(w*.65))),rh=Math.min(640,Math.max(128,Math.round(h*.65)));this.reflectionTarget.setSize(rw,rh);this.reflectionUniforms.reflectionTexel.value.set(1/rw,1/rh);}
 mesh(geo,mat,x=0,y=0,z=0,parent=this.scene){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=false;m.receiveShadow=false;parent.add(m);return m;}
 box(w,h,d,x,y,z,mat,parent=this.scene){return this.mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,parent);}
 gutter(x,material){const pos=[],norm=[],idx=[],steps=20,roundEnd=PIN_Z+.381;for(let j=0;j<=1;j++)for(let i=0;i<=steps;i++){const p=gutterProfile(-1+2*i/steps);pos.push(x+p.x,p.y,j?roundEnd:0);norm.push(-Math.sin(p.angle),Math.cos(p.angle),0);}for(let i=0;i<steps;i++){const a=i,b=i+steps+1;idx.push(a,b,a+1,b,b+1,a+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setIndex(idx);this.mesh(g,material);this.box(SPEC.gutterWidth,.014,roundEnd-DECK_END,x,-SPEC.gutterDepth-.007,(roundEnd+DECK_END)/2,material);}
 configureVenue(opts){const n=[2,4,6,8].includes(+opts.laneCount)?+opts.laneCount:6;if(n===this.laneCount)return;const geos=new Set(),mats=new Set(),textures=new Set();this.scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){mats.add(m);for(const v of Object.values(m))if(v?.isTexture&&v!==this.environment.texture)textures.add(v);}o.shadow?.map?.dispose();});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());this.scene.clear();this.confetti=[];this.adjacent=[];this.pinMeshes.clear();this.laneCount=n;this.laneIDs=Array.from({length:n},(_,i)=>i-Math.floor((n-1)/2));this.weight=0;this.previousState=null;this.build();}

 makePin(){const body=new T.Group(),mat=this.pinMat;const pin=this.mesh(this.pinGeo,mat,0,0,0,body);pin.castShadow=true;for(const y of [.281,.308]){const r=y<.30?.0235:.029;const band=this.mesh(this.bandGeos[y<.30?0:1],this.red,0,y-PIN_COM,0,body);band.castShadow=false;}return body;}
 build(){this.livePinTransforms=[];this.lastActiveLane=null;this.lastAmbient=null;this.confetti=[];this.confettiBatches=null;this.confettiGeo=null;this.confettiMats=null;const dark=new T.MeshStandardMaterial({color:0x12202b,roughness:.65}),steel=new T.MeshStandardMaterial({color:0x74818b,roughness:.32,metalness:.8}),black=new T.MeshStandardMaterial({color:0x030609,roughness:.94}),gold=new T.MeshStandardMaterial({color:0xc49c55,roughness:.3,metalness:.7}),wood=woodMaterial(this);this.red=new T.MeshPhysicalMaterial({color:0xc92832,roughness:.22,clearcoat:1});this.pinMat=new T.MeshPhysicalMaterial({color:0xfffdf5,roughness:.22,clearcoat:.75,clearcoatRoughness:.19});this.bandGeos=[.0245,.030].map(r=>new T.CylinderGeometry(r,r,.010,16));this.backgroundPins=[];this.pinGeo=new T.LatheGeometry(PIN_PROFILE.map(([r,y])=>new T.Vector2(r,y-PIN_COM)),32);
 this.scene.add(new T.HemisphereLight(0xfff3e1,0x8c694a,1.65));this.box(20,.25,37,.95,-.5,-8,dark);this.box(20,.12,5.5,.95,-.08,2.75,wood);this.box(20,.12,32,.95,3.85,-8,new T.MeshStandardMaterial({color:0xe6dfd1,roughness:.92}));
 const trough=new T.MeshStandardMaterial({color:0x202124,metalness:.55,roughness:.24,side:T.DoubleSide});
 const arrowShape=new T.Shape();arrowShape.moveTo(0,-.055);arrowShape.lineTo(-.018,.028);arrowShape.lineTo(.018,.028);arrowShape.closePath();const arrowGeo=new T.ShapeGeometry(arrowShape),arrowMat=new T.MeshStandardMaterial({color:0x3c3025,roughness:.3});
 for(const lane of this.laneIDs){const x=lane*SPEC.lanePitch;this.box(SPEC.laneWidth,.2,-DECK_END,x,-.10,DECK_END/2,wood).receiveShadow=lane===0||lane===1;for(const side of [-1,1]){this.gutter(x+side*(HALF+SPEC.gutterWidth/2),trough);this.box(.05,.10,-DECK_END,x+side*(HALF+SPEC.gutterWidth+.025),-.035,DECK_END/2,gold);}this.box(SPEC.laneWidth,.004,.0254,x,.004,0,this.red);for(let i=-3;i<=3;i++){const marker=this.mesh(arrowGeo,arrowMat,x+i*.125,.006,-4.57-Math.abs(i)*.10);marker.rotation.x=-Math.PI/2;}for(let i=-2;i<=2;i++)this.mesh(new T.CylinderGeometry(.007,.007,.003,12),gold,x+i*.12,.004,-2.1);
 // An open recessed pin pit, not a wall on the pin deck.
 this.box(1.55,.08,1.5,x,-.39,DECK_END-.75,black);this.box(.12,2.5,1.5,x-.86,.8,-20.65,dark);this.box(.12,2.5,1.5,x+.86,.8,-20.65,dark);this.box(1.85,1.05,.17,x,1.75,-20.1,dark);this.box(1.68,.025,.03,x,1.23,-19.99,new T.MeshBasicMaterial({color:0xe5bd76}));for(let n=0;n<5;n++)this.box(.016,.6,.025,x-.55+n*.27,1.72,-19.998,gold);
 const neighbor={lane,x,next:2+Math.random()*14,age:0,phase:'idle',pinSeeds:Array.from({length:10},()=>Math.random()),ballX:0};this.adjacent.push(neighbor);for(const spot of pinSpots())this.backgroundPins.push({lane,spot,pos:new T.Vector3(x+spot.x,PIN_COM+.001,spot.z),neighbor});
 }
 // Forty adjacent-lane pins and ten active pins share three geometries/materials.
 this.pinOffsets=[new T.Matrix4(),new T.Matrix4().makeTranslation(0,.281-PIN_COM,0),new T.Matrix4().makeTranslation(0,.308-PIN_COM,0)];
 const geos=[this.pinGeo,...this.bandGeos],mats=[this.pinMat,this.red,this.red];this.livePins=[];this.backgroundBatches=[];
 for(let k=0;k<3;k++){const background=new T.InstancedMesh(geos[k],mats[k],this.backgroundPins.length);for(let i=0;i<this.backgroundPins.length;i++){this.pinDummy.position.copy(this.backgroundPins[i].pos);this.pinDummy.scale.setScalar(this.backgroundPins[i].lane===0?0:1);this.pinDummy.quaternion.identity();this.pinDummy.updateMatrix();this.pinMatrix.multiplyMatrices(this.pinDummy.matrix,this.pinOffsets[k]);background.setMatrixAt(i,this.pinMatrix);}background.frustumCulled=false;background.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(background);this.backgroundBatches.push(background);const live=new T.InstancedMesh(geos[k],mats[k],10);live.castShadow=k===0;live.frustumCulled=false;live.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(live);this.livePins.push(live);}
 this.neighborBalls=new T.InstancedMesh(new T.SphereGeometry(BALL_R,12,8),new T.MeshStandardMaterial({color:0x42677e,roughness:.20}),this.laneCount);this.neighborBalls.frustumCulled=false;this.neighborBalls.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.neighborBalls);
 // Environment-lit varnish retains highlights without rendering the scene twice.
 // Front masking panels hide the pinsetter above the visible pin deck.
 for(const lane of this.laneIDs){const x=lane*SPEC.lanePitch;this.box(1.88,1.55,.20,x,1.67,PIN_Z+.53,dark);this.box(1.82,.065,.045,x,.85,PIN_Z+.65,steel);this.box(.08,2.7,2.8,x-.91,1.35,-19,dark);this.box(.08,2.7,2.8,x+.91,1.35,-19,dark);
 // Dark recessed pit and visible steel uprights, outside the actual pin deck.
 this.box(1.46,.48,.045,x,.35,DECK_END-.48,black);
 for(const side of [-1,1]){this.box(.075,.70,.12,x+side*.72,.35,PIN_Z+.20,steel);this.box(.10,.07,.55,x+side*.72,.70,PIN_Z-.10,steel);}
 this.box(1.42,.055,.10,x,.72,PIN_Z+.16,steel);
 this.box(.34,.018,.10,x,.69,PIN_Z+.12,new T.MeshBasicMaterial({color:0xffe1b0}));}
 // Static 3D acoustic panels and warm ceiling ribs; merged with the venue.
 const walnut=new T.MeshStandardMaterial({color:0x39291e,roughness:.77}),panel=new T.MeshStandardMaterial({color:0x263b45,roughness:.93}),accent=new T.MeshBasicMaterial({color:0xc29b58});
 for(const z of [-2,-8,-14,-20]){this.box(this.laneCount*SPEC.lanePitch+1.2,.16,.19,.95,3.64,z,walnut);for(const side of [-1,1]){const x=.95+side*(this.laneCount*SPEC.lanePitch/2+.48);this.box(.035,1.45,1.72,x,1.82,z,panel);this.box(.045,.035,1.72,x,1.08,z,accent);}}
 // Static architectural highlights. Emissive surfaces do not add shadow-casting lights.
 const aisleGlow=new T.MeshBasicMaterial({color:0xe4b570});
 for(const side of [-1,1]){const x=.95+side*(this.laneCount*SPEC.lanePitch/2+.44);this.box(.028,.028,24,x,.53,-9,aisleGlow);this.box(.028,.028,24,x,3.18,-9,aisleGlow);}
 // Real bowling-center fascia: cream wall, retro stripes and numbered masking panels.
 const centerX=(this.laneIDs[0]+this.laneIDs.at(-1))*SPEC.lanePitch/2,span=this.laneCount*SPEC.lanePitch;
 const cream=new T.MeshStandardMaterial({color:0xeee7d8,roughness:.8});
 this.box(span+.18,1.16,.20,centerX,3.05,PIN_Z+.57,cream);
 const fascia=document.createElement('canvas');fascia.width=2048;fascia.height=256;const ink=fascia.getContext('2d');
 ink.fillStyle='#182431';ink.fillRect(0,0,2048,256);
 ['#273d64','#267e8a','#609c78','#ebbf54','#e6773a','#b73730'].forEach((color,i)=>{ink.fillStyle=color;ink.fillRect(0,24+i*22,2048,19);});
 ink.fillStyle='#ded6c5';ink.fillRect(0,180,2048,76);ink.textAlign='center';ink.textBaseline='middle';
 this.laneIDs.forEach((_,i)=>{const px=(i+.5)*2048/this.laneCount;ink.fillStyle='#26333d';ink.font='bold 60px sans-serif';ink.fillText(String(i+1).padStart(2,'0'),px,219);const glow=ink.createRadialGradient(px,95,1,px,95,24);glow.addColorStop(0,'#ffffff');glow.addColorStop(.18,['#75ddff','#a4f26b','#ffbe60'][i%3]);glow.addColorStop(1,'#ffffff00');ink.fillStyle=glow;ink.fillRect(px-24,71,48,48);});
 const fasciaTexture=new T.CanvasTexture(fascia);fasciaTexture.colorSpace=T.SRGBColorSpace;fasciaTexture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
 this.mesh(new T.PlaneGeometry(span,1.04),new T.MeshBasicMaterial({map:fasciaTexture}),centerX,1.69,PIN_Z+.67);
 for(const x of [this.laneIDs[0]*1.9-.8,this.laneIDs.at(-1)*1.9+.8]){this.box(.025,.025,25,x,2.8,-8,new T.MeshBasicMaterial({color:0xbda071}));}
 this.oilMesh=this.box(1.06,.001,11.6,0,.006,-5.8,new T.MeshBasicMaterial({color:0x39bcd4,transparent:true,opacity:.13,depthWrite:false}));this.oilMesh.castShadow=false;
 for(const z of [1,-5,-11,-17.6]){for(const lane of this.laneIDs){const x=lane*SPEC.lanePitch;this.box(1.50,.055,.20,x,3.48,z,steel);this.box(1.42,.015,.15,x,3.44,z,new T.MeshStandardMaterial({color:0xfff7e8,emissive:0xffebca,emissiveIntensity:2.5}));}if(z!==-17.6&&z!==-5)continue;const light=new T.SpotLight(0xffe4bd,z===-17.6?100:85,16,Math.PI*.28,.55,1.5);light.position.set(0,3.4,z);light.target.position.set(0,0,z-1.5);this.scene.add(light,light.target);if(z===-17.6){this.pinLight=light;light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.0004;light.shadow.normalBias=.008;light.shadow.camera.near=.1;light.shadow.camera.far=9;}}
 const front=new T.SpotLight(0xb4d7ff,55,15,.55,.75,1.4);front.position.set(1,3,3);front.target.position.set(0,0,-3);this.scene.add(front,front.target);
 this.box(18,4,.15,0,1.6,-22,black);for(const side of [-1,1]){this.box(.1,4,35,.95+side*(this.laneCount*1.9/2+.6),1.6,-8,dark);for(let n=0;n<12;n++)this.box(.04,1.3,.05,.95+side*(this.laneCount*1.9/2+.53),1.7,-20+n*2.2,gold);}
 // Solid return housing with a tunnel and two cylindrical steel rails.
 this.returnGroup=new T.Group();this.scene.add(this.returnGroup);const housingMaterial=new T.MeshPhysicalMaterial({color:0xe4d5ae,roughness:.3,clearcoat:.5});this.box(.53,.49,.76,-1.16,.23,1.28,housingMaterial,this.returnGroup);this.box(.40,.27,.025,-1.16,.25,1.674,black,this.returnGroup);this.box(.53,.10,1.84,-1.16,.15,2.58,housingMaterial,this.returnGroup);this.box(.45,.05,1.72,-1.16,.22,2.61,black,this.returnGroup);for(const [i,color] of [0xc64327,0xc58b21,0x292d43,0x235f93].entries()){const rackBall=this.mesh(new T.SphereGeometry(BALL_R,24,16),new T.MeshPhysicalMaterial({color,roughness:.13,clearcoat:1}),-1.16,.34,2.12+i*.25,this.returnGroup);rackBall.layers.enable(1);}for(const xx of [-1.32,-1.0]){const rail=this.mesh(new T.CylinderGeometry(.025,.025,1.9,16),steel,xx,.22,2.6,this.returnGroup);rail.rotation.x=Math.PI/2;}for(const z of [1.75,3.4])this.box(.4,.3,.06,-1.16,.02,z,steel,this.returnGroup);
 this.ball=new T.Group();this.scene.add(this.ball);this.ballSurface=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.11,metalness:.08,clearcoat:1,clearcoatRoughness:.08});this.ballSphere=this.mesh(new T.SphereGeometry(BALL_R,40,24),this.ballSurface,0,0,0,this.ball);for(const [xx,yy]of[[-.025,.058],[.025,.058],[0,.011]]){const hole=this.mesh(new T.SphereGeometry(.0115,16,12),black,xx,yy,Math.sqrt(BALL_R*BALL_R-xx*xx-yy*yy)-.005,this.ball);}
 this.ballSphere.castShadow=true;this.returnBall=this.ball.clone();this.scene.add(this.returnBall);
 // Steel pickup table, gripping cups, and a sweep bar all have thickness.
 this.table=new T.Group();this.scene.add(this.table);this.box(1.4,.10,1.18,0,0,-18.65,steel,this.table);for(const spot of pinSpots())this.mesh(new T.CylinderGeometry(.045,.033,.12,12),dark,spot.x,-.10,spot.z,this.table);
 this.sweeper=new T.Group();this.scene.add(this.sweeper);this.box(1.48,.13,.1,0,0,0,gold,this.sweeper);for(const xx of [-.68,.68])this.box(.035,.8,.04,xx,.4,0,steel,this.sweeper);for(const xx of [-.74,.74])this.box(.035,1.8,.045,xx,.8,-18.7,steel);
 this.guide=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,.01,0),new T.Vector3(0,.01,-3)]),new T.LineDashedMaterial({color:0xf1ce80,dashSize:.14,gapSize:.10,transparent:true,opacity:.7}));this.scene.add(this.guide);this.batchVenue();this.scene.traverse(o=>{if(o.isLight)o.layers.enable(1);});for(const mesh of [...this.livePins,...this.backgroundBatches,this.neighborBalls])mesh.layers.enable(1);this.ball.traverse(o=>o.layers.enable(1));this.returnBall.traverse(o=>o.layers.enable(1));this.renderer.domElement.dataset.venue='classic';
 }
 batchVenue(){const groups=new Map(),originals=new Set();this.scene.updateMatrixWorld(true);for(const o of [...this.scene.children]){if(!o.isMesh||o.isInstancedMesh||o===this.oilMesh)continue;const m=o.material,key=[m.type,m.color?.getHex(),m.emissive?.getHex(),m.emissiveIntensity,m.roughness,m.metalness,m.map?.uuid,m.side,o.receiveShadow,!!o.geometry.index,Object.keys(o.geometry.attributes).sort().join(',')].join(':');if(!groups.has(key))groups.set(key,{material:m,shadow:o.receiveShadow,geometry:[]});const g=o.geometry.clone().applyMatrix4(o.matrixWorld);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Array(g.attributes.position.count*2).fill(0),2));groups.get(key).geometry.push(g);originals.add(o.geometry);this.scene.remove(o);}for(const {material,shadow,geometry}of groups.values()){const merged=mergeGeometries(geometry,false);if(merged){const mesh=this.mesh(merged,material);mesh.receiveShadow=shadow;}geometry.forEach(g=>g.dispose());}originals.forEach(g=>g.dispose());}
 ballPattern(weight){if(this.weight===weight)return;this.weight=weight;const style=BALLS[weight]||BALLS[13],base=new T.Color(style.color),deep=new T.Color(style.dark),c=new T.Color(),accent=new T.Color(0xd9e7e9),w=256,h=128,data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.sin(x*.11+Math.sin(y*.065)*5+Math.cos(x*.025-y*.05)*3);c.copy(base).lerp(deep,.25+.45*(v*.5+.5));if(v>.90)c.lerp(accent,.5);const n=(y*w+x)*4;data[n]=Math.round(c.r*255);data[n+1]=Math.round(c.g*255);data[n+2]=Math.round(c.b*255);data[n+3]=255;}this.ballSurface.map?.dispose();const texture=new T.DataTexture(data,w,h);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;this.ballSurface.map=texture;this.ballSurface.needsUpdate=true;}
 burst(){if(!this.confettiBatches){this.confettiGeo=new T.BoxGeometry(.018,.04,.006);this.confettiMats=[new T.MeshBasicMaterial({color:0xf1ca72}),new T.MeshBasicMaterial({color:0x6dd4cc})];this.confettiBatches=this.confettiMats.map(mat=>{const b=new T.InstancedMesh(this.confettiGeo,mat,18);b.frustumCulled=false;b.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(b);return b;});}this.confetti=[];for(let i=0;i<36;i++){const m=new T.Object3D();m.position.set(this.activeOffset||0,1.2,PIN_Z);this.confetti.push({m,group:i%2,index:Math.floor(i/2),v:new T.Vector3((Math.random()-.5)*2,Math.random()*2+.5,(Math.random()-.5)*2),life:2.0});}}
 updateNeighbors(opts,dt,activeLane){this.venueTime+=dt;let dirty=this.lastActiveLane!==activeLane||this.lastAmbient!==opts.adjacent;if(!opts.adjacent&&!dirty)return;for(let i=0;i<this.adjacent.length;i++){const n=this.adjacent[i];if(!opts.adjacent||n.lane===activeLane){if(n.phase!=='idle'){n.phase='idle';n.age=0;dirty=true;}n.next=Math.max(n.next,this.venueTime+3);}
 else if(n.phase==='idle'&&this.venueTime>=n.next){n.phase='rolling';n.age=0;n.ballX=(Math.random()-.5)*.12;dirty=true;}
 if(n.phase!=='idle'){n.age+=dt;dirty=true;if(n.phase==='rolling'&&n.age>=2.55){n.phase='falling';n.age=0;this.onAmbientImpact(3+Math.random()*3);}if(n.phase==='falling'&&n.age>=3.3){n.phase='idle';n.age=0;n.next=this.venueTime+8+Math.random()*18;}}
 this.pinDummy.position.set(n.x+n.ballX,BALL_R,.08-n.age*7.2);this.pinDummy.quaternion.identity();this.pinDummy.scale.setScalar(opts.adjacent&&n.lane!==activeLane&&n.phase==='rolling'?1:0);this.pinDummy.updateMatrix();this.neighborBalls.setMatrixAt(i,this.pinDummy.matrix);}
 this.neighborBalls.instanceMatrix.needsUpdate=true;if(dirty){for(let i=0;i<this.backgroundPins.length;i++){const p=this.backgroundPins[i],n=p.neighbor,t=n.phase==='falling'?Math.max(0,n.age-p.neighbor.pinSeeds[p.spot.id-1]*.2):0,seed=n.pinSeeds[p.spot.id-1];this.pinDummy.position.copy(p.pos);this.pinDummy.quaternion.identity();if(t>0){this.pinDummy.position.x+=(seed-.5)*Math.min(.45,t*.45);this.pinDummy.position.z-=Math.min(.35,t*.3);this.pinDummy.position.y=PIN_COM+.001-Math.min(.085,t*.12);this.pinDummy.rotation.set(Math.min(1.48,t*4)*(seed>.5?1:-1),seed*3,Math.min(1.4,t*3.6)*(seed>.3?1:-1));}this.pinDummy.scale.setScalar(p.lane===activeLane?0:1);this.pinDummy.updateMatrix();for(let k=0;k<3;k++){this.pinMatrix.multiplyMatrices(this.pinDummy.matrix,this.pinOffsets[k]);this.backgroundBatches[k].setMatrixAt(i,this.pinMatrix);}}this.backgroundBatches.forEach(b=>b.instanceMatrix.needsUpdate=true);}this.lastActiveLane=activeLane;this.lastAmbient=opts.adjacent;}
 render(physics,x,state,opts,dt,elapsed=dt){const activeLane=opts.activeLane||0,laneOffset=activeLane*SPEC.lanePitch;this.activeOffset=laneOffset;this.updateNeighbors(opts,dt,activeLane);this.ballPattern(+opts.weight);const b=physics.ball,m=physics.machine,pos=this.cameraTarget.set(x*.30,.88,1.65),look=this.lookTarget.set(0,.14,-9);if(state==='rolling'&&b&&opts.camera==='follow'){const z=Math.max(-16.5,b.position.z);pos.set(b.position.x*.45,.85,z+2.8);look.set(b.position.x*.35,.17,Math.max(-19,b.position.z-3.2));}if(state==='settling'||state==='machine'){pos.set(.16,.47,-15.9);look.set(0,.20,-18.7);}if(state==='returning'){pos.set(.25,.8,4.1);look.set(.95,.22,2.1);}if(opts.camera==='wide'&&state==='rolling'){pos.set(1.5,3.1,2);look.set(0,0,-10);}
 if(state!=='returning'){pos.x+=laneOffset;look.x+=laneOffset;}this.pinLight.position.x=laneOffset;this.pinLight.target.position.x=laneOffset;this.table.position.x=laneOffset;this.sweeper.position.x=laneOffset;this.oilMesh.position.x=laneOffset;this.returnGroup.position.x=2.11;
 if(state==='ready'&&this.previousState!=='ready'){this.camera.position.copy(pos);this.look.copy(look);}this.renderer.shadowMap.needsUpdate=['rolling','settling','machine'].includes(state)||this.previousState!==state;this.previousState=state;this.qualityTime+=Math.min(1.5,elapsed);this.qualityFrames++;if(this.qualityTime>=1.2&&this.qualityFrames>=4){
   const fps=this.qualityFrames/this.qualityTime;
   // Only balanced may adapt; preserve readable pin silhouettes even on slow GPUs.
   if(this.quality==='balanced'){const ratio=Math.min(this.targetRatio(),fps<12?.65:fps<24?.85:1.35);if(this.renderer.getPixelRatio()>ratio){this.renderer.setPixelRatio(ratio);this.resize();}if(fps<18)this.renderer.shadowMap.enabled=false;}
   this.qualityTime=0;this.qualityFrames=0;
 }
 this.camera.position.lerp(pos,1-Math.exp(-dt*3.4));this.look.lerp(look,1-Math.exp(-dt*4));this.camera.lookAt(this.look);
 if(physics.impactStrength && !this.hitSeen){this.hitSeen=true;this.shakeTime=.18;this.shakeAmount=Math.min(.022,physics.impactStrength*.002);}
 if(!physics.impactStrength)this.hitSeen=false;
 if(this.shakeTime>0){this.shakeTime=Math.max(0,this.shakeTime-dt);const a=this.shakeAmount*this.shakeTime/.18;this.camera.position.x+=Math.sin(this.shakeTime*165)*a;this.camera.position.y+=Math.cos(this.shakeTime*140)*a*.5;}

 // Reuse the exact instance transforms for stationary pins. No approximate physics threshold.
 let pinsChanged=false;
 for(let i=0;i<physics.pins.length;i++){const p=physics.pins[i],v=p.body.position,q=p.body.quaternion;
 const next=[v.x+laneOffset,v.y,v.z,q.x,q.y,q.z,q.w,p.removed?0:1],prev=this.livePinTransforms[i];if(prev&&next.every((value,k)=>value===prev[k]))continue;
 this.livePinTransforms[i]=next;pinsChanged=true;this.pinDummy.position.copy(v);this.pinDummy.position.x+=laneOffset;this.pinDummy.quaternion.copy(q);this.pinDummy.scale.setScalar(next[7]);this.pinDummy.updateMatrix();for(let k=0;k<3;k++){this.pinMatrix.multiplyMatrices(this.pinDummy.matrix,this.pinOffsets[k]);this.livePins[k].setMatrixAt(i,this.pinMatrix);}}
 if(pinsChanged)for(const mesh of this.livePins)mesh.instanceMatrix.needsUpdate=true;

 this.ball.visible=['ready','rolling','menu'].includes(state);this.ball.position.set(x,BALL_R,.15);this.ball.quaternion.identity();if(b){this.ball.position.copy(b.position);this.ball.quaternion.copy(b.quaternion);}
 this.ball.position.x+=laneOffset;this.returnBall.visible=m&&m.returnT>=0&&m.returnT<5;if(this.returnBall.visible){const t=Math.min(1,m.returnT/1.7);this.returnBall.position.set(.95,.32,1.66+t*1.6);this.returnBall.rotation.x=t*14;}
 if(m){this.table.position.y=m.active?m.table:1.65;this.sweeper.position.set(laneOffset,m.active?m.sweepY:1.1,m.active?m.sweepZ:-18.65);}
 this.guide.visible=state==='ready';const gp=this.guide.geometry.attributes.position;gp.setXYZ(0,x+laneOffset,.012,.1);gp.setXYZ(1,x+laneOffset,.012,-(opts.assist?5:2.4));gp.needsUpdate=true;if(this.guide.visible)this.guide.computeLineDistances();const oil=OILS[opts.oil]||OILS.house;this.oilMesh.visible=this.oil;this.oilMesh.scale.z=oil.length/11.6;this.oilMesh.position.z=-oil.length/2;
 for(const c of this.confetti){c.life-=dt;c.v.y-=dt*2;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=dt*4;c.m.scale.setScalar(c.life>0?1:0);c.m.updateMatrix();this.confettiBatches[c.group].setMatrixAt(c.index,c.m.matrix);}this.confetti=this.confetti.filter(c=>c.life>0);for(const b of this.confettiBatches||[]){b.visible=this.confetti.length>0;b.instanceMatrix.needsUpdate=true;}this.renderReflection();this.renderer.render(this.scene,this.camera);this.needsDraw=false;const canvas=this.renderer.domElement;canvas.dataset.renderCount=String((Number(canvas.dataset.renderCount)||0)+1);
 }
 // Reflection-only layer: pins and balls, no expensive duplicate venue geometry.
 renderReflection(){
  const u=this.reflectionUniforms;u.reflectionStrength.value=this.quality==='high'?.38:0;
  this.renderer.domElement.dataset.reflections=this.quality==='high'?'on':'off';
  if(!u.reflectionStrength.value)return;
  const r=this.renderer,cam=this.reflectionCamera;cam.copy(this.camera,false);cam.layers.set(1);
  cam.position.y=-this.camera.position.y;cam.up.set(0,-1,0);this.reflectionLook.copy(this.look);this.reflectionLook.y=-this.look.y;cam.lookAt(this.reflectionLook);cam.updateMatrixWorld(true);
  u.reflectionMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const target=r.getRenderTarget(),bg=this.scene.background,alpha=r.getClearAlpha(),shadow=r.shadowMap.needsUpdate;
  r.getClearColor(this.reflectionColor);
  try{this.scene.background=null;r.shadowMap.needsUpdate=false;r.setRenderTarget(this.reflectionTarget);r.setClearColor(0x000000,0);r.clear(true,true,true);r.render(this.scene,cam);}
  finally{r.setRenderTarget(target);r.setClearColor(this.reflectionColor,alpha);this.scene.background=bg;r.shadowMap.needsUpdate=shadow;}
 }
}

