// The rack and its replay share a single projection. The four gate markers
// and two kickbacks are pooled, including after a WebGL context restoration.
export function installCourse(T,scene) {
  const model = new T.Group();
  scene.add(model);
  const colors = [0x132439,0xff492d,0xfff2c6,0x15ddd7].map(color=>new T.MeshStandardMaterial({
    color, roughness:.33, metalness:.24,
  }));
  const disk = new T.CylinderGeometry(1,1,1,20), slab = new T.BoxGeometry();
  const pool = Array.from({length:4},()=> {
    const post = new T.Group(), bank = new T.Group();
    function part(parent,geo,mat,w,h,d,y,z=0) {
      const mesh = new T.Mesh(geo,colors[mat]);
      mesh.position.set(0,y,z);
      mesh.scale.set(w,h,d);
      parent.add(mesh);
    }
    part(post,disk,0,1,.024,1,.012);
    part(post,disk,1,.975,.285,.975,.165);
    for (const y of [.082,.216,.277]) part(post,disk,2,.984,.025,.984,y);
    part(post,disk,0,.985,.012,.985,.314);
    part(post,disk,1,.76,.004,.76,.322);
    part(bank,slab,0,.44,.40,.05,.19);
    for (const y of [.025,.085,.30,.36]) part(bank,slab,3,.43,.018,.002,y,.026);
    part(bank,slab,2,.19,.012,.002,.19,.026);
    model.add(post,bank);
    return {post,bank};
  });
  return (posts,offset) => {
    model.visible = !!posts?.length;
    if (!model.visible) return;
    model.position.x = offset;
    pool.forEach(({post,bank},i)=>{
      const p = posts[i];
      bank.visible = p?.angle!==undefined;
      post.visible = !!p && !bank.visible;
      if (!p) return;
      const item = bank.visible ? bank : post;
      item.position.set(p.x,0,p.z);
      if (bank.visible) item.rotation.y = p.angle;
      else item.scale.set(p.r,1,p.r);
    });
  };
}

export function courseDiagram(c,data,rig,offset) {
  c.save();
  const project = (x,y,z)=>rig.project(x+offset,y,z);
  for (const p of data.posts || []) {
    if (p.angle!==undefined) {
      const dx=.22*Math.cos(p.angle),dz=-.22*Math.sin(p.angle);
      const a=project(p.x-dx,.24,p.z-dz), b=project(p.x+dx,.24,p.z+dz);
      if (a.depth<=0 || b.depth<=0) continue;
      c.lineWidth=Math.max(2,a.scale*.13);
      c.strokeStyle='#32e1e2';
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
    } else {
      const a=project(p.x,0,p.z), b=project(p.x,.32,p.z);
      if (a.depth<.1 || b.depth<.1) continue;
      c.lineWidth=2*p.r*a.scale;
      c.strokeStyle='#ff5029';
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
      c.strokeStyle='#fff9cc';
      c.setLineDash([.03*a.scale,.08*a.scale]);
      c.stroke();
      c.setLineDash([]);
    }
  }
  c.restore();
}

export function oilTraces(c,data,rig,offset) {
  if (!data.oil || data.replay || data.state!=='ready') return;
  c.save();
  const traces = data.traces;
  // Draw only on the wood behind the release ball.
  for (const [index,trail] of traces.entries()) {
    c.beginPath();
    let count = 0;
    const current = index===traces.length-1;
    for (const [x,z] of trail) {
      if (Math.abs(x)>.526 || z < -17.8) break;
      if (z>-.75) continue;
      const p = rig.project(offset+x,.006,z);
      if (!count++) c.moveTo(p.x,p.y);
      else c.lineTo(p.x,p.y);
    }
    c.lineWidth = current ? 6 : 4;
    c.strokeStyle = current ? '#192c589c' : '#f97f4759';
    c.stroke();
    if (current) {
      c.lineWidth=2.2;
      c.strokeStyle='#ffe879';
      c.stroke();
    }
  }
  c.restore();
}

function location(x) {
  const cm = Math.round(x*100);
  return cm === 0 ? '中央' : (cm<0?'左':'右')+Math.abs(cm)+' cm';
}

export function describeShot(log) {
  if (!log) return '';
  const {entry,release,weight,first,gutter,blocked} = log;
  const change = entry ? (entry.angle - release.angle).toFixed(1) : '—';
  const details = [
    ['初速',release.speed.toFixed(1)+' km/h'],
    ['回転数',Math.round(release.rpm)+' rpm'],
    ['回転軸',release.axis.toFixed(1)+'°'],
    ['ピン手前',entry ? location(entry.x) : '—'],
    ['進入角',entry ? entry.angle.toFixed(1)+'°' : '—'],
    ['最初の接触',first ? first+'番' : 'なし'],
  ];
  let advice;
  if (blocked) advice = 'ポールに接触。リリース位置をずらし、赤い円を避けよう。';
  else if (gutter) advice = 'ガター。横に振る幅を小さくして、奥へ押し出そう。';
  else if (entry) advice = '投球方向の変化 '+change+'°。数値の＋は右方向、−は左方向です。';
  else advice = 'ピン手前まで到達していません。';
  return '<section class="shotReport"><h3>投球データ · '+weight+' lb</h3><dl>'+
    details.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+
    '</dl><p>'+advice+'</p></section>';
}

