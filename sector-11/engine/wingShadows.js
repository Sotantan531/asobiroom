// The two secondary shadow cameras share one depth atlas for fixed stone
// and another for moving objects. A half-texel beyond one tile must never
// test the other. All fragments in a draw have the same map parameters.
export const wingUniforms=['uCourtSun','uShelfSun','uFixedWing','uLiveWing','uWingOn','uWingTexel'];

export const wingShadows=`
uniform sampler2D uFixedWing,uLiveWing;
uniform mat4 uCourtSun,uShelfSun;
uniform vec2 uWingOn,uWingTexel;
float wingLight(vec3 p,bool court,bool fogRay){
  if((court?uWingOn.x:uWingOn.y)<.5)return 1.;
  vec3 q=((court?uCourtSun:uShelfSun)*vec4(p,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.497||q.z>1.||q.z<0.)return 1.;
  q.y=q.y*.5+(court?0.:.5);
  if(fogRay){
    float d=min(textureLod(uFixedWing,q.xy,0.).r,textureLod(uLiveWing,q.xy,0.).r);
    return .13+.87*smoothstep(q.z-.00196,q.z+.00039,d);
  }
  float v=0.;
  // Preserve penumbrae on coarse grids without recessing the silhouette
  // on the higher settings. The vertical atlas step is .75 of the width.
  float bias=.00016+.17*uWingTexel.x;
  for(int j=0;j<4;j++){
    vec2 dv=(vec2(float(j%2),float(j/2))-.5)*vec2(1.16,.87);
    float h=textureLod(uFixedWing,q.xy+dv*uWingTexel.x,0.).r;
    float l=textureLod(uLiveWing,q.xy+dv*uWingTexel.y,0.).r;
    float z=min(h,l);
    v+=smoothstep(q.z-bias-.00036,q.z-bias+.000091,z);
  }
  return v*.25;
}
`;
