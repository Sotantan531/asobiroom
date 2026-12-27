import {meshTools,disposeModel} from '../../../asobi-mesh.js';
import {texture,face,palm} from './art.js';
import {dist} from './mission.js';

const pi=Math.PI,brass=0xc29154,patina=0x576557,black=0x2a1a1a;
function board(T,group,desc) {
  const Batch=meshTools(T),panel=new Batch();
  const surface=new T.MeshPhongMaterial({specular:0x524b39,shininess:29});
  const bolt=new T.CylinderGeometry(1,1,1,9);
  const torus=new T.TorusGeometry(1,.058,6,40);
  const screw=(x,y,z,r)=>panel.add(bolt,brass,[x,y,z],[pi*.5,0,0],[r,.021,r]);
  panel.box(black,[0,0,.009],[1.168,1.497,.063]);
  for(const side of [-1,1]){
    panel.box(patina,[side*.567,0,.054],[.059,1.45,.064]);
    panel.box(brass,[side*.535,0,.079],[.013,1.417,.019]);
    panel.box(patina,[0,side*.72,.044],[1.21,.068,.077]);
    for(let j=0;j<7;j++)screw(side*.567,-.63+j*.21,.089,.014);
    for(const y of [.687,-.687]){
      screw(.486*side,y,.077,.034);
      panel.box(black,[.486*side,y,.097],[.043,.009,.008],[0,0,.516]);
    }
    panel.tube(brass,[[side*.59,.245,0],[side*.69,.034,.01],[side*.647,-.34,.053],[side*.562,-.48,.041]],.022,7,12);
    panel.tube(patina,[[side*.42,-.71,0],[side*.488,-.907,.029],[side*.163,-1.046,0],
      [side*.112,-1.208,0],[side*.112,-1.323,0]],.024,8,16);
    const edge=[];
    for(let i=0;i<=17;i++){
      const a=pi*i/34;
      edge.push([side*.55*Math.cos(a),.729+.23*Math.sin(a),.03]);
    }
    panel.tube(brass,edge,.028,8,18);
  }
  panel.add(torus,brass,[0,.024,.067],[0,0,0],[.37,.37,.11]);
  panel.add(torus,patina,[0,.024,.073],[0,0,0],[.337,.337,.099]);
  panel.mesh(group,surface);
  const marker=new Batch();
  for(let i=0;i<5;i++)marker.add(bolt,i<desc.mark?0xffd998:0x362d23,[.139*(i-2),-.578,.073],[pi*.5,0,0],[.023,.025,.023]);
  marker.mesh(group,new T.MeshBasicMaterial());
  const plate=texture(T,384,512,(c,w,h)=>face(c,w,h,desc.phenomenon));
  const sheet=new T.Mesh(new T.PlaneGeometry(1.066,1.393),new T.MeshBasicMaterial({map:plate}));
  sheet.position.z=.061;group.add(sheet);
}

function tongue(T,group) {
  const Batch=meshTools(T),metal=new Batch();
  const pivot=new T.Group();
  pivot.position.set(0,.256,.15);group.add(pivot);
  metal.lathe(brass,[0,0,0],[[.028,.038],[.065,.031],[.093,.009],[.124,-.048],[.127,-.183],
    [.153,-.242],[.186,-.271],[.193,-.288],[.189,-.294],[.157,-.289],[.121,-.236],[.112,-.068],[.027,-.01]],38);
  const ring=new T.TorusGeometry(1,.044,6,31);
  for(const [r,y,color] of [[.18,-.274,black],[.146,-.224,patina],[.127,-.105,black]])
    metal.add(ring,color,[0,y,0],[pi/2,0,0],[r,r,r]);
  metal.add(new T.SphereGeometry(1,12,10),patina,[0,-.329,.017],[0,0,0],[.038,.043,.043]);
  metal.box(black,[0,-.216,.017],[.017,.217,.013]);
  metal.mesh(pivot,new T.MeshPhongMaterial({shininess:26,specular:0xe1bd79,side:T.DoubleSide}));
  return (t,a)=>{pivot.rotation.z=.46*Math.sin(t*3.3)*a;};
}

