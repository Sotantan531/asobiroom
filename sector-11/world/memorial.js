import {E,W,N,S} from './plan.js';

// The memorials are shallow side chapels, permanently built into the walls.
// Coordinates refer to the masonry face. The backing is opaque. The outer
// rolls and high cusps stop a body, but never fill a gap in the sight mesh.
function row(b,x,y,z,rot,scale,designs,tall,room=tall?'nave':'undercroft') {
  const c=Math.cos(rot),s=Math.sin(rot);
  const w=1.494*scale, total=w*designs.length;
  b.box(x+s*.067*scale,y,z+c*.067*scale,total,2.93*scale,.134*scale,rot,
    {kind:'panel',opaque:false});
  for(let j=0;j<designs.length;j++){
    const a=w*(j-(designs.length-1)*.5);
    const u=x+a*c,v=z-a*s;
    const base=tall?.566:.357, spring=tall?2.743:2.016;
    b.m.memorials.push({room,x:u,y,z:v,rot,scale,base,spring,id:designs[j]});
    b.box(u+.022*s*scale,y+base*scale,v+.022*c*scale,1.19*scale,
      (spring-base)*scale,.044*scale,rot,{kind:'optical',solid:false,source:'memorial'});
  }
}

export function naveMemorials(b) {
  for(const side of [-1,1]){
    const x=side*10.74, rot=side<0?E:W;
    const nave=(z,k,...ids)=>row(b,x,0,z,rot,k,ids,true);
    // Leave the hinged oak doors and the sconces on the responds clear.
    nave(-15,1.013,0,side<0?2:3,0);
    nave(-8.143,1.026,side<0?3:1);
    nave(-2.96,1.044,1,0);
    nave(9.143,1.062,0,side<0?1:2);
  }
}

// Facing panels in the abbot's passage. The new brass belongs to
// the same architectural order, but its key is unique to this threshold.
export function abbatialScreens(b){
  row(b,13.5,6,-23.798,S,.856,[0,4,0],true,'abbot');
  row(b,13.5,6,-19.202,N,.856,[0,2,0],true,'abbot');
}

export function cryptMemorials(b) {
  const panel=(x,...ids)=>row(b,x,-4,4.78,N,.941,ids,false);
  panel(-29.761,0,1);
  panel(-24.775,0,3,0);
  panel(-18.935,1,0,1);
  panel(-13.075,0,2,0);
  panel(-8.752,1);
  // The urns in the adjoining passage stand below three lobed niches.
  for(const x of [-23.28,-19.93,-16.79])row(b,x,-4,-7.77,S,1.072,[0],false);
  row(b,-6.76,-4,-22.58,E,.968,[2,0],false);
  row(b,-6.76,-4,-17.48,E,.968,[1,0,1],false);
  row(b,-6.76,-4,-11.427,E,.968,[0,3,0],false);
  row(b,6.706,-4,-10.41,N,.897,[0,2],false);
  row(b,10.59,-4,-15.55,S,.897,[0,3],false);
}
