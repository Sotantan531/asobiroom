import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {HALF,EXIT,obstacles} from './floor.js';
import {Batch} from './craft.js';
import {seeded,grain,occlusion} from './prints.js';

const quarter=Math.PI/2, sides=[-1,1], steel=0x485051, iron=0x292e31, rust=0x854733;
const concrete=0, metal=1, wood=2, carton=3, paint=4, lamp=5, slab=6, hazard=7;
const roof=5.1;

function signs() {
  const canvas=document.createElement('canvas'), rects={};
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d'), ivory='#f3e6c8',black='#131d1e',amber='#e7ae4c';
  function tag(id,x,y,w,h,bg,title,subtitle,fg=ivory) {
    rects[id]=[(x+3)/1024,1-(y+h-3)/512,(w-6)/1024,(h-6)/512];
    ctx.fillStyle=bg;ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=fg;ctx.lineWidth=3;ctx.strokeRect(x+9,y+9,w-18,h-18);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;
    ctx.font='bold '+h*.54+'px sans-serif';ctx.fillText(title,x+w/2,y+h*.43,w*.86);
    ctx.font='bold '+h*.14+'px sans-serif';ctx.fillText(subtitle,x+w/2,y+h*.78,w*.85);
  }
  for(let i=0;i<8;i++)tag(i+1,i*128,0,128,164,black,'0'+(i+1),'S T O C K',amber);
  tag('exit',0,164,512,156,'#006454','搬出口','E X I T    /    S O U T H');
  tag('north',512,164,512,156,'#55241b','北　搬入口','N O R T H    /    B A Y   0 3');
  tag('east',0,320,256,192,black,'東　→','E A S T',amber);
  tag('west',256,320,256,192,black,'←　西','W E S T',amber);
  tag('parcel',512,320,256,192,ivory,'↑ ↑','G I N R E I   /   0 3',black);
  tag('sealed',768,320,256,192,'#67291e','開封厳禁','D O   N O T   O P E N');
  const texture=new T.CanvasTexture(canvas);texture.anisotropy=4;
  return {texture,rects};
}

