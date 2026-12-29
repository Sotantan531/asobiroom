import {streaks} from '../engine/drips.js';
import {beam} from '../world/moon.js';
import * as T from '../engine/three.js';
import {rand} from '../engine/mason.js';

const haze=`
float hash2(vec2 v) {
  vec3 p=fract(v.xyx*vec3(.322,.217,.157));
  p+=dot(p,p.yzx+51.82);
  return fract((p.x+p.y)*p.z);
}
float warp(vec2 v) {
  vec2 i=floor(v),q=fract(v);
  q=q*q*(3.-2.*q);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),q.x),
             mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),q.x),q.y);
}
float curl(vec2 p) {
  float f=0.,a=.56;
  for(int j=0;j<6;j++){
    f+=warp(p)*a;
    p=mat2(1.562,1.35,-1.35,1.562)*p+vec2(17.4,5.2);
    a*=.503;
  }
  return f;
}
`;
function firmament(uniforms){
  // A direction on the sphere, at infinity. Clouds are sampled in a wind
  // field above the open court. Parallax on the steeples comes from meshes.
  const geometry=new T.SphereGeometry(1,20,14);
  const material=new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 pos=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=pos.xyww;
      }`,
    fragmentShader:haze+`
      varying vec3 ray;
      uniform float uTime, uMoon, uThunder;
      void main(){
        vec3 v=normalize(ray);
        vec3 moon=normalize(vec3(-.786,.529,-1.));
        vec3 relative=v-moon;
        float d=length(relative);
        vec2 st=v.xz*2.6/(v.y+.52)+vec2(uTime*.0097,0.);
        float s=curl(st+vec2(.054,uTime*.0027));
        float lower=curl(st*2.18-vec2(uTime*.0173,0.));
        float density=smoothstep(.377,.747,s*.691+lower*.462);
        float silver=exp(-d*9.62)*.792;
        vec3 cloud=mix(vec3(.011,.021,.038),vec3(.083,.149,.266),s*s);
        vec3 sky=mix(vec3(.021,.049,.087),vec3(.0039,.011,.028),smoothstep(.2,.88,v.y));
        sky=mix(sky,cloud,density);
        sky+=vec3(.31,.486,.901)*silver*(.334+.777*density)*(1.-.88*smoothstep(.54,1.,s));
        float disc=1.-smoothstep(.026,.028,d);
        if(d<.029) {
          vec3 horizontal=normalize(cross(moon,vec3(0.,1.,0.)));
          vec2 q=vec2(dot(relative,horizontal),dot(relative,cross(horizontal,moon)))/.027;
          q*=.77+.23*dot(q,q);
          float sea=smoothstep(.324,.677,curl(q*2.13+vec2(3.,.8)));
          float stone=.062+.982*sea*sea+.37*curl(q*6.12);
          float limb=1.-.326*smoothstep(.563,.962,dot(q,q));
          float cloudVeil=1.-.41*smoothstep(.314,.718,lower);
          sky+=vec3(1.17,1.52,2.03)*disc*cloudVeil*limb*stone;
        }
        sky+=vec3(.071,.21,.417)*uThunder;
        sky*=.34+.66*uMoon;
        sky=mix(vec3(.009,.014,.023),sky,smoothstep(.012,.226,v.y));
        gl_FragColor=vec4(sky,0.);
      }`,
  });
  return new T.Mesh(geometry,material);
}
const blend={
  transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,
  blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
};
function motes(uniforms){
  const random=rand(1093),count=2350;
  const g=new T.BufferGeometry(),arr=new Float32Array(3*count);
  for(let j=0;j<arr.length;j++)arr[j]=random();
  g.setAttribute('position',new T.BufferAttribute(arr,3));
  const m=new T.ShaderMaterial({...blend,uniforms,
    vertexShader:`
      uniform float uTime,uHeight,uSwell;
      varying vec3 tint;
      void main(){
        vec3 period=vec3(20.,10.,20.);
        float phase=position.x*808.-position.z*438.;
        float age=uTime*.487+phase;
        vec3 raw=period*position+vec3(.14*sin(age),.084*cos(age*1.478)-.045*uTime,.16*sin(age*.63));
        vec3 d=mod(raw-cameraPosition+period*.5,period)-period*.5;
        vec3 world=d+cameraPosition;
        float r=length(d);
        float brightness=(.044+.133*max(0.,sin(age*1.431)))*(.68+.32*cos(age*2.1));
        float west=world.x-(${beam.wall});
        float h=world.y+west*${beam.fall};
        float ray=1.-smoothstep(.68,2.18,abs(mod(world.z-west*${beam.drift},6.)-3.));
        ray*=smoothstep(7.46,10.54,h)*(1.-smoothstep(12.8,15.,h));
        ray*=step(0.,west)*(1.-smoothstep(.0,4.19,world.x))*step(-.023,world.y);
        vec3 c=mix(vec3(.496,.395,.275),vec3(.937,1.021,1.22),ray);
        float edge=1.-smoothstep(.322,.497,max(max(abs(d.x),abs(d.z)),abs(d.y*2.))*.05);
        tint=c*brightness*edge*(.211+ray*1.6)*smoothstep(.23,1.,r);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_PointSize=clamp(uHeight*(.0034+.0058*position.y)/(r+.09),1.58,6.7);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        float c=1.-smoothstep(.04,.487,length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint*c,1.);
      }`,
  });
  return new T.Points(g,m);
}
function shower(uniforms){
  const random=rand(2681),count=2409;
  const g=new T.BufferGeometry(),arr=new Float32Array(count*6);
  for(let i=0;i<count;i++){
    const x=random(),y=random(),z=random();
    arr.set([x,y,z,x+1,y,z],i*6);
  }
  g.setAttribute('position',new T.BufferAttribute(arr,3));
  const m=new T.ShaderMaterial({...blend,uniforms,
    vertexShader:`
      uniform float uTime,uSwell;
      varying vec3 tint;
      void main(){
        float t=step(1.,position.x);
        float h=fract(position.y-uTime*(.775+.224*position.z))*12.4;
        h+=t*(.084+.12*fract(position.y*18.71));
        vec3 world=vec3(-30.6+fract(position.x)*12.9-.101*h,h,-16.86+position.z*35.6+.029*h);
        float falloff=1.-smoothstep(8.,29.,length(world-cameraPosition));
        tint=vec3(.026,.047,.083)*(.79+.6*uSwell)*(.226+.5*falloff)*(1.-.857*t)*smoothstep(.0,.32,h);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){gl_FragColor=vec4(tint,1.);}`,
  });
  return new T.LineSegments(g,m);
}
function droplets(uniforms){
  const g=new T.BufferGeometry(),data=[];
  for(let row=0;row<4;row++)for(let i=-4;i<=4;i++)data.push(i,row,0,i,row,1);
  g.setAttribute('position',new T.Float32BufferAttribute(data,3));
  return new T.LineSegments(g,new T.ShaderMaterial({...blend,uniforms,vertexShader:streaks,
    fragmentShader:'varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}',
  }));
}
function fallingDust(uniforms){
  const random=rand(23118),g=new T.BufferGeometry(),pos=new Float32Array(430*3);
  for(let j=0;j<pos.length;j++)pos[j]=random();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  const m=new T.ShaderMaterial({...blend,uniforms,
    vertexShader:`
      uniform vec4 uFall;
      uniform float uHeight;
      varying vec3 tint;
      void main(){
        vec3 offset=(position-.5)*vec3(4.6,1.69,3.9);
        float day=max(0.,uFall.w-position.y*1.13);
        offset+=vec3(.141*sin(day*7.+position.x*203.),-day*(.93+2.03*position.x),.092*sin(day*9.+position.z*417.));
        vec4 p=viewMatrix*vec4(uFall.xyz+offset,1.);
        tint=vec3(.271,.196,.12)*smoothstep(.04,.25,day)*(1.-smoothstep(1.56,3.49,day));
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(uHeight*(.011+.016*position.z)/max(.1,-p.z),1.72,11.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){gl_FragColor=vec4(tint*(1.-smoothstep(.07,.48,length(gl_PointCoord-.5))),1.);}`,
  });
  return new T.Points(g,m);
}

export function air(scene,camera,u,mobile=false){
  const uniforms={...u,uHeight:{value:0},uFall:{value:new T.Vector4()}};
  const sky=firmament(uniforms),dust=motes(uniforms),rain=shower(uniforms),fall=fallingDust(uniforms);
  if(mobile)sky.material.fragmentShader=sky.material.fragmentShader
    .replace('j<6','j<3').replace('vec4(sky,0.)','vec4(sqrt(sky),0.)');
  camera.layers.enable(1);
  const leaks=droplets(uniforms);
  const objects=[sky,dust,rain,fall,leaks];
  for(const a of objects){
    a.layers.set(1);a.frustumCulled=false;a.renderOrder=3;
    scene.add(a);
  }
  return {
    draw(level,height,fx){
      const {x,y,z}=camera.position;
      uniforms.uHeight.value=height;
      sky.visible=y>-.88;
      const crypt=x>-7&&x<19&&z>-9&&z<25;
      const crossing=x> -7&&z<1.5;
      leaks.visible=y<-.286&&(crypt||crossing);
      leaks.geometry.setDrawRange(crypt?0:36,crypt&&crossing?72:36);
      rain.visible=y>-.7&&x<5&&z>-33&&z<33;
      rain.geometry.setDrawRange(0,[928,1670,3160,4818][level]);
      dust.geometry.setDrawRange(0,[709,1100,1780,2350][level]);
      fall.visible=!!fx.fall;
      if(fall.visible){
        const {p,age}=fx.fall;
        uniforms.uFall.value.set(p.x,p.y,p.z,age);
      }
    },
    dispose(){
      for(const a of objects){scene.remove(a);a.geometry.dispose();a.material.dispose();}
    },
  };
}
