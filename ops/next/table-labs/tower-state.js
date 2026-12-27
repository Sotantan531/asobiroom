// One checkpoint per move, including residual linear and angular velocity.
// The neutral position is the nominal slot, not an ideal replacement for the
// actual tower. The renderer and continuation start from this exact sample.
const count=54;
const scales=[50000,50000,50000,100000,100000,100000,100000,10000,10000,10000,10000,10000,10000];
const offsets=[0,3,7,10];
const fields=['position','quaternion','velocity','angularVelocity'];
export function origin(slot){
  const layer=Math.floor(slot/3),lane=slot%3-1,side=layer%2===1;
  return [side?lane*.92:0,.132+layer*.262,side?0:lane*.92,0,
    side?Math.SQRT1_2:0,0,side?Math.SQRT1_2:1,0,0,0,0,0,0];
}
function append(bytes,n) {
  if(!Number.isSafeInteger(n)||n<0||n>16777215)throw Error('Tower sample out of range');
  while(n>=128){bytes.push(128|(n&127));n>>>=7;}
  bytes.push(n);
}
export function sample(bodies,slots){
  const bytes=[];
  let zero=0;
  const flush=()=>{if(zero){bytes.push(0);append(bytes,zero);zero=0;}};
  for(let i=0;i<count;i++){
    const b=bodies[i],base=origin(slots[i]);
    const row=fields.flatMap(field=>b[field].toArray());
    for(let j=0;j<13;j++){
      const d=Math.round((row[j]-base[j])*scales[j]);
      if(!d) {
        if(!Number.isFinite(d))throw Error('Non-finite tower sample');
        zero++;continue;
      }
      flush();append(bytes,d<0?-d*2-1:d*2);
    }
  }
  flush();
  return 'a'+btoa(String.fromCharCode(...bytes));
}
export function decode(frame,slots) {
  if(typeof frame!=='string'||frame.length>4097||frame[0]!=='a'||frame.length<5)
    throw Error('Unsupported tower sample');
  const body=atob(frame.slice(1));
  const values=[];
  let i=0;
  const read=()=>{
    let v=0;
    for(let k=0;k<=21;k+=7){
      if(i>=body.length)throw Error('Incomplete sample');
      const byte=body.charCodeAt(i++);
      v+=(byte&127)<<k;
      if(byte<128)return v;
    }
    throw Error('Invalid sample');
  };
  const total=13*count;
  while(i<body.length){
    const n=read();
    if(n===0){
      const run=read();
      if(!run||values.length+run>total)throw Error('Invalid zero run');
      for(let j=0;j<run;j++)values.push(0);
    }else values.push(n&1?-(n+1)/2:n/2);
  }
  if(values.length!==total)throw Error('Missing tower blocks');
  const rows=[];
  for(let i=0;i<count;i++){
    const row=origin(slots[i]).map((v,j)=>v+values[13*i+j]/scales[j]);
    const norm=Math.hypot(...row.slice(3,7));
    if(Math.abs(norm-1)>.0003||row.some(v=>!Number.isFinite(v)||Math.abs(v)>160))
      throw Error('Invalid physical state');
    rows.push(row);
  }
  return rows;
}
export function restoreBodies(p,bodies) {
  const rows=p.frame?decode(p.frame,p.slots):p.slots.map(origin);
  for(let i=0;i<count;i++){
    const row=rows[i],body=bodies[i];
    for(const [j,k] of offsets.entries())
      body[fields[j]].set(...row.slice(k,k+(j===1?4:3)));
    body.quaternion.normalize();
    body.previousPosition.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    body.aabbNeedsUpdate=true;
  }
}
export function restoreFrames(path,frames){
  if(!Array.isArray(frames)||frames.length!==path.length-1)throw Error('Missing tower frames');
  for(const [i,frame] of frames.entries()){
    const child=path[i+1];
    decode(frame,child.slots);
    child.frame=frame;
  }
}
