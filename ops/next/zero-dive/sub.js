import * as T from '../vendor/three-0.160.1.js';
import {group,TAU} from './mesh.js';
import {vessels} from './creatures.js';

export function submersible(scene,kit,id){
  const {ball,box,cyl,ring,wire,fin,spike,freeze,keep}=kit;
  const craft=group(scene),body=group(craft),rotors=[];
  const {tone,trim}=vessels[id];
  const hull=0x154463,dark=0x0f253d,white=0xf5ffff,titanium=0x9fb4ba,light=0x85ffed;
  const h=id===1?.6:id===2?.51:.72;
  ball(body,tone,-.22,0,0,1.28,h,.7);
  ball(body,hull,-.23,-.26,0,1.17,h*.66,.674,'metal');
  ball(body,dark,.59,.09,0,.77,.594,.57,'metal');
  ball(body,0x217493,.65,.095,0,.74,.53,.51,'metal');
  // Forward pressure dome with steel surround, seals and a glass layer.
  for(const [x,r,th,col] of [[.76,.559,.057,hull],[.82,.535,.037,titanium],[.856,.505,.02,trim]]){
    ring(body,col,x,.09,0,r,th,'metal').rotation.y=Math.PI/2;
  }
  ball(body,0x8bedfd,.65,.09,0,.752,.527,.533,'glass');
  for(const s of [-1,1]){
    const face=s*.65;
    const port=group(body,-.27,.044,face);
    ball(port,dark,0,0,0,.377,.37,.1);
    ring(port,titanium,0,0,s*.076,.292,.033,'metal');
    ball(port,0x0d7f95,0,0,s*.068,.268,.268,.071,'metal');
    ball(port,0xc6fffc,-.057,.125,s*.125,.099,.035,.018,'glow').rotation.z=.36;
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      ball(port,white,.33*Math.cos(a),.33*Math.sin(a),s*.069,.018,.018,.015);
    }
    for(let i=0;i<4;i++)box(body,dark,-.72-i*.105,.032,face*(1-.1*i),.053,.18,.076).rotation.z=.18;
    const skid=group(body,0,-h*.9,s*.42);
    for(const x of [-.8,.65])cyl(skid,hull,x,0,0,.043,.59,.043,'metal').rotation.z=x*.25;
    wire(skid,titanium,[[-1.13,-.165,0],[-.85,-.258,0],[.9,-.258,0],[1.16,-.13,0]],.045,'metal');
    cyl(body,white,.72,-.31,s*.46,.132,.47,.132).rotation.z=-Math.PI/2;
    ball(body,0xffef9b,.96,-.31,s*.46,.045,.107,.107,'glow');
    if(id===2){
      const wing=group(body,-.13,0,s*.52);
      wing.rotation.x=s*Math.PI/2;
      fin(wing,tone,[[.48,0],[-.53,1.56],[-.96,1.46],[-.61,0]],.11,'paint');
      fin(wing,trim,[[-.44,1.32],[-.53,1.56],[-.96,1.46],[-.86,1.29]],.123,'paint');
      ball(wing,light,-.77,1.55,0,.09,.043,.085,'glow');
    }
    for(const x of id===1?[-1.37,.67]:[-1.34]){
      const r=id===1?.284:.319;
      const motor=group(body,x,-.13,s*(id===1?.86:.48));
      cyl(motor,hull,0,0,0,r,.69,r,'metal').rotation.z=Math.PI/2;
      cyl(motor,trim,-.24,0,0,r*1.012,.134,r*1.012).rotation.z=Math.PI/2;
      ring(motor,titanium,-.47,0,0,r,.031,'metal').rotation.y=Math.PI/2;
      const rotor=group(craft,motor.position.x-.458,motor.position.y,motor.position.z);
      rotors.push(rotor);
      ball(rotor,light,0,0,0,.095,.066,.066,'glow');
      for(let i=0;i<3;i++){
        const arm=group(rotor);arm.rotation.x=i*TAU/3;
        ball(arm,titanium,0,r*.5,0,.039,r*.48,.079,'metal').rotation.y=.6;
      }
      freeze(rotor);
    }
  }
  cyl(body,hull,-.39,h-.02,0,.353,.163,.353);
  cyl(body,white,-.39,h+.077,0,.339,.085,.339);
  cyl(body,titanium,-.39,h+.21,0,.065,.25,.065,'metal');
  ball(body,trim,-.39,h+.35,0,.12,.145,.12);
  ball(body,0xfff7c1,-.371,h+.424,.027,.098,.08,.092,'glow');
  wire(body,titanium,[[-.85,h-.25,.13],[-.85,h+.14,.13],[-.76,h+.18,.13],[-.6,h+.18,.13]],.027);
  fin(body,tone,[[-1.41,-.06],[-1.57,.77],[-1.23,.72],[-.82,.05]],.14,'paint');
  fin(body,white,[[-1.57,.76],[-1.23,.71],[-1.28,.61],[-1.55,.66]],.151);
  if(id===1){
    for(const s of [-1,1]){
      const tool=group(body,.7,-.42,.35*s);
      wire(tool,titanium,[[0,0,0],[.37,-.32,.2*s],[.84,-.17,.18*s]],.044,'metal');
      ball(tool,tone,.37,-.32,.2*s,.099);
      for(const q of [-1,1])spike(tool,trim,.94,-.17+q*.07,.18*s,.061,.32,.061).rotation.z=-Math.PI/2+q*.17;
    }
  }
  freeze(body);
  // A radial fade in the projector makes the beam blend with the water.
  const beamGeometry=keep(new T.ConeGeometry(.79,3.65,20,1,true));
  const material=keep(new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
    vertexShader:'varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 t;void main(){float f=smoothstep(.07,.98,t.y);gl_FragColor=vec4(.4,.85,1.,.095*f*f);}' }));
  const beam=new T.Mesh(beamGeometry,material);beam.position.set(2.74,-.33,.35);beam.rotation.z=Math.PI/2-.035;craft.add(beam);
  const lightCone=new T.PointLight(0x9cdfff,2.8,4.8);lightCone.position.set(1.6,-.15,.52);craft.add(lightCone);
  return {craft,swim(t,speed){
    for(const r of rotors)r.rotation.x=t*(10+speed*11);
    craft.rotation.z=.04*Math.sin(t*1.6)-.18*speed;
    craft.rotation.y=-.41+.075*Math.sin(t*.67);
    craft.rotation.x=.065*Math.sin(t*1.14);
  }};
}
