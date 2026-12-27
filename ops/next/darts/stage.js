// All maps are generated in memory from the game's own board measurements,
// colours and lettering. No external textures, network audio or fonts.
const tau=Math.PI*2;
export function surface(w,h,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  return canvas;
}
function disc(c,x,y,r,color) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function band(c,x,y,inner,outer,a,b,color) {
  c.beginPath();c.arc(x,y,outer,a,b);c.arc(x,y,inner,b,a,true);c.closePath();
  c.fillStyle=color;c.fill();
}
export function face({colors,nums,bands,boardSize}) {
  return surface(1024,1024,c=>{
    c.translate(512,512);
    c.scale(512/213,512/213);
    disc(c,0,0,213,'#06131a');
    band(c,0,0,206,210,0,tau,'#78858f');
    band(c,0,0,199,203,0,tau,'#224759');
    for(const [i,n] of nums.entries()) {
      const angle=-Math.PI/2+i*tau/20;
      for(const [,inner,outer,m] of bands) {
        const color=m===1?(i%2?colors.light:colors.dark):i%2?colors.green:colors.red;
        band(c,0,0,inner+.48,outer-.48,angle-Math.PI/20+.004,angle+Math.PI/20-.004,color);
      }
      band(c,0,0,198,201,angle-Math.PI/20+.005,angle+Math.PI/20-.005,i%2?colors.green:colors.red);
      c.fillStyle='#f9ffff';c.font='bold 18px Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillText(n,Math.cos(angle)*184,Math.sin(angle)*184);
    }
    disc(c,0,0,boardSize.bull,colors.outer||colors.green);
    disc(c,0,0,boardSize.innerBull,colors.inner||colors.red);
    for(let r=2;r<170;r+=3.4) {
      const count=Math.floor(tau*r/3.5);
      for(let i=0;i<count;i++) {
        const a=tau*i/count;
        disc(c,r*Math.cos(a),r*Math.sin(a),1.08,'#08162474');
      }
    }
  });
}
function random() {
  let n=59701;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
export function floorMap() {
  return surface(1536,1024,(c,w,h)=>{
    const r=random();
    for(let i=0;i<48;i++) {
      const x=i*32;
      let y=-r()*240;
      for(;y<h;y+=268) {
        const shade=27+Math.floor(r()*19);
        c.fillStyle='hsl(22 35% '+shade+'%)';c.fillRect(x,y,31,267);
        for(let k=0;k<90;k++) {
          const u=x+1+r()*29;
          c.beginPath();c.moveTo(u,y);
          c.bezierCurveTo(u+r()*3,y+94,u-r()*2,y+160,u,y+267);
          c.lineWidth=.28+r()*.85;
          c.strokeStyle=k%2?'#ffcf931c':'#20060b20';
          c.stroke();
        }
      }
    }
    const fade=c.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#050919bc');fade.addColorStop(.36,'#14102974');fade.addColorStop(1,'#080f24ec');
    c.fillStyle=fade;c.fillRect(0,0,w,h);
    for (const [x,color] of [[578,'#f5684f'],[732,'#50d9ef'],[961,'#ff7c55']]) {
      const light=c.createLinearGradient(x-80,0,x+80,0);
      light.addColorStop(0,color+'00');light.addColorStop(.5,color+'40');light.addColorStop(1,color+'00');
      c.fillStyle=light;c.fillRect(x-80,0,160,815);
    }
  });
}
export function wallMap() {
  return surface(2048,1024,(c,w,h)=>{
    const r=random();
    c.fillStyle='#0a101e';c.fillRect(0,0,w,h);
    for(let i=0;i<29;i++) for(let j=0;j<24;j++) {
      const x=96*j-48*(i%2),y=36*i;
      c.fillStyle='hsl('+(r()>.47?216:229)+' 23% '+(13+r()*9)+'%)';
      c.fillRect(x,y,93,33);
      c.fillStyle='#f5d7af23';c.fillRect(x,y,93,2);
      for(let k=0;k<66;k++) {
        c.fillStyle=k%2?'#f8e1bc20':'#090c1c54';
        c.fillRect(x+2+r()*89,y+3+r()*28,1+r()*4,1+r());
      }
    }
    for(const [x,y,color] of [[495,400,'#ff6045'],[1000,313,'#16d9ff'],[1540,402,'#3b9bff']]) {
      const g=c.createRadialGradient(x,y,50,x,y,520);
      g.addColorStop(0,color+'65');g.addColorStop(.55,color+'28');g.addColorStop(1,color+'00');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#050a19ba');shade.addColorStop(.39,'#12173100');
    shade.addColorStop(1,'#030511d1');c.fillStyle=shade;c.fillRect(0,0,w,h);
  });
}
function sign() {
  return surface(1024,512,(c,w,h)=>{
    c.translate(w*.5,h*.52);c.rotate(-.085);
    c.textAlign='center';
    function neon(color) {
      c.shadowColor=color;c.shadowBlur=48;c.lineJoin='round';c.lineCap='round';c.strokeStyle=color;
      c.fillStyle=color;
    }
    neon('#ff5535');c.font='italic 900 150px Arial';c.lineWidth=9;
    for(let k=0;k<3;k++) c.strokeText('FLIGHT',0,-7);
    c.fillStyle='#ff9473';c.fillText('FLIGHT',0,-7);
    c.strokeStyle='#fff1c6';c.lineWidth=3;c.strokeText('FLIGHT',0,-7);
    neon('#52e2ff');c.font='800 60px Arial';
    for(let k=0;k<3;k++) c.fillText('L I N E    D A R T S',0,89);
    c.fillStyle='#d6ffff';c.fillText('L I N E    D A R T S',0,89);
    c.lineWidth=6;
    for(const d of [-1,1]) for(let i=0;i<3;i++) {
      const x=d*(302+i*34);
      c.beginPath();c.moveTo(x,-105);c.lineTo(x+d*26,-57);c.lineTo(x,-9);c.stroke();
    }
    c.shadowBlur=0;
  });
}
function screen({line,score}) {
  return surface(768,512,(c,w,h)=>{
    c.fillStyle='#051725';c.fillRect(0,0,w,h);
    c.fillStyle='#14486a';c.fillRect(12,12,w-24,67);
    c.textAlign='center';c.fillStyle='#fcffc2';c.font='bold 40px Arial';
    c.fillText('FLIGHTLINE    /    BAY 03',w/2,60);
    c.font='italic 900 200px Arial';c.fillStyle='#62fafd';
    c.fillText(score,w/2,303,695);
    c.fillStyle='#fd8356';c.font='bold 48px Arial';c.fillText(line,w/2,414,705);
    for(let i=0;i<24;i++) {
      c.fillStyle=i%2?'#fab163':'#47f2ef';c.fillRect(30+i*30,454,19,13);
    }
  });
}
export function maps(options) {
  return {board:face(options),wall:wallMap(),floor:floorMap(),logo:sign(),display:screen(options)};
}

// One geometry per material. The slats, shelf, trophy and stool components
// share buffers without cloning materials for each segment.
export function furnish(T,scene,textures) {
  const {Mesh,MeshStandardMaterial,MeshBasicMaterial,Vector3,Matrix4,Quaternion,Euler}=T;
  const groups=new Map();
  const colors={};
  function batch(geometry,material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    if(!groups.has(material)) groups.set(material,{p:[],n:[],uv:[],i:[]});
    const b=groups.get(material),offset=b.p.length/3, v=new Vector3();
    const q=new Quaternion().setFromEuler(new Euler(rx,ry,rz));
    const matrix=new Matrix4().compose(new Vector3(x,y,z),q,new Vector3(sx,sy,sz));
    const {position,normal,uv}=geometry.attributes;
    for(let k=0;k<position.count;k++) {
      b.p.push(...v.fromBufferAttribute(position,k).applyMatrix4(matrix).toArray());
      v.fromBufferAttribute(normal,k);v.set(v.x/sx,v.y/sy,v.z/sz).normalize().applyQuaternion(q);
      b.n.push(...v.toArray());b.uv.push(uv.getX(k),uv.getY(k));
    }
    for(const j of geometry.index.array) b.i.push(offset+j);
  }
  const cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,28), plane=new T.PlaneGeometry();
  const box=(material,...v)=>batch(cube,material,...v);
  const round=(material,...v)=>batch(tube,material,...v);
  for (const [name,color,metalness,roughness] of [
    ['brass',0xc78a44,.56,.27],['wood',0x734730,.04,.58],['pipe',0x344559,.66,.32],
    ['edge',0x081220,.2,.38],['felt',0x114256,.07,.8],['leather',0x7d3728,.04,.48],
    ['porcelain',0xdde6eb,.13,.22],['mint',0x036b7d,.14,.32],
  ]) colors[name]=new MeshStandardMaterial({color,metalness,roughness});
  const {brass,wood,pipe,edge,felt,leather,porcelain,mint}=colors;
  const warm=new MeshBasicMaterial({color:0xffaf72});
  const ice=new MeshBasicMaterial({color:0x6deff2});
  const pearl=new MeshBasicMaterial({color:0xfff1d3});
  const orange=new MeshBasicMaterial({color:0xff6a3e});
  const image=(source,light=false,clear=false)=>{
    const map=new T.CanvasTexture(source);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return light?new MeshBasicMaterial({map,transparent:clear,depthWrite:!clear}):
      new MeshStandardMaterial({map,roughness:.58});
  };
  batch(plane,image(textures.wall),0,1.65,-.38,7.5,3.3,1);
  batch(plane,image(textures.floor),0,0,2.25,7.5,5.4,1,-Math.PI/2);
  box(edge,0,3.13,2.2,7.5,.08,5.4);
  for(const side of [-1,1]) {
    const x=side*3.61;
    box(felt,x,1.55,2.2,.12,3.1,5.4);
    for(let j=0;j<40;j++) box(wood,x-side*.09,1.65,-.29+j*.135,.08,3.2,.085);
    for(const y of [.14,1.1,2.74]) box(y===2.74?ice:brass,x-side*.14,y,2.16,.023,.022,5.2);
    for(const at of [.58,2.8]) {
      box(pipe,side*at,1.56,-.26,.1,3.12,.17);
      box(at<1?ice:warm,side*at,1.62,-.152,.017,2.41,.035);
    }
  }
  for(let j=0;j<7;j++) {
    const z=-.16+j*.75;
    box(pipe,0,3.01,z,7.4,.13,.08);
    box(j%2?ice:warm,0,2.93,z,1.57,.016,.05);
  }
  for(let j=-15;j<=15;j++) box(wood,.222*j,.41,-.33,.215,.82,.08);
  box(brass,0,.82,-.27,7.2,.031,.05);
  box(warm,0,.775,-.265,7.2,.012,.052);
  // Active cabinet. The visible face, scoring rings and all replay contact
  // coordinates use the same metre conversion as the local flight.
  box(edge,0,1.42,-.205,.86,2.78,.26);
  box(felt,0,1.67,-.051,.79,1.35,.052);
  for(const side of [-1,1]) {
    box(brass,side*.427,1.51,-.089,.022,2.57,.051);
    box(ice,side*.38,1.75,-.018,.008,1.07,.01);
  }
  box(pipe,0,2.31,-.014,.84,.15,.27);
  box(pearl,0,2.232,.071,.69,.012,.059);
  box(brass,0,1.15,.034,.58,.036,.095);
  box(orange,0,1.2,-.013,.53,.014,.02);
  box(ice,0,2.38,.13,.68,.01,.01);
  for(let i=0;i<10;i++) box(pipe,0,.24+i*.054,-.072,.52,.027,.028);
  const radius=.213/ (170/(393.7/2));
  const rim=new T.CylinderGeometry(1,1,1,96);
  batch(rim,edge,0,1.73,-.025,.348,.069,.348,Math.PI/2);
  batch(rim,ice,0,1.73,.009,.284,.007,.284,Math.PI/2);
  batch(rim,edge,0,1.73,.014,.274,.008,.274,Math.PI/2);
  batch(new T.CircleGeometry(1,96),image(textures.board,true),0,1.73,.02,radius,radius,1);
  batch(plane,image(textures.logo,true,true),-1.64,1.89,-.318,2.04,1.02,1);
  box(edge,1.72,1.96,-.233,1.28,.88,.12);
  batch(plane,image(textures.display,true),1.72,1.96,-.17,1.2,.8,1);
  box(brass,1.72,1.52,-.19,1.31,.028,.12);
  // Raised bar, high stools, lit cabinets, metal skirting and trophy cups.
  for(const side of [-1,1]) {
    const x=side*2.42;
    box(edge,x,.45,.41,1.78,.9,.88);
    box(wood,x,.95,.4,1.92,.09,.97);
    box(brass,x,.89,.879,1.86,.025,.036);
    box(warm,x,.866,.876,1.84,.012,.024);
    for(let j=0;j<14;j++) box(wood,x-.83+j*.127,.48,.857,.112,.73,.051);
    for(let j=0;j<3;j++) {
      const a=side*(1.82+.57*j);
      round(edge,a,.031,1.19,.19,.052,.19);
      round(pipe,a,.35,1.19,.038,.63,.038);
      round(brass,a,.22,1.19,.124,.024,.124);
      round(brass,a,.642,1.19,.176,.022,.176);
      round(leather,a,.689,1.19,.182,.078,.182);
    }
    for(let j=0;j<6;j++) {
      const a=side*(1.65+.22*j);
      round(j%2?mint:porcelain,a,1.063,.34,.037,.125,.037);
      round(brass,a,1.13,.34,.041,.009,.041);
      round(j%2?porcelain:orange,a,1.15,.34,.032,.015,.032);
    }
    // Fluted pendant with a brass crown.
    const px=side*1.24;
    round(pipe,px,2.84,.88,.009,.46,.009);
    round(brass,px,2.608,.88,.035,.072,.035);
    batch(new T.CylinderGeometry(.05,.18,.15,28),edge,px,2.52,.88,1,1,1);
    round(warm,px,2.44,.88,.174,.01,.174);
    round(pearl,px,2.421,.88,.049,.036,.049);
  }
  for(let i=0;i<3;i++) {
    const x=.95+i*.18;
    box(edge,x,.899,-.18,.14,.13,.17);
    round(brass,x,1.056,-.18,.017,.19,.017);
    batch(new T.CylinderGeometry(.081,.022,.122,16),brass,x,1.151,-.18,1,1,1);
  }
  box(warm,0,.004,2.44,1.42,.008,.023);
  for(const side of [-1,1]) box(ice,side*.71,.004,1.21,.008,.008,2.45);
  for(const [mat,b] of groups) {
    const geometry=new T.BufferGeometry();
    for(const [key,array,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
    geometry.setIndex(b.i);
    scene.add(new Mesh(geometry,mat));
  }
  scene.add(new T.HemisphereLight(0xffdfbf,0xa2c2ff,1.05));
  const key=new T.DirectionalLight(0xffe4cc,1.6);
  key.position.set(1,4,2);scene.add(key);
  for(const [x,y,z,color,power] of [
    [0,2.17,.49,0xb2feff,1.1],[-1.61,1.91,.03,0xff4d23,4.4],
    [1.68,1.96,.2,0x3299ff,5.2],[-1.25,2.27,.86,0xff8743,2.6],[1.25,2.27,.86,0xff9d4e,2.6],
  ]) {
    const l=new T.PointLight(color,power,3.1);
    l.position.set(x,y,z);scene.add(l);
  }
}
