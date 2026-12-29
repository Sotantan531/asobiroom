// Directional transmittance of the west clerestory, in metres per metre.
// Shared by the stone, shadow camera, air, suspended dust and floor glass.
export const beam={sill:7.35,span:4.15,height:7.65,rise:2.91,wall:-10.73,fall:1.226,drift:-.398};

// The vaulted cross-passage runs exactly under the open air gap between
// the west library glazing and the east aisle. Its grate is turned 90°
// relative to the one over the burial walk. The last vent is in the wall.
export const crossing={x:17.77,y:-.84,z:-12.41};
export const vent={x:21,y:-2.118,z:-6.26,w:2.48,h:.983,rise:.55};

// The left bank of the reading room faces a narrow open light well. The
// short southern aperture is below the walk. The two northern lancets
// rise behind it, so the balcony intercepts part of their light.
export const reading={wall:19.25,sill:.84,fall:.76,drift:.22,run:13,
  panes:[
    {z:-2.91,w:3.85,h:2.93,rise:1.82},
    {z:-7.44,w:3.65,h:7.75,rise:2.23},
    {z:-12.14,w:3.65,h:7.75,rise:2.23},
  ]};
export const burial={x:7,y:-.84,z:10.57};

export const cloisterMoon={wall:-16.87,fall:.687,drift:.63};

// Four bays of the west triforium draw back towards the windows. Keep
// the cantilever at each end bonded into the cross arch over the aisle.
export const setbacks={starts:[-12,-6,0,12],lip:-8.94,end:.74,length:6};
export const insetBay=z=>setbacks.starts.includes(z);
