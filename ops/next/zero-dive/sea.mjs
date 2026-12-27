import {sha} from '../assets.mjs';

// Keep the original 30 Hz sea and all animated fish. Cache the SVG at a
// supersampled resolution and build the nonmoving ridge path once per zone.
export function optimize(source){
  if(sha(source)!=='c062319a7e505dbea561c1b5a540e72b42c41c56ede01fd85d47f5c2211f92b9')
    throw Error('Review classic sea before optimizing');
  return source.replace('  function drawShallows(stage){',`
  const shelves=[];
  let hull=null;
  function shipTexture(width){
    if(hull?.width===width)return hull;
    const layer=document.createElement('canvas');
    layer.width=width;layer.height=Math.round(324*width/560);
    const pen=layer.getContext('2d');
    if(!pen)return ship;
    pen.imageSmoothingQuality='high';
    pen.drawImage(ship,0,0,width,layer.height);
    hull=layer;
    return hull;
  }
  ship.addEventListener('load',()=>{hull=null;});
  window.addEventListener('pagehide',()=>{hull=null;});
  function drawShallows(stage){`)
    .replace(`    const ridge=[];
    for(let x=-100;x<=600;x+=10)ridge.push([x,floor(x)]);
    poly([...ridge,[600,400],[-100,400]],ground);`,
      `    if(!shelves[stage]){
      const path=shelves[stage]=new Path2D();
      path.moveTo(-100,400);
      for(let x=-100;x<=600;x+=10)path.lineTo(x,floor(x));
      path.lineTo(600,400);path.closePath();
    }
    ctx.fillStyle=ground;ctx.fill(shelves[stage]);`)
    .replace('    ctx.drawImage(ship,-w/2,-h/2,w,h);',`
    const pixels=Math.min(896,Math.ceil(w*canvas.width/W*1.5));
    ctx.drawImage(shipTexture(pixels),-w/2,-h/2,w,h);`)
    .replace('      active=false;last=0;', '      active=false;last=0;hull=null;');
}
