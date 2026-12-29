// Opaque scene output owns the alpha channel. In a half-float buffer,
// use the exponent for the square root of the reflection weight and
// the mantissa for two 5-bit surface slopes. Every word is a positive
// normal float in [2^-14,2). No extra surface or geometry pass. The
// fallback keeps ordinary reflectivity on an 8-bit colour target.
export const encode=`
uniform bool uHalf;
float reflectance(float weight,vec3 normal){
  if(!uHalf)return weight;
  if(weight<.005)return 0.;
  uvec2 slope=uvec2(clamp(round(normal.xz*103.)+16.,0.,31.));
  uint strength=uint(clamp(round(sqrt(weight)*10.),1.,15.));
  uint word=(strength<<10u)|(slope.x<<5u)|slope.y;
  return unpackHalf2x16(word).x;
}
`;
export const decode=`
uniform bool uHalf;
vec3 reflectedSurface(vec2 uv){
  // Always fetch a texel centre. Bilinear filtering is not applicable
  // to packed data at the lower-resolution sample positions.
  ivec2 size=textureSize(field,0);
  float a=texelFetch(field,clamp(ivec2(uv*vec2(size)),ivec2(0),size-1),0).a;
  if(!uHalf)return vec3(0.,0.,a);
  uint word=packHalf2x16(vec2(a,0.));
  float weight=float(word>>10u)*.1;
  vec2 slope=(vec2((word>>5u)&31u,word&31u)-16.)/103.;
  return vec3(slope,weight*weight);
}
`;
