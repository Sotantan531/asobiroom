// A close inspection always uses the actual cabinet, never a picture
// substituting for it. The front railway and the skyline have separate pivots.
export const stops=[
  ['遊園地全景',0,4.276,-4.27,5.94,1.93,.135],
  ['パーク鉄道',0,-.477,3.796,5.44,.74,.122],
  ['観覧車',-1.61,4.424,-4.31,1.67,1.64,.132],
  ['メリーゴーランド',1.6,4.163,-4.25,1.61,1.57,.128],
  ['三日月の船',0,4.672,-4.236,1.62,1.41,.055],
  ['走る車両',0,-.472,3.812,1.71,.65,.147]
];
export function vantage(focus,aspect,xTrain){
  const [_,cx,y,z,w,h,pitch]=stops[focus.index];
  const x=focus.index===5?xTrain:cx;
  const yaw=focus.angle||0,d=focus.index===0?7:Math.max(w,h)*1.108;
  const elev=pitch+(focus.pitch||0);
  const span=Math.max(w/aspect,h)*.528/d;
  return {x,y,z,d,elev,yaw,span};
}
