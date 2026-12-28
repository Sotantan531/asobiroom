// Only sample completed Worker snapshots. The renderer later receives them in
// the same layout, with no simulation, sound, record or reward callbacks.
// 91 frames at most per strip; each transform takes 16 bytes.
export const cap=91;
export function compact(f){
  const data=new Int16Array(f.count*8);
  const b=f.body;
  for(let i=0,j=0;i<f.count;i++,j+=15){
    data[i*8]=b[j];
    for(let k=0;k<7;k++)data[i*8+1+k]=Math.round(b[j+8+k]*(k<3?4096:32767));
  }
  const {info,slot,rails}=f;
  return {info,slot,rails,parade:f.parade,stamp:info.time,data};
}
export function recover(f){
  const count=f.data.length/8;
  const body=new Float32Array(count*15);
  for(let i=0,j=0;i<count;i++,j+=15){
    body[j]=f.data[i*8];
    for(let k=0;k<7;k++)
      body[j+1+k]=body[j+8+k]=f.data[i*8+1+k]/(k<3?4096:32767);
    const norm=Math.hypot(body[j+11],body[j+12],body[j+13],body[j+14])||1;
    for(let k=4;k<8;k++)body[j+k]=body[j+k+7]/=norm;
  }
  return {time:f.stamp,alpha:1,frame:{...f,body,count}};
}
export class Strip {
  constructor(){this.clear()}
  clear(){
    this.last=[];this.peak=null;this.frozen=null;this.next=0;
  }
  flag(e,f){
    let cost=0,label;
    if(e.type==='award'){cost=900+e.n;label='払い出し '+e.n+' 枚'}
    else if(e.type==='ball'){cost=461;label='ボール回収'}
    else if(e.type==='spot'&&e.at.paired){cost=350;label='左右成功'}
    else if(e.type==='glow'){cost=380;label='指定穴に入賞'}
    else if(e.type==='collect'){
      cost=(e.n===5?175:20)+e.at.chain*16;
      label=e.at.chain>1?e.at.chain+' 連続':e.n===5?'金を回収':'銀を回収';
    }
    if(cost&&(!this.peak||this.peak.cost<cost)){
      this.peak={cost,label,at:f.info.time};this.frozen=null;
    }
  }
  sample(f){
    const t=f.info.time;
    if(f.parade?.restoring||this.next>t+1e-6)return;
    this.next=t+1/15;
    const mark=compact(f);this.last.push(mark);
    if(this.last.length>cap)this.last.shift();
    if(this.peak&&!this.frozen&&t>this.peak.at+1.28&&this.last.length>=41)this.frozen=this.last.slice();
  }
  clip(){
    const strip=this.frozen||this.last;
    return strip.length<5?null:{strip,label:this.peak?.label||'台の記録'};
  }
}
