function radiusAt(points,axial) {
  if(axial<points[0][0]||axial>points.at(-1)[0])return 0;
  for(let i=1;i<points.length;i++) {
    const [last,r]=points[i-1],[next,r2]=points[i];
    if(axial<=next)return r+(r2-r)*(axial-last)/(next-last);
  }
  return 0;
}
// The host board's drawing unit equals 1/scaleMM millimetres. The ordinary
// flight, legacy online moves and ranking payloads never call this solver.
function solveFlight(start,initial,gear,obstacles) {
  const scale=1000*scaleMM;
  const g=9.80665*scale;
  const form=['スタンダード','シェイプ','カイト','スリム'].indexOf(gear.flight);
  const area=[1,.91,.8,.68][form] || 1;
  const shaft=gear.shaft==='ロング'?1.1:gear.shaft==='ショート' ? .9:1;
  const barrel=gear.barrel==='ボム'?1.12:gear.barrel==='トルピード'?1.05:1;
  // Lumped drag of tip, barrel and flight. Integrate in world units, not
  // screen pixels. Axial drag grows with speed squared, gravity is constant.
  const drag=.5*1.204*(.00015*barrel+.00017*area)/(gear.weight*.001*scale);
  const velocity=initial.slice(),pos=start.slice();
  const contacts=[];
  const touched=new Set();
  let time=0;
  let yaw=velocity[0]/velocity[2]-.018, pitch=velocity[1]/velocity[2]+.066;
  let yawRate=0,pitchRate=0;
  const frame=()=>({t:time,pos:pos.slice(),direction:norm([yaw,pitch,1]),v:velocity.slice()});
  const frames=[frame()];
  const acceleration=(v)=>{
    const d=drag*Math.hypot(...v);
    return [-v[0]*d, g-v[1]*d, -v[2]*d];
  };
  for(let i=0;i<260 && pos[2]<depth-1e-6;i++) {
    const distance=depth-pos[2];
    const step=distance<155 ? 1/2400 : 1/300;
    const a=acceleration(velocity);
    const middle=velocity.map((v,k)=>v+.5*step*a[k]);
    const dt=Math.min(step,distance/middle[2]);
    const accel=acceleration(middle);
    for(let k=0;k<3;k++) {
      pos[k]+=middle[k]*dt;
      velocity[k]+=accel[k]*dt;
    }
    time+=dt;
    // Airflow through the fins aligns the shaft with a lag. The initial
    // release and a grazing collision can excite damped pitch and yaw.
    const omega=48*shaft*Math.sqrt(area)*Math.min(1.5,velocity[2]/7100);
    yawRate+=(omega*omega*(velocity[0]/velocity[2]-yaw)-1.1*omega*yawRate)*dt;
    pitchRate+=(omega*omega*(velocity[1]/velocity[2]-pitch)-1.1*omega*pitchRate)*dt;
    yaw+=yawRate*dt;
    pitch+=pitchRate*dt;
    if(distance<155) for(const [j,pin] of obstacles.entries()) {
      if(touched.has(j)) continue;
      const s=(depth-pos[2])/pin.dir[2];
      const neck=pin.mesh?.neck || 53;
      const shift=pin.mesh.shaftDelta;
      if(s>neck+61+shift) continue;
      const tip=neck-35;
      const dx=pos[0]-(pin.x-pin.dir[0]*s), dy=pos[1]-(pin.y-pin.dir[1]*s);
      const gap=Math.hypot(dx,dy);
      const theta=Math.atan2(dy,dx)-(pin.roll||0)-.43;
      const along=s+53-neck;
      const width=radiusAt(pin.mesh.fins,along-shift);
      const fin=width>1 && Math.min(Math.abs(Math.sin(theta)),Math.abs(Math.cos(theta)))*gap<1.5;
      const body=s<tip?Math.min(2.3,.22+s*2.08/tip):s<neck?radiusAt(pin.mesh.body,along):1.58;
      const radius=Math.max(body,fin?width:0)+.8;
      if(gap>radius) continue;
      const nx=gap>1e-5?dx/gap:1, ny=gap>1e-5?dy/gap:0;
      const closing=(velocity[2]*pin.dir[0]/pin.dir[2]-velocity[0])*nx+
        (velocity[2]*pin.dir[1]/pin.dir[2]-velocity[1])*ny;
      const kick=Math.min(velocity[2]*(fin ? .021:.055),
        Math.max(0,closing)*(fin ? .22:.48)+Math.max(0,radius-gap)*43);
      velocity[0]+=nx*kick;
      velocity[1]+=ny*kick;
      velocity[2]*=fin ? .997:.984;
      pos[0]+=nx*(radius-gap)*.55;
      pos[1]+=ny*(radius-gap)*.55;
      yawRate+=nx*kick*.002;
      pitchRate+=ny*kick*.002;
      touched.add(j);
      contacts.push({j,time,part:fin?'フライト':s<tip?'チップ':s<neck?'バレル':'シャフト'});
    }
    frames.push(frame());
  }
  const last=frames.at(-1);
  last.pos[2]=depth;
  const sample=t=>{
    if(t<=0) return frames[0];
    if(t>=time) return last;
    let lo=0,hi=frames.length-1;
    while(hi-lo>1) {
      const mid=(lo+hi)>>1;
      if(frames[mid].t<t) lo=mid;
      else hi=mid;
    }
    const a=frames[lo],b=frames[hi],f=(t-a.t)/(b.t-a.t);
    const lerp=(v,w)=>v.map((x,k)=>x+f*(w[k]-x));
    return {pos:lerp(a.pos,b.pos),direction:norm(lerp(a.direction,b.direction))};
  };
  const speed=Math.hypot(...initial)/scale;
  const angle=Math.atan2(last.direction[1],last.direction[2])*180/Math.PI;
  return {sample,last,seconds:time,contacts,speed,angle};
}

function aerodynamic(start,velocity,cpuDart) {
  if (!active() || online?.active) return null;
  const gear=fixed()||cpuDart?{...kit,weight:20,shaft:'ミディアム',barrel:'ストレート',flight:'スタンダード'}:kit;
  const v=velocity.slice();
  // Launch elevation is calibrated around a 230 ms gesture. A CPU uses
  // its chosen target and spread, never the result of the next collision.
  v[1]-=(9.80665*1000*scaleMM-gravity)*(cpuDart ? .32:.23)/2;
  // Correct the AI's launch pitch for drag to hold the original target
  // distribution. An actual collision can still deflect the CPU's dart.
  if(cpuDart) {
    const target=start[1]+velocity[1]*.32+gravity*.32*.32/2;
    v[1]+=(target-solveFlight(start,v,gear,[]).last.pos[1])/.32;
  }
  return solveFlight(start,v,gear,stuck);
}
