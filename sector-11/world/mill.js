// Fixed stock shared by the winding machine and its optical solids.
// Centres and radii in the unit trestle, before world scale and yaw.
export const pitch=1.84,axleY=1.657,axleZ=-.57;
export const journals=[[0,.197],[.57,.197],[.67,.082],[1.05,.082],[1.07,.154],[1.113,.154]];

export function trestle(p,block){
  const timber=p.moving==='mill'?'wood':'heart';
  block('basalt',0,0,0,5.92,.196,1.46,.036);
  block('iron',0,.17,0,5.72,.182,1.37,.024);
  for(const x of [-2.776,2.776]){
    block(timber,x,.32,-.16,.24,2.87,.86,.031);
    for(const y of [.49,1.33,2.62])block('iron',x,y,-.16,.304,.193,.912,.016);
  }
  block(timber,0,3.06,-.08,5.92,.35,.91,.044);
  block('iron',0,1.376,-.29,5.86,.581,.53,.025);
  for(const x of [-pitch,0,pitch]){
    block('wood',x,.248,-.48,.38,2.91,.245,.03);
    block('iron',x,1.33,-.61,.739,.658,.201,.05);
  }
}
