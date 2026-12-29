import * as T from '../engine/three.js';
import {PI,circle} from '../engine/mason.js';
import {drawing,impress,prints} from './charter.js';
import {foil} from './tracery.js';

const cols=4,width=512,height=144;
export async function lettering(map) {
  const rows=Math.ceil(map.glyphs.length/cols);
  const plate=document.createElement('canvas');
  plate.width=cols*width;
  plate.height=rows*height+drawing.height;
  const c=plate.getContext('2d',{willReadFrequently:true});
  c.textBaseline='middle';
  c.textAlign='center';
  c.fillStyle='white';
  try{await document.fonts.load('52px Liturgy','隔離区画');}catch{}
  for(let i=0;i<map.glyphs.length;i++){
    const {text,small}=map.glyphs[i];
    const u=(i%cols+.5)*width,v=Math.floor(i/cols)*height;
    c.font='52px Liturgy, "Yu Mincho", "Noto Serif CJK JP", serif';
    c.fillText(text,u,v+47,width-23);
    c.font='32px Liturgy, Georgia, serif';
    c.fillText(small.split('').join(' '),u,v+111,width-28);
  }
  impress(c,map,rows*height);
  const data=c.getImageData(0,0,plate.width,plate.height).data;
  const mask=new Uint8Array(plate.width*plate.height);
  for(let i=0;i<mask.length;i++)mask[i]=data[i*4+3];
  const texture=new T.DataTexture(mask,plate.width,plate.height,T.RedFormat);
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.anisotropy=4;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}
export function markers(yard,map) {
  const rows=Math.ceil(map.glyphs.length/cols);
  const fullHeight=rows*height+drawing.height;
  prints(yard,map,rows*height,fullHeight,width*cols);
  const id=yard.design('cartouche',m=>{
    // A short wrought standoff ties the plate to the masonry or casework.
    // Some locations straddle a rib, so the perimeter is deliberately open.
    m.paint('iron',.76).box(0,-.061,-.073,.107,.122,.125,.009);
    m.paint('iron',.88).box(0,-.122,-.124,.193,.244,.032,.012);
    for(const sign of [-1,1]){
      m.paint('iron').tube([[0,0,-.082],[.145*sign,0,-.058],[.22*sign,0,-.021]],.018,6);
    }
    m.paint('iron',.63).box(0,-.22,.006,1.363,.44,.068,.017);
    m.paint('brass',.54).box(0,-.208,.048,1.345,.416,.027,.008);
    m.paint('heart').box(0,-.184,.067,1.301,.368,.022,.004);
    for(const side of [-1,1]){
      const x=.596*side;
      m.paint('brass').tube(foil(x,0,.087,.046,4,16,.342),.0064,5);
      m.paint('gild',.84).ball(x,0,.09,.012,.012,.013,6,4);
      for(const s of [-1,1]){
        m.paint('brass').ball(x*1.064,s*.163,.079,.014,.014,.021,6,4);
        m.paint('brass',.87).tube([[x-.029*side,s*.13,.082],[x+.012*side,s*.128,.082],[x+.019*side,s*.09,.082]],.006,5);
      }
    }
  },false);
  for(let i=0;i<map.glyphs.length;i++){
    const p=map.glyphs[i];
    yard.put(id,p,{shadow:false,limit:26});
    const u=(i%cols)/cols,v=Math.floor(i/cols)*height/fullHeight;
    const b=u+1/cols,d=v+height/fullHeight;
    yard.static(p,m=>{
      const x=.54,y=.153,z=.079;
      m.paint('letter').face([-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z],[[u,d],[b,d],[b,v],[u,v]]);
    },{shadow:false,limit:23});
  }
}
