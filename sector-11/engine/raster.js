// Project the sculpture to the device's raster grid before interpolation.
// Edge-on folds can be less than one subpixel wide. Rounding coverage but
// interpolating depth on the unsnapped triangle can extrapolate a fragment
// metres in front of a solid floor (see the entrance case in the GPU audit).
// Keep the original clip depth, index stream and world positions unchanged.
export function halfGrid(gl){
  const bits=gl.getParameter(gl.SUBPIXEL_BITS);
  return 2**(Math.min(8,Math.max(4,bits))-1);
}
export const raster=`
uniform vec2 uRaster;
vec4 projectSurface(vec4 p,int layer){
  vec4 clip=projectionMatrix*viewMatrix*p;
  if(layer==23&&clip.w>.035&&uRaster.x>0.){
    clip.xy=round(clip.xy*(uRaster/clip.w))*(clip.w/uRaster);
  }
  return clip;
}
`;
