import {meshTools} from '/dev/refresh/asobi-mesh.js';

// One print run for all six kinds of cabinet. The gauge glass, clamps,
// dial needles, contacts and conduit stand proud of the painted plates.
const pi=Math.PI;
const functions=['引継ぎ','調査記録','受電盤','遮断器','位相器','送信盤'];
const configurations=[0,1,2,0,1,3,0,1,4,5];
const three=['水圧','足音','鐘'];
const stencil=(g,i)=>{
  const a=g.getAttribute('uv');
  for(let n=0;n<a.count;n++)a.setXY(n,(i%2+a.getX(n))*.5,(2-Math.floor(i/2)+a.getY(n))/3);
  return g;
};

function manufacture(T) {
  const paper=document.createElement('canvas');
  const w=400;
  paper.width=w*2;paper.height=w*3;
  const c=paper.getContext('2d',{willReadFrequently:true});
  let seed=817;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const paint=(x,y,text,font='bold 14px system-ui',color='#c7cfc2')=>{
    c.fillStyle=color;c.font=font;c.fillText(text,x,y);
  };
  const floor=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  const screw=(x,y)=>{
    c.fillStyle='#949580';c.beginPath();c.arc(x,y,5,0,pi*2);c.fill();floor('#5a4939',x-4,y,8,1);
  };
  const badge=(i)=>{
    const main=i<2?'#242d2d':i%2?'#342928':'#183538';
    floor(main,0,0,w,w);
    for(let u=0;u<350;u++)floor('#dccaa207',0,rand()*w,w,rand()*1.117);
    c.strokeStyle='#81948a';c.lineWidth=2;c.strokeRect(6,6,w-12,w-12);
    c.textAlign='center';
    floor('#172323',43,16,314,51);
    paint(200,49,functions[i],'900 30px system-ui','#eddfc6');
    for(const x of [18,w-18])for(const y of [18,w-18])screw(x,y);
    for(const x of [92,308]){
      floor('#57605c',20+x-92,82,144,103);floor('#171816',x-69,85,138,97);
      floor('#d1bf91',x-63,91,126,82);
      c.save();c.translate(x,170);
      for(let j=-12;j<=12;j++){
        c.save();c.rotate(j*.067);
        c.fillStyle=j>8?'#bc4b33':'#443125';c.fillRect(-.75,-71,1.5,j%3?6:12);
        c.restore();
      }
      paint(0,-26,x===92?'V':'A','bold 21px Georgia','#423224');
      c.restore();
    }
    c.strokeStyle='#1a2525';c.strokeRect(24,200,352,143);
    if(i===4){
      for(let k=0;k<3;k++){
        const y=215+k*42;
        paint(66,y+15,three[k]);
        floor('#0d1a1a',112,y-8,234,33);
        c.strokeStyle='#9ae5ba';c.beginPath();
        for(let x=0;x<224;x++)c.lineTo(x+116,y+7+11*Math.sin(k*1.7+x*.088));
        c.stroke();
      }
    }else if(i<2){
      c.save();c.translate(198,262);c.rotate(i===1?-.045:.028);
      floor('#ae9670',-119,-54,243,123);floor('#e0ceaa',-123,-60,243,123);
      c.fillStyle='#5b4936';c.fillRect(-96,-32,184,2);
      paint(-37,-39,i===1?'研 究 資 料':'夜 勤 日 報','bold 16px serif','#4b372c');
      for(let j=0;j<7;j++)floor('#6b533e',-96,-17+j*9,81+rand()*93,1.3);
      c.strokeStyle='#9c452d';c.lineWidth=2;c.strokeRect(54,15,54,32);
      paint(81,37,i===1?'秘':'確認','bold 14px serif','#a64324');c.restore();
    }else{
      for(let j=0;j<6;j++){
        const x=64+j*54;
        floor('#111e1d',x-23,205,46,132);
        paint(x,227,'0'+(j+1),'bold 14px monospace');
        floor('#456058',x-16,273,31,58);
      }
    }
    paint(200,374,'S A G I S A W A    /    0 4','bold 16px Georgia','#c6b58f');
  };
  for(let i=0;i<6;i++){c.save();c.translate(i%2*w,Math.floor(i/2)*w);badge(i);c.restore();}
  const pixels=c.getImageData(0,0,paper.width,paper.height);
  for(let n=0;n<pixels.data.length;n+=4){
    const d=(rand()-.5)*18;
    for(let k=0;k<3;k++)pixels.data[n+k]+=d;
  }
  c.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(paper);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}

// Project the hardware's four XZ corners onto the corridor wall. Each
// room has a single four-metre aperture. A fully occluded unit costs no
// draw calls even when it lies within the camera frustum.
export function behindWall(cam,r,depth,half,offset,extent) {
  const side=r.left?cam.x-5:10-cam.x;
  if(side<=0)return false;
  const near=side/(side+depth-half),far=side/(side+depth+half);
  const origin=cam.z-r.z;
  const low=offset-extent-origin,high=offset+extent-origin;
  return origin+Math.min(near*low,far*low)>4.08||origin+Math.max(near*high,far*high)<-.08;
}

