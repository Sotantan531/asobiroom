// Use the original car geometry for both the driver and the transparent
// reference. Batch the stationary parts of the chassis by paint and shape.
export function saloon(base,world,finish,ghost,keep){
  const {THREE,carRoot,M}=base;
  const root=new THREE.Group(),body=new THREE.Group();
  root.add(body);world.add(root);
  const model=carRoot.children[0].clone();
  const paint=keep(M.body.clone());
  const dark=keep(M.roof.clone());
  paint.color.setHex(finish);
  paint.metalness=.24;paint.roughness=.31;
  dark.color.copy(paint.color).multiplyScalar(.58);dark.metalness=.28;
  const glass=keep(M.glass.clone());
  glass.color.setHex(0x203149);
  glass.metalness=.17;
  glass.roughness=.19;
  glass.emissive.setHex(0x08121e);
  // The flat windscreen catches a soft reflection of the quay lights.
  paint.emissive.copy(paint.color).multiplyScalar(.036);
  dark.emissive.copy(paint.emissive).multiplyScalar(.35);
  const lamp=keep(M.tail.clone());
  const reflection=keep(new THREE.MeshBasicMaterial({
    color:0x74e7f4,transparent:true,opacity:.27,depthWrite:false
  }));
  const type=obj=>ghost?reflection:obj===M.body?paint:obj===M.roof?dark:obj===M.glass?glass:obj===M.tail?lamp:obj;
  const cube=model.children[0].geometry;
  const attach=(owner,x,y,z,w,h,l,material=M.black,r=0)=>{
    const obj=new THREE.Mesh(cube,material);
    obj.position.set(x,y,z);obj.scale.set(w,h,l);
    obj.rotation.x=r;owner.add(obj);return obj;
  };
  const rim=keep(M.rim.clone());
  rim.color.setHex(0xd4e6ee);rim.metalness=.43;
  const glow=keep(new THREE.MeshBasicMaterial({color:0xffc36e}));
  const wheels=[];
  for(const p of [...model.children]){
    if(p.isGroup){
      const side=Math.sign(p.position.x);
      const hub=p.children[1];
      hub.material=rim;
      const spin=new THREE.Group();p.add(spin);spin.position.x=side*.20;
      if(!ghost){
        const hoop=new THREE.Mesh(keep(new THREE.TorusGeometry(.434,.05,5,18)),rim);
        hoop.rotation.y=Math.PI/2;
        spin.add(hoop);
        const line=new THREE.Object3D();
        const spokes=keep(new THREE.InstancedMesh(cube,rim,5));
        for(let i=0;i<5;i++){
          const a=i*2*Math.PI/5;
          line.position.set(0,Math.cos(a)*.29,Math.sin(a)*.29);
          line.rotation.x=a+.23;line.scale.set(.07,.31,.066);line.updateMatrix();
          spokes.setMatrixAt(i,line.matrix);
        }
        spin.add(spokes);
        const cap=attach(spin,side*.087,0,0,.045,.19,.19,paint);cap.rotation.x=.785;
      }else p.traverse(o=>{if(o.material)o.material=reflection;});
      wheels.push({spin,p,front:p.position.z>0});body.add(p);
    }
  }
  attach(model,0,.53,0,2.15,.29,4.16,M.roof);
  attach(model,0,.39,2.19,2.26,.105,.34);
  attach(model,0,.54,-2.12,1.8,.33,.1);
  attach(model,0,.58,-2.2,.62,.205,.055,M.headlamp);
  attach(model,0,.58,-2.234,.48,.065,.02);
  attach(model,0,1.51,.74,1.52,.09,.8,M.glass,.76);
  attach(model,0,1.5,-1.52,1.52,.08,.78,M.glass,-.83);
  attach(model,0,1.81,-.32,1.62,.085,1.7,M.body);
  for(const a of [-1,1]){
    attach(model,a*.784,1.54,-.41,.062,.58,.1);
    attach(model,a*.795,1.52,.75,.07,.085,.83,M.roof,.76);
    attach(model,a*.795,1.54,-1.5,.07,.092,.83,M.roof,-.83);
    attach(model,a*1.015,.86,-.012,.044,.23,1.48,M.roof);
    attach(model,a*.145,1.146,1.55,.16,.014,1,M.black);
    attach(model,a*.145,1.858,-.32,.16,.014,1.71,M.black);
    attach(model,a*1.193,1.32,.74,.31,.135,.19,M.body);
    attach(model,a*1.193,1.32,.629,.227,.096,.03,M.glass);
    attach(model,a*1.04,1.29,.74,.21,.06,.09);
    attach(model,a*1.245,1.891,-2.15,.09,.38,.56);
    attach(model,a*.45,.941,-2.112,.19,.156,.09,glow);
    attach(model,a*.82,.421,-2.205,.28,.17,.17,rim);
    attach(model,a*.82,.421,-2.3,.207,.105,.07);
  }
  // The touring kit is fixed to the original body and wheel centres.
  // Keep the per-wheel steering pivots separate from rigid body batches.
  attach(model,0,.895,2.091,1.91,.256,.072,M.black);
  attach(model,0,1.115,2.069,1.97,.061,.086,M.roof,-.28);
  attach(model,0,.56,2.141,1.095,.17,.072,M.black);
  attach(model,0,.55,2.182,.47,.13,.027,rim);
  attach(model,0,.55,2.199,.38,.061,.022,M.black);
  attach(model,0,.777,2.14,1.96,.047,.04,rim);
  attach(model,0,.936,2.155,.17,.087,.026,glow);
  for(let i=0;i<3;i++)attach(model,0,.83+i*.064,2.133,1.012,.026,.034,M.wing);
  for(const a of [-1,1]){
    attach(model,a*.77,.963,2.143,.35,.089,.048,M.headlamp);
    attach(model,a*.77,.88,2.139,.31,.023,.033,M.headlamp);
    attach(model,a*.962,.95,2.124,.084,.118,.068,glow);
    attach(model,a*.83,.559,2.151,.322,.13,.015,M.wing);
    attach(model,a*.837,.555,2.162,.201,.043,.013,M.headlamp);
    attach(model,a*.999,.417,1.889,.122,.15,.96,M.wing);
    attach(model,a*1.068,.44,0,.25,.089,1.58,M.wing);
    attach(model,a*1.071,.58,.006,.081,.050,1.41,M.black);
    attach(model,a*1.021,1.063,-.55,.054,.047,.166,M.black);
    attach(model,a*.92,1.57,-1.964,.063,.27,.091,M.wing,-.59);
    attach(model,a*.73,1.272,-1.852,.073,.78,.156,M.wing,-.54);
    attach(model,a*.81,.834,-2.162,.361,.017,.032,M.tail);
    for(let i=0;i<3;i++){
      attach(model,a*.409,1.151,1.338+i*.099,.143,.012,.048,M.black);
      attach(model,a*1.049,.863,-.426-i*.108,.015,.156,.052,M.wing,-.27);
    }
  }
  if(!ghost){
    const sticker=document.createElement('canvas');
    sticker.width=480;sticker.height=144;
    const ctx=sticker.getContext('2d');
    ctx.fillStyle='#0c1b2a';ctx.fillRect(0,12,480,123);
    ctx.fillStyle='#75f6ec';ctx.fillRect(156,123,324,11);ctx.fillRect(0,0,164,144);
    ctx.textAlign='center';ctx.font='italic 950 103px system-ui';ctx.fillStyle='#081525';ctx.fillText('07',80,105);
    ctx.font='italic 950 37px system-ui';ctx.fillStyle='#f2f8ff';ctx.fillText('ASOBIROOM',321,66,277);
    ctx.font='700 27px system-ui';ctx.fillStyle='#75f6ec';ctx.fillText('D R I V I N G   C L U B',320,105,265);
    const map=keep(new THREE.CanvasTexture(sticker));map.colorSpace=THREE.SRGBColorSpace;
    const decal=keep(new THREE.MeshBasicMaterial({map,alphaTest:.55,toneMapped:false}));
    const plaque=keep(new THREE.PlaneGeometry(1.032,.31));
    for(const sign of [-1,1]){
      const plate=new THREE.Mesh(plaque,decal);
      plate.position.set(sign*1.067,.87,.178);
      plate.rotation.y=sign*Math.PI/2;
      body.add(plate);
    }
  }
  const groups=new Map();
  for(const part of model.children){
    const m=type(part.material);
    const id=m.uuid+'-'+part.geometry.uuid;
    if(!groups.has(id))groups.set(id,[part.geometry,m,[]]);
    part.updateMatrix();
    groups.get(id)[2].push(part.matrix);
  }
  for(const [geo,m,parts] of groups.values()){
    const obj=keep(new THREE.InstancedMesh(geo,m,parts.length));
    parts.forEach((matrix,i)=>obj.setMatrixAt(i,matrix));
    body.add(obj);
  }
  if(!ghost){
    const shade=keep(new THREE.MeshBasicMaterial({color:0x050c16,transparent:true,opacity:.64,depthWrite:false}));
    const mat=keep(new THREE.MeshBasicMaterial({color:0xff4550,transparent:true,opacity:.21,depthWrite:false}));
    const floor=keep(new THREE.CircleGeometry(1,20));
    for(const sign of [0,-1,1]){
      const part=new THREE.Mesh(floor,sign?mat:shade);
      part.position.set(.72*sign,.059,sign?-2.22:0);part.rotation.x=-Math.PI/2;
      part.scale.set(sign?.39:1.66,sign?.72:2.79,1);
      root.add(part);
    }
  }
  function move(s){
    root.visible=!!s;
    if(!s)return;
    root.position.set(s.x,0,s.z);
    root.rotation.y=s.heading;
    body.rotation.set(s.pitch,0,s.roll);
    lamp.color.setHex(s.drift?0xff9da0:0xff1e42);
    for(const {spin,p,front} of wheels){
      p.rotation.y=front?.42*s.steer:0;
      spin.rotation.x=s.z/.66;
    }
  }
  return {move,root};
}
