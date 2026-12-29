// World coverage is invariant. Each texel is a sample at its voxel centre.
const full={x:240,z:222,y:96,cols:12};
const coarse={x:160,z:148,y:64,cols:8};
export const lightGrid=mobile=>mobile?coarse:full;
export const portable={tile:384,glass:[768,768],leadlight:[512,1792],contact:[1024,1024]};
