import {dial,glass,tiles,oxidation,halo,pi,turn,sector,stencil} from './art.js';
import {pipes} from './case.js';

export const radius=3.02,dialY=2.01,spindleY=.925;
const aged=0xb57842,lacquer=0x842f20,bright=0xf2c383,bronze=0x815333,iron=0x33403f;
const side=pi*.5,face=[side,0,0];
const circle=(r,t)=>[Math.sin(t)*r,Math.cos(t)*r];
const arch=(r,x=0,y=0)=>Array.from({length:17},(_,k)=>[x+r*Math.cos(k*pi/16),y+r*Math.sin(k*pi/16)]);
const loft=(batch,col,r,pipe,x,y,z,n=32)=>batch.tube(col,Array.from({length:12},(_,i)=>
  [x+Math.sin(i*turn/12)*r,y+Math.cos(i*turn/12)*r,z]),pipe,7,n,true);

export function equipment(T,scene,Batch) {
  const geometry=new Map(),textures=new Set();
  function canvas(source) {
    const map=new T.CanvasTexture(source);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=2;textures.add(map);return map;
  }
  const metal=canvas(oxidation()),glassMap=canvas(glass());
  metal.wrapT=metal.wrapS=T.RepeatWrapping;
  const stock=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.32,map:metal});
  const trim=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.47});
  const red=new T.MeshStandardMaterial({vertexColors:true,map:metal,metalness:.23,roughness:.47});
  const light=new T.MeshBasicMaterial({color:0xffe4af});
  const litGlass=new T.MeshBasicMaterial({color:0xfdf0d0,map:glassMap,transparent:true,depthWrite:false});
  const tile=new T.MeshStandardMaterial({map:canvas(tiles()),roughness:.69,metalness:.12});
  const transparent=new T.MeshPhongMaterial({color:0xa6cad5,transparent:true,opacity:.18,depthWrite:false,shininess:83});
  const flare=new T.SpriteMaterial({map:canvas(halo()),color:0xffc165,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,opacity:.71});
  function geometryFor(name,build){
    if(!geometry.has(name))geometry.set(name,build());
    return geometry.get(name);
  }
  function group(root,x=0,y=0,z=0){
    const obj=new T.Group();
    root.add(obj);obj.position.set(x,y,z);return obj;
  }
  function mesh(root,shape,mat,x=0,y=0,z=0) {
    const obj=new T.Mesh(shape,mat);
    root.add(obj);obj.position.set(x,y,z);return obj;
  }
  function batch(root,key,mat,make){
    return mesh(root,geometryFor(key,()=>{
      const b=new Batch();make(b);return b.geometry();
    }),mat);
  }
  const cylinder=(r,h,n=18)=>geometryFor('bar'+[r,h,n].join(),()=>new T.CylinderGeometry(r,r,h,n));
  function wall(root){
    const board=geometryFor('wall',()=>{
      const frame=new T.Shape();
      frame.moveTo(-2.24,-dialY);frame.lineTo(2.24,-dialY);
      frame.lineTo(2.24,3.85-dialY);frame.lineTo(-2.24,3.85-dialY);frame.closePath();
      const hatch=new T.Path();hatch.absarc(0,0,.625,0,turn,true);frame.holes.push(hatch);
      const g=new T.ShapeGeometry(frame,26),p=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/4.48+.5,(p.getY(i)+dialY)/3.85);
      return g;
    });
    mesh(root,board,tile,0,dialY,-.03);
    batch(root,'beams',stock,b=>{
      b.box(iron,[0,.12,.035],[4.39,.24,.16]);
      b.box(bronze,[0,.26,.11],[4.39,.034,.051]);
      b.box(iron,[0,3.12,.064],[4.36,.29,.21]);
      for(const y of [3.01,3.24])b.box(aged,[0,y,.174],[4.31,.042,.05]);
      b.lathe(iron,[0,dialY,0],[[.607,-.08],[.714,-.08],[.758,.08],[.758,.14],[.61,.14],[.607,-.08]],54,face);
      loft(b,bright,.622,.021,0,dialY,.15,48);
      b.tube(aged,arch(.822).map(([x,y])=>[x,y+dialY,.048]),.037,8,28);
      for(const s of [-1,1]){
        b.box(iron,[s*2.038,1.72,.095],[.235,3.49,.23]);
        for(const dx of [-.089,.089])b.box(aged,[s*2.038+dx,1.72,.215],[.023,3.49,.027]);
        for(let y=.27;y<3.1;y+=.53){
          b.box(aged,[s*2.038,y,.22],[.155,.061,.036]);
          b.lathe(bright,[s*2.038,y,.233],[[.03,0],[.03,.022],[0,.034]],6,face);
        }
        b.box(iron,[s*1.419,1.452,.087],[.892,2.49,.087]);
        b.box(0x102a29,[s*1.48,1.45,.138],[.695,2.39,.041]);
        for(const y of [2.631,.275])b.box(aged,[s*1.48,y,.167],[.69,.048,.061]);
        for(let i=0;i<12;i++)b.box(iron,[s*1.48,1.48+i*.085,.192],[.576,.061,.05],[.49,0,0]);
      }
    });
  }

  function shafts(root){
    batch(root,'shafts',stock,b=>{
      for(const side of [-1,1]){
        const z=.255;
        const x=1.837*side;
        b.lathe(0x965b37,[x,0,z],[[.097,0],[.097,3.69]],15);
        for(let i=0;i<5;i++){
          const y=i*.719+.38;
          b.lathe(aged,[x,y,z],[[.095,-.052],[.123,-.052],[.132,-.041],[.132,.028],[.108,.055]],15);
          b.box(iron,[x,y,.101],[.124,.082,.096]);
        }
        b.tube(aged,[[x,.463,.207],[side*1.657,.446,.22],[side*1.44,.57,.217],[side*1.32,.7,.219],
          [side*.925,.68,.238],[side*.915,.964,.255]],.066,9,21);
        b.tube(0xb47947,[[x*.94,3.45,.34],[x*.94,2.998,.34],[side*1.575,2.862,.34],
          [side*1.02,2.862,.34],[side*.94,2.699,.34],[side*.94,2.42,.34]],.074,10,27);
        b.tube(aged,[[side*.94,.773,.338],[side*.94,.507,.322],[side*.83,.395,.337],
          [side*.495,.38,.34],[side*.428,.563,.374],[side*.424,.99,.319],
          [side*.23,1.107,.29],[side*.015,1.069,.31]],.079,10,29);
        for(const y of [.394,2.853]){
          const px=y>1?1.308:.67;
          b.lathe(bright,[px*side,y,.34],[[.07,-.041],[.1,-.041],[.102,.041],[.06,.041]],15,[0,0,pi*.5]);
        }
        for(const y of [.8,2.499]){
          b.lathe(bronze,[side*.94,y,.34],[[.064,-.12],[.112,-.099],[.129,-.067],[.129,.053],[.091,.097]],15);
          for(const dy of [-.052,.025])b.lathe(bright,[side*.94,y+dy,.34],[[.11,-.022],[.138,-.016],[.138,.012],[.1,.024]],15);
        }
        b.box(0x142522,[side*.94,1.646,.243],[.178,1.522,.044]);
        for(let m=0;m<17;m++){
          const y=.91+.091*m;
          b.box(0xf0dfbc,[side*(.94-.067),y,.43],[m%2?.035:.062,.011,.012]);
        }
        b.lathe(bright,[side*.993,1.636,.417],[[.011,-.763],[.011,.763]],7);
        b.lathe(aged,[side*.885,1.636,.417],[[.011,-.763],[.011,.763]],7);
        const sy=2.046,sx=1.478*side;
        for(const k of [-1,1]){
          b.lathe(aged,[sx,sy+k*.323,.307],[[.08,-.045],[.119,-.035],[.119,.035],[.086,.04]],18);
          b.box(iron,[sx,sy+k*.31,.209],[.139,.065,.18]);
        }
        for(const a of [-1.25,0,1.25]){
          b.lathe(iron,[sx+.106*Math.sin(a),sy,.306+.106*Math.cos(a)],[[.012,-.302],[.012,.302]],6);
        }
        for(let i=-1;i<2;i++)b.lathe(bronze,[sx,sy+i*.201,.306],[[.105,-.013],[.116,0],[.105,.015]],14);
      }
      b.lathe(iron,[0,spindleY,.145],[[0,0],[.23,0],[.226,.31],[.162,.36],[.122,.389],[.094,.565]],24,face);
      // The pilot lamp is mounted on the same pipe as the pressure tap.
      b.lathe(iron,[.484,1.044,.29],[[.061,-.12],[.075,0],[.086,.183],[.079,.241],[.057,.261]],18,face);
      loft(b,bright,.064,.012,.484,1.044,.556,19);
      loft(b,bright,.181,.017,0,spindleY,.506);
      for(let i=0;i<6;i++){
        b.lathe(aged,[0,spindleY,.521+i*.021],[[.101,-.008],[.109,0],[.094,.01]],15,face);
      }
    });
    for(const s of [-1,1]){
      const x=s*1.478;
      mesh(root,cylinder(.071,.594),light,x,2.046,.306);
      const haze=new T.Sprite(flare);
      haze.scale.set(.764,1.18,1);haze.position.set(x,2.05,.45);root.add(haze);
    }
    return [-1,1].map(s=>{
      const x=.94*s;
      mesh(root,cylinder(.078,1.565),transparent,x,1.639,.34);
      return mesh(root,cylinder(.054,1.49),new T.MeshPhongMaterial({
        color:0x4ca68b,emissive:0x236f5b,shininess:78}),x,1.643,.342);
    });
  }

  function hatch(root,index){
    // The whole meter, including its pin, face, glass and rim, is hinged.
    const pivot=group(root,-.685,dialY,.279);
    const core=group(pivot,.685);
    batch(core,'meter',stock,b=>{
      b.lathe(iron,[0,0,0],[[0,-.172],[.585,-.172],[.685,-.152],[.685,-.046],[.618,-.03],[.584,.05],[0,.05]],60,face);
      b.lathe(aged,[0,0,0],[[.551,-.03],[.617,-.028],[.63,-.006],[.613,.047],[.605,.112],
        [.58,.14],[.551,.143],[.535,.117],[.535,.055],[.551,-.03]],64,face);
      for(let k=0;k<18;k++){
        const [x,y]=circle(.651,k*turn/18);
        b.lathe(aged,[x,y,-.053],[[.029,0],[.027,.022],[0,.024]],6,face);
      }
      for(const [x,y] of [[-.697,-.26],[-.697,.26],[.656,0]]){
        b.box(aged,[x,y,0],[.185,.118,.126]);
        b.lathe(bright,[x,y,0],[[.048,-.092],[.055,-.089],[.055,.089],[.043,.094]],11);
      }
    });
    batch(core,'rim',trim,b=>{
      loft(b,bright,.588,.012,0,0,.136,58);loft(b,0xd19951,.541,.009,0,0,.123,58);
      for(let k=0;k<12;k++){
        const [x,y]=circle(.596,k*turn/12);
        b.lathe(0x482616,[x,y,.132],[[.013,0],[.013,.012],[0,.013]],6,face);
      }
      b.lathe(0x6e3d20,[0,0,.111],[[.039,0],[.035,.017],[.026,.02],[0,.023]],18,face);
    });
    const paper=new T.MeshBasicMaterial({map:canvas(dial(index,false)),color:0xefddc7});
    mesh(core,geometryFor('face',()=>new T.CircleGeometry(.549,60)),paper,0,0,.061);
    mesh(core,geometry.get('face'),litGlass,0,0,.155);
    const needle=batch(core,'arm',trim,b=>{
      // Leave the printed digit visible between the pointer and the rim mark.
      b.plate(0x22150f,[0,0,.095],[[-.016,-.115],[-.012,.18],[-.004,.299],[.012,.22],[.014,-.116]],.009,.003);
      b.plate(0x932015,[0,0,.11],[[-.023,.245],[0,.311],[.024,.245]],.007);
      b.plate(0x932015,[0,0,.111],[[-.011,.464],[0,.426],[.011,.464]],.006);
      b.lathe(0x311b13,[0,-.098,.106],[[.026,0],[.024,.011],[0,.014]],11,face);
    });
    let code=false;
    function mark(value){
      if(value===code)return;
      code=value;
      const old=paper.map;
      paper.map=canvas(dial(index,code));paper.needsUpdate=true;
      old.dispose();textures.delete(old);
    }
    return {pivot,needle,mark};
  }
  function spindle(root) {
    const hand=group(root,0,spindleY,.705);
    batch(hand,'wheel',red,b=>{
      loft(b,lacquer,.347,.041,0,0,0,49);
      for(let k=0;k<6;k++){
        const a=k*turn/6;
        const [x,y]=circle(.341,a);
        b.plate(lacquer,[0,0,-.041],[[-.049,.055],[-.019,.28],[-.033,.334],[.039,.334],[.017,.272],[.049,.055]],
          .051,.008,[0,0,-a]);
        b.lathe(0xaa492e,[x,y,-.034],[[.042,0],[.041,.052],[.02,.074],[0,.076]],10,face);
      }
      b.lathe(lacquer,[0,0,-.084],[[0,0],[.099,.015],[.092,.111],[.061,.136],[0,.14]],28,face);
    });
    batch(hand,'nut',trim,b=>{
      b.lathe(bright,[0,0,.045],[[.05,-.02],[.055,.019],[.05,.044],[0,.047]],6,face);
      b.box(iron,[0,0,.097],[.056,.009,.009],[0,0,.13]);
      b.lathe(aged,[.338,0,.039],[[.03,-.064],[.03,.125],[0,.143]],11,face);
      b.lathe(0x2f201d,[.338,0,.071],[[.04,0],[.045,.026],[.042,.104],[.032,.129],[0,.134]],16,face);
    });
    return hand;
  }
  function gears(root){
    return [[-1.486,1.09,.317],[1.486,.893,.318]].map(([x,y,z])=>{
      const gear=batch(root,'cogs',stock,b=>{
        b.lathe(aged,[0,0,0],[[.166,-.039],[.225,-.039],[.225,.039],[.166,.039],[.166,-.039]],32,face);
        for(let k=0;k<18;k++){
          const a=turn*k/18;
          const [x,y]=circle(.234,a);
          b.box(bright,[x,y,0],[.032,.049,.057],[0,0,-a]);
          if(k%3===0){
            const [u,v]=circle(.101,a);
            b.box(bronze,[u,v,0],[.033,.167,.049],[0,0,-a]);
          }
        }
        b.lathe(bright,[0,0,0],[[.052,-.16],[.052,.03],[0,.052]],12,face);
      });
      gear.position.set(x,y,z);
      return gear;
    });
  }
  const slots=pipes.map((pipe,i)=>{
    const a=i*sector,root=group(scene,radius*Math.sin(a),0,-radius*Math.cos(a));
    root.rotation.y=-a;
    wall(root);
    const water=shafts(root);
    const {pivot,needle,mark}=hatch(root,i);
    const wheel=spindle(root),cogs=gears(root);
    mesh(root,geometryFor('label',()=>new T.PlaneGeometry(.885,.22)),new T.MeshBasicMaterial({
      map:canvas(stencil(i)),color:0xf5e5d5}),0,2.924,.223);
    const jewel=new T.MeshPhongMaterial({color:0x24130d,emissive:pipe[4],specular:0xe9d3a3,shininess:52});
    mesh(root,geometryFor('jewel',()=>new T.SphereGeometry(.055,12,8)),jewel,.484,1.044,.564);
    return {root,water,pivot,needle,mark,wheel,cogs,jewel};
  });
  return {group,mesh,batch,canvas,stock,trim,light,flare,slots};
}
