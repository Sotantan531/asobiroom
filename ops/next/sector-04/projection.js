import {halfCone,range} from './pursuit.js';

// The cone in the wet corridor is projected in world coordinates. Both
// renderers take their boundary and range from the same AI constants.
export const wet=`
    if (normal.y>.55) {
      vec3 ray=reflect(-eye,normal);
      vec2 spot=P.xz+ray.xz*(2.887/max(.065,ray.y));
      float side=abs(spot.x-7.5);
      float rows=abs(mod(spot.y-.5,5.)-2.5);
      float water=smoothstep(.3,.76,.67*stain.y+.29*stain.z+.12*grain.y);
      float depth=.12+.34*min(1.,d*.036);
      float glaze=(1.-smoothstep(.82,1.5,side))*(1.-smoothstep(.013,.46+depth,abs(rows-.12)));
      spec+=tint*power*glaze*(.078+.44*water)*(.58+.42*grain.r);
      float seal=abs(abs(x)-2.29);
      float rust=(1.-smoothstep(.018,.31,seal))*smoothstep(.52,.74,stain.r);
      base=mix(base,vec3(.15,.071,.026),rust*(.19+.42*grain.z));
      float scuff=max(0.,.17-abs(grain.z-.22)*.7);
      base*=1.-scuff*smoothstep(.4,.76,stain.y);
      if(warning>0.) {
        vec2 v=P.xz-scanner.xy;
        float len=max(.001,length(v));
        float facing=dot(v/len,scanner.zw);
        float cone=smoothstep(${(Math.cos(halfCone)-.012).toFixed(7)},${Math.cos(halfCone).toFixed(7)},facing);
        cone*=1.-smoothstep(${(range-.65).toFixed(2)},${range.toFixed(2)},len);
        float rim=1.-smoothstep(.0,.012,abs(facing-${Math.cos(halfCone).toFixed(7)}));
        float line=1.-smoothstep(.0,.17,abs(len-${range.toFixed(2)}));
        float ribs=1.-.72*max(edge(uv.x-.5,.004),edge(uv.y,.004));
        float lens=(.026+.066*water+.22/(1.+.052*len*len))*ribs;
        float shine=.39+.57*grain.y+.48*stain.y;
        spec+=vec3(.92,.321,.064)*warning*cone*(lens*shine+.41*max(rim,line));
      }
      if(beacon.z>0.) {
        float d0=length(P.xz-beacon.xy);
        float wave=abs(fract(d0*.79+beacon.z*1.3)-.5);
        spec+=vec3(.27,1.,.86)*(1.-smoothstep(.19,3.28,d0))*(1.-smoothstep(.0,.16,wave));
      }
    }`;

export const weather=`
      float salt=smoothstep(.52,.87,stain.y)*smoothstep(.55,.83,grain.z);
      float oxide=texture2D(grit,uv*vec2(.113,.005)).r;
      float leak=smoothstep(.58,.8,oxide)*smoothstep(.24,2.36,P.y);
      float streak=.68*leak+.49*salt;
      base=mix(base,vec3(.193,.094,.047),min(.66,streak));
      base*=1.-.39*leak;
      spec+=vec3(.046,.085,.088)*leak*power;
      float chip=edge(uv.x*.5,.013)*smoothstep(.45,.73,stain.x);
      base*=1.-chip*.33;
    `;

function extent(e,dx,dz) {
  const x=dx>.0001?(9.968-e.x)/dx:dx<-.0001?(5.032-e.x)/dx:Infinity;
  const z=dz>.0001?(111.91-e.z)/dz:dz<-.0001?(1.09-e.z)/dz:Infinity;
  return Math.min(range,x,z);
}
export function floorSignals(T,scene) {
  const scanner=new T.Vector4(),beacon=new T.Vector3();
  const warning={value:0};
  const light=new T.MeshBasicMaterial({color:0xffbd69});
  const front=[0,1].map(()=>{
    const stripe=new T.Mesh(new T.BoxGeometry(.049,.018,1),light);
    scene.add(stripe);return stripe;
  });
  const ring=new T.Mesh(new T.RingGeometry(.49,.57,22),new T.MeshBasicMaterial({color:0x97f6e3}));
  ring.rotation.x=-Math.PI*.5;scene.add(ring);
  function frame(g,mode,high){
    const on=mode==='play'&&g?.shift&&g.power.dark;
    const e=on?g.enemies[0]:null;
    const q=on?g.shift.lure:null;
    warning.value=e?(e.mood==='hunt'?1:.71):0;
    beacon.z=q?.left||0;
    if(e)scanner.set(e.x,e.z,Math.sin(e.heading),Math.cos(e.heading));
    if(q)beacon.set(q.x,q.z,q.left);
    ring.visible=!high&&!!q;
    if(ring.visible)ring.position.set(q.x,.024,q.z);
    for(let i=0;i<2;i++){
      const marker=front[i];
      marker.visible=!high&&!!e;
      if(!marker.visible)continue;
      const angle=e.heading+(i===0?-halfCone:halfCone);
      const dx=Math.sin(angle),dz=Math.cos(angle);
      const length=extent(e,dx,dz);
      marker.position.set(e.x+dx*length*.5,.021,e.z+dz*length*.5);
      marker.rotation.y=angle;marker.scale.z=length;
    }
  }
  return {uniforms:{scanner:{value:scanner},beacon:{value:beacon},warning},frame};
}