export function serviceWall(T,scene,rooms) {
  const Batch=meshTools(T),surface=new T.MeshPhongMaterial({specular:0x606961,shininess:31,vertexColors:true});
  const plate=manufacture(T),dark=0x0a171b,rim=0x495a59,copper=0xc59259;
  const back=new Batch(),duct=new Batch(),keys=new Batch();
  const bolt=new T.CylinderGeometry(.5,.5,1,10);
  back.box(dark,[0,1.294,0],[1.778,1.731,.036]);
  back.box(rim,[0,1.29,.019],[1.716,1.677,.032]);
  for(const s of [-1,1]) {
    back.box(dark,[s*.807,1.29,.041],[.061,1.557,.032]);
    back.box(copper,[s*.769,1.29,.047],[.009,1.56,.034]);
    back.box(dark,[0,1.29+s*.787,.043],[1.679,.057,.031]);
    for(const y of [.544,1.307,2.031])back.add(bolt,copper,[s*.812,y,.061],[pi/2,0,0],[.043,.022,.043]);
    for(let i=0;i<4;i++){
      const x=s*(.465-i*.098);
      back.add(bolt,i===1?copper:rim,[x,.251,0],[0,0,0],[.049,.505,.049]);
      back.box(dark,[x,.331,0],[.06,.033,.06]);
    }
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.204;
    keys.box(dark,[x,.899,.06],[.088,.172,.026]);
    const tilt=i%2?.047:-.039;
    keys.box(copper,[x,.898+tilt,.084],[.114,.052,.044]);
    keys.add(bolt,i===1||i===3?0xba5236:0x69eaa7,[x,1.09,.064],[pi/2,0,0],[.071,.026,.071]);
  }

  // Keep pipework flush with the four-metre bay. Existing safe and solid
  // extents remain unchanged, even when walking right up to a gauge.
  for(const k of [-1,0,1]){
    const y=2.501+k*.102;
    const color=k===1?copper:k===0?rim:dark;
    duct.tube(color,[[-1.928,y,0],[-.96,y,0],[.704,y,0],[1.324,y-.401,0],[1.324,1.518,0],[1.324,.22,0]],.034,8,16);
    for(const p of [-1.59,-.66,.318])duct.box(dark,[p,y,0],[.049,.09,.082]);
  }
  duct.box(rim,[-.59,1.378,0],[1.39,.996,.066]);
  for(let j=0;j<16;j++)duct.box(dark,[-.59,1+j*.052,.039],[1.218,.03,.033]);
  for(let i=0;i<4;i++){
    const x=.399+i*.177;
    duct.add(bolt,i%2===0?dark:rim,[x,1.09,0],[0,0,0],[.088,2.181,.088]);
    for(let n=0;n<4;n++)duct.add(bolt,copper,[x,.28+n*.57,0],[0,0,0],[.12,.037,.12]);
  }
  const lights=new T.MeshBasicMaterial({color:0x8affca}),unlit=new T.MeshBasicMaterial({color:0xfbb363});
  const badge=new T.SphereGeometry(1,14,9);
  const hand=new T.BoxGeometry(.009,.216,.013);
  const paint=new T.MeshBasicMaterial({color:0x251707});
  const cabinetGeo=back.geometry(),controlGeo=keys.geometry(),pipeGeo=duct.geometry();
  const faces=functions.map((_,i)=>stencil(new T.PlaneGeometry(1.507,1.507),i));
  const cells=rooms.map(r=>{
    const s=r.left?1:-1,x=r.left?3.48:11.52,f=configurations[r.index-1];
    const frame=new T.Group();frame.position.set(x,0,r.z+3.907);frame.rotation.y=pi;frame.scale.z=.5;
    const screws=new T.Mesh(cabinetGeo,surface);
    const screen=new T.Mesh(faces[f],plate);screen.position.set(0,1.29,.043);
    frame.add(screws,screen);
    if(f>1&&f!==4)frame.add(new T.Mesh(controlGeo,surface));
    const plumbing=new T.Mesh(pipeGeo,surface);
    plumbing.position.set(s===1?1.092:13.908,0,r.z+2);
    plumbing.rotation.y=s*pi/2;
    scene.add(frame,plumbing);
    const lamp=new T.Mesh(badge,lights);lamp.scale.set(.063,.063,.023);
    lamp.position.set(0,1.538,.064);frame.add(lamp);
    const needles=[];
    for(const side of [-1,1]){
      const stem=new T.Group();frame.add(stem);
      stem.position.set(.405*side,1.409,.056);
      const part=new T.Mesh(hand,paint);
      part.position.y=.089;stem.add(part);needles.push(stem);
    }
    return {r,s,f,frame,plumbing,lamp,needles};
  });
  return (g,camera,mode,high,reduce)=>{
    for(const {r,f,frame,plumbing,lamp,needles} of cells) {
      const near=Math.abs(camera.position.z-(r.z+2));
      const inside=g?.room?.index===r.index;
      plumbing.visible=near<(high?21:9)&&!behindWall(camera.position,r,3.908,.134,2,2);
      frame.visible=near<(high?13.4:7.95)&&!behindWall(camera.position,r,1.52,.9,3.90,.09);
      if(!frame.visible)continue;
      const readable=inside||near<5.5;
      needles[0].visible=needles[1].visible=readable;
      lamp.visible=!behindWall(camera.position,r,1.52,.071,3.88,.049);
      const done=(g?.shift?.done||0);
      lamp.material=(f===2||f===3||f===4)&&g?.shift&&!(done&1<<(f-2))?unlit:lights;
      const jitter=inside&&!reduce?Math.cos(g.time*5.14+r.index)*.081:0;
      needles[0].rotation.z=.388-.62*(g?.power?.power||0)+jitter;
      needles[1].rotation.z=.529-.4*(g?.energy??1)-.49*jitter;
    }
  };
}
