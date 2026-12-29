import {clamp} from '../sim/tuning.js';

const presets = ['low','medium','high','ultra'];
const limits = [
  {pixels: 940000, ratio: 1.15},
  {pixels: 1512000, ratio: 1.4},
  {pixels: 2688000, ratio: 1.8},
  {pixels: 4147200, ratio: 2},
];

// Resolution can change independently from the projection. Even at a
// fractional DPR, the camera frustum passed to the statues is the CSS one.
export function adaptiveSize(canvas,prefs) {
  const coarse = matchMedia('(pointer:coarse)').matches;
  const compact = coarse || (navigator.deviceMemory??8)<=4;
  const initial = compact || (navigator.hardwareConcurrency??8)<6 ? 1 : 2;
  let tier = initial, scale = 1;
  let warm = 16, good = 0;
  let sample = [], duration = 0;
  let aspect = 16/9;
  const reset = (n=8) => {
    warm=n;sample.length=duration=good=0;
  };
  function measure() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    aspect = clamp(w/Math.max(h,1),.15,8);
    const fixed = presets.indexOf(prefs.quality);
    const level = fixed < 0 ? tier : fixed;
    const {pixels,ratio} = limits[level];
    const budget = fixed<0 && compact ? Math.min(pixels,1194000) : pixels;
    const ratioCap = Math.min(devicePixelRatio||1,ratio,Math.sqrt(budget/(Math.max(1,w*h))));
    const d = ratioCap*(fixed<0 ? scale : 1);
    return [Math.max(2,Math.round(w*d)), Math.max(2,Math.round(h*d)),level];
  }
  function sampleFrame(ms) {
    if(prefs.quality!=='auto'||ms<=0||ms>=3000)return false;
    if(warm>0){warm--;return false;}
    duration+=ms;
    sample.push(ms);
    if((sample.length<32||duration<1070) && !(duration>1400&&sample.length>=5))return false;
    sample.sort((a,b)=>a-b);
    const frame = sample[Math.floor(sample.length*.6)];
    sample.length=duration=0;
    if(frame>21.2){
      good=0;
      const prev=scale;
      if(frame>42.5 && tier>0){tier--;scale=.825;}
      else if(scale>.691)scale=Math.max(.69,scale-(frame>29?.16:.085));
      else if(tier>0){tier--;scale=.85;}
      else scale=Math.max(.56,scale-.077);
      if(prev===scale&&scale===.56)return false;
    } else if(frame<17.68 && (tier<initial||scale<1)){
      if(++good<(frame<13.1?3:7))return false;
      if(scale<1)scale=Math.min(1,scale+.08);
      else if(tier<initial){tier++;scale=.876;}
    } else {good=0;return false;}
    reset(6);
    return true;
  }
  return {compact,measure,sampleFrame,reset,get aspect(){return aspect;}};
}