// A schematic, deliberately widened for readable boards on phones. Draw
// from the actual contact path. No scoring or replay mutates this data.
export function drawMap(canvas,{records,wear,posts,oil,rack,mini,position}) {
  const c = canvas.getContext('2d');
  const xAt = x=>338+435*x, yAt = z=>228+10*z;
  c.fillStyle='#071931';
  c.fillRect(0,0,680,260);
  c.fillStyle='#864e28';
  c.fillRect(109,33,458,196);
  c.fillStyle='#28637f';
  c.fillRect(109,yAt(-oil),458,oil*10);
  for(let i=0;i<39;i++) {
    const x=109+i*458/39;
    if(i%2===0) {
      c.fillStyle='#fff1e311';
      c.fillRect(x,33,458/39,196);
    }
    if(wear) for(let r=0;r<72;r++) {
      const n=wear.field[39*r+i];
      if(!n) continue;
      c.fillStyle=n>0?'#ff9955':'#62edff';
      c.globalAlpha=Math.min(1,Math.abs(n)*3.4);
      c.fillRect(x,228-2.5*(r+1),458/39,2.5);
    }
  }
  c.globalAlpha=1;
  c.font='600 20px sans-serif';
  c.fillStyle='#d7e8ff';
  c.textAlign='center';
  c.fillText('ピン',53,52); c.fillText('投球',53,233);
  c.fillText('オイル',621,yAt(-oil)+5);
  c.fillText(Math.round(oil/.3048)+' ft',621,yAt(-oil)+30);
  for(let i=5;i<=35;i+=5) {
    c.fillText(i,109+(i-.5)*458/39,253);
    c.strokeStyle='#fffbec47';
    c.beginPath();c.moveTo(109+(i-.5)*458/39,32);c.lineTo(109+(i-.5)*458/39,228);c.stroke();
  }
  for (const {x,z,r} of posts||[]) if (r) {
    c.fillStyle='#ff623a';
    c.beginPath();c.ellipse(xAt(x),yAt(z),r*435,5,0,0,Math.PI*2);c.fill();
  }
  if (!mini) for(const p of rack) {
    c.fillStyle='#faf5dd';
    c.beginPath();c.arc(xAt(p.x),42+(p.z+18.29)*38,7,0,Math.PI*2);c.fill();
  }
  records.forEach((trail,i)=>{
    c.lineWidth=i===records.length-1 ? 5 : 2;
    c.strokeStyle=i===records.length-1 ? '#ffe065':'#c4efff88';
    c.beginPath();
    for(const [x,z] of trail) {
      if(z < -18.3 || Math.abs(x)>.55) break;
      c.lineTo(xAt(x),yAt(z));
    }
    c.stroke();
  });
  c.fillStyle='#75fff1';
  c.beginPath();c.arc(xAt(position),226,8,0,Math.PI*2);c.fill();
}

// Painted by the same render callback as the live replay. This avoids a
// second simulation and a second RAF loop. Never captures page UI or names.
export function verticalReplay(log, label, source, ink) {
  const canvas=document.createElement('canvas');
  canvas.width=720;
  canvas.height=1280;
  const c=canvas.getContext('2d',{alpha:false});
  const paint=()=>{
    c.fillStyle='#07162e';
    c.fillRect(0,0,720,1280);
    const target=Math.max(360,Math.min(790,720*source.height/Math.max(1,source.width)));
    const y=(1250-target)/2;
    for(const layer of source===ink?[source]:[source,ink]) {
      const scale=Math.max(720/layer.width,target/layer.height);
      if(!Number.isFinite(scale)) continue;
      c.save();
      c.beginPath();
      c.rect(0,y,720,target);
      c.clip();
      const w=layer.width*scale,h=layer.height*scale;
      c.drawImage(layer,360-w/2,y+target/2-h/2,w,h);
      c.restore();
    }
    c.fillStyle='#6effed';
    c.fillRect(0,y-7,720,7);
    c.fillStyle='#ff9658';
    c.fillRect(0,y+target,720,6);
    c.textAlign='center';
    c.font='800 26px system-ui';
    c.fillStyle='#6effed';
    c.fillText('ASOBIROOM   /   POCKET BOWLING',360,y-136);
    c.font='italic 950 76px system-ui';
    c.fillStyle='#fff4d9';
    c.fillText(label,360,y-47,645);
    c.fillStyle='#ffb371';
    c.font='800 36px system-ui';
    c.fillText(log.weight+' lb    ·    '+log.release.speed.toFixed(1)+' km/h    ·    '+Math.round(log.release.rpm)+' rpm',
      360,y+target+87,646);
    c.fillStyle='#c6ecfa';
    c.font='800 26px system-ui';
    c.fillText('ポケット・ボウリング   /   asobiroom.net',360,y+target+151);
  };
  return {canvas,paint};
}