// Static contact field plus nine pendant lights in one material. The specular
// streaks on the damp floor use the reflected direction of the actual eye.
function surface(atlas) {
  const uniforms={
    grainMap:{value:grain()},occlusion:{value:occlusion()},labels:{value:atlas.texture},
    brightness:{value:1},
  };
  return new T.ShaderMaterial({uniforms,vertexShader:`
    attribute vec3 albedo,info;
    varying vec3 pos,n,c,k;
    varying vec2 decal;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      pos=world.xyz;n=normal;c=albedo;k=info;decal=uv;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,fragmentShader:`
    uniform sampler2D grainMap,occlusion,labels;
    uniform float brightness;
    varying vec3 pos,n,c,k;
    varying vec2 decal;
    vec3 tint(vec2 cell) {
      return (cell.y<-.5 && abs(cell.x)>.5 || length(cell)<.5)
        ?vec3(1.27,.91,.62):vec3(.71,1.,1.12);
    }
    void main(){
      vec3 N=normalize(n), eye=cameraPosition-pos;
      vec3 V=normalize(eye);
      vec2 st=abs(N.y)>.7?pos.xz:vec2(abs(N.x)>.7?pos.z:pos.x,pos.y);
      vec3 noise=texture2D(grainMap,st*.37).rgb-.5;
      float stain=texture2D(grainMap,st*.009).x-.5;
      float patina=stain*.33+noise.x*.31+(texture2D(grainMap,st*.052).y-.5)*.27;
      vec3 base=c;
      float gloss=.05;
      float ao=.46+.54*smoothstep(0.,.78,pos.y);
      if(k.x>5.5 && k.x<6.5) {
        ao=texture2D(occlusion,vec2(pos.x,-pos.z)/32.+.5).r;
        vec2 lane=abs(mod(pos.xz+5.,10.)-5.);
        float a=min(lane.x,lane.y), b=max(lane.x,lane.y);
        float stripe=abs(a-1.35);
        if(stripe<.063 && b>1.35 && patina>-.17)base=vec3(.8,.59,.26);
        vec2 joint=abs(fract(st/2.5)-.5);
        base*=.49+.51*smoothstep(.001,.006,min(joint.x,joint.y));
        vec2 hit=pos.xz-V.xz*3.7/max(V.y,.05);
        vec2 cell=floor((hit+5.)/10.);
        vec2 offset=hit-cell*10.+noise.xy*.85;
        offset*=vec2(1.35,.56);
        gloss=.12;
        if(max(abs(cell.x),abs(cell.y))<1.5)
          base+=tint(cell)*(.45+stain*.65)/(1.+dot(offset,offset));
      } else if(k.x>6.5){
        base=mix(vec3(.09),vec3(.86,.56,.13),step(.5,fract((st.x+st.y)*3.)));
      } else if(k.x>1.5 && k.x<2.5){
        base*=.58+.57*texture2D(grainMap,st*vec2(.009,.53)+noise.xy*.002).g;
      } else if(k.x>.5 && k.x<1.5){
        gloss=.24;
        base+=pow(1.-max(0.,dot(N,V)),3.)*.15;
        if(patina<-.18)base*=vec3(1.05,.64,.41);
      }
      if(k.z>.5)base*=texture2D(labels,decal).rgb;
      base*=.94+patina;
      vec2 cell=clamp(floor((pos.xz+5.)/10.),-1.,1.);
      vec2 delta=cell*10.-pos.xz;
      vec3 L=normalize(vec3(delta.x,3.64-pos.y,delta.y));
      float fall=1./(1.+.18*dot(delta,delta));
      float diffuse=max(dot(N,L),0.);
      float spec=pow(max(0.,dot(reflect(-L,N),V)),16.);
      vec3 spill=vec3(.05,.52,.39)/(1.+.47*dot(pos.xz-vec2(0.,15.5),pos.xz-vec2(0.,15.5)));
      float blend=1.-smoothstep(3.35,5.,max(abs(delta.x),abs(delta.y)));
      vec3 shade=vec3(.104,.157,.184)+spill+mix(vec3(.9),tint(cell),blend)*(.12+fall)*(.33+.62*diffuse);
      vec3 rgb=(base*shade+gloss*spec*fall)*ao;
      if(k.x>3.5 && k.x<5.5)rgb+=base*(k.x>4.5?1.18:.32);
      rgb=mix(rgb,vec3(.047,.083,.097),1.-exp(-.0047*dot(eye,eye)));
      gl_FragColor=vec4(rgb*brightness,1.);
    }`});
}

function shell(b) {
  b.face(null,0,0,0,2*HALF,2*HALF,0,slab,-1,-quarter,0x686961);
  b.box(0,roof+.1,0,31,.2,31,steel);
  for(let i=0;i<4;i++)b.at(0,0,0,i*quarter,()=>{
    const gap=i===2?1.85:0, w=HALF-gap;
    for(const sign of sides){
      const x=sign*(gap+w/2);
      b.box(x,roof/2,-HALF-.1,w,roof,.2,0x9d998b);
      b.box(x,.61,-HALF,w,1.22,.06,0x3f5b58);
      b.box(x,1.25,-HALF,w,.07,.08,rust);
      for(let j=1;j<6;j++)b.box(sign*j*2.7,roof/2,-15.44,.12,roof,.12,iron,metal);
    }
    b.pole(0,3.95,-15.33,.091,30.88,rust,metal,quarter);
    b.pole(0,3.74,-15.33,.045,30.88,steel,metal,quarter);
  });
  for(let i=-3;i<=3;i++){
    const x=i*5;
    b.box(x,4.91,0,.1,.37,31,iron,metal);
    b.box(x,4.72,0,.29,.055,31,steel,metal);
    b.box(0,4.5,x,31,.37,.09,steel,metal);
    b.box(0,4.31,x,31,.055,.27,iron,metal);
    for(const z of [-12.5,-7.5,-2.5,2.5,7.5,12.5])
      b.box(x,4.84,z,.09,.12,5.03,rust,metal,0,(z<0?1:-1)*.064);
  }
  for(const x of [-10,0,10])for(const z of [-10,0,10]){
    const warm=z===-10&&x!==0||z===0&&x===0;
    b.pole(x,4.06,z,.018,.54,iron);
    b.pole(x,3.82,z,.115,.21,steel);
    b.add(new T.CylinderGeometry(.1,.36,.19,16),x,3.67,z,1,1,1,0x46605e,metal);
    b.pole(x,3.563,z,.367,.04,iron,metal,0,0,16);
    b.pole(x,3.537,z,.335,.022,warm?0xffdd92:0xbce4ff,lamp,0,0,16);
    b.ball(x,3.527,z,.102,.084,.102,0xfffce8,lamp);
  }
  for(const sign of sides){
    const x=sign*1.43;
    b.box(x,2.88,0,1.12,.72,.087,iron,metal);
    b.face(sign<0?'west':'east',x,2.88,.047,1.07,.68,0,paint);
    b.face(sign<0?'east':'west',x,2.88,-.047,1.07,.68,Math.PI,paint);
    for(const edge of sides)b.pole(x+edge*.42,3.78,0,.012,1.08,steel);
  }
}

function crates(b,w,h,d,random) {
  const count=Math.round(w/1.02), pitch=w/count;
  for(let i=0;i<count;i++)b.at((i+.5)*pitch-w/2,0,0,0,()=>{
    const timber=random()<.5?0xb48a5b:0x936540;
    b.box(0,h/2,0,pitch-.026,h,d-.12,timber,wood);
    for(const side of sides)b.at(0,0,0,side===1?0:Math.PI,()=>{
      for(const t of sides){
        b.box(t*(pitch/2-.083),h/2,d/2-.033,.107,h,.065,0xbe9461,wood);
        b.box(0,h/2+t*(h/2-.055),d/2-.033,pitch-.217,.11,.064,0xb38656,wood);
      }
      if(h>.68){
        const dx=pitch-.217,dy=h-.22;
        b.box(0,h/2,d/2-.034,Math.hypot(dx,dy)-.08,.084,.052,0xd4a773,wood,0,0,Math.atan2(dy,dx));
      }
      if(random()<.46)b.face('parcel',-.19,h*.69,d/2+.003,.182,.134,0,carton);
    });
  });
}

function shelves(b,w,h,d,random) {
  const rows=h>2?3:2,columns=5;
  for(const t of sides)for(const s of sides)
    b.box(t*(w/2-.044),h/2,s*(d/2-.041),.083,h,.08,steel,metal);
  // Solid back panel matches the visibility test through a rack.
  b.box(0,h*.5,0,w-.05,h,.045,iron,metal);
  for(let row=0;row<rows;row++){
    const y=.1+row*h/rows;
    b.box(0,y,0,w,.085,d,rust,metal);
    for(const side of sides)b.at(0,0,0,side<0?Math.PI:0,()=>{
      for(let j=0;j<columns;j++){
        if(random()<.12)continue;
        const pitch=(w-.2)/columns,x=(j-2)*pitch;
        const H=(h/rows-.17)*(.55+.45*random()),z=d*.44;
        b.box(x,y+.042+H/2,z/2+.012,pitch-.02,H,z-.024,random()<.5?0xa38253:0xb99c73,carton);
        b.box(x,y+.042+H/2,z,.05,H,.005,0x765639);
        if(random()<.56)b.face(random()<.08?'sealed':'parcel',x+.09,y+.13+H*.4,z+.004,.123,.09,0,carton);
      }
    });
  }
}

function structure(b,{w,d,h,type,style},random){
  if(type==='rack'||type==='shelf')return shelves(b,w,h,d,random);
  if(type==='counter'||type==='bench')return crates(b,w,h,d,random);
  if(type==='lift'){
    b.box(0,h/2,0,w,h,d,iron,metal);
    for(let i=0;i<22;i++)b.box(0,.07+i*.12,d/2,w-.3,.11,.052,steel,metal);
    b.face('north',0,2.89,d/2+.015,2.3,.69,0,paint);
    return;
  }
  const tag=type==='switch';
  if(type==='column'||type==='pier')h=roof;
  b.box(0,h/2,0,w-.08,h,d-.08,tag?0x305049:0x858077);
  for(let i=0;i<4;i++)b.at(0,0,0,i*quarter,()=>{
    const front=d/2;
    b.box(0,.55,front-.026,w-.07,1.1,.044,0x314944);
    b.box(0,.21,front-.025,w-.064,.32,.05,iron,hazard);
    b.box(0,1.1,front-.024,w-.072,.052,.048,rust,metal);
    if(tag)b.face(style+1,0,1.65,front,.54,.69,0,paint);
    else {
      b.box(w/2-.089,h/2,front-.022,.098,h,.043,steel,metal);
      b.box(0,3.61,front-.024,w-.072,.12,.044,iron,metal);
      if(type==='pier'){
        b.box(0,2.5,front-.03,w-.34,1.34,.04,iron,metal);
        for(let j=-4;j<=4;j++)b.box(0,2.5+.14*j,front-.013,w-.38,.099,.026,steel,metal,0,.1);
      }
    }
  });
}

export function warehouse(scene){
  const atlas=signs(),material=surface(atlas),random=seeded(731);
  function batch(build){
    const b=new Batch(atlas);build(b);
    const mesh=b.mesh(material);scene.add(mesh);return mesh;
  }
  batch(b=>{
    shell(b);
    b.at(EXIT.x,0,EXIT.z,Math.PI,()=>{
      for(const side of sides){
        b.box(side*1.91,1.5,0,.16,3,.45,steel,metal);
        b.box(side*1.91,1.5,.231,.14,3,.023,iron,hazard);
        b.box(side*1.96,1.5,-4,.16,3,8,steel);
      }
      b.box(0,4.03,0,4.16,2.14,.62,iron,metal);
      b.face('exit',0,3.37,.32,2,.62,0,lamp);
      b.box(0,-.05,-4,4,.1,8,steel);
      b.box(0,3.05,-4,4,.1,8,steel);
      b.box(0,1.5,-8,4,3,.1,0xc5e5dc,lamp);
    });
  });
  for(const sx of sides)for(const sz of sides)batch(b=>{
    for(const f of obstacles){
      if((f.x<0?-1:1)!==sx||(f.z<0?-1:1)!==sz)continue;
      b.at(f.x,0,f.z,f.turn?quarter:0,()=>{
        structure(b,f.turn?{...f,w:f.d,d:f.w}:f,random);
      });
    }
  });
  const shutter=batch(b=>{
    b.box(0,1.5,EXIT.z,3.71,3,.05,iron,metal);
    for(let i=0;i<24;i++)b.box(0,.0625+.125*i,EXIT.z-.055,3.7,.117,.065,0x616865,metal,0,-.12);
    b.box(0,.08,EXIT.z-.11,3.7,.16,.061,iron,hazard);
  });
  const {brightness,grainMap,occlusion}=material.uniforms;
  return {shutter,brightness,dispose(){
    atlas.texture.dispose();grainMap.value.dispose();occlusion.value.dispose();
  }};
}
