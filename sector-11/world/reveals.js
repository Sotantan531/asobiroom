// The returns of an opening and the shafts between panes of glass project
// into the approach to the bay. Keep their centres in local stonework
// coordinates, including the offset to the front of the leaded glass.
export const jambRadius=(type,w)=>type==='glass'?(w>2.4?.154:.068):.092;
export const lights=w=>w>3.87?4:w>3?3:w>2?2:1;
export function divisions(w,h,cols){
  const step=w/cols;
  return {step,spring:h-(cols>1?step*.45:0),rad:Math.min(.094,step*(cols>=3?.089:.06))};
}

// Only the continuous stone core occludes from every direction at both
// levels of detail. Keep the glass, gaps between lead strips and cusps
// clear. The inradius of the coarse octagonal shaft is 0.92388 r.
export function reveals({w,h,type,d},{post,box}){
  if(type==='rose')return;
  const r=jambRadius(type,w);
  for(const s of [-1,1])for(const dir of [-1,1]){
    post(dir*(w*.5+r*.79),.0008,s*(d*.5+.018),.921*r,h-.0016);
  }
  if(type==='glass'||type==='grille'){
    box(0,-.072,0,w+5.7*r,.067,d+.301);
    box(0,-.188,0,w+5*r,.152,d+.166);
  }
  if(type!=='glass')return;
  const n=lights(w),{step,spring,rad}=divisions(w,h,n);
  for(let i=1;i<n;i++){
    const x=-.5*w+i*step;
    post(x,.0008,.021,.919*rad,spring-.0016);
    post(x,.0008,.021,1.25*rad,.177);
  }
  // These are matching fixed iron ties at both near and far distance.
  const count=Math.max(1,Math.round(h/.91));
  for(let i=1;i<=count;i++)box(0,spring*i/count+.0005,.05,w-.001,.033,.04);
}