function taper(T,group) {
  const Batch=meshTools(T),b=new Batch();
  b.lathe(brass,[0,-.193,.181],[[0,-.134],[.074,-.134],[.121,-.099],[.06,-.077],[.056,-.036],[.116,-.027],[.131,0],[.034,.01]],30);
  b.lathe(0xd4c498,[0,-.2,.181],[[0,0],[.066,.001],[.06,.32],[.036,.318],[.006,.296]],25);
  for(let i=0;i<6;i++){
    const a=i*.72-.36;
    b.tube(0xe4d3b3,[[.057*Math.cos(a),.107,.181+.061*Math.sin(a)],
      [.068*Math.cos(a),.064,.181+.057*Math.sin(a)],[.062*Math.cos(a),-.082+.081*Math.cos(i),.181+.062*Math.sin(a)]],.011,6,8);
  }
  b.mesh(group,new T.MeshPhongMaterial({specular:0x905f36,shininess:20}));
  const mat=new T.MeshBasicMaterial({color:0x99f6fa});
  const flame=new T.Mesh(new T.LatheGeometry([[.001,0],[.029,.009],[.049,.043],[.033,.087],[.012,.13],[0,.171]]
    .map(([x,y])=>new T.Vector2(x,y)),18),mat);
  flame.position.set(0,.113,.215);group.add(flame);
  const bead=new T.SphereGeometry(1,10,7);
  const wax=[];
  for(let i=0;i<5;i++){
    const d=new T.Mesh(bead,mat);
    d.scale.set(.009,.026,.009);
    d.position.set(.08*Math.sin(2*i+1),0,.249);
    wax.push(d);group.add(d);
  }
  return (t,a)=>{
    flame.scale.y=.17+a*(.86+.09*Math.cos(12*t));flame.rotation.z=a*Math.sin(11*t)*.12;
    for(let i=0;i<wax.length;i++){
      wax[i].visible=!!a;
      wax[i].position.y=-.15+.38*((t*.47+i*.235)%1);
    }
  };
}
function imprint(T,group) {
  const map=texture(T,256,256,c=>palm(c,134,141,146,-.22,'#b4dbe9'));
  const hand=new T.Mesh(new T.PlaneGeometry(.58,.57),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  hand.position.set(0,0,.1);group.add(hand);
  return (t,a)=>{hand.position.y=.045*a*Math.sin(t*1.65);hand.material.opacity=.11+a*(.72+.16*Math.sin(2*t));};
}

function fallback(T,group,desc){
  const plate=texture(T,256,256,(c,w,h)=>{
    c.scale(w/384,h/512);face(c,384,512,desc.phenomenon);
    c.fillStyle='#fedc99';c.font='bold 49px serif';c.textAlign='center';
    c.fillText(['鐘','蝋','手'][desc.phenomenon],192,263);
    for(let i=0;i<desc.mark;i++){
      c.beginPath();c.arc(91+i*50,468,9,0,2*pi);c.fill();
    }
  });
  const cabinet=new T.Mesh(new T.BoxGeometry(1.088,1.394,.068),new T.MeshBasicMaterial({map:plate}));
  cabinet.position.z=.023;group.add(cabinet);
  const ornament=new T.Mesh(new T.CylinderGeometry(.054,.176,.217,15),new T.MeshStandardMaterial({color:brass}));
  ornament.position.set(0,.749,.041);group.add(ornament);
  return (t,a)=>{ornament.rotation.z=.343*Math.cos(t*3.5)*a;};
}
export function surveyEquipment(T,scene,sites,renderer) {
  const root=new T.Group();
  scene.add(root);
  const hardware=sites.map(desc=>{
    const group=new T.Group();
    group.position.set(desc.x,1.33,desc.z);
    group.rotation.y=Math.atan2(desc.normal.x,desc.normal.z);
    group.scale.z=.31;
    root.add(group);
    let tick;
    if(T.offline)tick=fallback(T,group,desc);
    else{
      board(T,group,desc);
      tick=[tongue,taper,imprint][desc.phenomenon](T,group);
    }
    const led=new T.MeshBasicMaterial({color:0xfdd494});
    const lens=new T.Mesh(new T.SphereGeometry(1,13,8),led);
    lens.position.set(0,.837,.044);lens.scale.set(.068,.063,.11);group.add(lens);
    const outline=new T.Mesh(new T.RingGeometry(1.07,1.096,57),new T.MeshBasicMaterial({
      color:0xdfc079,side:T.DoubleSide,opacity:.71,transparent:true,depthWrite:false,
    }));
    outline.position.set(desc.stand.x,.041,desc.stand.z);
    outline.rotation.x=-pi*.5;root.add(outline);
    return {tick,desc,led,group,outline};
  });
  function update(p,t,index,reduced) {
    for(const {tick,desc,led,group,outline} of hardware){
      const d=dist(desc,p);
      group.visible=d<30;
      const active=desc.index===index;
      outline.visible=active&&d<15;
      if(!group.visible)continue;
      led.color.setHex(desc.on?0x7aaaa5:active?0xffc070:0x422735);
      tick(reduced?0:t,active?1:0);
    }
  }
  return {update,dispose(){
    scene.remove(root);
    if(!T.offline)disposeModel(root);
    else if(renderer.gl)root.traverse(node=>{
      const buffer=node.geometry&&renderer.cache.get(node.geometry);
      const map=node.material?.map&&renderer.texCache.get(node.material.map);
      if(buffer)renderer.gl.deleteBuffer(buffer.b);
      if(map)renderer.gl.deleteTexture(map);
    });
  }};
}
